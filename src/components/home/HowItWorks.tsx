"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { Season } from "@/lib/constants";
import { SERVICE_DETAILS } from "@/lib/services";
import { T } from "@/lib/i18n";

const STEP_MS = 6000; // how long each step shows before moving on (matches --animate-progress)

/* ---------- Small inline icons ---------- */
function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-6 w-6" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.6l1.2-1.8A1.5 1.5 0 0 1 9.6 3.5h4.8a1.5 1.5 0 0 1 1.3.7L16.9 6h1.6A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-9Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-6 w-6" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.8 4.9L18.7 9.7l-4.9 1.8L12 16.4l-1.8-4.9L5.3 9.7l4.9-1.8L12 3Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </svg>
  );
}
function TeamIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-6 w-6" aria-hidden>
      <circle cx="9" cy="8" r="3.2" />
      <path strokeLinecap="round" d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5" />
      <circle cx="17" cy="9" r="2.5" />
      <path strokeLinecap="round" d="M16.5 14.2c2.4.2 4 1.7 4.5 4.3" />
    </svg>
  );
}

const steps = [
  {
    title: "Describe it or snap a photo",
    text: "Tell us what needs doing in a sentence or two, or take a quick photo of your driveway or yard. It takes about a minute.",
    icon: <CameraIcon />,
  },
  {
    title: "Get an instant upfront price",
    text: "Seasonly prices the job from your property size, the service, timing and snow depth, so you see a fair range before you book.",
    icon: <SparkleIcon />,
  },
  {
    title: "Choose a local pro",
    text: "Nearby companies that offer the service respond with a price. Compare them and pick the one that suits you.",
    icon: <TeamIcon />,
  },
];

/* ---------- Example data shown in the preview window ---------- */
const example = {
  winter: {
    photo: SERVICE_DETAILS.winter[1].image,
    service: "Driveway plowing",
    location: "Toronto, ON",
    timing: "Tomorrow morning",
    details: "Two-car driveway and front walkway, about 20 cm of snow. Needs to be done before 7am.",
    size: "Medium",
    time: "~45 min",
    price: "$45 – $65",
    findings: ["Two-car driveway (about 60 m²)", "Front walkway and 3 steps", "Heavy, wet snow"],
    companies: [
      { name: "North Shore Snow Co.", initials: "NS", note: "Can start at 6:00am", price: "$55" },
      { name: "Maple Plow Crew", initials: "MP", note: "Can start at 6:30am", price: "$60" },
      { name: "Ridgeway Property Care", initials: "RP", note: "Can start at 7:15am", price: "$50" },
    ],
  },
  summer: {
    photo: SERVICE_DETAILS.summer[0].image,
    service: "Lawn mowing",
    location: "Toronto, ON",
    timing: "This week",
    details: "Front and back lawn, about 300 m². Edge along the driveway and bag the clippings.",
    size: "Medium",
    time: "~1 hr",
    price: "$50 – $75",
    findings: ["Front and back lawn (about 300 m²)", "Edging along the driveway", "Clippings bagged and removed"],
    companies: [
      { name: "Greenline Lawn Care", initials: "GL", note: "Available Thursday", price: "$60" },
      { name: "Cedar & Stone Landscaping", initials: "CS", note: "Available Friday", price: "$70" },
      { name: "Weekend Yard Pros", initials: "WY", note: "Available Saturday", price: "$55" },
    ],
  },
};

const tone = {
  winter: { icon: "bg-sky-500 text-white", glow: "from-sky-500/40", text: "text-sky-600", soft: "bg-sky-50 text-sky-700", button: "bg-sky-600", bar: "bg-sky-400" },
  summer: { icon: "bg-green-500 text-white", glow: "from-green-500/40", text: "text-green-600", soft: "bg-green-50 text-green-700", button: "bg-green-600", bar: "bg-green-400" },
};

export default function HowItWorks({ season }: { season: Season }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const t = tone[season];
  const ex = example[season];

  // Move to the next step automatically (unless paused or the user prefers reduced motion)
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % steps.length), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [active, paused]);

  return (
    <section
      id="how"
      className="bg-slate-950 py-24 text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 lg:grid-cols-2">
        {/* ---------- Steps ---------- */}
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-white/50"><T>{"How it works"}</T></p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl"><T>{"From request to cleared in three steps."}</T></h2>
          <p className="mt-3 max-w-lg text-white/70"><T>{"No phone calls, no chasing quotes. Seasonly does the legwork for you."}</T></p>

          <ol className="mt-10 space-y-3">
            {steps.map((step, i) => {
              const isActive = active === i;
              return (
                <li key={step.title}>
                  <button
                    onClick={() => setActive(i)}
                    aria-current={isActive ? "step" : undefined}
                    className={`relative w-full overflow-hidden rounded-2xl p-5 text-left transition ${
                      isActive ? "bg-white/10 ring-1 ring-white/15" : "hover:bg-white/5"
                    }`}
                  >
                    <div className="flex gap-4">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                          isActive ? t.icon : "bg-white/10 text-white/60"
                        }`}
                      >
                        {step.icon}
                      </span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-white/40">Step {i + 1}</p>
                        <h3 className={`mt-1 text-lg font-semibold ${isActive ? "text-white" : "text-white/70"}`}>
                          <T>{step.title}</T>
                        </h3>
                        <p
                          className={`overflow-hidden text-sm leading-relaxed text-white/70 transition-all duration-500 ${
                            isActive ? "mt-2 max-h-40 opacity-100" : "max-h-0 opacity-0"
                          }`}
                        >
                          <T>{step.text}</T>
                        </p>
                      </div>
                    </div>
                    {isActive && (
                      <span
                        key={`${season}-${i}`}
                        style={{ animationPlayState: paused ? "paused" : "running" }}
                        className={`absolute bottom-0 left-0 h-0.5 animate-progress motion-reduce:hidden ${t.bar}`}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>

          <Link
            href={`/request?season=${season}`}
            className="mt-10 inline-flex rounded-full bg-white px-7 py-3.5 font-semibold text-slate-900 shadow transition hover:bg-white/90"
          >
            <T>{"Start a request"}</T>
          </Link>
        </div>

        {/* ---------- Preview window ---------- */}
        <div className="relative">
          <div className={`absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br ${t.glow} to-transparent blur-3xl`} />
          <div className="relative overflow-hidden rounded-3xl bg-white text-slate-900 shadow-2xl">
            <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
              <span className="h-3 w-3 rounded-full bg-red-400" />
              <span className="h-3 w-3 rounded-full bg-amber-400" />
              <span className="h-3 w-3 rounded-full bg-green-400" />
              <span className="ml-3 text-xs font-medium text-slate-400">Seasonly · Step {active + 1} of 3</span>
              <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"><T>{"Example"}</T></span>
            </div>

            <div key={`${season}-${active}`} className="min-h-[25rem] animate-fade-up p-6 motion-reduce:animate-none" aria-live="polite">
              {active === 0 && (
                <Panel title={<T>{"New request"}</T>}>
                  <div className="flex gap-4">
                    <div className="relative h-28 w-36 shrink-0 overflow-hidden rounded-xl">
                      <Image src={ex.photo} alt="" fill sizes="144px" className="object-cover" />
                    </div>
                    <div className="space-y-2 text-sm">
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${t.soft}`}><T>{ex.service}</T></span>
                      <p className="text-slate-500">
                        {ex.location} · <T>{ex.timing}</T>
                      </p>
                    </div>
                  </div>
                  <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700"><T>{ex.details}</T></p>
                  <div className={`mt-5 rounded-xl py-3 text-center text-sm font-semibold text-white ${t.button}`}><T>{"Send request"}</T></div>
                </Panel>
              )}

              {active === 1 && (
                <Panel
                  title={
                    <span className="flex items-center gap-2">
                      <span className={t.text}>
                        <SparkleIcon />
                      </span>
                      <T>{"Instant estimate"}</T>
                    </span>
                  }
                >
                  <dl className="grid grid-cols-3 gap-3">
                    <Stat label="Job size" value={ex.size} />
                    <Stat label="Time" value={ex.time} />
                    <Stat label="Fair price" value={ex.price} highlight={t.text} />
                  </dl>
                  <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-400"><T>{"What the estimate includes"}</T></p>
                  <ul className="mt-3 space-y-2.5">
                    {ex.findings.map((finding) => (
                      <li key={finding} className="flex items-center gap-3 text-sm text-slate-700">
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${t.soft}`}>✓</span>
                        <T>{finding}</T>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span><T>{"Confidence"}</T></span>
                      <span className="font-semibold text-slate-700"><T>{"High"}</T></span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full w-[85%] rounded-full ${t.bar}`} />
                    </div>
                  </div>
                </Panel>
              )}

              {active === 2 && (
                <Panel title={<T>{"3 companies responded"}</T>}>
                  <ul className="space-y-3">
                    {ex.companies.map((company, i) => (
                      <li
                        key={company.name}
                        className={`flex items-center gap-4 rounded-2xl p-4 ring-1 ${
                          i === 0 ? "bg-slate-50 ring-slate-200" : "ring-slate-100"
                        }`}
                      >
                        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${t.soft}`}>
                          {company.initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{company.name}</p>
                          <p className="text-xs text-slate-500"><T>{company.note}</T></p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold">{company.price}</p>
                          {i === 0 && <p className={`text-xs font-semibold ${t.text}`}><T>{"Best match"}</T></p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className={`mt-5 rounded-xl py-3 text-center text-sm font-semibold text-white ${t.button}`}>
                    <T vars={{ name: ex.companies[0].name }}>{"Accept {name}"}</T>
                  </div>
                </Panel>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Panel({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-5 text-lg font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <dt className="text-xs text-slate-400"><T>{label}</T></dt>
      <dd className={`mt-1 font-bold ${highlight ?? "text-slate-900"} ${highlight ? "text-base" : ""}`}><T>{value}</T></dd>
    </div>
  );
}
