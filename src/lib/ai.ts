// AI engine (server-only). Uses Groq's OpenAI-compatible API, so switching provider later
// (Gemini, OpenRouter, Anthropic via a compatible gateway) only means changing these settings.

const AI_BASE_URL = process.env.AI_BASE_URL ?? "https://api.groq.com/openai/v1";
export const TEXT_MODEL = process.env.AI_TEXT_MODEL ?? "openai/gpt-oss-120b";
export const VISION_MODEL = process.env.AI_VISION_MODEL ?? "qwen/qwen3.8-27b";
// Smaller, faster model for simple extraction jobs (has its own free-tier allowance)
export const FAST_MODEL = process.env.AI_FAST_MODEL ?? "openai/gpt-oss-20b";

export const aiEnabled = () => Boolean(process.env.GROQ_API_KEY);

type Content = string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
export type ChatMessage = { role: "system" | "user" | "assistant"; content: Content };

export class AiError extends Error {}

export async function chat(options: {
  model?: string;
  messages: ChatMessage[];
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
}): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiError("AI is not set up yet (GROQ_API_KEY is missing).");

  const send = () =>
    fetch(`${AI_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({
        model: options.model ?? TEXT_MODEL,
        messages: options.messages,
        temperature: options.temperature ?? 0.2,
        max_completion_tokens: options.maxTokens ?? 800,
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
    });

  // The free tier has a per-minute limit: if we hit it, wait as long as Groq asks (up to 10 s) and retry
  let res = await send();
  for (let attempt = 0; res.status === 429 && attempt < 2; attempt++) {
    const waitSeconds = Math.min(10, Math.max(1, Number(res.headers.get("retry-after")) || 3));
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
    res = await send();
  }
  const body = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  } | null;
  if (!res.ok) {
    if (res.status === 429) throw new AiError("Our AI is busy right now. Please try again in a minute.");
    // Technical details go to the server log, never to the visitor
    console.error(`AI request failed (HTTP ${res.status}):`, body?.error?.message);
    throw new Error(`AI request failed (HTTP ${res.status})`);
  }
  return body?.choices?.[0]?.message?.content?.trim() ?? "";
}

// Pulls the first JSON object out of a model reply (some models wrap it in text or ```json fences)
export function parseJson<T>(text: string): T | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

// Simple per-user limit so one account can't use up the free AI quota
const usage = new Map<string, number[]>();
export function allowAiCall(userId: string, perHour = 20) {
  const now = Date.now();
  const recent = (usage.get(userId) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= perHour) return false;
  recent.push(now);
  usage.set(userId, recent);
  return true;
}
