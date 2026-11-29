import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import { loadJobForPayment, metadataToBreakdown, recordPayment } from "@/lib/payments";

// Stripe sends the homeowner here after paying on Stripe's page. We confirm the payment with Stripe,
// record it, and approve the job.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const sessionId = searchParams.get("session_id");
  const user = await getCurrentUser();
  if (!user || !sessionId) return NextResponse.redirect(`${origin}/login`);

  const session = await getStripe().checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
  const jobId = session.metadata?.job_id;
  const intent = session.payment_intent as Stripe.PaymentIntent | null;
  if (!jobId || session.payment_status !== "paid" || !intent) {
    return NextResponse.redirect(`${origin}/dashboard`);
  }

  const ctx = await loadJobForPayment(jobId, user.id);
  if (!ctx) return NextResponse.redirect(`${origin}/dashboard`);

  const breakdown = metadataToBreakdown(session.metadata as Record<string, string>);
  if (breakdown.total !== session.amount_total) return NextResponse.redirect(`${origin}/jobs/${jobId}?paid=check`);

  await recordPayment({
    jobId,
    homeownerId: user.id,
    companyId: ctx.company.id,
    breakdown,
    paymentIntentId: intent.id,
  });
  const supabase = await createClient();
  await supabase.rpc("confirm_job", { p_job_id: jobId });

  return NextResponse.redirect(`${origin}/jobs/${jobId}?paid=1`);
}
