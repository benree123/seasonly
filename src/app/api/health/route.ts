import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { forecastFor, freezeThaw, grassClock, snowNext } from "@/lib/weather";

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

  const weather = await forecastFor("Toronto");
  result.weather = weather
    ? `ok: ${weather.place.label}, ${weather.now.temperature}°C, ${snowNext(weather, 24)} cm snow next 24 h, freeze-thaw ${
        freezeThaw(weather).risk ? "yes" : "no"
      }, grass ${grassClock(weather).level}`
    : "failed";

  // AI (Groq): lists available models, never shows the key
  if (process.env.GROQ_API_KEY) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        cache: "no-store",
      });
      const body = (await res.json()) as { data?: { id: string }[]; error?: { message?: string } };
      const ids = (body.data ?? []).map((m) => m.id);
      result.groq = res.ok
        ? `connected: ${ids.join(", ")}`
        : `failed (HTTP ${res.status}): ${body.error?.message ?? "unknown error"}`;
    } catch (error) {
      result.groq = `failed: ${(error as Error).message}`;
    }
  } else {
    result.groq = "missing GROQ_API_KEY";
  }

  // AI vision check: can the photo model see an image?
  if (process.env.GROQ_API_KEY) {
    try {
      const { chat, VISION_MODEL } = await import("@/lib/ai");
      const answer = await chat({
        model: VISION_MODEL,
        maxTokens: 300,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "In one short sentence: what is in this photo? Mention snow if you see it." },
              { type: "image_url", image_url: { url: "https://images.unsplash.com/photo-1583381707695-676570b40d38?w=800&q=70" } },
            ],
          },
        ],
      });
      result.aiVision = `ok (${VISION_MODEL}): ${answer.slice(0, 200)}`;
    } catch (error) {
      result.aiVision = `failed: ${(error as Error).message}`;
    }
  }

  return NextResponse.json(result);
}
