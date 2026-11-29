import { createAdminClient } from "@/lib/supabase/admin";
import { distanceKm, forecastFor, freezeThaw, grassClock, isWinterMonth, snowNext } from "@/lib/weather";
import WeatherStrip from "./WeatherStrip";

type Company = { city: string; service_radius_km: number; seasons: string[]; services: string[] };

const card = "rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100";

// Storm Radar: what the weather means for this company's work in the next 48 hours
export default async function CompanyRadar({ company }: { company: Company }) {
  const forecast = await forecastFor(company.city);
  if (!forecast) {
    return (
      <section className={`mt-8 ${card}`}>
        <p className="text-sm text-slate-500">
          Storm Radar couldn&apos;t find the weather for &ldquo;{company.city}&rdquo;. Check the city in your company profile.
        </p>
      </section>
    );
  }

  const doesWinter = company.seasons.includes("winter");
  const doesSummer = company.seasons.includes("summer");
  const snow24 = snowNext(forecast, 24);
  const snow48 = snowNext(forecast, 48);
  const ice = freezeThaw(forecast);
  const grass = grassClock(forecast);

  // Autopilot homes in the service area (only counts and thresholds; no personal details leave the server)
  let homes = 0;
  let trigger24 = 0;
  let trigger48 = 0;
  let saltHomes = 0;
  if (doesWinter) {
    const { data: rules } = await createAdminClient()
      .from("autopilot_rules")
      .select("lat, lng, threshold_cm, service, salt_on_freeze")
      .eq("active", true);
    for (const rule of rules ?? []) {
      if (distanceKm(forecast.place, rule) > company.service_radius_km) continue;
      const offersSnow = company.services.includes(rule.service);
      const offersSalt = company.services.includes("Salting & de-icing") && rule.salt_on_freeze;
      if (!offersSnow && !offersSalt) continue;
      homes++;
      if (offersSnow && snow24 >= rule.threshold_cm) trigger24++;
      else if (offersSnow && snow48 >= rule.threshold_cm) trigger48++;
      if (offersSalt) saltHomes++;
    }
  }

  const stormLevel = snow48 >= 15 ? "Major storm" : snow48 >= 5 ? "Storm incoming" : snow48 >= 1 ? "Light snow" : "Quiet";
  const stormColor =
    snow48 >= 15 ? "bg-red-100 text-red-800" : snow48 >= 5 ? "bg-sky-100 text-sky-800" : snow48 >= 1 ? "bg-slate-100 text-slate-700" : "bg-green-50 text-green-700";

  const winterPanel = doesWinter && (
    <div key="winter" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${stormColor}`}>❄ {stormLevel}</span>
        <span className="text-sm text-slate-500">
          {snow24} cm in 24 h · {snow48} cm in 48 h
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-center">
        <Stat label="Autopilot homes in your area" value={homes} />
        <Stat label="Likely jobs in the next 24 h" value={trigger24} highlight={trigger24 > 0} />
        <Stat label="Possible in 24–48 h" value={trigger48} />
      </dl>
      {ice.risk && (
        <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-800">
          🧊 Freeze-thaw tonight: expect salting requests{saltHomes ? ` from up to ${saltHomes} Autopilot homes` : ""}. Stock up on salt.
        </p>
      )}
      {trigger24 > 0 && (
        <p className="rounded-xl bg-sky-50 px-4 py-2.5 text-sm font-medium text-sky-900">
          Get crews and fuel ready: Autopilot will post these jobs automatically as the storm arrives. Quote fast to win them.
        </p>
      )}
    </div>
  );

  const summerPanel = doesSummer && (
    <div key="summer" className="space-y-2 text-sm">
      <p className="font-semibold">🌿 Grass Clock: {grass.level === "fast" ? "fast growth" : grass.level === "steady" ? "steady growth" : grass.level === "slow" ? "slow growth" : "dormant"}</p>
      <p className="text-slate-600">
        {grass.level === "fast"
          ? `Lawns are growing fast (${grass.gddWeek} growing degree days this week). Expect more mowing requests and fill your routes.`
          : grass.level === "steady"
            ? "Normal mowing demand this week."
            : grass.level === "slow"
              ? "Lawns are growing slowly: a good week for cleanups and landscaping projects."
              : "Lawns are dormant: focus on fall cleanups or winter services."}
      </p>
    </div>
  );

  const panels = isWinterMonth() ? [winterPanel, summerPanel] : [summerPanel, winterPanel];

  return (
    <section className={`mt-8 ${card}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">Storm Radar</p>
          <h2 className="mt-1 text-lg font-bold">What the weather means for your business</h2>
          <p className="text-sm text-slate-500">
            {forecast.place.label} · within {company.service_radius_km} km
          </p>
        </div>
        <p className="text-2xl font-bold">{Math.round(forecast.now.temperature)}°C</p>
      </div>
      <div className="mt-4">
        <WeatherStrip forecast={forecast} />
      </div>
      <div className="mt-5 space-y-5">{panels.filter(Boolean)}</div>
    </section>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl p-3 ${highlight ? "bg-sky-600 text-white" : "bg-slate-50"}`}>
      <dd className="text-2xl font-bold">{value}</dd>
      <dt className={`text-xs ${highlight ? "text-white/80" : "text-slate-500"}`}>{label}</dt>
    </div>
  );
}
