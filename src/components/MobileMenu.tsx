"use client";

import Link from "next/link";
import { useState } from "react";
import { T } from "@/lib/i18n";

type Item = { label: string; href: string };

// Menu button for phones (the full navigation is hidden on small screens)
export default function MobileMenu({ items, dark = false, wide = false }: { items: Item[]; dark?: boolean; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={wide ? "xl:hidden" : "lg:hidden"}>
      <button
        type="button"
        aria-label={open ? "Close menu / Fermer" : "Open menu / Menu"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex h-10 w-10 items-center justify-center rounded-full ring-1 ${
          dark ? "text-white ring-white/25 hover:bg-white/10" : "text-slate-700 ring-slate-200 hover:bg-slate-100"
        }`}
      >
        <span className="relative block h-3.5 w-4">
          <span className={`absolute left-0 h-0.5 w-4 rounded bg-current transition ${open ? "top-1.5 rotate-45" : "top-0"}`} />
          <span className={`absolute left-0 top-1.5 h-0.5 w-4 rounded bg-current transition ${open ? "opacity-0" : ""}`} />
          <span className={`absolute left-0 h-0.5 w-4 rounded bg-current transition ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
        </span>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-50 border-b border-slate-200 bg-white px-6 py-4 shadow-xl">
          <nav className="flex flex-col">
            {items.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                className="border-b border-slate-100 py-3.5 font-semibold text-slate-800 last:border-0"
              >
                <T>{item.label}</T>
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
