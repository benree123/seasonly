"use client";

import { useActionState, useState, useTransition } from "react";
import { checkAutopilotNow, saveAutopilot, type AutopilotState } from "./actions";
import { PROPERTY_SIZE_LABELS, PROPERTY_SIZES, SERVICES } from "@/lib/constants";

type Rule = {
  location: string;
  service: string;
  property_size: string;
  threshold_cm: number;
  salt_on_freeze: boolean;
  active: boolean;
} | null;

const SNOW_SERVICES = SERVICES.winter.filter((s) => s !== "Salting & de-icing");

// Storm Autopilot settings + "check now" button
export default function AutopilotForm({ rule, defaultLocation }: { rule: Rule; defaultLocation: string }) {
  const [state, formAction, saving] = useActionState<AutopilotState, FormData>(saveAutopilot, { status: "idle" });
  const [threshold, setThreshold] = useState(rule?.threshold_cm ?? 5);
  const [editing, setEditing] = useState(!rule);
  const [check, setCheck] = useState<AutopilotState | null>(null);
  const [checking, startCheck] = useTransition();

  // Close the form once a save succeeds (errors keep it open)
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state.status === "saved") setEditing(false);
  }

  if (rule && !editing) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Edit settings
          </button>
          {rule.active && (
            <button
              type="button"
              disabled={checking}
              onClick={() => startCheck(async () => setCheck(await checkAutopilotNow()))}
              className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
            >
              {checking ? "Checking forecast…" : "Check forecast now"}
            </button>
          )}
        </div>
        {(check?.message || (state.status === "saved" && state.message)) && (
          <p className={`rounded-xl px-4 py-2.5 text-sm ${check?.status === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>
            {check?.message ?? state.message}
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Your city</span>
          <input
            name="location"
            required
            defaultValue={rule?.location ?? defaultLocation}
            placeholder="e.g. Toronto"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 focus:border-sky-500 focus:outline-none"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">What to clear</span>
          <select
            name="service"
            defaultValue={rule?.service ?? SNOW_SERVICES[0]}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 focus:border-sky-500 focus:outline-none"
          >
            {SNOW_SERVICES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="font-medium text-slate-700">Property size</span>
          <select
            name="property_size"
            defaultValue={rule?.property_size ?? "medium"}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 focus:border-sky-500 focus:outline-none"
          >
            {PROPERTY_SIZES.map((size) => (
              <option key={size} value={size}>
                {PROPERTY_SIZE_LABELS.winter[size].label}: {PROPERTY_SIZE_LABELS.winter[size].hint}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block text-sm">
        <span className="flex justify-between font-medium text-slate-700">
          <span>Clear my property when the forecast shows at least</span>
          <span className="text-sky-700">{threshold} cm</span>
        </span>
        <input
          type="range"
          name="threshold_cm"
          min={1}
          max={30}
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
          className="mt-2 w-full accent-sky-600"
        />
      </label>

      <div className="space-y-2 text-sm">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="salt_on_freeze" defaultChecked={rule?.salt_on_freeze ?? true} className="mt-0.5 h-4 w-4 accent-sky-600" />
          <span>
            <span className="font-medium">Freeze-thaw salting</span>
            <span className="block text-slate-500">Request salting when melting snow is about to refreeze into ice.</span>
          </span>
        </label>
        <label className="flex items-center gap-3">
          <input type="checkbox" name="active" defaultChecked={rule?.active ?? true} className="h-4 w-4 accent-sky-600" />
          <span className="font-medium">Autopilot on</span>
        </label>
      </div>

      {state.status === "error" && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{state.message}</p>}

      <div className="flex gap-2">
        <button disabled={saving} className="rounded-full bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60">
          {saving ? "Saving…" : rule ? "Save changes" : "Turn on Storm Autopilot"}
        </button>
        {rule && (
          <button type="button" onClick={() => setEditing(false)} className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500">
        When it triggers, we post the job for you with an upfront price. Nothing is charged until the work is done and you approve it.
      </p>
    </form>
  );
}
