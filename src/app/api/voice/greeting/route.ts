import { GREETING, speak } from "@/lib/voice";

// The AI voice's hello, generated once and kept in memory
let cached: ArrayBuffer | null = null;

export async function GET() {
  try {
    cached ??= await speak(`[cheerful] ${GREETING}`);
    return new Response(cached, { headers: { "Content-Type": "audio/wav", "Cache-Control": "public, max-age=86400" } });
  } catch {
    return new Response(null, { status: 503 }); // the browser falls back to its own voice
  }
}
