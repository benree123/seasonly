import type { Inspection } from "@/lib/inspection";

const VERDICT = {
  pass: { label: "Passed", style: "bg-green-100 text-green-800", box: "bg-green-50 ring-green-100" },
  check: { label: "Needs a look", style: "bg-amber-100 text-amber-800", box: "bg-amber-50 ring-amber-100" },
  unclear: { label: "Couldn't tell", style: "bg-slate-100 text-slate-700", box: "bg-slate-50 ring-slate-200" },
};
const ICON = { done: "✓", missed: "✗", unclear: "?" };
const ICON_STYLE = { done: "bg-green-600 text-white", missed: "bg-red-500 text-white", unclear: "bg-slate-300 text-slate-700" };

// Result of the AI inspector (before vs after photo)
export default function InspectionCard({ inspection, forCrew = false }: { inspection: Inspection; forCrew?: boolean }) {
  const v = VERDICT[inspection.verdict];
  return (
    <div className={`rounded-2xl p-5 text-sm ring-1 ${v.box}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">✨ AI inspection</p>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${v.style}`}>
          {v.label}
          {inspection.verdict !== "unclear" && ` · ${inspection.score}% complete`}
        </span>
      </div>
      {inspection.summary && <p className="mt-2 text-slate-700">{inspection.summary}</p>}
      {inspection.checklist.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {inspection.checklist.map((c) => (
            <li key={c.item} className="flex items-center gap-2.5">
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${ICON_STYLE[c.status]}`}>
                {ICON[c.status]}
              </span>
              {c.item}
            </li>
          ))}
        </ul>
      )}
      {forCrew && inspection.verdict === "unclear" && (
        <p className="mt-3 rounded-xl bg-white/80 p-3 text-slate-700">
          📸 Retake the after photo so the whole work area is clearly visible, in good light.
        </p>
      )}
      {forCrew && inspection.issues.length > 0 && (
        <div className="mt-3 rounded-xl bg-white/80 p-3">
          <p className="font-semibold text-amber-900">Fix before you leave:</p>
          <ul className="mt-1 space-y-0.5 text-amber-900/90">
            {inspection.issues.map((i) => (
              <li key={i}>• {i}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">AI checks can be wrong; the homeowner always has the final say.</p>
    </div>
  );
}
