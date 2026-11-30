"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import HomeLink from "@/components/HomeLink";
import MobileMenu from "@/components/MobileMenu";
import { LanguageSwitch, T } from "@/lib/i18n";

export type Season = "winter" | "summer";

// Every public page links to its own page from here (like a normal professional website)
export const NAV = [
  { label: "Services", href: "/services" },
  { label: "✨ AI features", href: "/ai" },
  { label: "How it works", href: "/how-it-works" },
  { label: "For companies", href: "/for-companies" },
  { label: "Pricing", href: "/plans" },
];

const BUTTON: Record<Season, string> = {
  winter: "bg-sky-500 hover:bg-sky-400",
  summer: "bg-emerald-500 hover:bg-emerald-400",
};

// Snow months in Canada: November to April
export function defaultSeason(): Season {
  return [10, 11, 0, 1, 2, 3].includes(new Date().getMonth()) ? "winter" : "summer";
}

// Dark top bar shared by the homepage and every public page
export default function MarketingHeader({ season = "winter" }: { season?: Season }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#081a2e]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <HomeLink className="text-2xl font-bold tracking-tight text-white"><T>{"Seasonly"}</T></HomeLink>
        <nav className="hidden gap-5 whitespace-nowrap text-sm font-medium lg:flex xl:gap-7">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={active ? "font-semibold text-white" : "text-white/70 hover:text-white"}
              >
                <T>{item.label}</T>
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitch dark />
          <Link href="/login" className="hidden whitespace-nowrap px-3 py-2 text-sm font-semibold text-white/80 hover:text-white sm:block lg:hidden xl:block">
            <T>{"Log in"}</T>
          </Link>
          <Link
            href={`/request?season=${season}`}
            className={`whitespace-nowrap rounded-full px-5 py-2 text-sm font-semibold text-white shadow-lg transition ${BUTTON[season]}`}
          >
            <T>{"Book now"}</T>
          </Link>
          <MobileMenu
            wide
            dark
            items={[
              { label: "Home", href: "/" },
              ...NAV,
              { label: "FAQ", href: "/faq" },
              { label: "About us", href: "/about" },
              { label: "Contact us", href: "/contact" },
              { label: "Log in", href: "/login" },
              { label: "Start earning (companies)", href: "/signup?role=company" },
            ]}
          />
        </div>
      </div>
    </header>
  );
}
