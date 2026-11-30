"use client";

import AiNotes from "@/components/AiNotes";
import TranslateButton from "@/components/TranslateButton";
import type { PhotoAssessment } from "@/lib/photoQuote";
import { useActionState, useState, useTransition } from "react";
import { getQuoteCoach, passJob, sendQuote, type QuoteState } from "./actions";
import { winChance } from "@/lib/quoteMath";
import type { CoachResult } from "@/lib/quoteCoach";
import { formatPrice } from "@/lib/pricing";

export type JobCardData = {
  id: string;
  season: string;
  service: string;
  location: string;
  timing: string;
  details: string;
  photo_url: string | null;
  status?: string;
  created_at: string;
  property_size: string;
  frequency: string;
  estimate_low: number | null;
  estimate_high: number | null;
  auto_trigger?: string | null; // set when Storm Autopilot created the job
  ai_assessment?: PhotoAssessment | null; // what the AI saw in the homeowner's photo
};

const FREQUENCY_LABELS: Record<string, string> = {
  "one-time": "One-time",
  weekly: "Weekly",
  biweekly: "Every 2 weeks",
  seasonal: "Seasonal contract",
};

export default function JobQuoteCard({
  job,
  match,
  suggestedPrice,
  surge,
}: {
  job: JobCardData;
  match: { score: number; reasons: string[] };
  suggestedPrice: number | null;
  surge: number;
}) {
  const [state, formAction, isPending] = useActionState<QuoteState, FormData>(sendQuote, { status: "idle" });
  const [quoting, setQuoting] = useState(false);
  const [price, setPrice] = useState(suggestedPrice != null ? String(suggestedPrice) : "");
  const [coach, setCoach] = useState<CoachResult | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [coaching, startCoach] = useTransition();
  const chance = coach ? winChance(Number(price), coach) : null;

  function askCoach() {
    setCoachError(null);
    startCoach(async () => {
      const res = await getQuoteCoach(job.id);
      if (res.ok) {
        setCoach(res.coach);
        setPrice(String(res.coach.suggested));
      } else setCoachError(res.message);
    });
  }
  const scoreColor =
    match.score >= 80 ? "bg-green-50 text-green-700 ring-green-100" : match.score >= 60 ? "bg-sky-50 text-sky-700 ring-sky-100" : "bg-slate-100 text-slate-600 ring-slate-200";

  return (
    <li className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <div className="flex gap-5">
        {job.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={job.photo_url} alt="" className="hidden h-28 w-36 shrink-0 rounded-xl object-cover sm:block" />
        ) : (
          <div
            className={`hidden h-28 w-36 shrink-0 items-center justify-center rounded-xl text-sm font-medium sm:flex ${
              job.season === "winter" ? "bg-sky-50 text-sky-600" : "bg-green-50 text-green-600"
            }`}
          >
            No photo
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">
              {job.service}
              {job.auto_trigger && (
                      <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 align-middle text-xs font-semibold text-sky-800">
                        {job.auto_trigger === "autopilot" ? "⚡ Storm Autopilot" : "🧊 Freeze-thaw"}
                      </span>
                    )}
            </h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${scoreColor}`}>
              {match.score}% match
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-600">
              {job.property_size === "xlarge" ? "Extra large" : job.property_size}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {FREQUENCY_LABELS[job.frequency] ?? job.frequency}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {job.location} · {job.timing} ·{" "}
            {new Date(job.created_at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}
          </p>
          <p className="mt-2 line-clamp-2 text-sm text-slate-700">{job.details}</p>
          <TranslateButton text={job.details} />
          <AiNotes assessment={job.ai_assessment} compact />
          {job.estimate_low != null && job.estimate_high != null && (
            <p className="mt-2 text-sm text-slate-500">
              Upfront estimate: <span className="font-semibold text-slate-800">{formatPrice(job.estimate_low)} – {formatPrice(job.estimate_high)}</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {match.reasons.map((reason) => (
              <span key={reason} className="rounded-md bg-slate-50 px-2 py-0.5 text-xs text-slate-500 ring-1 ring-slate-100">
                ✓ {reason}
              </span>
            ))}
          </div>
        </div>
      </div>

      {quoting ? (
        <form action={formAction} className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-[140px_1fr]">
          <input type="hidden" name="job_id" value={job.id} />
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Your price ($)</span>
            <input
              name="price"
              type="number"
              min={5}
              step={5}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">When can you start?</span>
            <input
              name="start_note"
              placeholder="e.g. Tomorrow by 6:30am"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-slate-500">Message to the homeowner (optional)</span>
            <textarea
              name="message"
              rows={2}
              placeholder="e.g. We'll clear the driveway and walkway and salt the steps."
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
            />
          </label>
          {/* ---------- AI quote coach ---------- */}
          <div className="rounded-2xl bg-gradient-to-br from-violet-50 to-sky-50 p-4 text-sm ring-1 ring-violet-100 sm:col-span-2">
            {!coach ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-violet-900">
                  <span className="font-semibold">✨ Quote coach</span>: get a smart price and your chance of winning.
                </p>
                <button
                  type="button"
                  onClick={askCoach}
                  disabled={coaching}
                  className="rounded-full bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
                >
                  {coaching ? "Thinking…" : "✨ Coach me"}
                </button>
                {coachError && <p className="w-full text-xs text-red-600">{coachError}</p>}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-violet-900">
                    ✨ Suggested: ${coach.suggested}{" "}
                    <span className="font-normal text-violet-700/80">
                      (good range ${coach.low}–${coach.high})
                    </span>
                  </p>
                  {coach.suggested !== Number(price) && (
                    <button type="button" onClick={() => setPrice(String(coach.suggested))} className="text-xs font-semibold text-violet-700 hover:text-violet-600">
                      Use ${coach.suggested}
                    </button>
                  )}
                </div>
                {chance != null && (
                  <div>
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-600">Chance of winning at ${price || 0}</span>
                      <span className={chance >= 60 ? "text-green-700" : chance >= 35 ? "text-amber-700" : "text-red-600"}>
                        {chance >= 60 ? "High" : chance >= 35 ? "Medium" : "Low"} · {chance}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-white">
                      <div
                        className={`h-2 rounded-full transition-all ${chance >= 60 ? "bg-green-500" : chance >= 35 ? "bg-amber-500" : "bg-red-500"}`}
                        style={{ width: `${chance}%` }}
                      />
                    </div>
                  </div>
                )}
                <ul className="space-y-1 text-xs text-slate-600">
                  {coach.reasons.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
                {coach.tip && <p className="rounded-xl bg-white/80 px-3 py-2 text-xs text-violet-900">💡 {coach.tip}</p>}
              </div>
            )}
          </div>

          {suggestedPrice != null && !coach && (
            <p className="text-xs text-slate-500 sm:col-span-2">
              Suggested price is the middle of the upfront estimate{surge > 1 ? `, with your ${surge.toFixed(2)}× surge` : ""}.
            </p>
          )}
          {state.status === "error" && <p className="text-sm text-red-600 sm:col-span-2">{state.message}</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-full bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-70"
            >
              {isPending ? "Sending…" : "Send quote"}
            </button>
            <button
              type="button"
              onClick={() => setQuoting(false)}
              className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
          <form action={passJob}>
            <input type="hidden" name="job_id" value={job.id} />
            <button className="rounded-full px-4 py-2 text-sm font-semibold text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-800">
              Pass
            </button>
          </form>
          <button
            onClick={() => setQuoting(true)}
            className="rounded-full bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-500"
          >
            Send quote{suggestedPrice != null ? ` (${formatPrice(suggestedPrice)} suggested)` : ""}
          </button>
        </div>
      )}
    </li>
  );
}
