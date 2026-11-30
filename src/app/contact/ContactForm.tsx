"use client";

import { useActionState } from "react";
import { sendContactMessage, type ContactState } from "./actions";
import { T, useLocale } from "@/lib/i18n";

const TOPICS = ["General question", "Help with a job", "Company / partnership", "Billing", "Press"];
const field = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100";

export default function ContactForm() {
  const { t: tr } = useLocale();
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div className="rounded-3xl bg-green-50 p-10 text-center ring-1 ring-green-100">
        <p className="text-4xl">✉️</p>
        <h2 className="mt-4 text-2xl font-bold text-green-900"><T>{"Message sent"}</T></h2>
        <p className="mt-2 text-green-800">{state.message ?? "Thanks! We'll be in touch soon."}</p>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="space-y-5 rounded-3xl bg-white p-8 shadow-xl ring-1 ring-slate-100">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          <T>{"Your name"}</T>
          <input name="name" autoComplete="name" className={field} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          <T>{"Email"}</T>
          <input name="email" type="email" autoComplete="email" className={field} />
        </label>
      </div>
      <label className="block text-sm font-medium text-slate-700">
        <T>{"Topic"}</T>
        <select name="topic" defaultValue={TOPICS[0]} className={field}>
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {tr(t)}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate-700">
        <T>{"Message"}</T>
        <textarea name="message" rows={5} className={field} placeholder={tr("How can we help?")} />
      </label>
      {/* Spam trap, hidden from people */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state.status === "error" && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.message}</p>}
      <button
        disabled={pending}
        className="w-full rounded-xl bg-gradient-to-r from-sky-600 to-emerald-600 py-3.5 font-semibold text-white shadow-lg transition hover:opacity-95 disabled:opacity-60"
      >
        {tr(pending ? "Sending…" : "Send message")}
      </button>
    </form>
  );
}
