"use client";

import { useState, useTransition } from "react";
import { translateText } from "@/app/jobs/translateAction";
import { useLocale } from "@/lib/i18n";

// 🌐 Translate a note into the viewer's language (English or French)
export default function TranslateButton({ text }: { text: string }) {
  const { locale, t } = useLocale();
  const [result, setResult] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const target = locale === "fr" ? "fr" : "en";

  if (result) {
    return (
      <div className="mt-2 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900 ring-1 ring-sky-100">
        <p className="text-xs font-semibold text-sky-700">🌐 {t(target === "fr" ? "Translated to French" : "Translated to English")}</p>
        <p className="mt-1">{result}</p>
      </div>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await translateText(text, target);
          if (res.ok && res.text) setResult(res.text);
          else setFailed(true);
        })
      }
      className="mt-2 text-xs font-semibold text-sky-600 hover:text-sky-500 disabled:opacity-60"
    >
      {pending ? "…" : failed ? t("Translation unavailable, try again") : `🌐 ${t(target === "fr" ? "Translate to French" : "Translate to English")}`}
    </button>
  );
}
