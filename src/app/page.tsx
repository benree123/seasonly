"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

type Season = "winter" | "summer";

const content = {
  winter: {
    label: "Winter",
    image: "https://images.unsplash.com/photo-1583381707695-676570b40d38?w=2400&q=80",
    imageAlt: "Snow-covered blue house surrounded by snowy evergreen trees",
    eyebrow: "Snow removal",
    headline: "Wake up to a cleared driveway.",
    sub: "Describe the job or upload a photo. Seasonly's AI sizes up the work, estimates a fair price and matches you with reliable local snow crews.",
    cta: "Request snow removal",
    services: [
      { title: "Driveway plowing", text: "Fast clearing so you can get out the door on time." },
      { title: "Walkways & steps", text: "Hand shoveling for paths, porches and entrances." },
      { title: "Salting & de-icing", text: "Prevent slips and ice build-up after every storm." },
    ],
    estimate: { job: "Two-car driveway + front walkway", size: "Medium · ~45 min", price: "$45 – $65" },
    accent: "text-sky-600",
    button: "bg-sky-600 hover:bg-sky-500",
    soft: "bg-sky-50 text-sky-700",
  },
  summer: {
    label: "Summer",
    image: "https://images.unsplash.com/photo-1773427635639-ae852705e4a0?w=2400&q=80",
    imageAlt: "House with a freshly mowed, striped green lawn",
    eyebrow: "Lawn & landscaping",
    headline: "A greener yard, without the weekend work.",
    sub: "Tell us what your yard needs or upload a photo. Seasonly's AI sizes up the job, estimates a fair price and finds the right local landscaper.",
    cta: "Request yard work",
    services: [
      { title: "Lawn mowing", text: "Weekly or one-time cuts with clean edging." },
      { title: "Hedges & gardens", text: "Trimming, weeding, planting and mulching." },
      { title: "Yard cleanup", text: "Leaves, branches and seasonal cleanups." },
    ],
    estimate: { job: "Front & back lawn mowing + edging", size: "Medium · ~1 hr", price: "$50 – $75" },
    accent: "text-green-600",
    button: "bg-green-600 hover:bg-green-500",
    soft: "bg-green-50 text-green-700",
  },
};

const steps = [
  { title: "Describe it or snap a photo", text: "Type a quick note about the job or upload a picture of your driveway or yard." },
  { title: "AI estimates the job", text: "Get the job size, time needed and a fair price range in seconds." },
  { title: "Get matched with local pros", text: "See the best nearby companies and why each one is a good fit." },
];

export default function Home() {
  const [season, setSeason] = useState<Season>("winter");
  const c = content[season];

  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* ---------- HERO ---------- */}
      <section className="relative isolate min-h-[92vh] overflow-hidden">
        {/* Both photos are stacked; the active season fades in */}
        {(["winter", "summer"] as Season[]).map((s) => (
          <Image
            key={s}
            src={content[s].image}
            alt={content[s].imageAlt}
            fill
            priority
            sizes="100vw"
            className={`-z-20 object-cover transition-opacity duration-700 ${
              season === s ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
        {/* Dark overlay so white text is readable */}
                <div className="absolute inset-0 -z-10 bg-slate-950/60 lg:bg-transparent lg:bg-gradient-to-r lg:from-slate-950/85 lg:via-slate-950/55 lg:to-slate-950/10" />

        {/* Navbar */}
        <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <Link href="/" className="text-2xl font-bold tracking-tight text-white">
            Seasonly
          </Link>

          <nav className="hidden gap-8 text-sm font-medium text-white/80 md:flex">
            <a href="#services" className="hover:text-white">Services</a>
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#pros" className="hover:text-white">For companies</a>
          </nav>

          <div className="flex items-center gap-3">
          {/* Season toggle */}
          <div className="flex rounded-full bg-white/10 p-1 ring-1 ring-white/20 backdrop-blur">
            {(["winter", "summer"] as Season[]).map((s) => (
              <button
                key={s}
                onClick={() => setSeason(s)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  season === s ? "bg-white text-slate-900 shadow" : "text-white/80 hover:text-white"
                }`}
              >
                {content[s].label}
              </button>
            ))}
          </div>
          <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-white/90 hover:text-white sm:block">
            Log in
          </Link>
          <Link href="/signup" className="hidden rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow hover:bg-white/90 md:block">
            Sign up
          </Link>
          </div>
        </header>

        {/* Hero content */}
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-24 pt-16 lg:grid-cols-[1.3fr_1fr] lg:pt-24">
          <div>
            <span className="inline-flex rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white ring-1 ring-white/20 backdrop-blur">
              AI-powered · {c.eyebrow}
            </span>
            <h1 className="mt-6 max-w-2xl text-5xl font-bold leading-[1.05] tracking-tight text-white md:text-6xl">
              {c.headline}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">{c.sub}</p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/request"
                className={`rounded-full px-7 py-3.5 font-semibold text-white shadow-lg transition ${c.button}`}
              >
                {c.cta}
              </Link>
              <Link
                href="/signup?role=company"
                className="rounded-full bg-white/10 px-7 py-3.5 font-semibold text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/20"
              >
                I run a service company
              </Link>
            </div>
          </div>

          {/* Example AI estimate card */}
          <div className="rounded-3xl bg-white/95 p-6 shadow-2xl backdrop-blur lg:ml-auto lg:w-96">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-500">Example AI estimate</span>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${c.soft}`}>Instant</span>
            </div>
            <p className="mt-4 text-lg font-semibold">{c.estimate.job}</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-400">Job size</dt>
                <dd className="mt-1 font-medium">{c.estimate.size}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-400">Price range</dt>
                <dd className={`mt-1 text-xl font-bold ${c.accent}`}>{c.estimate.price}</dd>
              </div>
            </dl>
            <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">
              Then matched with nearby companies in seconds.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- SERVICES ---------- */}
      <section id="services" className="mx-auto max-w-7xl px-6 py-24">
        <p className={`text-sm font-semibold uppercase tracking-wider ${c.accent}`}>{c.eyebrow}</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
          Popular {c.label.toLowerCase()} services
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {c.services.map((service, i) => (
            <div
              key={service.title}
              className="rounded-2xl border border-slate-100 p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl font-bold ${c.soft}`}>
                {i + 1}
              </div>
              <h3 className="mt-5 text-lg font-semibold">{service.title}</h3>
              <p className="mt-2 leading-relaxed text-slate-600">{service.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- HOW IT WORKS ---------- */}
      <section id="how" className="bg-slate-50 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">How Seasonly works</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {steps.map((step, i) => (
              <div key={step.title}>
                <div className={`text-5xl font-bold ${c.accent}`}>0{i + 1}</div>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-slate-600">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- FOR COMPANIES ---------- */}
      <section id="pros" className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col items-start justify-between gap-8 rounded-3xl bg-slate-900 p-10 text-white md:flex-row md:items-center md:p-14">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Run a snow removal or landscaping company?</h2>
            <p className="mt-3 max-w-xl text-white/70">
              Get matched with local customers year-round: snow jobs in winter, yard work in summer.
            </p>
          </div>
          <Link
            href="/signup?role=company"
            className="shrink-0 rounded-full bg-white px-7 py-3.5 font-semibold text-slate-900 shadow transition hover:bg-white/90"
          >
            Sign up as a company
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-10 text-center text-sm text-slate-500">
        © 2026 Seasonly · Photos from Unsplash
      </footer>
    </main>
  );
}