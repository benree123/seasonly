"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { inspectAfterPhoto, respondDispute, shareLocation, updateProgress, type ActionResult } from "../actions";
import InspectionCard from "@/components/InspectionCard";
import type { Inspection } from "@/lib/inspection";
import { uploadPhoto } from "@/lib/uploadPhoto";
import { refundAndResolve } from "@/app/billing/actions";
import PhotoPicker from "./PhotoPicker";

const ETA_OPTIONS = [10, 15, 20, 30, 45, 60, 90];

// What the booked company can do on the job page, depending on the job's status
export default function CompanyControls({
  jobId,
  status,
  disputeOpen,
}: {
  jobId: string;
  status: string;
  disputeOpen: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [eta, setEta] = useState(20);
  const [beforePhoto, setBeforePhoto] = useState<File | null>(null);
  const [afterPhoto, setAfterPhoto] = useState<File | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [disputeChoice, setDisputeChoice] = useState("redo_scheduled");
  const [disputeMessage, setDisputeMessage] = useState("");
  const [refundAmount, setRefundAmount] = useState("");

  function run(task: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (!result.ok) setError(result.message ?? "Something went wrong.");
    });
  }

  const sharing = status === "en_route" || status === "on_site";

  return (
    <div className="space-y-5">
      {sharing && <LocationSharer jobId={jobId} />}

      {status === "matched" && (
        <div className="space-y-3">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Estimated arrival</span>
            <select
              value={eta}
              onChange={(e) => setEta(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
            >
              {ETA_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  About {m} minutes
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={pending}
            onClick={() => run(() => updateProgress(jobId, "en_route", eta))}
            className="w-full rounded-xl bg-sky-600 py-3.5 font-semibold text-white hover:bg-sky-500 disabled:opacity-70"
          >
            {pending ? "Updating…" : "I'm on my way"}
          </button>
          <p className="text-xs text-slate-500">
            The homeowner is notified, and your location is shared while this page is open.
          </p>
        </div>
      )}

      {(status === "matched" || status === "en_route") && (
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <PhotoPicker label="Before photo (recommended)" file={beforePhoto} onChange={setBeforePhoto} />
          <button
            disabled={pending}
            onClick={() =>
              run(async () => {
                const url = beforePhoto ? await uploadPhoto(beforePhoto, `proof/${jobId}`) : null;
                return updateProgress(jobId, "on_site", null, url);
              })
            }
            className="w-full rounded-xl bg-slate-900 py-3.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-70"
          >
            {pending ? "Updating…" : "I've arrived, start the job"}
          </button>
        </div>
      )}

      {status === "on_site" && (
        <div className="space-y-3">
          <PhotoPicker
            label="After photo (required as proof)"
            file={afterPhoto}
            onChange={(file) => {
              setAfterPhoto(file);
              setInspection(null);
              setAfterUrl(null);
            }}
          />

          {inspection && <InspectionCard inspection={inspection} forCrew />}

          {!inspection ? (
            <button
              disabled={pending || !afterPhoto}
              onClick={() =>
                run(async () => {
                  if (!afterPhoto) return { ok: false, message: "Add an after photo first." };
                  const url = afterUrl ?? (await uploadPhoto(afterPhoto, `proof/${jobId}`));
                  setAfterUrl(url);
                  // AI checks the work first; if the AI is unavailable, don't block the crew
                  const checked = await inspectAfterPhoto(jobId, url);
                  if (checked.ok && checked.inspection.verdict !== "pass") {
                    setInspection(checked.inspection);
                    return { ok: true };
                  }
                  return updateProgress(jobId, "completed", null, url);
                })
              }
              className="w-full rounded-xl bg-green-600 py-3.5 font-semibold text-white hover:bg-green-500 disabled:opacity-50"
            >
              {pending ? "✨ Checking your work…" : "✨ Check my work & complete"}
            </button>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                disabled={pending}
                onClick={() => {
                  setAfterPhoto(null);
                  setInspection(null);
                  setAfterUrl(null);
                }}
                className="rounded-xl bg-slate-900 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Fix it &amp; retake photo
              </button>
              <button
                disabled={pending || !afterUrl}
                onClick={() => run(() => updateProgress(jobId, "completed", null, afterUrl))}
                className="rounded-xl py-3 font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-50"
              >
                {pending ? "Completing…" : "Complete anyway"}
              </button>
            </div>
          )}
          <p className="text-xs text-slate-500">
            The AI compares your before and after photos so you can fix missed spots while you&apos;re still here.
          </p>
        </div>
      )}

      {status === "disputed" && disputeOpen && (
        <div className="space-y-3">
          <p className="text-sm font-semibold">Respond to the problem report</p>
          {[
            { value: "redo_scheduled", label: "We'll come back and re-do it" },
            { value: "refunded", label: "Refund the homeowner" },
            { value: "resolved", label: "Resolved another way" },
          ].map((option) => (
            <label key={option.value} className="flex items-center gap-3 text-sm">
              <input
                type="radio"
                name="dispute"
                checked={disputeChoice === option.value}
                onChange={() => setDisputeChoice(option.value)}
              />
              {option.label}
            </label>
          ))}
          {disputeChoice === "refunded" && (
            <label className="block">
              <span className="mb-1 block text-sm text-slate-600">Refund amount ($)</span>
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
              />
              <span className="mt-1 block text-xs text-slate-500">
                Refunded to the homeowner&apos;s card. The amount comes out of your payout.
              </span>
            </label>
          )}
          <textarea
            rows={3}
            value={disputeMessage}
            onChange={(e) => setDisputeMessage(e.target.value)}
            placeholder="Message to the homeowner"
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
          />
          <button
            disabled={pending}
            onClick={() =>
              run(() =>
                disputeChoice === "refunded"
                  ? refundAndResolve(jobId, Number(refundAmount), disputeMessage)
                  : respondDispute(jobId, disputeChoice, disputeMessage)
              )
            }
            className="w-full rounded-xl bg-slate-900 py-3.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-70"
          >
            {pending ? "Sending…" : "Send response"}
          </button>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}

// Shares the crew's GPS location (at most every 20 seconds) while the job page is open
function LocationSharer({ jobId }: { jobId: string }) {
  const [state, setState] = useState<"starting" | "sharing" | "denied" | "unsupported">("starting");
  const lastSent = useRef(0);

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      const timer = window.setTimeout(() => setState("unsupported"), 0);
      return () => window.clearTimeout(timer);
    }
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setState("sharing");
        const now = Date.now();
        if (now - lastSent.current < 20000) return;
        lastSent.current = now;
        void shareLocation(jobId, position.coords.latitude, position.coords.longitude);
      },
      () => setState("denied"),
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [jobId]);

  const text = {
    starting: "Starting live location…",
    sharing: "Sharing your live location with the homeowner",
    denied: "Location is off. Allow location access in your browser to share live tracking.",
    unsupported: "This device can't share location.",
  }[state];

  return (
    <p
      className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${
        state === "sharing" ? "bg-green-50 text-green-800" : "bg-slate-50 text-slate-600"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${state === "sharing" ? "animate-pulse bg-green-500" : "bg-slate-400"}`} />
      {text}
    </p>
  );
}
