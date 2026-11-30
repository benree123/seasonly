"use client";

import { useState, useTransition } from "react";
import { getCrewBriefing } from "../actions";
import type { Briefing } from "@/lib/crewBriefing";

// ✨ Crew briefing card for the booked company
export default function CrewBriefing({ jobId, initial }: { jobId: string; initial: Briefing | null }) {
  const [briefing, setBriefing] = useState<Briefing | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function generate() {
    setError(null);
    start(async () => {
      const res = await getCrewBriefing(jobId);
      if (res.ok) setBriefing(res.briefing);
      else setError(res.message);
    });
  }

  return (
    <section className="rounded-3xl bg-gradient-to-br from-violet-50 to-sky-50 p-6 ring-1 ring-violet-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-violet-900">✨ Crew briefing</h2>
        <button
          type="button"
          onClick={generate}
          disabled={pending}
          className="rounded-full bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
        >
          {pending ? "Writing…" : briefing ? "Refresh" : "✨ Create briefing"}
        </button>
      </div>

      {!briefing && !pending && (
        <p className="mt-2 text-sm text-violet-900/70">
          A one-tap checklist for your crew: the homeowner&apos;s notes, what the photo shows, live weather and safety tips.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      {briefing && (
        <div className="mt-4 space-y-4 text-sm">
          {briefing.summary && <p className="font-medium text-slate-800">{briefing.summary}</p>}
          {briefing.weather && <p className="inline-block rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-700">{briefing.weather}</p>}
          {briefing.checklist.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">On site</p>
              <ol className="mt-1.5 space-y-1.5">
                {briefing.checklist.map((item, i) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-600 text-[11px] font-bold text-white">{i + 1}</span>
                    {item}
                  </li>
                ))}
              </ol>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {briefing.bring.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">Bring</p>
                <ul className="mt-1.5 space-y-1">
                  {briefing.bring.map((b) => (
                    <li key={b}>🧰 {b}</li>
                  ))}
                </ul>
              </div>
            )}
            {briefing.safety.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Safety</p>
                <ul className="mt-1.5 space-y-1 text-amber-900">
                  {briefing.safety.map((s) => (
                    <li key={s}>⚠️ {s}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500">Written by AI from the job details. Always check the site yourself.</p>
        </div>
      )}
    </section>
  );
}
