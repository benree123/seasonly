import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSubscription, isLive } from "@/lib/subscriptions";
import { planCovers } from "@/lib/plans";
import { describe, forecastFor, freezeThaw, getForecast, grassClock, isWinterMonth, snowNext } from "@/lib/weather";
import AutopilotForm from "./AutopilotForm";
import WeatherStrip from "./WeatherStrip";

const card = "rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100";
const GROWTH = {
  dormant: { label: "Dormant", color: "bg-slate-100 text-slate-600", bar: "w-1/12 bg-slate-300" },
  slow: { label: "Slow growth", color: "bg-lime-50 text-lime-700", bar: "w-1/3 bg-lime-400" },
  steady: { label: "Steady growth", color: "bg-green-50 text-green-700", bar: "w-2/3 bg-green-500" },
  fast: { label: "Fast growth", color: "bg-emerald-100 text-emerald-800", bar: "w-full bg-emerald-600" },
};

// Weather, Storm Autopilot and Grass Clock for homeowners
export default async function HomeownerWeather({ userId }: { userId: string }) {
  const supabase = await createClient();
  const [{ data: rule }, { data: lastJob }, sub] = await Promise.all([
    supabase.from("autopilot_rules").select("*").maybeSingle(),
    supabase.from("job_requests").select("location").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    getSubscription(userId),
  ]);
  const plan = isLive(sub) ? sub!.plan : null;
  const hasWinter = planCovers(plan, "winter");
  const hasSummer = planCovers(plan, "summer");

  const placeText = rule?.location ?? lastJob?.location ?? "";
  const forecast = rule
    ? await getForecast({ lat: rule.lat, lng: rule.lng, label: rule.place_label ?? rule.location })
    : placeText
      ? await forecastFor(placeText)
      : null;

  const snow24 = forecast ? snowNext(forecast, 24) : 0;
  const ice = forecast ? freezeThaw(forecast) : { risk: false, refreezeAt: null };
  const grass = forecast ? grassClock(forecast) : null;
  const willTrigger = Boolean(rule?.active && snow24 >= (rule?.threshold_cm ?? Infinity));

  const winterCard = (
    <section key="autopilot" className={card}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">Storm Autopilot</p>
          <h3 className="mt-1 text-lg font-bold">Never book in a snowstorm again</h3>
        </div>
        {rule && (
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${rule.active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}>
            {rule.active ? "● On" : "Paused"}
          </span>
        )}
      </div>

      {!hasWinter ? (
        <div className="mt-3">
          <p className="text-sm text-slate-600">
            Autopilot watches the forecast and requests snow clearing for you before the storm hits. It&apos;s included with
            the Winter and Both plans.
          </p>
          <Link href="/plans" className="mt-3 inline-block text-sm font-semibold text-sky-600 hover:text-sky-500">
            See plans →
          </Link>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {rule ? (
            <div className="rounded-2xl bg-slate-50 p-4 text-sm">
              <p>
                <span className="font-semibold">{rule.service}</span> in {rule.place_label ?? rule.location} when{" "}
                <span className="font-semibold">{rule.threshold_cm} cm+</span> is forecast
                {rule.salt_on_freeze ? ", plus salting before freeze-thaw ice" : ""}.
              </p>
              {forecast && rule.active && (
                <p className={`mt-2 font-medium ${willTrigger ? "text-sky-700" : "text-slate-500"}`}>
                  Next 24 h: {snow24} cm forecast.{" "}
                  {willTrigger ? "Autopilot will request clearing." : `Below your ${rule.threshold_cm} cm trigger.`}
                </p>
              )}
              {ice.risk && rule.salt_on_freeze && rule.active && (
                <p className="mt-1 font-medium text-amber-700">🧊 Freeze-thaw expected: Autopilot will request salting.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              Set a snowfall trigger once. When the forecast passes it, Seasonly posts the job with an upfront price so
              crews are lined up before the snow stops.
            </p>
          )}
          <AutopilotForm rule={rule} defaultLocation={placeText} />
        </div>
      )}
    </section>
  );

  const summerCard = (
    <section key="grass" className={card}>
      <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Grass Clock</p>
      <h3 className="mt-1 text-lg font-bold">How fast your lawn is growing</h3>
      {grass ? (
        <div className="mt-3 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${GROWTH[grass.level].color}`}>{GROWTH[grass.level].label}</span>
            <span className="text-slate-500">
              {grass.gddWeek} growing degree days · {grass.rainWeek} mm rain this week
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div className={`h-2 rounded-full ${GROWTH[grass.level].bar}`} />
          </div>
          <p className="font-medium">
            {grass.mowEveryDays ? `Mow about every ${grass.mowEveryDays} days right now.` : "No mowing needed right now."}
          </p>
          {grass.tips.length > 0 && (
            <ul className="space-y-1 text-slate-600">
              {grass.tips.map((tip) => (
                <li key={tip}>• {tip}</li>
              ))}
            </ul>
          )}
          {grass.mowEveryDays && hasSummer && (
            <Link href="/request?season=summer" className="inline-block font-semibold text-green-700 hover:text-green-600">
              Book lawn care →
            </Link>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">Add your city in Storm Autopilot or post a request, and we&apos;ll track your lawn&apos;s growth.</p>
      )}
    </section>
  );

  // Show the current season's tool first
  const cards = isWinterMonth() ? [winterCard, summerCard] : [summerCard, winterCard];

  return (
    <div className="mt-8 space-y-5">
      {forecast && (
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Weather at your property</p>
              <p className="mt-1 text-lg font-bold">
                {describe(forecast.now.code).emoji} {Math.round(forecast.now.temperature)}°C in {forecast.place.label}
              </p>
              <p className="text-sm text-slate-500">
                Feels like {Math.round(forecast.now.feelsLike)}°C
                {forecast.now.snowDepthCm > 0 ? ` · ${forecast.now.snowDepthCm} cm of snow on the ground` : ""}
              </p>
            </div>
            {snow24 >= 2 && (
              <span className="rounded-full bg-sky-100 px-3 py-1.5 text-sm font-semibold text-sky-800">❄ {snow24} cm in the next 24 h</span>
            )}
            {ice.risk && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-semibold text-amber-800">🧊 Ice risk tonight</span>}
          </div>
          <div className="mt-4">
            <WeatherStrip forecast={forecast} />
          </div>
        </section>
      )}
      <div className="grid gap-5 lg:grid-cols-2">{cards}</div>
    </div>
  );
}
