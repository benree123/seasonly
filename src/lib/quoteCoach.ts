import { chat, FAST_MODEL, parseJson, TEXT_MODEL } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasPlanFor } from "@/lib/subscriptions";
import { forecastFor, snowNext } from "@/lib/weather";
import { roundTo5, winChance, type CoachParams } from "@/lib/quoteMath";
import type { PhotoAssessment } from "@/lib/photoQuote";

// Quote coach: suggests a price for a company and explains why, using
// the upfront estimate, real accepted prices for similar jobs, weather demand and competition.

export type CoachResult = CoachParams & {
  suggested: number;
  low: number;
  high: number;
  reasons: string[];
  tip: string | null;
  chanceAtSuggested: number;
};

export async function coachQuote(jobId: string, companyId: string | null, lang: "en" | "fr" = "en"): Promise<CoachResult | null> {
  const db = createAdminClient();
  const [{ data: job }, { data: company }] = await Promise.all([
    db
      .from("job_requests")
      .select("id, status, season, service, property_size, timing, location, details, estimate_low, estimate_high, ai_assessment")
      .eq("id", jobId)
      .maybeSingle(),
    companyId
      ? db.from("companies").select("id, owner_id, surge_multiplier, verification_status, rating_avg, rating_count").eq("id", companyId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (!job || job.status !== "open" || (companyId && !company)) return null;

  const reasons: string[] = [];
  const mid = job.estimate_low != null && job.estimate_high != null ? (Number(job.estimate_low) + Number(job.estimate_high)) / 2 : null;

  // What similar jobs actually sold for (accepted quotes, last 120 days)
  const since = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString();
  const { data: sold } = await db
    .from("job_responses")
    .select("price, job_requests!job_responses_job_id_fkey!inner(service, property_size)")
    .eq("status", "accepted")
    .gte("created_at", since)
    .eq("job_requests.service", job.service)
    .eq("job_requests.property_size", job.property_size)
    .limit(200);
  const prices = (sold ?? []).map((r) => Number(r.price)).filter((n) => Number.isFinite(n) && n > 0);
  const marketAvg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null;

  let reference = mid ?? marketAvg ?? 60;
  if (mid != null) reasons.push(`Upfront estimate for this job: $${job.estimate_low}–$${job.estimate_high}.`);
  if (marketAvg != null && prices.length >= 3) {
    reference = mid != null ? (mid + marketAvg) / 2 : marketAvg;
    reasons.push(`Similar jobs on Seasonly sold for about $${Math.round(marketAvg)} (${prices.length} recent jobs).`);
  }

  // Weather: big snow = high demand, crews are scarce
  let stormFactor = 1;
  if (job.season === "winter") {
    const forecast = await forecastFor(job.location).catch(() => null);
    const snow24 = forecast ? snowNext(forecast, 24) : 0;
    if (snow24 >= 15) {
      stormFactor = 1.15;
      reasons.push(`Major snow coming (${snow24} cm in 24 h): demand is high, so a higher price is likely to be accepted.`);
    } else if (snow24 >= 5) {
      stormFactor = 1.05;
      reasons.push(`${snow24} cm of snow forecast: demand will be up.`);
    }
  }

  // Competition and trust
  const { count: competitors } = await db
    .from("job_responses")
    .select("id", { count: "exact", head: true })
    .eq("job_id", job.id)
    .eq("status", "pending")
    .neq("company_id", companyId ?? "00000000-0000-0000-0000-000000000000");
  const others = competitors ?? 0;
  if (others > 0) reasons.push(`${others} other ${others === 1 ? "company has" : "companies have"} already quoted: price competitively.`);
  else reasons.push("You'd be the first to quote: fast quotes win more often.");

  let bonus = 0;
  if (company?.verification_status === "verified") bonus += 6;
  if (company && Number(company.rating_count) >= 3 && Number(company.rating_avg) >= 4.5) bonus += 6;
  if (company && (await hasPlanFor(company.owner_id, job.season))) bonus += 3;
  if (bonus > 0) reasons.push("Your Verified badge, ratings or Pro plan make homeowners more likely to pick you.");

  const surge = Math.min(Number(company?.surge_multiplier) || 1, 1.25);
  const suggested = roundTo5(reference * stormFactor * (stormFactor > 1 ? surge : 1));
  const params: CoachParams = { reference: reference * stormFactor, bonus, competitors: others };

  // One practical tip written by AI from the homeowner's notes (optional: skipped if AI is busy)
  let tip: string | null = null;
  const notes = (job.ai_assessment as PhotoAssessment | null)?.observations?.join("; ") ?? "";
  const tipPrompt = `A snow removal / landscaping company is writing a quote for: ${job.service}, ${job.timing}. Homeowner wrote: "${String(job.details).slice(0, 400)}". ${notes ? `Photo notes: ${notes}.` : ""}
Give ONE short, practical tip (max 25 words) on what to mention in the quote message to win this job (e.g. start time, extras). ${lang === "fr" ? "Write in Canadian French." : "Write in English."} Reply as JSON: {"tip": "..."}`;
  for (const model of [FAST_MODEL, TEXT_MODEL]) {
    try {
      const raw = parseJson<{ tip?: string }>(
        await chat({ model, maxTokens: 300, temperature: 0.3, messages: [{ role: "user", content: tipPrompt }] })
      );
      if (raw?.tip) {
        tip = String(raw.tip).slice(0, 220);
        break;
      }
    } catch {
      // try the next model; the tip is optional
    }
  }

  return {
    ...params,
    suggested,
    low: roundTo5(suggested * 0.9),
    high: roundTo5(suggested * 1.1),
    reasons,
    tip,
    chanceAtSuggested: winChance(suggested, params),
  };
}
