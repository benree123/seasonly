import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { SEASON_IMAGES } from "@/lib/constants";
import { T } from "@/lib/i18n";

export const metadata: Metadata = { title: "About us · Seasonly" };

const VALUES = [
  {
    icon: "🛡️",
    title: "Trust first",
    text: "Every company is checked for insurance and a business licence. Every job needs before-and-after photo proof, and the Seasonly Guarantee covers you if something goes wrong.",
  },
  {
    icon: "🌦️",
    title: "Weather-smart",
    text: "Storm Autopilot books snow clearing before the storm hits. Grass Clock tracks how fast your lawn is growing. We plan around Canadian weather so you don't have to.",
  },
  {
    icon: "🤝",
    title: "Fair for local pros",
    text: "Upfront prices, fast payouts and low fees keep small snow and landscaping businesses profitable, so the best crews stay busy all year.",
  },
  {
    icon: "🍁",
    title: "Built for Canada",
    text: "Prices in Canadian dollars, GST/HST handled on every invoice, and services designed for long winters and short, busy summers.",
  },
];

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <SiteHeader />

      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-sky-50 via-white to-emerald-50">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"About Seasonly"}</T></p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
              <T>{"One trusted crew for"}</T>{" "}
              <span className="bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent"><T>{"every season"}</T></span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-600">
              <T>{"Most Canadian homeowners juggle two different companies a year: one for snow, one for the lawn. Finding a reliable one in the middle of a storm is stressful, and small operators lose months of income between seasons. Seasonly fixes both sides with one app that switches with the weather."}</T>
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/request" className="rounded-full bg-sky-600 px-6 py-3 font-semibold text-white shadow-lg hover:bg-sky-500">
                <T>{"Book a service"}</T>
              </Link>
              <Link href="/signup?role=company" className="rounded-full px-6 py-3 font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-white">
                <T>{"Join as a company"}</T>
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {(["winter", "summer"] as const).map((season, i) => (
              <div key={season} className={`relative h-80 overflow-hidden rounded-3xl shadow-xl ${i === 1 ? "mt-12" : ""}`}>
                <Image
                  src={SEASON_IMAGES[season]}
                  alt={season === "winter" ? "Snow-covered home in winter" : "Green lawn in summer"}
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Mission ---------- */}
      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h2 className="text-3xl font-bold tracking-tight"><T>{"Our mission"}</T></h2>
        <p className="mt-5 text-lg leading-relaxed text-slate-600">
          <T>{"To make outdoor home care in Canada simple, safe and predictable: clear prices before you book, real-time tracking while the crew works, photo proof when they're done, and fair pay for the local businesses doing the work."}</T>
        </p>
      </section>

      {/* ---------- Values ---------- */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight"><T>{"What we stand for"}</T></h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((value) => (
              <div key={value.title} className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-1 hover:shadow-md">
                <p className="text-3xl">{value.icon}</p>
                <h3 className="mt-4 text-lg font-bold"><T>{value.title}</T></h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600"><T>{value.text}</T></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="rounded-3xl bg-gradient-to-r from-sky-600 to-emerald-600 p-10 text-white shadow-xl md:flex md:items-center md:justify-between md:p-14">
          <div>
            <h2 className="text-3xl font-bold tracking-tight"><T>{"Questions or partnership ideas?"}</T></h2>
            <p className="mt-2 text-white/80"><T>{"We'd love to hear from homeowners, crews and communities across Canada."}</T></p>
          </div>
          <Link href="/contact" className="mt-6 inline-block rounded-full bg-white px-7 py-3.5 font-semibold text-slate-900 shadow md:mt-0">
            <T>{"Contact us"}</T>
          </Link>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
