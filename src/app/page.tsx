"use client";

import Link from "next/link";
import { useState } from "react";
import SiteFooter from "@/components/SiteFooter";
import FaqItem from "@/components/FaqItem";
import PhoneMockup from "@/components/home/PhoneMockup";
import MarketingHeader, { type Season } from "@/components/marketing/MarketingHeader";
import { TRUST } from "@/components/marketing/sections";
import ContactForm from "@/app/contact/ContactForm";
import { homeFaqsFor } from "@/lib/faq";
import { T, useLocale } from "@/lib/i18n";

// The homepage stays short: the hero, then FAQ and Contact us.
// Services, AI features, How it works, For companies and Pricing each have their own page in the header.

const HERO = {
  winter: {
    label: "❄ Winter",
    headline: "Snow cleared before you wake up.",
    sub: "Snap a photo or just say what you need. Seasonly's AI prices the job in seconds, matches you with vetted local snow crews, and checks the work before you pay.",
    cta: "Book snow removal",
    button: "bg-sky-500 hover:bg-sky-400",
    glow: "bg-sky-500/30",
  },
  summer: {
    label: "🌿 Summer",
    headline: "A greener yard, without the weekend work.",
    sub: "Snap a photo or just say what you need. Seasonly's AI prices the job in seconds, matches you with trusted local landscapers, and checks the work before you pay.",
    cta: "Book lawn care",
    button: "bg-emerald-500 hover:bg-emerald-400",
    glow: "bg-emerald-500/30",
  },
};


export default function Home() {
  const [season, setSeason] = useState<Season>("winter");
  const h = HERO[season];
  const { locale } = useLocale();

  return (
    <main className="min-h-screen bg-white pb-20 text-slate-900 sm:pb-0">
      <MarketingHeader season={season} />

      {/* ---------- HERO ---------- */}
      <section className="relative isolate overflow-hidden bg-[#081a2e] text-white">
        <div className={`pointer-events-none absolute -left-40 top-10 -z-10 h-[30rem] w-[30rem] rounded-full blur-3xl transition-colors duration-700 ${h.glow}`} />
        <div className="pointer-events-none absolute -right-20 bottom-0 -z-10 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:24px_24px]" />

        <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 pb-24 pt-14 lg:grid-cols-[1.15fr_1fr] lg:pt-20">
          <div>
            <a
              href="/ai"
              className="mb-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-500/25 to-sky-500/25 px-4 py-1.5 text-sm font-semibold text-white ring-1 ring-violet-300/40 backdrop-blur transition hover:ring-violet-200/70"
            >
              <span className="rounded-full bg-violet-500 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">AI</span>
              <T>{"The AI-powered platform for snow & lawn care"}</T>
              <span aria-hidden>→</span>
            </a>
            <br />
            {/* Season switch */}
            <div className="inline-flex rounded-full bg-white/10 p-1 ring-1 ring-white/15">
              {(["winter", "summer"] as Season[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setSeason(s)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    season === s ? "bg-white text-slate-900 shadow" : "text-white/75 hover:text-white"
                  }`}
                >
                  <T>{HERO[s].label}</T>
                </button>
              ))}
            </div>

            <h1 key={season} className="mt-7 max-w-2xl animate-fade-up text-5xl font-bold leading-[1.04] tracking-tight md:text-6xl">
              <T>{h.headline}</T>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75"><T>{h.sub}</T></p>

            {/* Two paths */}
            <div className="mt-10 grid max-w-2xl gap-4 sm:grid-cols-2">
              <Link
                href={`/request?season=${season}`}
                className="group rounded-3xl bg-white p-6 text-slate-900 shadow-2xl transition hover:-translate-y-1"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400"><T>{"For homeowners"}</T></p>
                <p className="mt-2 text-lg font-bold"><T>{h.cta}</T></p>
                <p className="mt-1 text-sm text-slate-500"><T>{"Upfront price. Pay after the job."}</T></p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-sky-600">
                  <T>{"Book now"}</T>{" "}<span className="transition group-hover:translate-x-1">→</span>
                </span>
              </Link>
              <Link
                href="/signup?role=company"
                className="group rounded-3xl bg-white/5 p-6 ring-1 ring-white/15 backdrop-blur transition hover:-translate-y-1 hover:bg-white/10"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-white/50"><T>{"For local companies"}</T></p>
                <p className="mt-2 text-lg font-bold"><T>{"Get jobs all year"}</T></p>
                <p className="mt-1 text-sm text-white/60"><T>{"Snow in winter, yards in summer."}</T></p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-300">
                  <T>{"Start earning"}</T>{" "}<span className="transition group-hover:translate-x-1">→</span>
                </span>
              </Link>
            </div>
            <a href="/ai#voice" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-violet-200 hover:text-white">
              <T>{"🎙️ Or just say what you need: try AI voice booking →"}</T>
            </a>
          </div>

          <PhoneMockup season={season} />
        </div>

        {/* Trust strip */}
        <div className="border-t border-white/10 bg-white/[0.03]">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-6 py-6 text-sm text-white/75 md:grid-cols-4">
            {TRUST.map((t) => (
              <p key={t.text} className="flex items-center gap-2">
                <span className="text-lg">{t.icon}</span>
                <T>{t.text}</T>
              </p>
            ))}
          </div>
        </div>
      </section>


      {/* ---------- FAQ + CONTACT US (side by side on big screens) ---------- */}
      <section id="faq" className="scroll-mt-20 bg-slate-50 py-20">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"FAQ"}</T></p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl"><T>{"Questions? We've got answers"}</T></h2>
            <div className="mt-8 space-y-3">
              {homeFaqsFor(locale).map((item) => (
                <FaqItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
            <Link href="/faq" className="mt-6 inline-block font-semibold text-sky-600 hover:text-sky-500">
              <T>{"See all questions →"}</T>
            </Link>
          </div>

          <div id="contact" className="scroll-mt-24">
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"Contact us"}</T></p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl"><T>{"Talk to a real person"}</T></h2>
            <p className="mt-3 text-slate-600">
              <T>{"Send us a message and a real person on the Seasonly team will reply within 1 business day."}</T>
            </p>
            <div className="mt-8">
              <ContactForm />
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />

      {/* ---------- Mobile sticky "Book now" ---------- */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:hidden">
        <Link href={`/request?season=${season}`} className={`block rounded-full py-3.5 text-center font-semibold text-white shadow-lg ${h.button}`}>
          <T>{h.cta}</T>
        </Link>
      </div>
    </main>
  );
}
