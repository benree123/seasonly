import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

// Development-only check that the payment and database keys work. Never shows the keys themselves.
export async function GET() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ ok: true });

  const result: Record<string, string> = {};
  try {
    const account = await getStripe().accounts.retrieveCurrent();
    result.stripe = `connected (${process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") ? "test mode" : "LIVE mode"}, ${account.country})`;
    try {
      await getStripe().accounts.list({ limit: 1 });
      result.stripeConnect = "enabled";
    } catch (error) {
      result.stripeConnect = `not ready: ${(error as Error).message}`;
    }
  } catch (error) {
    result.stripe = `failed: ${(error as Error).message}`;
  }

  try {
    const { error, status } = await createAdminClient().from("payments").select("id").limit(1);
    result.supabaseSecretKey = error
      ? `failed (HTTP ${status}, code ${error.code ?? "?"}): ${error.message || error.hint || error.details || "no message"}`
      : "connected";
  } catch (error) {
    result.supabaseSecretKey = `failed: ${(error as Error).message}`;
  }

  return NextResponse.json(result);
}
