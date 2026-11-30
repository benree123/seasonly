import { cookies } from "next/headers";
import { LOCALE_COOKIE, translate, type Locale } from "./translate";

// Server-side: the visitor's language comes from the "lang" cookie set by the EN | FR switch
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return store.get(LOCALE_COOKIE)?.value === "fr" ? "fr" : "en";
}

export async function serverT() {
  const locale = await getLocale();
  return (text: string, vars?: Record<string, string | number>) => translate(locale, text, vars);
}
