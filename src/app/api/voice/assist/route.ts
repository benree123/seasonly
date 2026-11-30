import { NextResponse, type NextRequest } from "next/server";
import { aiEnabled, AiError } from "@/lib/ai";
import { speak, transcribe } from "@/lib/voice";
import { converse, type Turn } from "@/lib/voiceAssistant";

// Public voice booking demo: audio (or typed text) in → understood request, price and spoken reply out.
// Visitors don't need an account, so each IP address is limited to keep the free AI quota safe.

const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // ~1 minute of compressed speech
const LIMIT = 30; // messages per IP per 10 minutes (a conversation is several messages)
const hits = new Map<string, number[]>();

function allowed(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= LIMIT) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export async function POST(request: NextRequest) {
  if (!aiEnabled()) return NextResponse.json({ error: "Voice booking isn't switched on yet." }, { status: 503 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowed(ip)) {
    return NextResponse.json({ error: "You've tried a lot of requests. Please wait a few minutes or sign up to continue." }, { status: 429 });
  }

  let said = "";
  let history: Turn[] = [];
  let lang: "en" | "fr" = "en";
  try {
    const form = await request.formData();
    const audio = form.get("audio");
    const text = String(form.get("text") ?? "").trim();
    lang = form.get("lang") === "fr" ? "fr" : "en";
    // Earlier turns of the conversation (kept by the browser; validated and trimmed here)
    try {
      const parsed = JSON.parse(String(form.get("history") ?? "[]")) as unknown;
      if (Array.isArray(parsed)) {
        history = parsed
          .filter((t): t is Turn => (t?.role === "user" || t?.role === "assistant") && typeof t?.content === "string")
          .slice(-12)
          .map((t) => ({ role: t.role, content: t.content.slice(0, 500) }));
      }
    } catch {
      history = [];
    }
    if (audio instanceof Blob && audio.size > 0) {
      if (audio.size > MAX_AUDIO_BYTES) return NextResponse.json({ error: "That recording is too long. Keep it under 30 seconds." }, { status: 413 });
      const type = audio.type || "audio/webm";
      const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";
      said = await transcribe(audio, `speech.${ext}`, lang);
    } else {
      said = text.slice(0, 400);
    }
  } catch (error) {
    console.error("Voice input failed:", (error as Error).message);
    return NextResponse.json({ error: "I couldn't hear that clearly. Please try again." }, { status: 400 });
  }
  if (said.length < 2) return NextResponse.json({ error: "I didn't hear anything. Tap the mic and try again." }, { status: 400 });

  try {
    const result = await converse([...history, { role: "user", content: said }], lang);
    // Spoken reply: Groq's AI voice if available, otherwise the browser reads it out
    let audio: string | null = null;
    // The AI voice speaks English only; French replies are read by the browser's French voice
    if (lang === "en") {
      try {
        audio = Buffer.from(await speak(`[friendly] ${result.reply}`)).toString("base64");
      } catch (error) {
        console.warn("AI voice unavailable, browser voice will be used:", (error as Error).message);
      }
    }
    return NextResponse.json({ heard: said, ...result, audio });
  } catch (error) {
    console.error("Voice assistant failed:", (error as Error).message);
    const message = error instanceof AiError ? error.message : "Something went wrong. Please try again.";
    return NextResponse.json({ heard: said, error: message }, { status: 502 });
  }
}
