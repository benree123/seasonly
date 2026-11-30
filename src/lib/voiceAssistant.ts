import { chat, FAST_MODEL, parseJson, TEXT_MODEL } from "@/lib/ai";
import { estimatePrice, formatPrice } from "@/lib/pricing";
import { PROPERTY_SIZE_LABELS, PROPERTY_SIZES, SERVICES, SNOW_DEPTHS, TIMINGS, type PropertySize, type Season } from "@/lib/constants";
import { PLAN_PRICES } from "@/lib/plans";

// Voice booking brain: a short conversation that builds a booking request step by step.
// Each turn: (1) read the whole conversation and update the draft, (2) price it with Seasonly's own rules,
// (3) write a natural spoken reply that answers questions and asks for one missing detail at a time.

export type Turn = { role: "user" | "assistant"; content: string };

export type BookingDraft = {
  season: Season;
  service: string;
  propertySize: PropertySize;
  timing: string;
  location: string;
  snowDepthCm: number | null;
  notes: string;
};

export type AssistantReply = {
  reply: string;
  draft: BookingDraft | null; // null until we know what service they want
  estimate: { low: number; high: number } | null;
  missing: ("location" | "size" | "timing")[];
  ready: boolean; // they confirmed and everything needed is known
};

type Extracted = {
  wantsService?: boolean;
  season?: string;
  service?: string | null;
  propertySize?: string | null;
  timing?: string | null;
  location?: string | null;
  snowDepthCm?: number | null;
  notes?: string;
  confirmed?: boolean;
};

const FACTS = `Facts about Seasonly (only use these; never invent other facts):
- Seasonly matches Canadian homeowners with vetted, insured local snow removal and landscaping companies.
- Winter services: ${SERVICES.winter.join(", ")}. Summer services: ${SERVICES.summer.join(", ")}.
- Upfront price range is shown before booking. When you book, the price is reserved on your card and only charged after the crew uploads before-and-after photos and you approve the job. Tips are optional and go 100% to the crew.
- Free cancellation until the crew is on the way. If something isn't right, report a problem and the company re-does the job or refunds you (the Seasonly Guarantee).
- Companies upload proof of insurance and a business licence, which our team reviews.
- Live tracking of the crew, plus an AI photo check of the finished work.
- Booking needs a free account and a monthly plan: Summer $${PLAN_PRICES.summer / 100}, Winter $${PLAN_PRICES.winter / 100}, or Both seasons $${PLAN_PRICES.both / 100} per month. Members get 5% off every job.
- Storm Autopilot can book snow clearing automatically when a snowfall you choose is forecast.`;

const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function converse(history: Turn[], lang: "en" | "fr" = "en"): Promise<AssistantReply> {
  const transcript = history.map((t) => `${t.role === "user" ? "Customer" : "Seasonly"}: ${t.content}`).join("\n");

  // 1) Understand the whole conversation so far
  const extractionPrompt = `Read this conversation between a customer and Seasonly's booking assistant.
${transcript}

Using everything the CUSTOMER said (later messages override earlier ones), reply with ONLY JSON:
{
  "wantsService": true if they want snow removal, salting, roof snow, mowing, hedges, yard cleanup or landscaping,
  "season": "winter" or "summer",
  "service": exactly one of ${JSON.stringify([...SERVICES.winter, ...SERVICES.summer])} or null if not clear yet,
  "propertySize": "small" (1-car driveway / small yard), "medium" (2-car / typical yard), "large" (3-4 cars / big yard), "xlarge" (very long / acreage), or null if never mentioned,
  "timing": exactly one of ${JSON.stringify(TIMINGS)} or null if never mentioned (e.g. "Saturday" or "next week" = "This week" or "Flexible"),
  "location": the city or area, or null,
  "snowDepthCm": number if they gave a snow amount, else null,
  "notes": "short crew notes from details they gave (steps, walkway, gate, slope...), or empty",
  "confirmed": true only if their LAST message agrees to go ahead (yes, book it, sounds good, send it)
}`;
  const extract = async (model: string) =>
    parseJson<Extracted>(
      await chat({ model, maxTokens: 500, temperature: 0, messages: [{ role: "user", content: extractionPrompt }] })
    );
  // Fast model first; if its answer can't be read, ask the bigger model
  const extracted: Extracted = (await extract(FAST_MODEL).catch(() => null)) ?? (await extract(TEXT_MODEL)) ?? {};

  // 2) Keep only real Seasonly values, then price it with our own rules
  let draft: BookingDraft | null = null;
  let estimate: AssistantReply["estimate"] = null;
  const missing: AssistantReply["missing"] = [];
  const allServices = [...SERVICES.winter, ...SERVICES.summer];
  if (extracted.wantsService !== false && extracted.service && allServices.includes(extracted.service)) {
    const season: Season = SERVICES.summer.includes(extracted.service) ? "summer" : "winter";
    const size = PROPERTY_SIZES.includes(extracted.propertySize as PropertySize) ? (extracted.propertySize as PropertySize) : null;
    const timing = TIMINGS.includes(String(extracted.timing)) ? String(extracted.timing) : null;
    const location = clean(extracted.location, 80);
    const depth = Number(extracted.snowDepthCm);
    const snowDepthCm =
      season === "winter" && Number.isFinite(depth) && depth > 0
        ? SNOW_DEPTHS.reduce((best, d) => (Math.abs(d.value - depth) < Math.abs(best.value - depth) ? d : best)).value
        : null;
    if (!location) missing.push("location");
    if (!size) missing.push("size");
    if (!timing) missing.push("timing");
    draft = {
      season,
      service: extracted.service,
      propertySize: size ?? "medium",
      timing: timing ?? "Flexible",
      location,
      snowDepthCm,
      notes: clean(extracted.notes, 300),
    };
    const e = estimatePrice({
      season,
      service: draft.service,
      propertySize: draft.propertySize,
      frequency: "one-time",
      timing: draft.timing,
      snowDepthCm: snowDepthCm ?? (season === "winter" ? SNOW_DEPTHS[1].value : null),
    });
    estimate = e ? { low: e.low, high: e.high } : null;
  }
  const ready = Boolean(draft && extracted.confirmed && missing.length === 0);

  // 3) Write the spoken reply
  const state = draft
    ? `Current request: ${draft.service}, ${missing.includes("size") ? "size not given yet (priced as medium for now)" : PROPERTY_SIZE_LABELS[draft.season][draft.propertySize].label.toLowerCase() + " property"}, ${
        missing.includes("timing") ? "timing not given yet" : draft.timing.toLowerCase()
      }, ${draft.location ? `in ${draft.location}` : "city not given yet"}${draft.notes ? `, notes: ${draft.notes}` : ""}.
Upfront price: ${estimate ? `${formatPrice(estimate.low)} to ${formatPrice(estimate.high)}` : "not available"}.
Still missing: ${missing.length ? missing.join(", ") : "nothing"}.
Customer confirmed: ${ready ? "yes, everything is ready" : extracted.confirmed ? "they said yes but details are missing" : "not yet"}.`
    : "No service chosen yet.";

  const reply = clean(
    await chat({
      maxTokens: 300,
      temperature: 0.5,
      messages: [
        {
          role: "system",
          content: `You are Seasonly's friendly voice booking assistant for Canadian homeowners. Your words are read aloud.
${FACTS}

Rules:
- Speak naturally in 1 to 3 short sentences. No lists, no markdown, no emojis.
- If the customer asked a question, answer it first using only the facts above.
- If details are missing, ask for exactly ONE missing detail (city first, then size, then timing).
- Mention the upfront price range when there is a request, using ONLY the price given below. Never make up prices.
- If they confirmed and nothing is missing, thank them and say: tap "Sign up to book this" below to create your account, choose a plan and send it to local crews.
- If they want to change something, confirm the change.
- If they talk about something unrelated, gently steer back to snow removal or yard care.
- ${lang === "fr" ? "Reply in natural Canadian French (Québec), using \"vous\". Say prices like \"55 $ à 70 $\". Refer to the button as « S'inscrire pour réserver »." : "Reply in English."}

${state}`,
        },
        ...history.slice(-10).map((t) => ({ role: t.role, content: t.content })),
      ],
    }),
    500
  );

  return {
    reply: reply || (lang === "fr" ? "Désolé, pouvez-vous répéter?" : "Sorry, could you say that again?"),
    draft,
    estimate,
    missing,
    ready,
  };
}
