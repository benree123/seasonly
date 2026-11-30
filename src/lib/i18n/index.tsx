"use client";

import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { LOCALE_COOKIE, translate, type Locale } from "./translate";

export { translate, type Locale };

// English ↔ French. Text is written in English in the code; `t("...")` looks up the French version.
// Anything without a translation simply stays in English, so nothing ever breaks.


function readCookie(): Locale {
  if (typeof document === "undefined") return "en";
  return /(?:^|;\s*)lang=fr/.test(document.cookie) ? "fr" : "en";
}

const listeners = new Set<() => void>();
function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function setLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  listeners.forEach((l) => l());
}


// Every component reads the language itself. While a part of the page is being hydrated, React uses the
// server's value ("en"), then switches to the saved choice right after, so server and browser always agree.
export function useLocale() {
  const locale = useSyncExternalStore(subscribe, readCookie, () => "en" as Locale);
  const t = useCallback((text: string, vars?: Record<string, string | number>) => translate(locale, text, vars), [locale]);
  return { locale, setLocale: setLocaleCookie, t };
}

// Keeps <html lang> in sync for screen readers and browser translation tools
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  useEffect(() => {
    document.documentElement.lang = locale === "fr" ? "fr-CA" : "en-CA";
    // The page is now in the right language: show it (see the script in layout.tsx)
    if (locale === readCookie()) document.documentElement.classList.remove("lang-pending");
  }, [locale]);
  return <>{children}</>;
}

// For server components: <T>Book now</T>
export function T({ children, vars }: { children: string; vars?: Record<string, string | number> }) {
  const { t } = useLocale();
  return <>{t(children, vars)}</>;
}

// EN | FR switch
export function LanguageSwitch({ dark = false }: { dark?: boolean }) {
  const { locale, setLocale } = useLocale();
  return (
    <div
      role="group"
      aria-label="Language / Langue"
      className={`inline-flex rounded-full p-0.5 text-xs font-bold ring-1 ${dark ? "ring-white/25" : "ring-slate-200"}`}
    >
      {(["en", "fr"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={`rounded-full px-2.5 py-1 transition ${
            locale === l
              ? dark
                ? "bg-white text-slate-900"
                : "bg-slate-900 text-white"
              : dark
                ? "text-white/70 hover:text-white"
                : "text-slate-500 hover:text-slate-900"
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
