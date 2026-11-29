import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStripe } from "@/lib/stripe";
import { getOrCreateCustomer } from "@/lib/payments";
import { syncSubscription } from "@/lib/subscriptions";

// Stripe sends the user here after subscribing. We check the checkout belongs to them, then save the plan.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const sessionId = searchParams.get("session_id");
  const user = await getCurrentUser();
  if (!user || !sessionId) return NextResponse.redirect(`${origin}/login`);

  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const customer = await getOrCreateCustomer(user);
  if (session.customer !== customer || session.mode !== "subscription") {
    return NextResponse.redirect(`${origin}/plans`);
  }

  await syncSubscription(user.id);
  return NextResponse.redirect(`${origin}/plans?subscribed=1`);
}
