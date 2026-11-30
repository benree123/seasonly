"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DRAFT_KEY, GREETING, GREETING_FR } from "@/lib/voiceText";
import { T, useLocale } from "@/lib/i18n";

type Draft = {
  season: "winter" | "summer";
  service: string;
  propertySize: string;
  timing: string;
  location: string;
  snowDepthCm: number | null;
  notes: string;
};
type Turn = { from: "you" | "ai"; text: string };
type Status = "idle" | "recording" | "thinking" | "speaking" | "error";

const EXAMPLES_FR = [
  "Déneigez mon entrée double demain matin à Montréal",
  "Pelletez mon trottoir et mes marches aujourd'hui à Québec",
  "Tondez ma grande cour arrière cette semaine à Gatineau",
];
const EXAMPLES = [
  "Plow my two-car driveway tomorrow morning in Toronto",
  "Shovel my walkway and front steps today in Ottawa",
  "Mow my big backyard this week in Calgary",
];
const SIZE_LABEL: Record<string, string> = { small: "Small", medium: "Medium", large: "Large", xlarge: "Extra large" };

// "Talk to Seasonly": try voice booking on the homepage, no account needed
export default function VoiceBooking() {
  const { t, locale } = useLocale();
  const fr = locale === "fr";
  const greeting = fr ? GREETING_FR : GREETING;
  const examples = fr ? EXAMPLES_FR : EXAMPLES;
  const [status, setStatus] = useState<Status>("idle");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [estimate, setEstimate] = useState<{ low: number; high: number } | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const chatBox = useRef<HTMLDivElement | null>(null);

  // Keep the newest message in view
  useEffect(() => {
    chatBox.current?.scrollTo({ top: chatBox.current.scrollHeight, behavior: "smooth" });
  }, [turns, status]);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    player.current?.pause();
    window.speechSynthesis?.cancel();
  }, []);

  // Plays the AI's voice; if it isn't available, the browser reads the text aloud
  function say(text: string, audioBase64?: string | null, url?: string) {
    player.current?.pause();
    window.speechSynthesis?.cancel();
    const fallback = () => {
      if (!("speechSynthesis" in window)) return setStatus("idle");
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = fr ? "fr-CA" : "en-CA";
      utterance.onend = () => setStatus("idle");
      setStatus("speaking");
      window.speechSynthesis.speak(utterance);
    };
    const src = audioBase64 ? `data:audio/wav;base64,${audioBase64}` : url;
    if (!src) return fallback();
    const audio = new Audio(src);
    player.current = audio;
    audio.onended = () => setStatus("idle");
    setStatus("speaking");
    audio.play().catch(fallback);
    audio.onerror = fallback;
  }

  function hello() {
    // The AI voice speaks English only, so French uses the browser's French voice
    say(greeting, null, fr ? undefined : "/api/voice/greeting");
  }

  async function send(input: { audio?: Blob; text?: string }) {
    setStatus("thinking");
    setError(null);
    const form = new FormData();
    form.append("lang", locale);
    if (input.audio) form.append("audio", input.audio, "speech");
    if (input.text) form.append("text", input.text);
    // The whole conversation so far, so the assistant remembers what was said
    form.append(
      "history",
      JSON.stringify(turns.slice(-12).map((t) => ({ role: t.from === "you" ? "user" : "assistant", content: t.text })))
    );
    try {
      const res = await fetch("/api/voice/assist", { method: "POST", body: form });
      const data = await res.json();
      if (data.heard) setTurns((t) => [...t, { from: "you", text: data.heard }]);
      if (!res.ok || data.error) {
        setError(data.error ?? t("Something went wrong. Please try again."));
        setStatus("error");
        return;
      }
      setTurns((t) => [...t, { from: "ai", text: data.reply }]);
      setDraft(data.draft ?? null);
      setEstimate(data.estimate ?? null);
      setMissing(data.missing ?? []);
      setReady(Boolean(data.ready));
      say(data.reply, data.audio);
    } catch {
      setError(t("Couldn't reach Seasonly. Check your connection and try again."));
      setStatus("error");
    }
  }

  async function startRecording() {
    setError(null);
    player.current?.pause();
    window.speechSynthesis?.cancel();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(t("Your browser can't record audio here. Type your request below instead."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 1000) {
          setError(t("That was too short. Hold the mic a bit longer."));
          setStatus("idle");
          return;
        }
        send({ audio: blob });
      };
      recorder.current = rec;
      rec.start();
      setSeconds(0);
      setStatus("recording");
      timer.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= 20 && rec.state === "recording") rec.stop(); // max 20 seconds
          return s + 1;
        });
      }, 1000);
    } catch {
      setError(t("Microphone access was blocked. Allow it in your browser, or type your request below."));
    }
  }

  function stopRecording() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  function saveDraft() {
    if (!draft) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
    } catch {
      // storage blocked: the visitor can still sign up and fill the form in
    }
  }

  function startOver() {
    setTurns([]);
    setMissing([]);
    setReady(false);
    setDraft(null);
    setEstimate(null);
    setError(null);
    setStatus("idle");
  }

  const busy = status === "thinking";

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
      {/* Left: pitch */}
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-violet-600"><T>{"New · AI voice booking"}</T></p>
        <h2 className="mt-2 text-4xl font-bold tracking-tight"><T>{"Just say what you need"}</T></h2>
        <p className="mt-4 text-lg text-slate-600">
          <T>{"Tap the mic and talk like you would to a neighbour. Seasonly's AI understands the job, works out an upfront price and talks you through it. Try it now, no account needed."}</T>
        </p>
        <button
          type="button"
          onClick={hello}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 font-semibold text-violet-700 shadow-sm ring-1 ring-violet-200 hover:bg-violet-50"
        >
          <T>{"🔊 Hear Seasonly's voice"}</T>
        </button>
        <div className="mt-8 space-y-2">
          <p className="text-sm font-medium text-slate-500"><T>{"Or try saying:"}</T></p>
          {examples.map((e) => (
            <button
              key={e}
              type="button"
              disabled={busy || status === "recording"}
              onClick={() => send({ text: e })}
              className="block w-full rounded-2xl bg-white px-4 py-3 text-left text-sm text-slate-700 shadow-sm ring-1 ring-slate-100 transition hover:ring-violet-300 disabled:opacity-60"
            >
              &ldquo;{e}&rdquo;
            </button>
          ))}
        </div>
      </div>

      {/* Right: the assistant */}
      <div className="relative">
        <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-violet-200/60 via-sky-200/50 to-emerald-200/50 blur-2xl" />
        <div className="rounded-[2rem] bg-[#081a2e] p-6 text-white shadow-2xl ring-1 ring-white/10 sm:p-8">
          <div className="flex items-center justify-between">
            <p className="font-semibold"><T>{"Seasonly assistant"}</T></p>
            {turns.length > 0 && (
              <button type="button" onClick={startOver} className="text-sm text-white/60 hover:text-white">
                <T>{"Start over"}</T>
              </button>
            )}
          </div>

          {/* Conversation */}
          <div ref={chatBox} className="mt-5 max-h-72 min-h-40 space-y-3 overflow-y-auto pr-1">
            {turns.length === 0 && (
              <p className="rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm text-white/85">{greeting}</p>
            )}
            {turns.map((t, i) => (
              <p
                key={i}
                className={`max-w-[85%] px-4 py-3 text-sm ${
                  t.from === "you"
                    ? "ml-auto rounded-2xl rounded-tr-sm bg-violet-500 text-white"
                    : "rounded-2xl rounded-tl-sm bg-white/10 text-white/90"
                }`}
              >
                {t.text}
              </p>
            ))}
            {busy && <p className="text-sm text-white/60"><T>{"✨ Thinking…"}</T></p>}
          </div>

          {/* Result */}
          {draft && estimate && (
            <div className={`mt-5 rounded-2xl bg-white p-5 text-slate-900 ${ready ? "ring-4 ring-green-400" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{t(draft.service)}</p>
                  <p className="text-sm text-slate-500">
                    {missing.includes("size") ? t("Size?") : t(SIZE_LABEL[draft.propertySize] ?? draft.propertySize)} ·{" "}
                    {missing.includes("timing") ? t("When?") : t(draft.timing)} · {draft.location || t("City?")}
                  </p>
                </div>
                <p className={`text-xl font-bold ${draft.season === "winter" ? "text-sky-600" : "text-emerald-600"}`}>
                  ${estimate.low} – ${estimate.high}
                </p>
              </div>
              {ready ? (
                <p className="mt-3 text-sm font-semibold text-green-700"><T>{"✓ Ready to send to local crews"}</T></p>
              ) : (
                missing.length > 0 && (
                  <p className="mt-3 text-xs text-slate-500">
                    {t("Still needed:")} {missing.map((m) => t(m === "location" ? "city" : m === "size" ? "property size" : "when")).join(", ")}
                  </p>
                )
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/signup"
                  onClick={saveDraft}
                  className="rounded-full bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
                >
                  <T>{"Sign up to book this"}</T>
                </Link>
                <Link
                  href="/request"
                  onClick={saveDraft}
                  className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  <T>{"I have an account"}</T>
                </Link>
              </div>
            </div>
          )}

          {error && <p className="mt-4 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-200">{error}</p>}

          {/* Mic */}
          <div className="mt-6 flex flex-col items-center">
            <button
              type="button"
              disabled={busy}
              onClick={status === "recording" ? stopRecording : startRecording}
              aria-label={t(status === "recording" ? "Stop recording" : "Start talking")}
              className={`relative flex h-20 w-20 items-center justify-center rounded-full text-3xl shadow-xl transition disabled:opacity-50 ${
                status === "recording" ? "bg-red-500" : "bg-gradient-to-br from-violet-500 to-sky-500 hover:scale-105"
              }`}
            >
              {status === "recording" && <span className="absolute inset-0 animate-ping rounded-full bg-red-500/50" />}
              <span className="relative">{status === "recording" ? "■" : "🎙️"}</span>
            </button>
            <p className="mt-3 text-sm text-white/70">
              {status === "recording"
                ? t("Listening… {s}s (tap to stop)", { s: seconds })
                : status === "speaking"
                  ? t("🔊 Seasonly is talking…")
                  : busy
                    ? t("Working out your price…")
                    : t("Tap and say what you need")}
            </p>
          </div>

          {/* Type instead */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) send({ text: typed.trim() });
              setTyped("");
            }}
            className="mt-5 flex gap-2"
          >
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={300}
              placeholder={t("Or type it here…")}
              className="flex-1 rounded-full bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/40 ring-1 ring-white/15 focus:outline-none focus:ring-violet-400"
            />
            <button disabled={busy || !typed.trim()} className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 disabled:opacity-50">
              <T>{"Send"}</T>
            </button>
          </form>
          <p className="mt-4 text-center text-xs text-white/40">
            <T>{"Your voice is turned into text to understand your request and isn't stored. AI can make mistakes."}</T>
          </p>
        </div>
      </div>
    </div>
  );
}
