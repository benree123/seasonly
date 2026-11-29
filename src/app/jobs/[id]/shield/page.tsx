import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import LocalTime from "@/components/LocalTime";
import PrintButton from "@/app/invoices/[id]/PrintButton";

export const metadata: Metadata = { title: "Slip-and-Fall Shield record · Seasonly" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type WeatherLog = {
  stage: "requested" | "en_route" | "on_site" | "completed";
  captured_at: string;
  place_label: string | null;
  temperature_c: number | null;
  feels_like_c: number | null;
  snowfall_cm_24h: number | null;
  snow_depth_cm: number | null;
  precipitation_mm_24h: number | null;
  wind_kmh: number | null;
  conditions: string | null;
};

const STAGES: { key: WeatherLog["stage"]; label: string; timeField: string }[] = [
  { key: "requested", label: "Service requested", timeField: "created_at" },
  { key: "en_route", label: "Crew on the way", timeField: "en_route_at" },
  { key: "on_site", label: "Crew arrived", timeField: "on_site_at" },
  { key: "completed", label: "Work completed", timeField: "completed_at" },
];

export default function ShieldPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="min-h-screen bg-slate-100 py-10 text-slate-900 print:bg-white print:py-0">
      <Suspense fallback={<div className="mx-auto h-96 max-w-3xl animate-pulse rounded-3xl bg-slate-200" />}>
        <ShieldRecord params={params} />
      </Suspense>
    </main>
  );
}

async function ShieldRecord({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/jobs/${id}/shield`);

  const supabase = await createClient();
  const { data: role } = await supabase.rpc("job_role", { p_job_id: id });
  if (role !== "homeowner" && role !== "company") notFound();

  const [{ data: job }, { data: logs }] = await Promise.all([
    supabase
      .from("job_requests")
      .select("id, season, service, location, details, created_at, en_route_at, on_site_at, completed_at, before_photo_url, after_photo_url, auto_trigger")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("job_weather_log").select("*").eq("job_id", id),
  ]);
  if (!job || job.season !== "winter") notFound();
  const byStage = new Map(((logs ?? []) as WeatherLog[]).map((l) => [l.stage, l]));
  const times = job as unknown as Record<string, string | null>;

  return (
    <div className="mx-auto max-w-3xl rounded-3xl bg-white p-10 shadow-sm ring-1 ring-slate-200 print:rounded-none print:p-0 print:shadow-none print:ring-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-sky-600">Seasonly · Slip-and-Fall Shield</p>
          <h1 className="mt-1 text-3xl font-bold">Winter service record</h1>
          <p className="mt-2 text-slate-500">
            {job.service} at {job.location}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Link href={`/jobs/${id}`} className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
            Back to job
          </Link>
          <PrintButton />
        </div>
      </div>

      <p className="mt-6 rounded-xl bg-sky-50 p-4 text-sm text-sky-900">
        This record shows when the property was serviced and what the weather was at each step. Property owners in Canada
        can be held responsible for slips on snow and ice, so keep it with your records or share it with your insurer
        if a claim comes up.
        {job.auto_trigger === "autopilot" && " This job was requested automatically by Storm Autopilot when snow was forecast."}
        {job.auto_trigger === "freeze_thaw" && " This salting job was requested automatically because a freeze-thaw was forecast."}
      </p>

      <ol className="mt-8 space-y-4">
        {STAGES.map((stage) => {
          const log = byStage.get(stage.key);
          const at = times[stage.timeField];
          return (
            <li key={stage.key} className={`rounded-2xl p-5 ring-1 ${at ? "ring-slate-200" : "opacity-50 ring-slate-100"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {at ? "✓ " : "○ "}
                  {stage.label}
                </p>
                <p className="text-sm text-slate-500">{at ? <LocalTime iso={at} withDate /> : "Not yet"}</p>
              </div>
              {log ? (
                <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                  <Fact label="Conditions" value={log.conditions} />
                  <Fact label="Temperature" value={log.temperature_c != null ? `${log.temperature_c} °C (feels ${log.feels_like_c} °C)` : null} />
                  <Fact label="Snow on ground" value={log.snow_depth_cm != null ? `${log.snow_depth_cm} cm` : null} />
                  <Fact label="Snowfall, last 24 h" value={log.snowfall_cm_24h != null ? `${log.snowfall_cm_24h} cm` : null} />
                  <Fact label="Precipitation, last 24 h" value={log.precipitation_mm_24h != null ? `${log.precipitation_mm_24h} mm` : null} />
                  <Fact label="Wind" value={log.wind_kmh != null ? `${log.wind_kmh} km/h` : null} />
                </dl>
              ) : (
                at && <p className="mt-2 text-sm text-slate-400">No weather reading saved for this step.</p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {[
          { label: "Before", url: job.before_photo_url },
          { label: "After", url: job.after_photo_url },
        ].map((photo) => (
          <figure key={photo.label} className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
            {photo.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.url} alt={`${photo.label} photo`} className="h-48 w-full object-cover" />
            ) : (
              <div className="flex h-48 items-center justify-center bg-slate-50 text-sm text-slate-400">No photo yet</div>
            )}
            <figcaption className="px-4 py-2 text-sm font-medium">{photo.label} photo</figcaption>
          </figure>
        ))}
      </div>

      <p className="mt-8 text-xs text-slate-400">
        Weather data from Open-Meteo, recorded automatically by Seasonly at each step. Record ID {job.id}.
      </p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-slate-400">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
