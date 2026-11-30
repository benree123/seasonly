import { NextResponse } from "next/server";
import { speak, transcribe } from "@/lib/voice";

// Development only: checks text-to-speech, then feeds the audio back into speech-to-text.
export async function GET() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ ok: true });
  const sentence = "Hi! I'm Seasonly. Tell me what you need cleared and I'll give you a price.";
  try {
    const audio = await speak(`[cheerful] ${sentence}`);
    const heard = await transcribe(new Blob([audio], { type: "audio/wav" }), "speech.wav");
    return NextResponse.json({ tts: `ok (${audio.byteLength} bytes)`, sttHeard: heard });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message });
  }
}
