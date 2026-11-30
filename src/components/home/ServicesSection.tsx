"use client";

import Image from "next/image";
import Link from "next/link";
import { SEASONS, type Season } from "@/lib/constants";
import { SERVICE_DETAILS } from "@/lib/services";
import { T } from "@/lib/i18n";

const tone = {
  winter: {
    accent: "text-sky-600",
    tab: "bg-sky-600 text-white shadow",
    tag: "bg-sky-500/90",
    focus: "focus-visible:ring-sky-500",
    heading: "Everything snow, handled.",
  },
  summer: {
    accent: "text-green-600",
    tab: "bg-green-600 text-white shadow",
    tag: "bg-green-600/90",
    focus: "focus-visible:ring-green-500",
    heading: "Everything your yard needs.",
  },
};

export default function ServicesSection({
  season,
  onSeasonChange,
}: {
  season: Season;
  onSeasonChange: (season: Season) => void;
}) {
  const t = tone[season];

  return (
    <section id="services" className="mx-auto max-w-7xl px-6 py-24">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className={`text-sm font-semibold uppercase tracking-wider ${t.accent}`}><T>{"Services"}</T></p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl"><T>{t.heading}</T></h2>
          <p className="mt-3 max-w-xl text-slate-600">
            <T>{"Pick a service to start a request. Local companies that offer it will be able to respond."}</T>
          </p>
        </div>

        {/* Season tabs (synced with the toggle in the top bar) */}
        <div role="tablist" aria-label="Season" className="flex rounded-full bg-slate-100 p-1">
          {SEASONS.map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={season === s}
              onClick={() => onSeasonChange(s)}
              className={`rounded-full px-5 py-2 text-sm font-semibold capitalize transition ${
                season === s ? tone[s].tab : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <T>{s === "winter" ? "Winter" : "Summer"}</T>
            </button>
          ))}
        </div>
      </div>

      {/* `key` re-mounts the grid when the season changes, replaying the entrance animation */}
      <div key={season} className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {SERVICE_DETAILS[season].map((service, i) => (
          <Link
            key={service.name}
            href={`/request?season=${season}&service=${encodeURIComponent(service.name)}`}
            style={{ animationDelay: `${i * 90}ms` }}
            className={`group relative isolate flex h-[26rem] animate-fade-up flex-col justify-end overflow-hidden rounded-3xl p-6 text-white shadow-sm transition duration-300 hover:-translate-y-1.5 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-4 motion-reduce:animate-none ${t.focus}`}
          >
            <Image
              src={service.image}
              alt={service.alt}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="-z-20 object-cover transition duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/5 transition duration-300 group-hover:via-slate-950/60" />

            <span className={`absolute left-5 top-5 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur ${t.tag}`}>
              <T>{service.tag}</T>
            </span>

            <h3 className="text-xl font-semibold"><T>{service.name}</T></h3>
            <p className="mt-2 text-sm leading-relaxed text-white/80"><T>{service.description}</T></p>
            <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold transition duration-300 lg:translate-y-2 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100">
              <T>{"Request this service"}</T>
              <span aria-hidden className="transition group-hover:translate-x-1">
                →
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
