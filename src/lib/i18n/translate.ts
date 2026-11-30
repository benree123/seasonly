import { FR } from "./fr";

// Shared by browser and server
export type Locale = "en" | "fr";
export const LOCALE_COOKIE = "lang";

export function translate(locale: Locale, text: string, vars?: Record<string, string | number>) {
  let out = locale === "fr" ? (FR[text] ?? text) : text;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}
