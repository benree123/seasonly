import { chat, parseJson, VISION_MODEL } from "@/lib/ai";

// AI inspector: compares the before and after photos and checks the work was finished.

export type CheckItem = { item: string; status: "done" | "missed" | "unclear" };
export type Inspection = {
  verdict: "pass" | "check" | "unclear"; // pass = looks finished; check = possible missed spots; unclear = can't tell
  score: number; // 0–100, how complete the work looks
  checklist: CheckItem[];
  issues: string[]; // short, actionable notes for the crew
  summary: string; // one sentence for the homeowner
};

const CHECKS: Record<string, string> = {
  "Driveway plowing": "driveway cleared edge to edge, end of driveway (plow windrow) cleared, no thick snow patches left",
  "Sidewalk & steps shoveling": "walkway cleared, front steps cleared, path to the door usable",
  "Salting & de-icing": "salt or de-icer visible on driveway/walkway/steps, icy patches treated",
  "Roof snow removal": "snow removed from roof surfaces, no large snow left near the edges, fallen snow cleared from entrances",
  "Lawn mowing": "lawn evenly cut, no missed strips, edges trimmed, clippings cleared from walkways",
  "Hedges & garden care": "hedges trimmed evenly, garden beds tidy, trimmings cleaned up",
  "Yard cleanup": "leaves and debris removed, yard tidy, bags or piles taken away",
  "Landscaping project": "work area looks finished and tidy, no tools or debris left",
};

export async function inspectWork(input: {
  service: string;
  beforeUrl: string | null;
  afterUrl: string;
  details?: string;
}): Promise<Inspection> {
  const criteria = CHECKS[input.service] ?? "the requested work looks complete and the area is tidy";
  const prompt = `You are a fair quality inspector for Seasonly, a Canadian snow removal and landscaping marketplace.
Service booked: "${input.service}". Customer's note: "${(input.details ?? "").slice(0, 400)}".
${input.beforeUrl ? "The FIRST image is BEFORE the work, the SECOND image is AFTER." : "The image shows the property AFTER the work (no before photo)."}
Check these points: ${criteria}.

Be fair to the crew: photos are taken from different angles and light. Only mark something "missed" if it is clearly visible.
Reply with ONLY a JSON object:
{
  "verdict": "pass" if the work looks finished, "check" if something looks clearly missed, "unclear" if the photos don't show enough,
  "score": number 0-100 for how complete the work looks,
  "checklist": [{"item": "short check, e.g. Driveway cleared", "status": "done" | "missed" | "unclear"}] (3 to 5 items),
  "issues": ["short instruction for the crew for each missed item, e.g. 'Clear the snow bank at the end of the driveway'"],
  "summary": "one friendly sentence for the homeowner"
}`;

  const images = [input.beforeUrl, input.afterUrl].filter(Boolean) as string[];
  const reply = await chat({
    model: VISION_MODEL,
    maxTokens: 700,
    temperature: 0.1,
    messages: [
      {
        role: "user",
        content: [{ type: "text", text: prompt }, ...images.map((url) => ({ type: "image_url" as const, image_url: { url } }))],
      },
    ],
  });

  const raw = parseJson<Partial<Inspection>>(reply);
  if (!raw) throw new Error("The AI reply couldn't be read.");
  const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const checklist = (Array.isArray(raw.checklist) ? raw.checklist : [])
    .map((c) => ({
      item: clean(c?.item, 80),
      status: (["done", "missed", "unclear"].includes(String(c?.status)) ? c?.status : "unclear") as CheckItem["status"],
    }))
    .filter((c) => c.item)
    .slice(0, 5);
  const issues = (Array.isArray(raw.issues) ? raw.issues : []).map((i) => clean(i, 120)).filter(Boolean).slice(0, 4);
  const score = Math.max(0, Math.min(100, Math.round(Number(raw.score) || 0)));
  // Keep the verdict consistent with the checklist
  let verdict: Inspection["verdict"] = raw.verdict === "pass" || raw.verdict === "check" ? raw.verdict : "unclear";
  if (checklist.some((c) => c.status === "missed")) verdict = "check";
  return { verdict, score, checklist, issues: verdict === "pass" ? [] : issues, summary: clean(raw.summary, 200) };
}
