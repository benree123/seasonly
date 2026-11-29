// Labels and timeline steps for a job's lifecycle

export const STATUS_LABELS: Record<string, string> = {
  open: "Waiting for quotes",
  matched: "Booked",
  en_route: "On the way",
  on_site: "On site",
  completed: "Done, awaiting approval",
  confirmed: "Approved",
  disputed: "Problem reported",
  cancelled: "Cancelled",
};

export const STATUS_STYLES: Record<string, string> = {
  open: "bg-sky-50 text-sky-700 ring-sky-100",
  matched: "bg-indigo-50 text-indigo-700 ring-indigo-100",
  en_route: "bg-amber-50 text-amber-700 ring-amber-100",
  on_site: "bg-amber-50 text-amber-700 ring-amber-100",
  completed: "bg-green-50 text-green-700 ring-green-100",
  confirmed: "bg-green-50 text-green-700 ring-green-100",
  disputed: "bg-red-50 text-red-700 ring-red-100",
  cancelled: "bg-slate-100 text-slate-500 ring-slate-200",
};

// The steps shown on the tracking timeline, in order
export const TIMELINE: { status: string; label: string; timeField: string | null }[] = [
  { status: "matched", label: "Booked", timeField: null },
  { status: "en_route", label: "On the way", timeField: "en_route_at" },
  { status: "on_site", label: "On site", timeField: "on_site_at" },
  { status: "completed", label: "Completed", timeField: "completed_at" },
  { status: "confirmed", label: "Approved", timeField: "confirmed_at" },
];

export const TIMELINE_ORDER = ["matched", "en_route", "on_site", "completed", "confirmed"];

// Statuses where things change often, so the job page refreshes itself
export const LIVE_STATUSES = ["matched", "en_route", "on_site", "completed", "disputed"];

export const DISPUTE_REASONS: { value: string; label: string }[] = [
  { value: "no_show", label: "They didn't show up" },
  { value: "incomplete", label: "The job wasn't finished" },
  { value: "quality", label: "Poor quality work" },
  { value: "damage", label: "Something was damaged" },
  { value: "other", label: "Something else" },
];

export const DISPUTE_RESOLUTIONS: { value: string; label: string }[] = [
  { value: "redo", label: "Come back and re-do it" },
  { value: "refund", label: "Refund (full or partial)" },
  { value: "other", label: "Something else" },
];

export const DISPUTE_STATUS_LABELS: Record<string, string> = {
  open: "Waiting for the company to respond",
  redo_scheduled: "Re-do scheduled",
  refunded: "Refunded",
  resolved: "Resolved",
};
