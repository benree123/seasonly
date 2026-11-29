import type { Frequency, PropertySize, Season } from "./constants";

// Transparent upfront pricing. Every adjustment is listed so homeowners can see how the price was calculated.
// Base prices are typical per-visit rates in CAD; AI estimates from photos will refine these later.

const BASE_PRICES: Record<string, Record<PropertySize, number>> = {
  "Driveway plowing": { small: 35, medium: 50, large: 70, xlarge: 95 },
  "Sidewalk & steps shoveling": { small: 25, medium: 35, large: 50, xlarge: 70 },
  "Salting & de-icing": { small: 20, medium: 30, large: 45, xlarge: 60 },
  "Roof snow removal": { small: 150, medium: 250, large: 400, xlarge: 600 },
  "Lawn mowing": { small: 35, medium: 50, large: 70, xlarge: 95 },
  "Hedges & garden care": { small: 60, medium: 90, large: 140, xlarge: 200 },
  "Yard cleanup": { small: 80, medium: 130, large: 200, xlarge: 300 },
  "Landscaping project": { small: 500, medium: 1200, large: 2500, xlarge: 5000 },
};

// Services where snow depth changes the amount of work
const DEPTH_SENSITIVE = ["Driveway plowing", "Sidewalk & steps shoveling", "Roof snow removal"];

const FREQUENCY_FACTORS: Record<Frequency, { factor: number; label: string }> = {
  "one-time": { factor: 1, label: "One-time job" },
  weekly: { factor: 0.9, label: "Weekly visits (-10%)" },
  biweekly: { factor: 0.95, label: "Every 2 weeks (-5%)" },
  seasonal: { factor: 0.85, label: "Seasonal contract (-15%)" },
};

const RUSH_TIMINGS = ["As soon as possible", "Today"];

export type PriceInput = {
  season: Season;
  service: string;
  propertySize: PropertySize;
  frequency: Frequency;
  timing: string;
  snowDepthCm?: number | null;
};

export type PriceEstimate = {
  low: number;
  high: number;
  perVisit: boolean;
  breakdown: { label: string; detail: string }[];
};

const roundTo5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

function depthFactor(cm: number) {
  if (cm <= 10) return { factor: 1, label: "Light snow" };
  if (cm <= 25) return { factor: 1.2, label: "Moderate snow (+20%)" };
  if (cm <= 40) return { factor: 1.45, label: "Heavy snow (+45%)" };
  return { factor: 1.75, label: "Major storm (+75%)" };
}

export function estimatePrice(input: PriceInput): PriceEstimate | null {
  const base = BASE_PRICES[input.service]?.[input.propertySize];
  if (!base) return null;

  let price = base;
  const breakdown: PriceEstimate["breakdown"] = [
    { label: `${input.service}`, detail: `$${base} base for a ${sizeName(input.propertySize)} property` },
  ];

  if (input.season === "winter" && DEPTH_SENSITIVE.includes(input.service) && input.snowDepthCm != null) {
    const depth = depthFactor(input.snowDepthCm);
    price *= depth.factor;
    if (depth.factor !== 1) breakdown.push({ label: "Snow depth", detail: depth.label });
  }

  if (RUSH_TIMINGS.includes(input.timing)) {
    price *= 1.15;
    breakdown.push({ label: "Timing", detail: `${input.timing} (+15% priority)` });
  }

  const frequency = FREQUENCY_FACTORS[input.frequency];
  price *= frequency.factor;
  if (frequency.factor !== 1) breakdown.push({ label: "Frequency", detail: frequency.label });

  return {
    low: roundTo5(price * 0.9),
    high: roundTo5(price * 1.15),
    perVisit: input.frequency !== "one-time",
    breakdown,
  };
}

function sizeName(size: PropertySize) {
  return size === "xlarge" ? "extra large" : size;
}

export const formatPrice = (n: number) => `$${Math.round(n).toLocaleString("en-CA")}`;
