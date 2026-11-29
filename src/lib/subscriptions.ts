import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { lookupKey, PLAN_IDS, PLAN_INFO, PLAN_PRICES, BRAND, planCovers, type Audience, type PlanId } from "@/lib/plans";

// Server-only helpers for monthly plans. Stripe is the source of truth;
// we keep a copy in the `subscriptions` table so pages can check plans quickly.

export type SubscriptionRow = {
  user_id: string;
  audience: Audience;
  plan: PlanId;
  status: string;
  stripe_subscription_id: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

const LIVE_STATUSES = ["active", "trialing"];
export const isLive = (row: SubscriptionRow | null) =>
  Boolean(
    row &&
      LIVE_STATUSES.includes(row.status) &&
      (!row.current_period_end || new Date(row.current_period_end).getTime() > Date.now())
  );

// Finds the Stripe price for a plan, creating the product and price the first time
export async function getPlanPriceId(audience: Audience, plan: PlanId): Promise<string> {
  const stripe = getStripe();
  const key = lookupKey(audience, plan);
  const existing = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  const found = existing.data[0];
  if (found && found.unit_amount === PLAN_PRICES[plan]) return found.id;

  const product = await stripe.products.create({
    name: `${BRAND[audience]}: ${PLAN_INFO[plan].name}`,
    metadata: { audience, plan },
  });
  // transfer_lookup_key moves the key to the new price if you changed the amount in plans.ts
  const price = await stripe.prices.create({
    product: product.id,
    currency: "cad",
    unit_amount: PLAN_PRICES[plan],
    recurring: { interval: "month" },
    lookup_key: key,
    transfer_lookup_key: true,
    metadata: { audience, plan },
  });
  return price.id;
}

function planFromSubscription(sub: Stripe.Subscription): { audience: Audience; plan: PlanId } | null {
  const meta = { ...(sub.items.data[0]?.price.metadata ?? {}), ...sub.metadata };
  const audience = meta.audience === "company" ? "company" : meta.audience === "homeowner" ? "homeowner" : null;
  const plan = PLAN_IDS.find((p) => p === meta.plan) ?? null;
  return audience && plan ? { audience, plan } : null;
}

// Copies the user's latest Stripe subscription into our table (or removes it if there is none)
export async function syncSubscription(userId: string): Promise<SubscriptionRow | null> {
  const admin = createAdminClient();
  const { data: customer } = await admin.from("stripe_customers").select("customer_id").eq("user_id", userId).maybeSingle();
  if (!customer) return null;

  const list = await getStripe().subscriptions.list({ customer: customer.customer_id, status: "all", limit: 10 });
  const ours = list.data.filter((s) => planFromSubscription(s));
  const sub =
    ours.find((s) => !["canceled", "incomplete_expired", "incomplete"].includes(s.status)) ?? ours[0] ?? null;

  if (!sub) {
    await admin.from("subscriptions").delete().eq("user_id", userId);
    return null;
  }

  const { audience, plan } = planFromSubscription(sub)!;
  const periodEnd = sub.items.data[0]?.current_period_end;
  const row: SubscriptionRow = {
    user_id: userId,
    audience,
    plan,
    status: sub.status,
    stripe_subscription_id: sub.id,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end || Boolean(sub.cancel_at),
  };
  const { error } = await admin
    .from("subscriptions")
    .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) console.error("Saving subscription failed:", error.message);
  return row;
}

// Reads the saved plan; refreshes from Stripe when the billing period has rolled over
export async function getSubscription(userId: string): Promise<SubscriptionRow | null> {
  const admin = createAdminClient();
  const { data } = await admin.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
  const row = data as SubscriptionRow | null;
  if (row && LIVE_STATUSES.includes(row.status) && !isLive(row)) return syncSubscription(userId);
  return row;
}

export async function hasPlanFor(userId: string, season: string): Promise<boolean> {
  const row = await getSubscription(userId);
  return isLive(row) && planCovers(row!.plan, season);
}
