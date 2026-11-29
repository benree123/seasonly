"use client";

import { useState, useTransition } from "react";
import { cancelJob, leaveReview, openDispute, type ActionResult } from "../actions";
import { DISPUTE_REASONS, DISPUTE_RESOLUTIONS } from "@/lib/jobStatus";

// What the homeowner can do on the job page, depending on the job's status
export default function HomeownerControls({
  jobId,
  status,
  hasReview,
  hasDispute,
}: {
  jobId: string;
  status: string;
  hasReview: boolean;
  hasDispute: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState(DISPUTE_REASONS[0].value);
  const [resolution, setResolution] = useState(DISPUTE_RESOLUTIONS[0].value);
  const [details, setDetails] = useState("");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  function run(task: () => Promise<ActionResult>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (!result.ok) setError(result.message ?? "Something went wrong.");
      else after?.();
    });
  }

  const canReport = !hasDispute && ["en_route", "on_site", "completed", "confirmed"].includes(status);
  const hasActions = (status === "confirmed" && !hasReview) || canReport || status === "open" || status === "matched";
  if (!hasActions) return <p className="text-sm text-slate-500">Nothing to do right now.</p>;

  return (
    <div className="space-y-5">
      {/* ---------- Review ---------- */}
      {status === "confirmed" && !hasReview && (
        <div className="space-y-3">
          <p className="font-semibold">How did they do?</p>
          <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} star${star > 1 ? "s" : ""}`}
                onMouseEnter={() => setHover(star)}
                onClick={() => setRating(star)}
                className={`text-3xl transition ${(hover || rating) >= star ? "text-amber-400" : "text-slate-200"}`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell other homeowners about your experience (optional)"
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
          />
          <button
            disabled={pending || rating === 0}
            onClick={() => run(() => leaveReview(jobId, rating, comment))}
            className="w-full rounded-xl bg-sky-600 py-3.5 font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {pending ? "Posting…" : "Post review"}
          </button>
        </div>
      )}

      {/* ---------- Report a problem ---------- */}
      {canReport && !reporting && (
        <button
          onClick={() => setReporting(true)}
          className="w-full rounded-xl py-3 text-sm font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50"
        >
          Report a problem
        </button>
      )}

      {reporting && (
        <div className="space-y-3 rounded-2xl bg-red-50/50 p-4 ring-1 ring-red-100">
          <p className="font-semibold">Report a problem</p>
          <label className="block">
            <span className="mb-1 block text-sm text-slate-600">What went wrong?</span>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
            >
              {DISPUTE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-slate-600">What would make it right?</span>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
            >
              {DISPUTE_RESOLUTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Describe the problem"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
          />
          <div className="flex gap-2">
            <button
              disabled={pending}
              onClick={() => run(() => openDispute(jobId, reason, resolution, details), () => setReporting(false))}
              className="flex-1 rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-500 disabled:opacity-70"
            >
              {pending ? "Sending…" : "Send report"}
            </button>
            <button
              onClick={() => setReporting(false)}
              className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ---------- Cancel ---------- */}
      {(status === "open" || status === "matched") &&
        (confirmingCancel ? (
          <div className="space-y-2 rounded-2xl bg-slate-50 p-4">
            <p className="text-sm font-medium">Cancel this {status === "matched" ? "booking" : "request"}?</p>
            <div className="flex gap-2">
              <button
                disabled={pending}
                onClick={() => run(() => cancelJob(jobId))}
                className="flex-1 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white disabled:opacity-70"
              >
                {pending ? "Cancelling…" : "Yes, cancel"}
              </button>
              <button
                onClick={() => setConfirmingCancel(false)}
                className="flex-1 rounded-xl py-2.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-200"
              >
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setConfirmingCancel(true)}
            className="w-full rounded-xl py-3 text-sm font-semibold text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Cancel {status === "matched" ? "booking" : "request"}
          </button>
        ))}

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
