import { NextResponse, type NextRequest } from "next/server";
import { aiEnabled, AiError } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { answerHelp, type ChatTurn } from "@/lib/helpAssistant";

// Help chat: logged-in users get answers about their own jobs; visitors get general answers.
const LIMIT = 25; // messages per person per 10 minutes
const hits = new Map<string, number[]>();

export async function POST(request: NextRequest) {
  if (!aiEnabled()) return NextResponse.json({ error: "The help assistant isn't switched on yet." }, { status: 503 });
  const user = await getCurrentUser();

  const who = user?.id ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const recent = (hits.get(who) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= LIMIT) {
    return NextResponse.json({ error: "You've sent a lot of messages. Please wait a few minutes, or contact our team." }, { status: 429 });
  }
  recent.push(now);
  hits.set(who, recent);

  const body = (await request.json().catch(() => null)) as { messages?: unknown; page?: unknown; lang?: unknown } | null;
  const history: ChatTurn[] = (Array.isArray(body?.messages) ? body!.messages : [])
    .filter((m): m is ChatTurn => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string")
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
  if (!history.length || history[history.length - 1].role !== "user") {
    return NextResponse.json({ error: "Please type a question." }, { status: 400 });
  }

  try {
    return NextResponse.json(await answerHelp(user, history, String(body?.page ?? "/"), body?.lang === "fr" ? "fr" : "en"));
  } catch (error) {
    console.error("Help assistant failed:", (error as Error).message);
    return NextResponse.json(
      { error: error instanceof AiError ? error.message : "Sorry, I'm having trouble right now. Please try again or contact our team." },
      { status: 502 }
    );
  }
}
