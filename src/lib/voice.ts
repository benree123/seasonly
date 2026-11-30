// Voice (server-only): speech-to-text with Whisper and text-to-speech with Orpheus, both on Groq.

const AI_BASE_URL = process.env.AI_BASE_URL ?? "https://api.groq.com/openai/v1";
export const STT_MODEL = "whisper-large-v3-turbo";
export const TTS_MODEL = "canopylabs/orpheus-v1-english";
export const TTS_VOICE = process.env.AI_VOICE ?? "hannah";
export { GREETING } from "./voiceText";

function key() {
  const k = process.env.GROQ_API_KEY;
  if (!k) throw new Error("GROQ_API_KEY is missing");
  return k;
}

// Turns a short recording into text
export async function transcribe(audio: Blob, filename = "speech.webm", language: "en" | "fr" = "en"): Promise<string> {
  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", STT_MODEL);
  form.append("language", language);
  form.append("response_format", "json");
  const res = await fetch(`${AI_BASE_URL}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}` },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  const body = (await res.json().catch(() => null)) as { text?: string; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(body?.error?.message ?? `Transcription failed (HTTP ${res.status})`);
  return (body?.text ?? "").trim();
}

// If the voice model isn't available (e.g. terms not accepted yet), don't retry it on every message
let voiceUnavailableUntil = 0;

// Turns text into spoken audio (WAV)
export async function speak(text: string, voice = TTS_VOICE): Promise<ArrayBuffer> {
  if (Date.now() < voiceUnavailableUntil) throw new Error("AI voice temporarily unavailable");
  const res = await fetch(`${AI_BASE_URL}/audio/speech`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: TTS_MODEL, input: text.slice(0, 600), voice, response_format: "wav" }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    if (res.status === 400 || res.status === 403 || res.status === 404) voiceUnavailableUntil = Date.now() + 5 * 60 * 1000;
    throw new Error(body?.error?.message ?? `Speech failed (HTTP ${res.status})`);
  }
  return res.arrayBuffer();
}
