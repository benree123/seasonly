"use client";

import Link from "next/link";
import VoiceBooking from "@/components/home/VoiceBooking";
import { T } from "@/lib/i18n";
import type { Season } from "./MarketingHeader";

// The marketing sections, shared by the homepage and the public pages in the header menu

export const TRUST = [
  { icon: "✨", text: "AI at every step" },
  { icon: "🔒", text: "Payments secured by Stripe" },
  { icon: "🛡️", text: "Insured, verified pros" },
  { icon: "🍁", text: "Built for Canadian weather" },
];

// Everything the AI does, shown on the homepage (all of these are live in the app)
const AI_FEATURES = [
  { icon: "📸", title: "AI photo quote", text: "Snap your driveway or yard. AI sizes up the job, spots steps and slopes, and suggests the right service.", who: "homeowners" },
  { icon: "🎙️", title: "Voice booking", text: "Just say what you need. The AI understands, asks what's missing and gives you an upfront price out loud.", who: "homeowners" },
  { icon: "🔍", title: "AI inspector", text: "Compares before-and-after photos so missed spots are fixed before you're asked to pay.", who: "everyone" },
  { icon: "💬", title: "24/7 help assistant", text: "Answers questions instantly and checks on your own jobs, payments and plan.", who: "everyone" },
  { icon: "⚡", title: "Storm Autopilot", text: "Watches the forecast and books snow clearing or salting automatically, before the storm hits.", who: "homeowners" },
  { icon: "💰", title: "Quote coach", text: "Suggests a winning price with your chance of getting the job, based on real demand and weather.", who: "companies" },
  { icon: "📋", title: "Crew briefing", text: "A one-tap checklist for the crew: notes, photo insights, live weather and safety tips.", who: "companies" },
  { icon: "🌐", title: "English & French", text: "The AI speaks both languages and translates notes between homeowners and crews.", who: "everyone" },
];
const AI_STEPS = ["Describe or speak", "AI prices it", "Matched with pros", "AI checks the work", "Pay after"];

const PAY_POINTS = [
  { title: "Upfront price", text: "See a price range before you book, based on your property size, the service and the snow depth." },
  { title: "Reserved, not charged", text: "Booking holds the amount on your card so the crew knows the job is secured. Nothing is taken yet." },
  { title: "Photo proof first", text: "The crew uploads before-and-after photos. You approve the work, then the payment goes through." },
  { title: "Tips go 100% to the crew", text: "Add a tip when you approve. Every cent goes to the people who did the work." },
];

const PROPERTIES = [
  { icon: "🏡", title: "Homes", text: "Driveways, walkways, steps, lawns and gardens." },
  { icon: "🏘️", title: "Condos & townhouses", text: "Shared walkways, small yards and parking pads." },
  { icon: "🏪", title: "Small businesses", text: "Storefronts, entrances and small lots kept safe for customers." },
];

const WEATHER = [
  {
    icon: "⚡",
    title: "Storm Autopilot",
    text: "Set a snowfall trigger once. When the forecast passes it, we book your clearing automatically, before the storm hits.",
  },
  {
    icon: "🧊",
    title: "Freeze-thaw alerts",
    text: "Melting snow refreezing overnight? We request salting before your driveway turns into an ice rink.",
  },
  {
    icon: "🛡️",
    title: "Slip-and-Fall Shield",
    text: "Every winter job is logged with times, weather and photos: printable proof for your records or your insurer.",
  },
  {
    icon: "🌱",
    title: "Grass Clock",
    text: "Tracks how fast your lawn is growing from local temperature and rain, and tells you when to mow, aerate or clean up.",
  },
];

const PRO_STATS = [
  { value: "8%", label: "Seasonly fee with Pro" },
  { value: "12 mo", label: "of work: snow + landscaping" },
  { value: "Fast", label: "payouts to your bank via Stripe" },
];

const PRO_POINTS = [
  { title: "Jobs matched to your crew", text: "Smart matching sends you jobs that fit your services, equipment, crew size and service area." },
  { title: "Storm Radar", text: "See how many Autopilot homes are about to need you, up to 48 hours before the storm." },
  { title: "Payment secured upfront", text: "The customer's card is reserved at booking, so you never chase invoices." },
  { title: "Set your own prices", text: "Quote what you want, use surge pricing in big storms, and accept only the jobs you want." },
];

const CITIES = [
  "Toronto", "Ottawa", "Montréal", "Québec City", "Calgary", "Edmonton", "Winnipeg", "Halifax",
  "Hamilton", "Mississauga", "Kitchener-Waterloo", "London", "Saskatoon", "Regina", "Barrie", "Moncton",
];

export function AiSection() {
  return (
    <section id="ai" className="relative scroll-mt-20 overflow-hidden bg-white py-24">
      <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-violet-200/40 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-4 py-1.5 text-sm font-semibold text-violet-700 ring-1 ring-violet-100">
            ✨ <T>{"AI-powered SaaS"}</T>
          </p>
          <h2 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
            <T>{"AI at every step of the job"}</T>
          </h2>
          <p className="mt-4 text-lg text-slate-600">
            <T>{"Seasonly isn't just a booking app. AI prices the work, talks to customers, checks the results and coaches crews, so homeowners get it done faster and companies win more jobs."}</T>
          </p>
        </div>

        {/* The journey, with AI at each step */}
        <ol className="mx-auto mt-12 flex max-w-6xl flex-wrap items-center justify-center gap-2 text-sm font-semibold">
          {AI_STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-2">
              <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-sm ring-1 ring-slate-200">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-sky-500 text-xs text-white">
                  {i + 1}
                </span>
                <T>{step}</T>
              </span>
              {i < AI_STEPS.length - 1 && <span className="text-slate-300">→</span>}
            </li>
          ))}
        </ol>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {AI_FEATURES.map((f) => (
            <div
              key={f.title}
              className="group relative rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-1 hover:shadow-xl hover:ring-violet-200"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-50 to-sky-50 text-2xl ring-1 ring-violet-100">
                  {f.icon}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    f.who === "companies"
                      ? "bg-emerald-50 text-emerald-700"
                      : f.who === "homeowners"
                        ? "bg-sky-50 text-sky-700"
                        : "bg-violet-50 text-violet-700"
                  }`}
                >
                  <T>{f.who === "companies" ? "For companies" : f.who === "homeowners" ? "For homeowners" : "For everyone"}</T>
                </span>
              </div>
              <h3 className="mt-5 font-bold">
                <T>{f.title}</T>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                <T>{f.text}</T>
              </p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <a href="/ai#voice" className="rounded-full bg-gradient-to-r from-violet-600 to-sky-600 px-7 py-3.5 font-semibold text-white shadow-lg hover:opacity-95">
            🎙️ <T>{"Try the AI now, free"}</T>
          </a>
          <Link href="/plans" className="rounded-full px-7 py-3.5 font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
            <T>{"See plans"}</T>
          </Link>
        </div>
      </div>
    </section>
  );
}

export function VoiceSection() {
  return (
    <section id="voice" className="scroll-mt-20 bg-gradient-to-b from-violet-50/70 via-white to-white py-24">
      <div className="mx-auto max-w-7xl px-6">
        <VoiceBooking />
      </div>
    </section>
  );
}

export function PaySection({ season }: { season: Season }) {
  return (
    <section id="pay" className="scroll-mt-20 bg-slate-50 py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"Pay after the job"}</T></p>
          <h2 className="mt-2 text-4xl font-bold tracking-tight"><T>{"Secured before. Charged after."}</T></h2>
          <p className="mt-4 text-lg text-slate-600">
            <T>{"Fair for you and for the crew: the job is guaranteed to be paid, and you only pay once it's done right."}</T>
          </p>
          <div className="mt-10 space-y-6">
            {PAY_POINTS.map((p, i) => (
              <div key={p.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#081a2e] text-sm font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold"><T>{p.title}</T></p>
                  <p className="mt-1 text-slate-600"><T>{p.text}</T></p>
                </div>
              </div>
            ))}
          </div>
          <Link
            href={`/request?season=${season}`}
            className="mt-10 inline-block rounded-full bg-[#081a2e] px-7 py-3.5 font-semibold text-white shadow-lg hover:bg-slate-800"
          >
            <T>{"Book now"}</T>
          </Link>
        </div>

        {/* Receipt mockup */}
        <div className="relative">
          <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-sky-200/60 to-emerald-200/60 blur-2xl" />
          <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-2xl ring-1 ring-slate-100">
            <div className="flex items-center justify-between">
              <p className="font-bold"><T>{"Seasonly receipt"}</T></p>
              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700"><T>{"✓ Approved"}</T></span>
            </div>
            <p className="mt-1 text-sm text-slate-500"><T>{"Example: driveway plowing"}</T></p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="flex h-24 items-end rounded-2xl bg-gradient-to-br from-slate-300 to-slate-100 p-2 text-xs font-semibold text-slate-600"><T>{"Before"}</T></div>
              <div className="flex h-24 items-end rounded-2xl bg-gradient-to-br from-slate-500 to-slate-700 p-2 text-xs font-semibold text-white"><T>{"After"}</T></div>
            </div>
            <dl className="mt-6 space-y-2 text-sm">
              {[
                ["Job price", "$52.00"],
                ["HST 13%", "$6.76"],
                ["Tip for the crew (15%)", "$7.80"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <dt className="text-slate-500">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold">
                <dt><T>{"Total"}</T></dt>
                <dd>$66.56</dd>
              </div>
            </dl>
            <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
              <T>{"🔒 Reserved at booking · charged after approval · secured by Stripe"}</T>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PropertiesSection() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-24">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"Who it's for"}</T></p>
        <h2 className="mt-2 text-4xl font-bold tracking-tight"><T>{"Every kind of property"}</T></h2>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {PROPERTIES.map((p) => (
          <div key={p.title} className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-1 hover:shadow-lg">
            <p className="text-5xl">{p.icon}</p>
            <h3 className="mt-5 text-xl font-bold"><T>{p.title}</T></h3>
            <p className="mt-2 text-slate-600"><T>{p.text}</T></p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function WeatherSection() {
  return (
    <section id="weather" className="relative scroll-mt-20 overflow-hidden bg-[#081a2e] py-24 text-white">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-300"><T>{"Only on Seasonly"}</T></p>
          <h2 className="mt-2 text-4xl font-bold tracking-tight"><T>{"Weather-smart, not just on-demand"}</T></h2>
          <p className="mt-4 text-lg text-white/70">
            <T>{"Seasonly watches the forecast for you, so you're booked before the storm and protected after it."}</T>
          </p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {WEATHER.map((w) => (
            <div key={w.title} className="rounded-3xl bg-white/5 p-7 ring-1 ring-white/10 backdrop-blur transition hover:bg-white/10">
              <p className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl">{w.icon}</p>
              <h3 className="mt-5 text-lg font-bold"><T>{w.title}</T></h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65"><T>{w.text}</T></p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProsSection() {
  return (
    <section id="pros" className="scroll-mt-20 py-24">
      <div className="mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-600"><T>{"For snow & landscaping companies"}</T></p>
          <h2 className="mt-2 text-4xl font-bold tracking-tight"><T>{"Keep your crew busy all year"}</T></h2>
          <p className="mt-4 text-lg text-slate-600">
            <T>{"One account for both seasons: plowing and salting in winter, mowing and cleanups in summer."}</T>
          </p>
          <dl className="mt-10 grid grid-cols-3 gap-4">
            {PRO_STATS.map((s) => (
              <div key={s.label} className="rounded-2xl bg-gradient-to-br from-sky-50 to-emerald-50 p-5 ring-1 ring-slate-100">
                <dd className="text-3xl font-bold text-[#081a2e]"><T>{s.value}</T></dd>
                <dt className="mt-1 text-sm text-slate-600"><T>{s.label}</T></dt>
              </div>
            ))}
          </dl>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/signup?role=company" className="rounded-full bg-emerald-600 px-7 py-3.5 font-semibold text-white shadow-lg hover:bg-emerald-500">
              <T>{"Start earning"}</T>
            </Link>
            <Link href="/plans?for=company" className="rounded-full px-7 py-3.5 font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
              <T>{"See Pro plans"}</T>
            </Link>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {PRO_POINTS.map((p) => (
            <div key={p.title} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <p className="font-semibold"><T>{p.title}</T></p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600"><T>{p.text}</T></p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CitiesSection() {
  return (
    <section id="cities" className="scroll-mt-20 bg-slate-50 py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"Service areas"}</T></p>
            <h2 className="mt-2 text-4xl font-bold tracking-tight"><T>{"Made for Canadian winters (and summers)"}</T></h2>
            <p className="mt-4 text-lg text-slate-600">
              <T>{"We're launching city by city and onboarding local pros now. Don't see yours?"}</T>
            </p>
          </div>
          <Link href="/contact" className="rounded-full bg-white px-6 py-3 font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:ring-sky-300">
            <T>{"Request your city →"}</T>
          </Link>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {CITIES.map((city) => (
            <div key={city} className="rounded-2xl bg-white px-4 py-4 text-center text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-100">
              {city}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ClosingCta({ season }: { season: Season }) {
  return (
    <section className="mx-auto max-w-7xl px-6 pb-24">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 px-8 py-16 text-center text-white shadow-2xl md:px-16">
        <div className="pointer-events-none absolute inset-0 opacity-10 [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
        <h2 className="relative text-4xl font-bold tracking-tight md:text-5xl"><T>{"Ready for every season?"}</T></h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/85">
          <T>{"Book in under a minute, or start getting jobs from homeowners near you."}</T>
        </p>
        <div className="relative mt-9 flex flex-wrap justify-center gap-3">
          <Link href={`/request?season=${season}`} className="rounded-full bg-white px-8 py-4 font-semibold text-slate-900 shadow-lg hover:bg-white/90">
            <T>{"Book now"}</T>
          </Link>
          <Link href="/signup?role=company" className="rounded-full px-8 py-4 font-semibold text-white ring-2 ring-white/60 hover:bg-white/10">
            <T>{"Start earning"}</T>
          </Link>
        </div>
      </div>
    </section>
  );
}
