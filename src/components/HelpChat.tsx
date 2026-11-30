"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { T, useLocale } from "@/lib/i18n";

type Msg = { role: "user" | "assistant"; content: string; links?: { label: string; href: string }[]; handoff?: boolean };

const SUGGESTIONS = ["When am I charged?", "Where's my crew?", "How do the plans work?", "How do I cancel a booking?"];
const SUGGESTIONS_FR = ["Quand suis-je facturé?", "Où est mon équipe?", "Comment fonctionnent les forfaits?", "Comment annuler une réservation?"];

// Floating AI help chat, available on every page
export default function HelpChat() {
  const pathname = usePathname();
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  if (pathname.startsWith("/dev") || pathname.startsWith("/invoices")) return null;

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page: pathname, lang: locale, messages: next.map(({ role, content }) => ({ role, content })) }),
      });
      const data = await res.json();
      setMessages([
        ...next,
        res.ok
          ? { role: "assistant", content: data.reply, links: data.links, handoff: data.handoff }
          : { role: "assistant", content: data.error ?? t("Sorry, something went wrong."), handoff: true },
      ]);
    } catch {
      setMessages([...next, { role: "assistant", content: t("I can't connect right now. Please try again."), handoff: true }]);
    } finally {
      setBusy(false);
    }
  }

  // The homepage has a sticky "Book now" bar on phones, so sit above it there
  const lift = pathname === "/" ? "bottom-24 sm:bottom-6" : "bottom-6";

  return (
    <div className={`fixed right-4 z-50 sm:right-6 print:hidden ${lift}`}>
      {open && (
        <div className="mb-3 flex h-[32rem] max-h-[75vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 sm:w-96">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-sky-600 to-emerald-600 px-5 py-4 text-white">
            <div>
              <p className="font-semibold"><T>{"Seasonly help"}</T></p>
              <p className="text-xs text-white/80"><T>{"AI assistant · usually instant"}</T></p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("Close help")} className="rounded-full p-1.5 text-white/90 hover:bg-white/15">
              ✕
            </button>
          </div>

          {/* Messages */}
          <div ref={box} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4 text-sm">
            <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-slate-700 shadow-sm ring-1 ring-slate-100">
              <T>{"Hi! 👋 I can answer questions about Seasonly and, if you're logged in, check on your jobs and plan. What can I help with?"}</T>
            </p>
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {(locale === "fr" ? SUGGESTIONS_FR : SUGGESTIONS).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-sky-700 ring-1 ring-sky-200 hover:bg-sky-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <p key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-sky-600 px-4 py-3 text-white">
                  {m.content}
                </p>
              ) : (
                <div key={i} className="max-w-[90%] space-y-2">
                  <p className="rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-slate-700 shadow-sm ring-1 ring-slate-100">{m.content}</p>
                  {(m.links?.length || m.handoff) && (
                    <div className="flex flex-wrap gap-2">
                      {m.links?.map((l) => (
                        <Link
                          key={l.href}
                          href={l.href}
                          onClick={() => setOpen(false)}
                          className="rounded-full bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                        >
                          <T>{l.label}</T> →
                        </Link>
                      ))}
                      {m.handoff && !m.links?.some((l) => l.href === "/contact") && (
                        <Link
                          href="/contact"
                          onClick={() => setOpen(false)}
                          className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                        >
                          <T>{"Talk to a person →"}</T>
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              )
            )}
            {busy && (
              <p className="flex w-16 items-center justify-center gap-1 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-100">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:300ms]" />
              </p>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="flex gap-2 border-t border-slate-100 bg-white p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder={t("Ask a question…")}
              className="flex-1 rounded-full bg-slate-100 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-300"
            />
            <button disabled={busy || !input.trim()} className="rounded-full bg-sky-600 px-4 text-sm font-semibold text-white disabled:opacity-50">
              <T>{"Send"}</T>
            </button>
          </form>
          <p className="bg-white pb-2 text-center text-[11px] text-slate-400">
            <T>{"AI answers can be wrong."}</T>{" "}<Link href="/contact" className="underline"><T>{"Contact a person"}</T></Link>
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={t(open ? "Close help chat" : "Open help chat")}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-sky-600 to-emerald-600 text-2xl text-white shadow-xl ring-4 ring-white transition hover:scale-105"
      >
        {open ? "✕" : "💬"}
      </button>
    </div>
  );
}
