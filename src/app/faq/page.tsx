import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { FAQ_GROUPS } from "@/lib/faq";
import { FaqGroups, FaqTopicLinks } from "./FaqSections";
import { T } from "@/lib/i18n";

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


export default function FaqPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <SiteHeader />

      <section className="bg-gradient-to-br from-sky-50 via-white to-emerald-50">
        <div className="mx-auto max-w-4xl px-6 py-16 text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"Help centre"}</T></p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl"><T>{"Frequently asked questions"}</T></h1>
          <p className="mt-4 text-lg text-slate-600"><T>{"Everything you need to know about booking, plans and how Seasonly works."}</T></p>
          <FaqTopicLinks />
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-14 px-6 py-16">
        <FaqGroups />

        <div className="rounded-3xl bg-gradient-to-r from-sky-600 to-emerald-600 p-8 text-center text-white shadow-xl">
          <h2 className="text-2xl font-bold"><T>{"Still have a question?"}</T></h2>
          <p className="mt-2 text-white/85"><T>{"Our team replies within 1 business day."}</T></p>
          <Link href="/contact" className="mt-5 inline-block rounded-full bg-white px-6 py-3 font-semibold text-slate-900">
            <T>{"Contact us"}</T>
          </Link>
        </div>
      </div>

      <SiteFooter />
    </main>
  );
}
