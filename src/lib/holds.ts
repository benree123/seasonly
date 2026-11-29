import type { CurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { calculateCharge } from "@/lib/fees";
import { breakdownToMetadata, getOrCreateCustomer, loadJobForPayment } from "@/lib/payments";

// Card holds: when a homeowner books, the job price (plus tax) is reserved on their card.
// It's charged ("captured") only after the job is done and approved, and released if the job is cancelled.
// Card networks keep a hold for about 7 days; if it expires, we simply charge the saved card at approval instead.

export type HoldRow = { job_id: string; payment_intent_id: string | null; amount_cents: number; status: string };

async function saveHold(jobId: string, values: Partial<HoldRow> & { status: string; amount_cents: number }) {
  await createAdminClient()
    .from("job_payment_holds")
    .upsert({ job_id: jobId, ...values, updated_at: new Date().toISOString() }, { onConflict: "job_id" });
}

async function notify(userId: string, title: string, body: string, link: string) {
  await createAdminClient().from("notifications").insert({ user_id: userId, title, body, link });
}

export async function placeHold(jobId: string, user: CurrentUser): Promise<{ ok: boolean; amount?: number }> {
  try {
    const admin = createAdminClient();
    const { data: existing } = await admin.from("job_payment_holds").select("status").eq("job_id", jobId).maybeSingle();
    if (existing?.status === "authorized" || existing?.status === "captured") return { ok: true };

    const ctx = await loadJobForPayment(jobId, user.id);
    if (!ctx || !ctx.accountId || !ctx.chargesEnabled) return { ok: false };

    const breakdown = calculateCharge({
      price: ctx.price,
      tipPercent: 0,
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
    if (!paymentMethod) return { ok: false };

    const intent = await stripe.paymentIntents.create(
      {
        amount: breakdown.total,
        currency: "cad",
        customer: customerId,
        payment_method: paymentMethod,
        off_session: true,
        confirm: true,
        capture_method: "manual", // reserve now, charge after the job
        application_fee_amount: breakdown.platformFee,
        transfer_data: { destination: ctx.accountId },
        description: `Seasonly: ${ctx.job.service} by ${ctx.company.name}`,
        metadata: { ...breakdownToMetadata(jobId, breakdown), kind: "hold" },
      },
      { idempotencyKey: `hold-${jobId}-${paymentMethod}` }
    );

    if (intent.status === "requires_capture") {
      await saveHold(jobId, { payment_intent_id: intent.id, amount_cents: breakdown.total, status: "authorized" });
      return { ok: true, amount: breakdown.total };
    }
    // Needs extra bank verification: don't leave a half-finished hold
    await stripe.paymentIntents.cancel(intent.id).catch(() => null);
    throw new Error(`Hold not authorized (${intent.status})`);
  } catch (error) {
    console.error("Card hold failed:", (error as Error).message);
    await saveHold(jobId, { payment_intent_id: null, amount_cents: 0, status: "failed" });
    await notify(
      user.id,
      "We couldn't reserve the payment",
      "Your booking is confirmed, but your bank didn't approve the reservation. You'll be asked to pay after the job is done. Check your card in Billing.",
      `/jobs/${jobId}`
    );
    return { ok: false };
  }
}

// Releases the reserved amount (e.g. the homeowner cancelled before the crew left)
export async function releaseHold(jobId: string) {
  const admin = createAdminClient();
  const { data: hold } = await admin.from("job_payment_holds").select("*").eq("job_id", jobId).maybeSingle();
  if (!hold || hold.status !== "authorized" || !hold.payment_intent_id) return;
  try {
    await getStripe().paymentIntents.cancel(hold.payment_intent_id);
  } catch (error) {
    console.error("Releasing hold failed:", (error as Error).message);
  }
  await saveHold(jobId, { payment_intent_id: hold.payment_intent_id, amount_cents: hold.amount_cents, status: "released" });
}

export async function markHold(jobId: string, status: "captured" | "expired") {
  await createAdminClient().from("job_payment_holds").update({ status, updated_at: new Date().toISOString() }).eq("job_id", jobId);
}
