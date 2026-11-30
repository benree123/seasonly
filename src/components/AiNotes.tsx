import type { PhotoAssessment } from "@/lib/photoQuote";

// What the AI noticed in the homeowner's photo (shown to companies and on the job page)
export default function AiNotes({ assessment, compact = false }: { assessment: PhotoAssessment | null | undefined; compact?: boolean }) {
  if (!assessment || !assessment.relevant) return null;
  const notes = [assessment.area, ...assessment.observations].filter(Boolean);
  if (notes.length === 0) return null;
  return (
    <div className={`rounded-xl bg-violet-50 ring-1 ring-violet-100 ${compact ? "mt-3 px-3 py-2 text-xs" : "mt-4 p-4 text-sm"}`}>
      <p className="font-semibold text-violet-900">
        ✨ AI noticed{" "}
        <span className="font-normal text-violet-700/80">
          ({assessment.confidence} confidence{assessment.needsSiteVisit ? ", may need a site check" : ""})
        </span>
      </p>
      <ul className={`mt-1 text-violet-900/85 ${compact ? "line-clamp-2" : "space-y-0.5"}`}>
        {(compact ? notes.slice(0, 3) : notes).map((n) => (
          <li key={n}>• {n}</li>
        ))}
      </ul>
    </div>
  );
}
