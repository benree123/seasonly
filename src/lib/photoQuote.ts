import { chat, parseJson, VISION_MODEL } from "@/lib/ai";
import { PROPERTY_SIZES, SERVICES, SNOW_DEPTHS, type PropertySize, type Season } from "@/lib/constants";

// AI photo quote: looks at the homeowner's photo and suggests the service, size and snow depth,
// plus anything the crew should know. The price itself is still calculated by our pricing rules.

export type PhotoAssessment = {
  relevant: boolean; // does the photo actually show a driveway / walkway / yard?
  service: string;
  propertySize: PropertySize;
  snowDepthCm: number | null;
  area: string; // e.g. "Two-car driveway, about 45 m²"
  observations: string[]; // things the crew should know (steps, slope, obstacles…)
  confidence: "high" | "medium" | "low";
  needsSiteVisit: boolean;
  summary: string;
};

const SIZE_GUIDE: Record<Season, string> = {
  winter: "small = 1-car driveway or short walkway; medium = 2-car driveway; large = 3-4 cars or long driveway; xlarge = very long driveway or small lot",
  summer: "small = townhouse or small yard; medium = typical suburban yard; large = big front and back yard; xlarge = acreage or very large lot",
};

export async function assessPhoto(input: { photoUrl: string; season: Season; description?: string; lang?: "en" | "fr" }): Promise<PhotoAssessment> {
  const services = SERVICES[input.season];
  const prompt = `You are an estimator for Seasonly, a Canadian ${input.season === "winter" ? "snow removal" : "lawn care and landscaping"} marketplace.
Look at the homeowner's photo${input.description ? ` and their note: "${input.description.slice(0, 500)}"` : ""}.

Reply with ONLY a JSON object, no other text:
{
  "relevant": true if the photo shows a driveway, walkway, steps, roof, lawn, garden or yard that could be serviced, otherwise false,
  "service": one of ${JSON.stringify(services)},
  "propertySize": one of ["small","medium","large","xlarge"] (${SIZE_GUIDE[input.season]}),
  "snowDepthCm": ${input.season === "winter" ? "your best estimate of snow depth in cm as a number, or null if you cannot tell" : "null"},
  "area": "short description of what needs doing and its rough size, e.g. 'Two-car driveway and front walkway, about 50 m²'",
  "observations": ["up to 4 short notes useful for the crew, e.g. 'Three front steps need clearing', 'Driveway slopes down to the street', 'Garden bed along the left edge'"],
  "confidence": "high", "medium" or "low",
  "needsSiteVisit": true if the photo is too unclear, too close, at night, or the job looks unusual or very large,
  "summary": "one friendly sentence for the homeowner describing what you see"
}
Be honest. If you cannot tell something, lower the confidence instead of guessing.
${input.lang === "fr" ? "Write \"area\", \"observations\" and \"summary\" in natural Canadian French. Keep \"service\", \"propertySize\" and \"confidence\" values exactly as listed (in English)." : ""}`;

  const reply = await chat({
    model: VISION_MODEL,
    json: false, // vision models are more reliable with plain text that we parse ourselves
    maxTokens: 700,
    temperature: 0.1,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: input.photoUrl } },
        ],
      },
    ],
  });

  const raw = parseJson<Partial<PhotoAssessment>>(reply);
  if (!raw) throw new Error("The AI reply couldn't be read.");

  // Never trust the model blindly: keep only allowed values
  const service = services.includes(String(raw.service)) ? String(raw.service) : services[0];
  const propertySize = PROPERTY_SIZES.includes(raw.propertySize as PropertySize) ? (raw.propertySize as PropertySize) : "medium";
  const depth = Number(raw.snowDepthCm);
  const snowDepthCm =
    input.season === "winter" && Number.isFinite(depth) && depth > 0
      ? SNOW_DEPTHS.reduce((best, d) => (Math.abs(d.value - depth) < Math.abs(best.value - depth) ? d : best)).value
      : null;
  const confidence = raw.confidence === "high" || raw.confidence === "low" ? raw.confidence : "medium";
  const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

  return {
    relevant: raw.relevant !== false,
    service,
    propertySize,
    snowDepthCm,
    area: clean(raw.area, 140),
    observations: (Array.isArray(raw.observations) ? raw.observations : []).map((o) => clean(o, 120)).filter(Boolean).slice(0, 4),
    confidence,
    needsSiteVisit: Boolean(raw.needsSiteVisit) || confidence === "low",
    summary: clean(raw.summary, 200),
  };
}
