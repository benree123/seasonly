import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

// Shared layout for Terms and Privacy
export default function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: { heading: string; body: string[] }[];
}) {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <SiteHeader />
      <section className="bg-gradient-to-br from-sky-50 via-white to-emerald-50">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-600">Legal</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-slate-500">Last updated {updated}</p>
          <p className="mt-6 text-lg leading-relaxed text-slate-600">{intro}</p>
        </div>
      </section>
      <article className="mx-auto max-w-3xl px-6 py-14">
        <nav className="mb-12 rounded-2xl bg-slate-50 p-6 text-sm">
          <p className="font-semibold">On this page</p>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {sections.map((s, i) => (
              <li key={s.heading}>
                <a href={`#s${i + 1}`} className="text-sky-700 hover:text-sky-600">
                  {i + 1}. {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="space-y-10">
          {sections.map((s, i) => (
            <section key={s.heading} id={`s${i + 1}`} className="scroll-mt-24">
              <h2 className="text-xl font-bold">
                {i + 1}. {s.heading}
              </h2>
              {s.body.map((p) => (
                <p key={p.slice(0, 40)} className="mt-3 leading-relaxed text-slate-600">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </article>
      <SiteFooter />
    </main>
  );
}
