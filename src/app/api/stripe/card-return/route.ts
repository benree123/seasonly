import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";

// Stripe sends the homeowner here after they save a card. We double-check the session with Stripe,
// make the card their default and remember it.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const nextParam = searchParams.get("next") ?? "/dashboard";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard";
  const sessionId = searchParams.get("session_id");

  const user = await getCurrentUser();
  if (!user || !sessionId) return NextResponse.redirect(`${origin}/login`);

  const stripe = getStripe();
  const admin = createAdminClient();
  const { data: row } = await admin.from("stripe_customers").select("customer_id").eq("user_id", user.id).maybeSingle();

  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["setup_intent.payment_method"] });
  const setupIntent = session.setup_intent as Stripe.SetupIntent | null;
  const paymentMethod = setupIntent?.payment_method as Stripe.PaymentMethod | null;

  // The session must belong to this user's own Stripe customer
  if (!row || session.customer !== row.customer_id || setupIntent?.status !== "succeeded" || !paymentMethod) {
    return NextResponse.redirect(`${origin}${next}${next.includes("?") ? "&" : "?"}card=failed`);
  }

  await stripe.customers.update(row.customer_id, {
    invoice_settings: { default_payment_method: paymentMethod.id },
  });
  await admin
    .from("stripe_customers")
    .update({
      has_payment_method: true,
      card_brand: paymentMethod.card?.brand ?? null,
      card_last4: paymentMethod.card?.last4 ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);

  return NextResponse.redirect(`${origin}${next}${next.includes("?") ? "&" : "?"}card=saved`);
}
