import { createAdminClient } from "@/lib/supabase/admin";
import { estimatePrice } from "@/lib/pricing";
import { SNOW_DEPTHS, type PropertySize } from "@/lib/constants";
import { hasPlanFor } from "@/lib/subscriptions";
import {
  describe,
  forecastFor,
  freezeThaw,
  getForecast,
  precipPast,
  snowNext,
  snowPast,
} from "@/lib/weather";

// Server-only background work: Storm Autopilot, freeze-thaw salting and Slip-and-Fall Shield records.
// The sweep runs at most every 20 minutes, kicked off by dashboard visits (and later by a scheduled job).

export type AutopilotRule = {
  id: string;
  homeowner_id: string;
  location: string;
  place_label: string | null;
  lat: number;
  lng: number;
  service: string;
  property_size: PropertySize;
  threshold_cm: number;
  salt_on_freeze: boolean;
  active: boolean;
  last_storm_job_at: string | null;
  last_salt_job_at: string | null;
};

const SWEEP_EVERY_MS = 20 * 60 * 1000;
const STORM_COOLDOWN_MS = 18 * 60 * 60 * 1000; // at most one storm job per storm
const SALT_COOLDOWN_MS = 20 * 60 * 60 * 1000;
const SALT_SERVICE = "Salting & de-icing";

const hoursSince = (iso: string | null) => (iso ? Date.now() - new Date(iso).getTime() : Infinity);
const nearestDepth = (cm: number) =>
  SNOW_DEPTHS.reduce((best, d) => (Math.abs(d.value - cm) < Math.abs(best.value - cm) ? d : best)).value;

export type SweepResult = { ran: boolean; checked: number; stormJobs: number; saltJobs: number };

export async function runWeatherSweep(options: { force?: boolean; onlyHomeownerId?: string } = {}): Promise<SweepResult> {
  const admin = createAdminClient();
  const result: SweepResult = { ran: false, checked: 0, stormJobs: 0, saltJobs: 0 };

  if (!options.force) {
    const { data: state } = await admin.from("app_state").select("updated_at").eq("key", "weather_sweep").maybeSingle();
    if (state && Date.now() - new Date(state.updated_at).getTime() < SWEEP_EVERY_MS) return result;
    await admin.from("app_state").upsert({ key: "weather_sweep", updated_at: new Date().toISOString() });
  }
  result.ran = true;

  let query = admin.from("autopilot_rules").select("*").eq("active", true);
  if (options.onlyHomeownerId) query = query.eq("homeowner_id", options.onlyHomeownerId);
  const { data: rules } = await query;

  for (const rule of (rules ?? []) as AutopilotRule[]) {
    result.checked++;
    try {
      if (!(await hasPlanFor(rule.homeowner_id, "winter"))) continue;
      const forecast = await getForecast({ lat: rule.lat, lng: rule.lng, label: rule.place_label ?? rule.location });
      if (!forecast) continue;

      const snow24 = snowNext(forecast, 24);
      if (snow24 >= rule.threshold_cm && hoursSince(rule.last_storm_job_at) > STORM_COOLDOWN_MS) {
        const created = await createAutoJob(rule, {
          trigger: "autopilot",
          service: rule.service,
          snowCm: snow24,
          details: `Storm Autopilot: ${snow24} cm of snow forecast in the next 24 hours (your trigger is ${rule.threshold_cm} cm). Please clear as soon as the snow stops.`,
        });
        if (created) {
          result.stormJobs++;
          await admin.from("autopilot_rules").update({ last_storm_job_at: new Date().toISOString() }).eq("id", rule.id);
        }
      }

      const ice = freezeThaw(forecast);
      if (rule.salt_on_freeze && ice.risk && hoursSince(rule.last_salt_job_at) > SALT_COOLDOWN_MS) {
        const when = ice.refreezeAt
          ? new Date(ice.refreezeAt).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })
          : "tonight";
        const created = await createAutoJob(rule, {
          trigger: "freeze_thaw",
          service: SALT_SERVICE,
          snowCm: null,
          details: `Freeze-thaw alert: melting now, refreezing around ${when}. Please salt the driveway, walkway and steps before it turns to ice.`,
        });
        if (created) {
          result.saltJobs++;
          await admin.from("autopilot_rules").update({ last_salt_job_at: new Date().toISOString() }).eq("id", rule.id);
        }
      }
    } catch (error) {
      console.error("Autopilot rule failed:", rule.id, (error as Error).message);
    }
  }
  return result;
}

async function createAutoJob(
  rule: AutopilotRule,
  job: { trigger: "autopilot" | "freeze_thaw"; service: string; snowCm: number | null; details: string }
): Promise<string | null> {
  const admin = createAdminClient();

  // Don't stack jobs: skip if this homeowner already has an open or active job for the same service
  const { data: existing } = await admin
    .from("job_requests")
    .select("id")
    .eq("homeowner_id", rule.homeowner_id)
    .eq("service", job.service)
    .in("status", ["open", "matched", "en_route", "on_site"])
    .limit(1);
  if (existing?.length) return null;

  const [{ data: profile }, { data: authUser }] = await Promise.all([
    admin.from("profiles").select("full_name").eq("id", rule.homeowner_id).maybeSingle(),
    admin.auth.admin.getUserById(rule.homeowner_id),
  ]);

  const snowDepthCm = job.snowCm != null ? nearestDepth(job.snowCm) : null;
  const estimate = estimatePrice({
    season: "winter",
    service: job.service,
    propertySize: rule.property_size,
    frequency: "one-time",
    timing: "As soon as possible",
    snowDepthCm,
  });

  const id = crypto.randomUUID();
  const { error } = await admin.from("job_requests").insert({
    id,
    homeowner_id: rule.homeowner_id,
    season: "winter",
    service: job.service,
    timing: "As soon as possible",
    location: rule.location,
    details: job.details,
    contact_name: profile?.full_name || "Seasonly customer",
    contact_email: authUser?.user?.email ?? null,
    property_size: rule.property_size,
    frequency: "one-time",
    snow_depth_cm: snowDepthCm,
    estimate_low: estimate?.low ?? null,
    estimate_high: estimate?.high ?? null,
    auto_trigger: job.trigger,
  });
  if (error) {
    console.error("Autopilot job failed:", error.message);
    return null;
  }

  await admin.from("notifications").insert({
    user_id: rule.homeowner_id,
    title: job.trigger === "autopilot" ? "❄️ Storm Autopilot requested snow clearing" : "🧊 Ice alert: salting requested",
    body: job.details,
    link: `/jobs/${id}`,
  });
  await logJobWeather(id, "requested");
  return id;
}

// Slip-and-Fall Shield: saves the weather at this moment for a winter job (once per stage)
export async function logJobWeather(jobId: string, stage: "requested" | "en_route" | "on_site" | "completed") {
  try {
    const admin = createAdminClient();
    const { data: job } = await admin.from("job_requests").select("season, location").eq("id", jobId).maybeSingle();
    if (!job || job.season !== "winter") return;

    const forecast = await forecastFor(job.location);
    if (!forecast) return;
    const current = forecast.hours[forecast.nowIndex];
    await admin.from("job_weather_log").upsert(
      {
        job_id: jobId,
        stage,
        place_label: forecast.place.label,
        temperature_c: forecast.now.temperature,
        feels_like_c: forecast.now.feelsLike,
        snowfall_cm_24h: snowPast(forecast, 24),
        snow_depth_cm: forecast.now.snowDepthCm,
        precipitation_mm_24h: precipPast(forecast, 24),
        wind_kmh: forecast.now.windKmh,
        conditions: `${describe(forecast.now.code).text}${current && current.temp <= 0 ? ", below freezing" : ""}`,
      },
      { onConflict: "job_id,stage", ignoreDuplicates: true }
    );
  } catch (error) {
    console.error("Shield weather log failed:", (error as Error).message);
  }
}
