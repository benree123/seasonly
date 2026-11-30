import Link from "next/link";
import HomeLink from "./HomeLink";
import { LanguageSwitch, T } from "@/lib/i18n";

const COLUMNS = [
  {
    title: "Homeowners",
    links: [
      { label: "Book snow removal", href: "/request?season=winter" },
      { label: "Book lawn & yard care", href: "/request?season=summer" },
      { label: "How it works", href: "/#how" },
      { label: "Plans & pricing", href: "/plans" },
    ],
  },
  {
    title: "Companies",
    links: [
      { label: "Join as a company", href: "/signup?role=company" },
      { label: "Seasonly Pro plans", href: "/plans?for=company" },
      { label: "Why Seasonly", href: "/#pros" },
      { label: "Log in", href: "/login" },
    ],
  },
  {
    title: "Seasonly",
    links: [
      { label: "About us", href: "/about" },
      { label: "Contact us", href: "/contact" },
      { label: "FAQ", href: "/faq" },
      { label: "Our services", href: "/#services" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Service", href: "/terms" },
      { label: "Privacy Policy", href: "/privacy" },
    ],
  },
];

// Site-wide footer for public pages
export default function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-slate-950 text-slate-300">
      {/* Winter-to-summer accent line and soft glows */}
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-500" />
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-sky-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-6 pb-10 pt-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          <div>
            <HomeLink className="text-2xl font-bold tracking-tight text-white"><T>{"Seasonly"}</T></HomeLink>
            <p className="mt-4 max-w-sm leading-relaxed text-slate-400">
              <T>{"Snow removal in winter, landscaping in summer. One trusted app that matches Canadian homeowners with vetted local pros, all year round."}</T>
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-sky-500/15 px-3 py-1.5 text-sky-300 ring-1 ring-sky-400/30"><T>{"❄ Storm Autopilot"}</T></span>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1.5 text-emerald-300 ring-1 ring-emerald-400/30"><T>{"🌿 Grass Clock"}</T></span>
              <span className="rounded-full bg-white/5 px-3 py-1.5 text-slate-300 ring-1 ring-white/10"><T>{"🛡️ Verified pros"}</T></span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-white"><T>{column.title}</T></h3>
                <ul className="mt-4 space-y-3 text-sm">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link href={link.href} className="text-slate-400 transition hover:text-white">
                        <T>{link.label}</T>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-8 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
          <p><T>{"© 2026 Seasonly. Made in Canada 🍁"}</T></p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <LanguageSwitch dark />
            <span><T>{"🔒 Payments secured by Stripe"}</T></span>
            <Link href="/terms" className="hover:text-white">
              <T>{"Terms"}</T>
            </Link>
            <Link href="/privacy" className="hover:text-white">
              <T>{"Privacy"}</T>
            </Link>
            <Link href="/contact" className="hover:text-white">
              <T>{"Contact"}</T>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
