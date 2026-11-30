"use server";

import { getCurrentUser } from "@/lib/auth";
import { allowAiCall, chat, FAST_MODEL, TEXT_MODEL } from "@/lib/ai";

// Translates a homeowner's job notes for the crew (or the other way round). Logged-in users only.
const cache = new Map<string, string>();

export async function translateText(text: string, to: "en" | "fr"): Promise<{ ok: boolean; text?: string }> {
  const user = await getCurrentUser();
  const input = text.trim().slice(0, 1500);
  if (!user || !input) return { ok: false };
  const key = `${to}:${input}`;
  if (cache.has(key)) return { ok: true, text: cache.get(key) };
  if (!allowAiCall(user.id, 60)) return { ok: false };

  const prompt = `Translate this note about a snow removal or landscaping job into ${
    to === "fr" ? "natural Canadian French (Québec)" : "natural Canadian English"
  }. Keep numbers, addresses and names unchanged. If it is already in that language, return it unchanged. Reply with the translation only.

${input}`;
  try {
    const out = (await chat({ model: FAST_MODEL, maxTokens: 800, temperature: 0, messages: [{ role: "user", content: prompt }] }).catch(() =>
      chat({ model: TEXT_MODEL, maxTokens: 800, temperature: 0, messages: [{ role: "user", content: prompt }] })
    )).trim();
    if (!out) return { ok: false };
    cache.set(key, out);
    return { ok: true, text: out };
  } catch {
    return { ok: false };
  }
}
