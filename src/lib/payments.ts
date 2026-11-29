import type { CurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import type { ChargeBreakdown } from "@/lib/fees";
import { hasPlanFor } from "@/lib/subscriptions";

// Server-only helpers for payments. Anything that writes billing data uses the admin client,
// because users are not allowed to write to the billing tables themselves.

export async function getOrCreateCustomer(user: CurrentUser): Promise<string> {
  const admin = createAdminClient();
  const { data } = await admin.from("stripe_customers").select("customer_id").eq("user_id", user.id).maybeSingle();
  if (data) return data.customer_id as string;

  const customer = await getStripe().customers.create({
    email: user.email,
    name: user.fullName || undefined,
    metadata: { user_id: user.id },
  });
  await admin.from("stripe_customers").insert({ user_id: user.id, customer_id: customer.id });
  return customer.id;
}

// Pulls the latest status of a company's Stripe account and saves it
export async function syncPayoutAccount(companyId: string) {
  const admin = createAdminClient();
  const { data: row } = await admin.from("payout_accounts").select("*").eq("company_id", companyId).maybeSingle();
  if (!row) return null;

  const account = await getStripe().accounts.retrieve(row.account_id);
  const update = {
    charges_enabled: account.charges_enabled ?? false,
    payouts_enabled: account.payouts_enabled ?? false,
    details_submitted: account.details_submitted ?? false,
    updated_at: new Date().toISOString(),
  };
  await admin.from("payout_accounts").update(update).eq("company_id", companyId);
  return { ...row, ...update } as {
    account_id: string;
    charges_enabled: boolean;
    payouts_enabled: boolean;
    details_submitted: boolean;
  };
}

export type JobPaymentContext = {
  job: { id: string; status: string; service: string; season: string; homeowner_id: string };
  price: number;
  company: { id: string; owner_id: string; name: string; province: string; gst_hst_number: string | null };
  companyPro: boolean;
  homeownerMember: boolean;
  accountId: string | null;
  chargesEnabled: boolean;
};

// Loads everything needed to charge for a job, and checks that this user is the job's homeowner
export async function loadJobForPayment(jobId: string, userId: string): Promise<JobPaymentContext | null> {
  const admin = createAdminClient();
  const { data: job } = await admin
    .from("job_requests")
    .select("id, status, service, season, homeowner_id, accepted_response_id")
    .eq("id", jobId)
    .maybeSingle();
  if (!job || job.homeowner_id !== userId || !job.accepted_response_id) return null;

  const { data: response } = await admin
    .from("job_responses")
    .select("price, companies(id, owner_id, name, province, gst_hst_number)")
    .eq("id", job.accepted_response_id)
    .maybeSingle();
  const company = response?.companies as unknown as JobPaymentContext["company"] | null;
  if (!response || !company || response.price == null) return null;

  const { data: payout } = await admin
    .from("payout_accounts")
    .select("account_id, charges_enabled")
    .eq("company_id", company.id)
    .maybeSingle();

  const [companyPro, homeownerMember] = await Promise.all([
    hasPlanFor(company.owner_id, job.season),
    hasPlanFor(job.homeowner_id, job.season),
  ]);

  return {
    job: { id: job.id, status: job.status, service: job.service, season: job.season, homeowner_id: job.homeowner_id },
    price: Number(response.price),
    company,
    companyPro,
    homeownerMember,
    accountId: payout?.account_id ?? null,
    chargesEnabled: Boolean(payout?.charges_enabled),
  };
}

// Saves the payment record (= invoice). Safe to call twice: the job can only have one payment.
export async function recordPayment(input: {
  jobId: string;
  homeownerId: string;
  companyId: string;
  breakdown: ChargeBreakdown;
  paymentIntentId: string;
  tipPaymentIntentId?: string | null;
}) {
  const admin = createAdminClient();
  const { error } = await admin.from("payments").insert({
    job_id: input.jobId,
    homeowner_id: input.homeownerId,
    company_id: input.companyId,
    subtotal_cents: input.breakdown.subtotal,
    tax_cents: input.breakdown.tax,
    tax_label: input.breakdown.taxLabel,
    tip_cents: input.breakdown.tip,
    member_credit_cents: input.breakdown.memberCredit,
    total_cents: input.breakdown.total,
    platform_fee_cents: input.breakdown.platformFee,
    company_payout_cents: input.breakdown.companyPayout,
    stripe_payment_intent_id: input.paymentIntentId,
    tip_payment_intent_id: input.tipPaymentIntentId ?? null,
  });
  if (error && error.code !== "23505") throw new Error(`Could not record payment: ${error.message}`);
}

// Payment breakdown travels in Stripe metadata (set by our server), so the return page can record it
export function breakdownToMetadata(jobId: string, b: ChargeBreakdown): Record<string, string> {
  return {
    job_id: jobId,
    subtotal: String(b.subtotal),
    tax: String(b.tax),
    tax_label: b.taxLabel ?? "",
    tip: String(b.tip),
    member_credit: String(b.memberCredit),
    total: String(b.total),
    platform_fee: String(b.platformFee),
    company_payout: String(b.companyPayout),
  };
}

export function metadataToBreakdown(m: Record<string, string>): ChargeBreakdown {
  return {
    subtotal: Number(m.subtotal),
    tax: Number(m.tax),
    taxLabel: m.tax_label || null,
    tip: Number(m.tip),
    memberCredit: Number(m.member_credit ?? 0),
    total: Number(m.total),
    platformFee: Number(m.platform_fee),
    companyPayout: Number(m.company_payout),
  };
}
