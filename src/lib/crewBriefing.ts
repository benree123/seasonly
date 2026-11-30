import { chat, parseJson, TEXT_MODEL, FAST_MODEL } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase/admin";
import { describe, forecastFor, freezeThaw, snowNext } from "@/lib/weather";
import type { PhotoAssessment } from "@/lib/photoQuote";

// Crew briefing: a short, practical checklist for the crew before they head out.

export type Briefing = {
  summary: string;
  checklist: string[];
  bring: string[];
  safety: string[];
  weather: string | null;
};

export async function buildBriefing(jobId: string, lang: "en" | "fr" = "en"): Promise<Briefing | null> {
  const db = createAdminClient();
  const { data: job } = await db
    .from("job_requests")
    .select("id, season, service, property_size, timing, location, details, snow_depth_cm, ai_assessment")
    .eq("id", jobId)
    .maybeSingle();
  if (!job) return null;

  // Live weather at the property
  let weather: string | null = null;
  let weatherFacts = "unknown";
  const forecast = await forecastFor(job.location).catch(() => null);
  if (forecast) {
    const ice = freezeThaw(forecast);
    const snow = snowNext(forecast, 12);
    weather = `${describe(forecast.now.code).emoji} ${Math.round(forecast.now.temperature)}°C${snow >= 1 ? ` · ${snow} cm in the next 12 h` : ""}${ice.risk ? " · freeze-thaw ice risk" : ""}`;
    weatherFacts = `now ${forecast.now.temperature}°C (feels ${forecast.now.feelsLike}°C), ${describe(forecast.now.code).text}, ${forecast.now.snowDepthCm} cm snow on ground, ${snow} cm more in 12 h, wind ${forecast.now.windKmh} km/h, freeze-thaw risk: ${ice.risk ? "yes" : "no"}`;
  }
  const ai = job.ai_assessment as PhotoAssessment | null;

  const prompt = `Write a crew briefing for a ${job.season === "winter" ? "snow removal" : "landscaping"} job.
Service: ${job.service}. Property size: ${job.property_size}. Timing: ${job.timing}. Area: ${job.location}.
${job.snow_depth_cm ? `Reported snow depth: about ${job.snow_depth_cm} cm.` : ""}
Homeowner's notes: "${String(job.details).slice(0, 600)}"
${ai?.relevant ? `AI photo notes: ${[ai.area, ...ai.observations].filter(Boolean).join("; ")}.` : ""}
Weather: ${weatherFacts}.

Only use the facts above; never invent gate codes, names or details. ${lang === "fr" ? "Write everything in Canadian French." : "Write in English."}
Reply with ONLY JSON:
{
  "summary": "one sentence: what the job is",
  "checklist": ["3 to 6 short steps specific to THIS property, in order"],
  "bring": ["2 to 5 tools or materials to bring"],
  "safety": ["1 to 3 short safety reminders based on the weather and property"]
}`;

  const ask = async (model: string) => parseJson<Partial<Briefing>>(await chat({ model, maxTokens: 600, temperature: 0.2, messages: [{ role: "user", content: prompt }] }));
  const raw = (await ask(FAST_MODEL).catch(() => null)) ?? (await ask(TEXT_MODEL));
  if (!raw) return null;
  const list = (v: unknown, n: number) =>
    (Array.isArray(v) ? v : []).map((x) => String(x).replace(/\s+/g, " ").trim().slice(0, 140)).filter(Boolean).slice(0, n);
  const briefing: Briefing = {
    summary: String(raw.summary ?? "").trim().slice(0, 200),
    checklist: list(raw.checklist, 6),
    bring: list(raw.bring, 5),
    safety: list(raw.safety, 3),
    weather,
  };
  await db.from("job_briefings").upsert({ job_id: jobId, briefing, created_at: new Date().toISOString() }, { onConflict: "job_id" });
  return briefing;
}
