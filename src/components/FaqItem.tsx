// One question that opens and closes (works without JavaScript)
export default function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-2xl bg-white shadow-sm ring-1 ring-slate-100 transition open:shadow-md open:ring-sky-200">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-semibold [&::-webkit-details-marker]:hidden">
        {q}
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg text-slate-500 transition group-open:rotate-45 group-open:bg-sky-600 group-open:text-white">
          +
        </span>
      </summary>
      <p className="px-6 pb-6 leading-relaxed text-slate-600">{a}</p>
    </details>
  );
}
