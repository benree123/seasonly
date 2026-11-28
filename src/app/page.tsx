"use client";

import { useState } from "react";
import Link from "next/link";

type Season = "winter" | "summer";

const content = {
  winter: {
    emoji: "❄️",
    label: "Winter",
    headline: "Snow removal, sorted before your morning coffee.",
    sub: "Describe the job or snap a photo of your driveway. Seasonly's AI estimates the work and matches you with trusted local crews.",
    cta: "Request snow removal",
    services: [
      { title: "Driveway plowing", text: "Cleared before you leave for work." },
      { title: "Sidewalk shoveling", text: "Safe paths for you and your neighbors." },
      { title: "Salting & de-icing", text: "Stop slips before they happen." },
    ],
    bg: "from-sky-100 via-white to-blue-50",
    button: "bg-sky-600 hover:bg-sky-700",
    accent: "text-sky-700",
  },
  summer: {
    emoji: "🌿",
    label: "Summer",
    headline: "A great-looking yard, without giving up your weekend.",
    sub: "Tell us what your yard needs or upload a photo. Seasonly's AI sizes up the job and finds the right local landscaper.",
    cta: "Request yard work",
    services: [
      { title: "Lawn mowing", text: "Weekly or one-time cuts." },
      { title: "Garden & hedge care", text: "Trimming, weeding and planting." },
      { title: "Yard cleanup", text: "Leaves, branches and seasonal cleanup." },
    ],
    bg: "from-green-100 via-white to-lime-50",
    button: "bg-green-600 hover:bg-green-700",
    accent: "text-green-700",
  },
};

const steps = [
  { title: "Describe it or snap a photo", text: "Type a quick note or upload a picture of the job." },
  { title: "AI estimates the job", text: "Get the job size, time needed and a fair price range in seconds." },
  { title: "Get matched with local pros", text: "See the best nearby companies and why they're a good fit." },
];

export default function Home() {
  const [season, setSeason] = useState<Season>("winter");
  const c = content[season];

  return (
    <main className={`min-h-screen bg-gradient-to-br ${c.bg} text-gray-900 transition-colors duration-500`}>
      {/* Top bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-2xl font-bold tracking-tight">
          {c.emoji} Seasonly
        </span>

        {/* Season toggle */}
        <div className="flex rounded-full bg-white p-1 shadow-sm ring-1 ring-gray-200">
          {(["winter", "summer"] as Season[]).map((s) => (
            <button
              key={s}
              onClick={() => setSeason(s)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                season === s ? `${content[s].button} text-white` : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {content[s].emoji} {content[s].label}
            </button>
          ))}
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-20">
        <p className={`mb-4 text-sm font-semibold uppercase tracking-wider ${c.accent}`}>
          AI-powered local services
        </p>
        <h1 className="max-w-3xl text-5xl font-extrabold leading-tight md:text-6xl">
          {c.headline}
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-gray-600">{c.sub}</p>
        <div className="mt-10 flex flex-wrap gap-4">
                    <Link href="/request" className={`rounded-full px-7 py-3 font-semibold text-white shadow-md transition ${c.button}`}>
            {c.cta}
          </Link>
          <button className="rounded-full bg-white px-7 py-3 font-semibold text-gray-800 shadow-sm ring-1 ring-gray-200 transition hover:bg-gray-50">
            I&apos;m a service company
          </button>
        </div>
      </section>

      {/* Services */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="mb-6 text-2xl font-bold">Popular {c.label.toLowerCase()} services</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {c.services.map((service) => (
            <div key={service.title} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100">
              <h3 className="text-lg font-semibold">{service.title}</h3>
              <p className="mt-2 text-gray-600">{service.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <h2 className="mb-6 text-2xl font-bold">How it works</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((step, i) => (
            <div key={step.title} className="rounded-2xl bg-white/70 p-6 ring-1 ring-gray-100">
              <div className={`mb-3 text-3xl font-extrabold ${c.accent}`}>{i + 1}</div>
              <h3 className="text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-gray-600">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-gray-200 py-8 text-center text-sm text-gray-500">
               © 2026 Seasonly · Built by you
      </footer>
    </main>
  );
}