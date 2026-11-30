"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import SiteFooter from "@/components/SiteFooter";
import MarketingHeader, { type Season } from "./MarketingHeader";
import { T } from "@/lib/i18n";

const MOBILE_BUTTON: Record<Season, string> = {
  winter: "bg-sky-500 hover:bg-sky-400",
  summer: "bg-emerald-500 hover:bg-emerald-400",
};

// Shared frame for the public pages: dark header, a short page title, the content, the footer
export default function MarketingPage({
  season,
  eyebrow,
  title,
  intro,
  children,
}: {
  season: Season;
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-white pb-20 text-slate-900 sm:pb-0">
      <MarketingHeader season={season} />

      <section className="relative isolate overflow-hidden bg-[#081a2e] text-white">
        <div className="pointer-events-none absolute -left-32 -top-24 -z-10 h-80 w-80 rounded-full bg-sky-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 -z-10 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="mx-auto max-w-7xl px-6 py-16 md:py-20">
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-300"><T>{eyebrow}</T></p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight md:text-5xl"><T>{title}</T></h1>
          <p className="mt-5 max-w-2xl text-lg text-white/75"><T>{intro}</T></p>
        </div>
      </section>

      {children}

      <SiteFooter />

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:hidden">
        <Link href={`/request?season=${season}`} className={`block rounded-full py-3.5 text-center font-semibold text-white shadow-lg ${MOBILE_BUTTON[season]}`}>
          <T>{"Book now"}</T>
        </Link>
      </div>
    </main>
  );
}
