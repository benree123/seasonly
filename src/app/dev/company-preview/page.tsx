import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { coachQuote } from "@/lib/quoteCoach";
import { buildBriefing } from "@/lib/crewBriefing";
import { winChance } from "@/lib/quoteMath";
import CrewBriefing from "@/app/jobs/[id]/CrewBriefing";

// Development-only preview of the company AI tools on the newest open job.
export default function CompanyPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <p className="text-sm font-semibold uppercase tracking-wider text-violet-600">Preview (only on your computer)</p>
        <h1 className="mt-2 text-3xl font-bold">AI tools for companies</h1>
        <Suspense fallback={<p className="mt-8 text-slate-500">✨ Working…</p>}>
          <Tools />
        </Suspense>
      </div>
    </main>
  );
}

async function Tools() {
  await connection();
  const db = createAdminClient();
  const { data: job } = await db
    .from("job_requests")
    .select("id, service, location, details, timing")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!job) return <p className="mt-8">No open job to preview.</p>;
  const coach = await coachQuote(job.id, null);
  const briefing = await buildBriefing(job.id);
  await db.from("job_briefings").delete().eq("job_id", job.id); // preview only
  const prices = coach ? [coach.low, coach.suggested, coach.high, Math.round(coach.high * 1.25)] : [];

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-2">
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Company · quote form</p>
        <h2 className="mt-2 font-semibold">{job.service}</h2>
        <p className="text-sm text-slate-500">
          {job.location} · {job.timing}
        </p>
        <p className="mt-2 text-sm text-slate-700">{job.details}</p>
        {coach && (
          <div className="mt-4 space-y-3 rounded-2xl bg-gradient-to-br from-violet-50 to-sky-50 p-4 text-sm ring-1 ring-violet-100">
            <p className="font-semibold text-violet-900">
              ✨ Suggested: ${coach.suggested} <span className="font-normal text-violet-700/80">(good range ${coach.low}–${coach.high})</span>
            </p>
            <div className="space-y-2">
              {prices.map((p) => {
                const c = winChance(p, coach);
                return (
                  <div key={p}>
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-600">Chance of winning at ${p}</span>
                      <span className={c >= 60 ? "text-green-700" : c >= 35 ? "text-amber-700" : "text-red-600"}>
                        {c >= 60 ? "High" : c >= 35 ? "Medium" : "Low"} · {c}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-white">
                      <div className={`h-2 rounded-full ${c >= 60 ? "bg-green-500" : c >= 35 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${c}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <ul className="space-y-1 text-xs text-slate-600">
              {coach.reasons.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
            {coach.tip && <p className="rounded-xl bg-white/80 px-3 py-2 text-xs text-violet-900">💡 {coach.tip}</p>}
          </div>
        )}
      </section>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Company · booked job page</p>
        <CrewBriefing jobId={job.id} initial={briefing} />
      </div>
    </div>
  );
}
