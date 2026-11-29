"use server";

import Stripe from "stripe";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, SITE_URL } from "@/lib/stripe";
import { calculateCharge, TIP_OPTIONS } from "@/lib/fees";
import {
  breakdownToMetadata,
  getOrCreateCustomer,
  loadJobForPayment,
  metadataToBreakdown,
  recordPayment,
  type JobPaymentContext,
} from "@/lib/payments";
import { markHold } from "@/lib/holds";
import type { CurrentUser } from "@/lib/auth";

const safePath = (value: string) => (value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard");

/* ---------------------------------------------------------------
   COMPANIES: get paid (Stripe Connect Express onboarding)
   --------------------------------------------------------------- */

export async function startPayoutOnboarding() {
  const user = await getCurrentUser();
  if (!user || user.role !== "company") redirect("/login");

  const supabase = await createClient();
  const { data: company } = await supabase.from("companies").select("id, name").eq("owner_id", user.id).maybeSingle();
  if (!company) redirect("/dashboard/company");

  const admin = createAdminClient();
  const stripe = getStripe();
  const { data: existing } = await admin
    .from("payout_accounts")
    .select("account_id")
    .eq("company_id", company.id)
    .maybeSingle();

  let accountId = existing?.account_id as string | undefined;
  if (!accountId) {
    const account = await stripe.accounts.create({
      type: "express",
      country: "CA",
      email: user.email,
      business_profile: {
        name: company.name,
        mcc: "0780", // landscaping & horticultural services
        product_description: "Snow removal and landscaping services booked through Seasonly",
      },
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      metadata: { company_id: company.id },
    });
    accountId = account.id;
    await admin.from("payout_accounts").insert({ company_id: company.id, account_id: accountId });
  }

  const link = await stripe.accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${SITE_URL}/dashboard/payouts?refresh=1`,
    return_url: `${SITE_URL}/dashboard/payouts?return=1`,
  });
  redirect(link.url);
}

// Opens the company's Stripe Express dashboard (bank details, payout schedule, statements)
export async function openPayoutDashboard() {
  const user = await getCurrentUser();
  if (!user || user.role !== "company") redirect("/login");
  const supabase = await createClient();
  const { data: payout } = await supabase.from("payout_accounts").select("account_id").maybeSingle();
  if (!payout) redirect("/dashboard/payouts");
  const login = await getStripe().accounts.createLoginLink(payout.account_id);
  redirect(login.url);
}

/* ---------------------------------------------------------------
   HOMEOWNERS: save a card (charged only after the job is done)
   --------------------------------------------------------------- */

export async function startCardSetup(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const next = safePath(String(formData.get("next") ?? "/dashboard"));

  const customer = await getOrCreateCustomer(user);
  const session = await getStripe().checkout.sessions.create({
    mode: "setup",
    customer,
    currency: "cad",
    success_url: `${SITE_URL}/api/stripe/card-return?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(next)}`,
    cancel_url: `${SITE_URL}${next}`,
  });
  redirect(session.url!);
}

/* ---------------------------------------------------------------
   Pay + approve (homeowner), with optional tip
   --------------------------------------------------------------- */

export type PayResult = { ok: boolean; message?: string; redirectUrl?: string };

export async function payAndApprove(jobId: string, tipPercent: number): Promise<PayResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!TIP_OPTIONS.includes(tipPercent)) return { ok: false, message: "Please choose a tip option." };

  const ctx = await loadJobForPayment(jobId, user.id);
  if (!ctx) return { ok: false, message: "We couldn't find this job." };
  if (ctx.job.status !== "completed") return { ok: false, message: "This job isn't ready to be paid yet." };
  if (!ctx.accountId || !ctx.chargesEnabled) {
    return { ok: false, message: "The company's payment account isn't ready. Our team has been notified." };
  }

  const supabase = await createClient();
  const admin = createAdminClient();

  // Already paid (e.g. the page was refreshed)? Just approve.
  const { data: existing } = await admin.from("payments").select("id").eq("job_id", jobId).maybeSingle();
  if (existing) return approve(supabase, jobId);

  // 0) Payment was reserved at booking: charge the reserved amount now, plus the tip separately
  const captured = await captureHoldAndTip(jobId, user, tipPercent, ctx);
  if (captured) return captured.ok ? approve(supabase, jobId) : captured;

  const breakdown = calculateCharge({
    price: ctx.price,
    tipPercent,
    province: ctx.company.province,
    gstHstNumber: ctx.company.gst_hst_number,
    companyPro: ctx.companyPro,
    homeownerMember: ctx.homeownerMember,
  });

  const stripe = getStripe();
  const customerId = await getOrCreateCustomer(user);
  const customer = await stripe.customers.retrieve(customerId);
  const paymentMethod =
    !customer.deleted && typeof customer.invoice_settings?.default_payment_method === "string"
      ? customer.invoice_settings.default_payment_method
      : null;

  const paymentDetails = {
    application_fee_amount: breakdown.platformFee,
    transfer_data: { destination: ctx.accountId },
    description: `Seasonly: ${ctx.job.service} by ${ctx.company.name}`,
    metadata: breakdownToMetadata(jobId, breakdown),
  };

  // 1) Try charging the saved card right away
  if (paymentMethod) {
    try {
      const intent = await stripe.paymentIntents.create(
        {
          amount: breakdown.total,
          currency: "cad",
          customer: customerId,
          payment_method: paymentMethod,
          off_session: true,
          confirm: true,
          ...paymentDetails,
        },
        { idempotencyKey: `pay-${jobId}-${tipPercent}-${breakdown.total}-${paymentMethod}` }
      );
      if (intent.status === "succeeded") {
        await recordPayment({
          jobId,
          homeownerId: user.id,
          companyId: ctx.company.id,
          breakdown,
          paymentIntentId: intent.id,
        });
        return approve(supabase, jobId);
      }
    } catch (error) {
      // Cards that need extra verification (3-D Secure) fall through to Stripe Checkout below
      const needsCheckout =
        error instanceof Stripe.errors.StripeCardError &&
        (error.code === "authentication_required" || error.code === "card_declined");
      if (!needsCheckout) {
        console.error("Payment failed:", error);
        return { ok: false, message: "Payment failed. Please try again or use a different card." };
      }
    }
  }

  // 2) Otherwise, send them to Stripe's secure payment page
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: customerId,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "cad",
          unit_amount: breakdown.total,
          product_data: { name: `${ctx.job.service} (${ctx.company.name})` },
        },
      },
    ],
    payment_intent_data: paymentDetails,
    metadata: breakdownToMetadata(jobId, breakdown),
    success_url: `${SITE_URL}/api/stripe/payment-return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE_URL}/jobs/${jobId}`,
  });
  return { ok: false, redirectUrl: session.url! };
}

// Returns null when there's no usable hold (then we charge the saved card the normal way)
async function captureHoldAndTip(
  jobId: string,
  user: CurrentUser,
  tipPercent: number,
  ctx: JobPaymentContext
): Promise<PayResult | null> {
  const admin = createAdminClient();
  const { data: hold } = await admin.from("job_payment_holds").select("*").eq("job_id", jobId).maybeSingle();
  if (!hold || hold.status !== "authorized" || !hold.payment_intent_id) return null;

  const stripe = getStripe();
  const intent = await stripe.paymentIntents.retrieve(hold.payment_intent_id);
  if (intent.status !== "requires_capture") {
    // The reservation expired (banks keep them about 7 days): fall back to a normal charge
    await markHold(jobId, "expired");
    return null;
  }

  let capturedIntent;
  try {
    capturedIntent = await stripe.paymentIntents.capture(intent.id, {}, { idempotencyKey: `capture-${jobId}` });
  } catch (error) {
    console.error("Capture failed:", error);
    await markHold(jobId, "expired");
    return null;
  }
  if (capturedIntent.status !== "succeeded") return { ok: false, message: "Payment couldn't be completed. Please try again." };
  await markHold(jobId, "captured");

  // The job price was locked in at booking; the tip is a separate charge that goes 100% to the crew
  const base = metadataToBreakdown(intent.metadata as Record<string, string>);
  let tip = Math.round((base.subtotal * tipPercent) / 100);
  let tipIntentId: string | null = null;
  if (tip > 0 && ctx.accountId && typeof intent.payment_method === "string") {
    try {
      const tipIntent = await stripe.paymentIntents.create(
        {
          amount: tip,
          currency: "cad",
          customer: typeof intent.customer === "string" ? intent.customer : undefined,
          payment_method: intent.payment_method,
          off_session: true,
          confirm: true,
          transfer_data: { destination: ctx.accountId },
          description: `Tip for ${ctx.company.name}`,
          metadata: { job_id: jobId, kind: "tip" },
        },
        { idempotencyKey: `tip-${jobId}-${tip}` }
      );
      if (tipIntent.status === "succeeded") tipIntentId = tipIntent.id;
      else tip = 0;
    } catch (error) {
      console.error("Tip charge failed:", error);
      tip = 0;
    }
  } else {
    tip = 0;
  }

  await recordPayment({
    jobId,
    homeownerId: user.id,
    companyId: ctx.company.id,
    breakdown: { ...base, tip, total: base.total + tip, companyPayout: base.companyPayout + tip },
    paymentIntentId: intent.id,
    tipPaymentIntentId: tipIntentId,
  });
  return { ok: true };
}

async function approve(supabase: Awaited<ReturnType<typeof createClient>>, jobId: string): Promise<PayResult> {
  const { error } = await supabase.rpc("confirm_job", { p_job_id: jobId });
  if (error) {
    console.error("Approve after payment failed:", error.message);
    return { ok: false, message: "Payment went through, but approving the job failed. Please refresh the page." };
  }
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/dashboard");
  revalidatePath("/billing");
  return { ok: true };
}

/* ---------------------------------------------------------------
   Refunds (company, as part of the Seasonly Guarantee)
   --------------------------------------------------------------- */

export async function refundAndResolve(jobId: string, amountDollars: number, message: string): Promise<PayResult> {
  const user = await getCurrentUser();
  if (!user || user.role !== "company") return { ok: false, message: "Only the company can issue refunds." };

  const supabase = await createClient();
  const { data: role } = await supabase.rpc("job_role", { p_job_id: jobId });
  if (role !== "company") return { ok: false, message: "Only the booked company can issue refunds." };

  const admin = createAdminClient();
  const { data: payment } = await admin
    .from("payments")
    .select("id, total_cents, tip_cents, refunded_cents, stripe_payment_intent_id, tip_payment_intent_id")
    .eq("job_id", jobId)
    .maybeSingle();
  if (!payment?.stripe_payment_intent_id) {
    return { ok: false, message: "The homeowner hasn't been charged yet, so there's nothing to refund. Choose another option." };
  }

  const amount = Math.round(amountDollars * 100);
  // A separately charged tip isn't part of the job payment, so it isn't included in refunds
  const refundable = payment.total_cents - (payment.tip_payment_intent_id ? payment.tip_cents : 0) - payment.refunded_cents;
  if (!Number.isFinite(amount) || amount <= 0 || amount > refundable) {
    return { ok: false, message: `Enter an amount between $0.01 and $${(refundable / 100).toFixed(2)}.` };
  }

  try {
    // Pulls the money back from the company and returns Seasonly's fee proportionally
    await getStripe().refunds.create(
      {
        payment_intent: payment.stripe_payment_intent_id,
        amount,
        reverse_transfer: true,
        refund_application_fee: true,
      },
      { idempotencyKey: `refund-${jobId}-${payment.refunded_cents}-${amount}` }
    );
  } catch (error) {
    console.error("Refund failed:", error);
    return { ok: false, message: "The refund didn't go through. Please try again." };
  }

  const refunded = payment.refunded_cents + amount;
  await admin
    .from("payments")
    .update({ refunded_cents: refunded, status: refunded >= payment.total_cents - (payment.tip_payment_intent_id ? payment.tip_cents : 0) ? "refunded" : "partially_refunded" })
    .eq("id", payment.id);

  const { error } = await supabase.rpc("respond_dispute", {
    p_job_id: jobId,
    p_status: "refunded",
    p_response: message || `Refunded $${(amount / 100).toFixed(2)}.`,
  });
  if (error) console.error("Resolve after refund failed:", error.message);

  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/billing");
  return { ok: true };
}
