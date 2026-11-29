"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getStripe, SITE_URL } from "@/lib/stripe";
import { getOrCreateCustomer } from "@/lib/payments";
import { PLAN_IDS, type PlanId } from "@/lib/plans";
import { getPlanPriceId, getSubscription, isLive, syncSubscription } from "@/lib/subscriptions";

function done() {
  revalidatePath("/plans");
  revalidatePath("/dashboard");
  redirect("/plans?updated=1");
}

// Subscribe to a plan, or switch to it if the user already has one
export async function choosePlan(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/signup");
  const plan = PLAN_IDS.find((p) => p === formData.get("plan")) as PlanId | undefined;
  if (!plan) redirect("/plans");

  const audience = user.role;
  const stripe = getStripe();
  const priceId = await getPlanPriceId(audience, plan);
  const current = await syncSubscription(user.id);

  // Already subscribed: switch plans (Stripe charges or credits the difference on the next bill)
  if (current && isLive(current)) {
    if (current.plan !== plan || current.cancel_at_period_end) {
      const sub = await stripe.subscriptions.retrieve(current.stripe_subscription_id);
      await stripe.subscriptions.update(sub.id, {
        items: [{ id: sub.items.data[0].id, price: priceId }],
        metadata: { user_id: user.id, audience, plan },
        proration_behavior: "create_prorations",
        cancel_at_period_end: false,
      });
      await syncSubscription(user.id);
    }
    done();
  }

  // New subscriber: Stripe's secure checkout page collects the card
  const customer = await getOrCreateCustomer(user);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: priceId, quantity: 1 }],
    subscription_data: { metadata: { user_id: user.id, audience, plan } },
    success_url: `${SITE_URL}/api/stripe/subscription-return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE_URL}/plans`,
  });
  redirect(session.url!);
}

// Cancel at the end of the month already paid for (they keep the perks until then)
export async function cancelPlan() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const current = await getSubscription(user.id);
  if (current && isLive(current)) {
    await getStripe().subscriptions.update(current.stripe_subscription_id, { cancel_at_period_end: true });
    await syncSubscription(user.id);
  }
  done();
}

// Undo a cancellation before the period ends
export async function resumePlan() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const current = await getSubscription(user.id);
  if (current && isLive(current)) {
    await getStripe().subscriptions.update(current.stripe_subscription_id, { cancel_at_period_end: false });
    await syncSubscription(user.id);
  }
  done();
}
