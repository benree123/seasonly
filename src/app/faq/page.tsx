import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import FaqItem from "@/components/FaqItem";
import { FAQ_GROUPS } from "@/lib/faq";

export const metadata: Metadata = {
  title: "FAQ · Seasonly",
  description: "Answers about booking, plans, payments, Storm Autopilot, safety and joining Seasonly as a company.",
};

// Lets Google show these questions directly in search results
const structuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_GROUPS.flatMap((g) => g.items).map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const slug = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, "-");

export default function FaqPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <SiteHeader />

      <section className="bg-gradient-to-br from-sky-50 via-white to-emerald-50">
        <div className="mx-auto max-w-4xl px-6 py-16 text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-600">Help centre</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Frequently asked questions</h1>
          <p className="mt-4 text-lg text-slate-600">Everything you need to know about booking, plans and how Seasonly works.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {FAQ_GROUPS.map((g) => (
              <a
                key={g.title}
                href={`#${slug(g.title)}`}
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:ring-sky-300"
              >
                {g.icon} {g.title}
              </a>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-14 px-6 py-16">
        {FAQ_GROUPS.map((group) => (
          <section key={group.title} id={slug(group.title)} className="scroll-mt-24">
            <h2 className="flex items-center gap-3 text-2xl font-bold">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-xl shadow-sm ring-1 ring-slate-100">
                {group.icon}
              </span>
              {group.title}
            </h2>
            <div className="mt-6 space-y-3">
              {group.items.map((item) => (
                <FaqItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </section>
        ))}

        <div className="rounded-3xl bg-gradient-to-r from-sky-600 to-emerald-600 p-8 text-center text-white shadow-xl">
          <h2 className="text-2xl font-bold">Still have a question?</h2>
          <p className="mt-2 text-white/85">Our team replies within 1 business day.</p>
          <Link href="/contact" className="mt-5 inline-block rounded-full bg-white px-6 py-3 font-semibold text-slate-900">
            Contact us
          </Link>
        </div>
      </div>

      <SiteFooter />
    </main>
  );
}
