"use client";

import Link from "next/link";
import { useState } from "react";
import SiteFooter from "@/components/SiteFooter";
import HomeLink from "@/components/HomeLink";
import MobileMenu from "@/components/MobileMenu";
import FaqItem from "@/components/FaqItem";
import HowItWorks from "@/components/home/HowItWorks";
import ServicesSection from "@/components/home/ServicesSection";
import PhoneMockup from "@/components/home/PhoneMockup";
import VoiceBooking from "@/components/home/VoiceBooking";
import { HOME_FAQS } from "@/lib/faq";

type Season = "winter" | "summer";

const HERO = {
  winter: {
    label: "❄ Winter",
    headline: "Snow cleared before you wake up.",
    sub: "Book vetted local snow crews in under a minute. See the price upfront, track the plow live, and pay only after you see the photo proof.",
    cta: "Book snow removal",
    button: "bg-sky-500 hover:bg-sky-400",
    glow: "bg-sky-500/30",
  },
  summer: {
    label: "🌿 Summer",
    headline: "A greener yard, without the weekend work.",
    sub: "Book trusted local landscapers for mowing, hedges and cleanups. Upfront prices, live tracking, and you pay only after you approve the work.",
    cta: "Book lawn care",
    button: "bg-emerald-500 hover:bg-emerald-400",
    glow: "bg-emerald-500/30",
  },
};

const TRUST = [
  { icon: "🔒", text: "Payments secured by Stripe" },
  { icon: "🛡️", text: "Insured, verified pros" },
  { icon: "📸", text: "Photo proof on every job" },
  { icon: "🍁", text: "Built for Canadian weather" },
];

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

export default function Home() {
  const [season, setSeason] = useState<Season>("winter");
  const h = HERO[season];

  return (
    <main className="min-h-screen bg-white pb-20 text-slate-900 sm:pb-0">
      {/* ---------- TOP BAR ---------- */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#081a2e]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <HomeLink className="text-2xl font-bold tracking-tight text-white">Seasonly</HomeLink>
          <nav className="hidden gap-7 text-sm font-medium text-white/70 lg:flex">
            <a href="#voice" className="hover:text-white">🎙️ Voice booking</a>
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#pay" className="hover:text-white">Pay after</a>
            <a href="#weather" className="hover:text-white">Weather-smart</a>
            <a href="#pros" className="hover:text-white">For companies</a>
            <a href="#cities" className="hover:text-white">Cities</a>
            <Link href="/plans" className="hover:text-white">Pricing</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden px-3 py-2 text-sm font-semibold text-white/80 hover:text-white sm:block">
              Log in
            </Link>
            <Link href="/signup?role=company" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/10 md:block">
              Start earning
            </Link>
            <Link href={`/request?season=${season}`} className={`rounded-full px-5 py-2 text-sm font-semibold text-white shadow-lg transition ${h.button}`}>
              Book now
            </Link>
            <MobileMenu
              dark
              items={[
                { label: "🎙️ Voice booking", href: "#voice" },
                { label: "How it works", href: "#how" },
                { label: "Pay after the job", href: "#pay" },
                { label: "Weather-smart", href: "#weather" },
                { label: "For companies", href: "#pros" },
                { label: "Cities", href: "#cities" },
                { label: "Pricing", href: "/plans" },
                { label: "FAQ", href: "/faq" },
                { label: "Log in", href: "/login" },
                { label: "Start earning (companies)", href: "/signup?role=company" },
              ]}
            />
          </div>
        </div>
      </header>

      {/* ---------- HERO ---------- */}
      <section className="relative isolate overflow-hidden bg-[#081a2e] text-white">
        <div className={`pointer-events-none absolute -left-40 top-10 -z-10 h-[30rem] w-[30rem] rounded-full blur-3xl transition-colors duration-700 ${h.glow}`} />
        <div className="pointer-events-none absolute -right-20 bottom-0 -z-10 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:24px_24px]" />

        <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 pb-24 pt-14 lg:grid-cols-[1.15fr_1fr] lg:pt-20">
          <div>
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
                  {HERO[s].label}
                </button>
              ))}
            </div>

            <h1 key={season} className="mt-7 max-w-2xl animate-fade-up text-5xl font-bold leading-[1.04] tracking-tight md:text-6xl">
              {h.headline}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">{h.sub}</p>

            {/* Two paths */}
            <div className="mt-10 grid max-w-2xl gap-4 sm:grid-cols-2">
              <Link
                href={`/request?season=${season}`}
                className="group rounded-3xl bg-white p-6 text-slate-900 shadow-2xl transition hover:-translate-y-1"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">For homeowners</p>
                <p className="mt-2 text-lg font-bold">{h.cta}</p>
                <p className="mt-1 text-sm text-slate-500">Upfront price. Pay after the job.</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-sky-600">
                  Book now <span className="transition group-hover:translate-x-1">→</span>
                </span>
              </Link>
              <Link
                href="/signup?role=company"
                className="group rounded-3xl bg-white/5 p-6 ring-1 ring-white/15 backdrop-blur transition hover:-translate-y-1 hover:bg-white/10"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-white/50">For local companies</p>
                <p className="mt-2 text-lg font-bold">Get jobs all year</p>
                <p className="mt-1 text-sm text-white/60">Snow in winter, yards in summer.</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-300">
                  Start earning <span className="transition group-hover:translate-x-1">→</span>
                </span>
              </Link>
            </div>
            <a href="#voice" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-violet-200 hover:text-white">
              🎙️ Or just say what you need: try AI voice booking →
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
                {t.text}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- VOICE BOOKING (try before signing up) ---------- */}
      <section id="voice" className="scroll-mt-20 bg-gradient-to-b from-violet-50/70 via-white to-white py-24">
        <div className="mx-auto max-w-7xl px-6">
          <VoiceBooking />
        </div>
      </section>

      {/* ---------- SERVICES ---------- */}
      <ServicesSection season={season} onSeasonChange={setSeason} />

      {/* ---------- HOW IT WORKS ---------- */}
      <HowItWorks season={season} />

      {/* ---------- PAY AFTER ---------- */}
      <section id="pay" className="scroll-mt-20 bg-slate-50 py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-600">Pay after the job</p>
            <h2 className="mt-2 text-4xl font-bold tracking-tight">Secured before. Charged after.</h2>
            <p className="mt-4 text-lg text-slate-600">
              Fair for you and for the crew: the job is guaranteed to be paid, and you only pay once it&apos;s done right.
            </p>
            <div className="mt-10 space-y-6">
              {PAY_POINTS.map((p, i) => (
                <div key={p.title} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#081a2e] text-sm font-bold text-white">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold">{p.title}</p>
                    <p className="mt-1 text-slate-600">{p.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link
              href={`/request?season=${season}`}
              className="mt-10 inline-block rounded-full bg-[#081a2e] px-7 py-3.5 font-semibold text-white shadow-lg hover:bg-slate-800"
            >
              Book now
            </Link>
          </div>

          {/* Receipt mockup */}
          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-sky-200/60 to-emerald-200/60 blur-2xl" />
            <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-2xl ring-1 ring-slate-100">
              <div className="flex items-center justify-between">
                <p className="font-bold">Seasonly receipt</p>
                <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">✓ Approved</span>
              </div>
              <p className="mt-1 text-sm text-slate-500">Example: driveway plowing</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="flex h-24 items-end rounded-2xl bg-gradient-to-br from-slate-300 to-slate-100 p-2 text-xs font-semibold text-slate-600">Before</div>
                <div className="flex h-24 items-end rounded-2xl bg-gradient-to-br from-slate-500 to-slate-700 p-2 text-xs font-semibold text-white">After</div>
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
                  <dt>Total</dt>
                  <dd>$66.56</dd>
                </div>
              </dl>
              <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
                🔒 Reserved at booking · charged after approval · secured by Stripe
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- PROPERTY TYPES ---------- */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-600">Who it&apos;s for</p>
          <h2 className="mt-2 text-4xl font-bold tracking-tight">Every kind of property</h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PROPERTIES.map((p) => (
            <div key={p.title} className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-1 hover:shadow-lg">
              <p className="text-5xl">{p.icon}</p>
              <h3 className="mt-5 text-xl font-bold">{p.title}</h3>
              <p className="mt-2 text-slate-600">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- WEATHER-SMART ---------- */}
      <section id="weather" className="relative scroll-mt-20 overflow-hidden bg-[#081a2e] py-24 text-white">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-300">Only on Seasonly</p>
            <h2 className="mt-2 text-4xl font-bold tracking-tight">Weather-smart, not just on-demand</h2>
            <p className="mt-4 text-lg text-white/70">
              Seasonly watches the forecast for you, so you&apos;re booked before the storm and protected after it.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WEATHER.map((w) => (
              <div key={w.title} className="rounded-3xl bg-white/5 p-7 ring-1 ring-white/10 backdrop-blur transition hover:bg-white/10">
                <p className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl">{w.icon}</p>
                <h3 className="mt-5 text-lg font-bold">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- FOR COMPANIES ---------- */}
      <section id="pros" className="scroll-mt-20 py-24">
        <div className="mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-600">For snow & landscaping companies</p>
            <h2 className="mt-2 text-4xl font-bold tracking-tight">Keep your crew busy all year</h2>
            <p className="mt-4 text-lg text-slate-600">
              One account for both seasons: plowing and salting in winter, mowing and cleanups in summer.
            </p>
            <dl className="mt-10 grid grid-cols-3 gap-4">
              {PRO_STATS.map((s) => (
                <div key={s.label} className="rounded-2xl bg-gradient-to-br from-sky-50 to-emerald-50 p-5 ring-1 ring-slate-100">
                  <dd className="text-3xl font-bold text-[#081a2e]">{s.value}</dd>
                  <dt className="mt-1 text-sm text-slate-600">{s.label}</dt>
                </div>
              ))}
            </dl>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/signup?role=company" className="rounded-full bg-emerald-600 px-7 py-3.5 font-semibold text-white shadow-lg hover:bg-emerald-500">
                Start earning
              </Link>
              <Link href="/plans?for=company" className="rounded-full px-7 py-3.5 font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                See Pro plans
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {PRO_POINTS.map((p) => (
              <div key={p.title} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
                <p className="font-semibold">{p.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CITIES ---------- */}
      <section id="cities" className="scroll-mt-20 bg-slate-50 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-sky-600">Service areas</p>
              <h2 className="mt-2 text-4xl font-bold tracking-tight">Made for Canadian winters (and summers)</h2>
              <p className="mt-4 text-lg text-slate-600">
                We&apos;re launching city by city and onboarding local pros now. Don&apos;t see yours?
              </p>
            </div>
            <Link href="/contact" className="rounded-full bg-white px-6 py-3 font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:ring-sky-300">
              Request your city →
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

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="scroll-mt-20 py-24">
        <div className="mx-auto max-w-3xl px-6">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-600">FAQ</p>
            <h2 className="mt-2 text-4xl font-bold tracking-tight">Questions? We&apos;ve got answers</h2>
          </div>
          <div className="mt-10 space-y-3">
            {HOME_FAQS.map((item) => (
              <FaqItem key={item.q} q={item.q} a={item.a} />
            ))}
          </div>
          <p className="mt-8 text-center">
            <Link href="/faq" className="font-semibold text-sky-600 hover:text-sky-500">
              See all questions →
            </Link>
          </p>
        </div>
      </section>

      {/* ---------- CLOSING CTA ---------- */}
      <section className="mx-auto max-w-7xl px-6 pb-24">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 px-8 py-16 text-center text-white shadow-2xl md:px-16">
          <div className="pointer-events-none absolute inset-0 opacity-10 [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]" />
          <h2 className="relative text-4xl font-bold tracking-tight md:text-5xl">Ready for every season?</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/85">
            Book in under a minute, or start getting jobs from homeowners near you.
          </p>
          <div className="relative mt-9 flex flex-wrap justify-center gap-3">
            <Link href={`/request?season=${season}`} className="rounded-full bg-white px-8 py-4 font-semibold text-slate-900 shadow-lg hover:bg-white/90">
              Book now
            </Link>
            <Link href="/signup?role=company" className="rounded-full px-8 py-4 font-semibold text-white ring-2 ring-white/60 hover:bg-white/10">
              Start earning
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />

      {/* ---------- Mobile sticky "Book now" ---------- */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:hidden">
        <Link href={`/request?season=${season}`} className={`block rounded-full py-3.5 text-center font-semibold text-white shadow-lg ${h.button}`}>
          {h.cta}
        </Link>
      </div>
    </main>
  );
}
