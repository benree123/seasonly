import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import AiNotes from "@/components/AiNotes";
import InspectionCard from "@/components/InspectionCard";
import { inspectWork } from "@/lib/inspection";
import { assessPhoto, type PhotoAssessment } from "@/lib/photoQuote";
import { PROPERTY_SIZE_LABELS, SNOW_DEPTHS, type Season } from "@/lib/constants";

// Development-only preview of the AI photo quote, using the real AI on sample photos.

// Runs AI calls one at a time (the free tier allows only a few photo checks per minute)
let queue: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => null);
  return next;
}
const SAMPLES: { season: Season; photoUrl: string; title: string }[] = [
  { season: "winter", title: "Winter: snow-covered home", photoUrl: "https://images.unsplash.com/photo-1583381707695-676570b40d38?w=1200&q=70" },
  { season: "summer", title: "Summer: front lawn", photoUrl: "https://images.unsplash.com/photo-1773427635639-ae852705e4a0?w=1200&q=70" },
];

export default function AiPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-wider text-violet-600">Preview (only on your computer)</p>
        <h1 className="mt-2 text-3xl font-bold">AI photo quote</h1>
        <p className="mt-2 text-slate-600">Live results from the AI on two sample photos: left is what the homeowner sees, right is what companies see.</p>
        <Suspense fallback={<p className="mt-10 text-slate-500">✨ The AI is looking at the photos… (about 5–10 seconds)</p>}>
          <Results />
        </Suspense>

        <h1 className="mt-20 text-3xl font-bold">AI inspector</h1>
        <p className="mt-2 text-slate-600">
          The crew&apos;s after photo is checked before the job is marked complete. Left: what the crew sees. Right: what the homeowner sees.
        </p>
        <Suspense fallback={<p className="mt-10 text-slate-500">✨ Inspecting the after photos…</p>}>
          <Inspections />
        </Suspense>
      </div>
    </main>
  );
}

async function Results() {
  await connection();
  const results = await Promise.all(
    SAMPLES.map(async (s) => ({ ...s, result: await oneAtATime(() => assessPhoto(s)).catch((e: Error) => e.message) }))
  );
  return (
    <div className="mt-10 space-y-12">
      {results.map((r) => (
        <section key={r.season}>
          <h2 className="text-xl font-bold">{r.title}</h2>
          {typeof r.result === "string" ? (
            <p className="mt-4 rounded-xl bg-red-50 p-4 text-red-700">AI error: {r.result}</p>
          ) : (
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <HomeownerView photoUrl={r.photoUrl} season={r.season} a={r.result} />
              <CompanyView season={r.season} a={r.result} />
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function HomeownerView({ photoUrl, season, a }: { photoUrl: string; season: Season; a: PhotoAssessment }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Homeowner · request form</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl} alt="" className="mt-3 h-56 w-full rounded-2xl object-cover" />
      <div className="mt-4 space-y-3 rounded-2xl bg-gradient-to-br from-violet-50 to-sky-50 p-5 text-sm ring-1 ring-violet-100">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-violet-900">✨ What the AI sees</p>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              a.confidence === "high" ? "bg-green-100 text-green-800" : a.confidence === "medium" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"
            }`}
          >
            {a.confidence} confidence
          </span>
        </div>
        <p className="text-slate-700">{a.summary}</p>
        <dl className="grid gap-2 sm:grid-cols-3">
          <Box label="Service" value={a.service} />
          <Box label="Property size" value={PROPERTY_SIZE_LABELS[season][a.propertySize].label} />
          <Box
            label={season === "winter" ? "Snow depth" : "Area"}
            value={season === "winter" ? SNOW_DEPTHS.find((d) => d.value === a.snowDepthCm)?.label ?? "Can't tell" : a.area || "—"}
          />
        </dl>
        <ul className="space-y-1 text-slate-700">
          {a.observations.map((o) => (
            <li key={o}>• {o}</li>
          ))}
        </ul>
        {a.needsSiteVisit && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800">
            The photo leaves some questions, so companies may want to confirm the price on site.
          </p>
        )}
        <span className="inline-block rounded-full bg-violet-600 px-5 py-2.5 font-semibold text-white">Use these suggestions</span>
      </div>
    </div>
  );
}

function CompanyView({ season, a }: { season: Season; a: PhotoAssessment }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Company · job card on the dashboard</p>
      <div className="mt-3 rounded-2xl p-5 ring-1 ring-slate-200">
        <h3 className="font-semibold">{a.service}</h3>
        <p className="text-sm text-slate-500">
          Toronto · As soon as possible · {PROPERTY_SIZE_LABELS[season][a.propertySize].label}
        </p>
        <p className="mt-2 text-sm text-slate-700">Homeowner&apos;s note would appear here.</p>
        <AiNotes assessment={a} />
      </div>
    </div>
  );
}

function Box({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/80 p-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

const INSPECTION_SAMPLES = [
  {
    title: "Driveway plowing: work NOT done (snow still everywhere)",
    service: "Driveway plowing",
    afterUrl: "https://images.unsplash.com/photo-1583381707695-676570b40d38?w=1200&q=70",
  },
  {
    title: "Lawn mowing: work done (fresh stripes)",
    service: "Lawn mowing",
    afterUrl: "https://images.unsplash.com/photo-1773427635639-ae852705e4a0?w=1200&q=70",
  },
];

async function Inspections() {
  await connection();
  const results = await Promise.all(
    INSPECTION_SAMPLES.map(async (s) => ({
      ...s,
      result: await oneAtATime(() => inspectWork({ service: s.service, beforeUrl: null, afterUrl: s.afterUrl, details: "" })).catch(
        (e: Error) => e.message
      ),
    }))
  );
  return (
    <div className="mt-10 space-y-12">
      {results.map((r) => (
        <section key={r.title}>
          <h2 className="text-xl font-bold">{r.title}</h2>
          {typeof r.result === "string" ? (
            <p className="mt-4 rounded-xl bg-red-50 p-4 text-red-700">AI error: {r.result}</p>
          ) : (
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Crew · on site, before completing</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.afterUrl} alt="" className="mt-3 h-44 w-full rounded-2xl object-cover" />
                <p className="mt-2 text-xs text-slate-500">After photo</p>
                <div className="mt-3">
                  <InspectionCard inspection={r.result} forCrew />
                </div>
                {r.result.verdict === "pass" ? (
                  <p className="mt-3 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">✓ Passed: job marked complete automatically</p>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold">
                    <span className="rounded-xl bg-slate-900 py-3 text-center text-white">Fix it &amp; retake photo</span>
                    <span className="rounded-xl py-3 text-center text-slate-700 ring-1 ring-slate-300">Complete anyway</span>
                  </div>
                )}
              </div>
              <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Homeowner · job page, before approving</p>
                <div className="mt-3">
                  <InspectionCard inspection={r.result} />
                </div>
              </div>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
