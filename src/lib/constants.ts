// Shared values used by both the pages (browser) and the server actions (backend),
// so the form options and the server-side validation always match.

export type Season = "winter" | "summer";

export const SEASONS: Season[] = ["winter", "summer"];

export const SERVICES: Record<Season, string[]> = {
  winter: ["Driveway plowing", "Sidewalk & steps shoveling", "Salting & de-icing", "Roof snow removal"],
  summer: ["Lawn mowing", "Hedges & garden care", "Yard cleanup", "Landscaping project"],
};

export const TIMINGS: string[] = ["As soon as possible", "Today", "Tomorrow morning", "This week", "Flexible"];

export const SEASON_IMAGES: Record<Season, string> = {
  winter: "https://images.unsplash.com/photo-1583381707695-676570b40d38?w=2400&q=80",
  summer: "https://images.unsplash.com/photo-1773427635639-ae852705e4a0?w=2400&q=80",
};

export const PHOTO_BUCKET = "job-photos";

// ---------- Job details used for upfront pricing ----------
export type PropertySize = "small" | "medium" | "large" | "xlarge";
export const PROPERTY_SIZES: PropertySize[] = ["small", "medium", "large", "xlarge"];

export const PROPERTY_SIZE_LABELS: Record<Season, Record<PropertySize, { label: string; hint: string }>> = {
  winter: {
    small: { label: "Small", hint: "1-car driveway or short walkway" },
    medium: { label: "Medium", hint: "2-car driveway" },
    large: { label: "Large", hint: "3–4 cars or a long driveway" },
    xlarge: { label: "Extra large", hint: "Very long driveway or small lot" },
  },
  summer: {
    small: { label: "Small", hint: "Townhouse or small yard" },
    medium: { label: "Medium", hint: "Typical suburban yard" },
    large: { label: "Large", hint: "Big front and back yard" },
    xlarge: { label: "Extra large", hint: "Acreage or very large lot" },
  },
};

export type Frequency = "one-time" | "weekly" | "biweekly" | "seasonal";
export const FREQUENCIES: { value: Frequency; label: string; hint: string }[] = [
  { value: "one-time", label: "One-time", hint: "Just this job" },
  { value: "weekly", label: "Weekly", hint: "Save 10% per visit" },
  { value: "biweekly", label: "Every 2 weeks", hint: "Save 5% per visit" },
  { value: "seasonal", label: "Seasonal contract", hint: "Save 15% per visit" },
];

// Snow depth options (stored as centimetres)
export const SNOW_DEPTHS: { value: number; label: string }[] = [
  { value: 5, label: "Light (under 10 cm)" },
  { value: 18, label: "Moderate (10–25 cm)" },
  { value: 32, label: "Heavy (25–40 cm)" },
  { value: 50, label: "Major storm (40 cm+)" },
];

// ---------- Company equipment ----------
export const EQUIPMENT: Record<Season, string[]> = {
  winter: ["Plow truck", "Skid steer / loader", "Snow blower", "Shovel crew", "Salt spreader", "Roof rake / roof gear"],
  summer: ["Riding mower", "Push mower", "Trimmer / edger", "Hedge trimmer", "Leaf blower", "Trailer / dump truck", "Landscaping tools"],
};

// Which equipment can do each service (a company needs at least one of these)
export const SERVICE_EQUIPMENT: Record<string, string[]> = {
  "Driveway plowing": ["Plow truck", "Skid steer / loader", "Snow blower"],
  "Sidewalk & steps shoveling": ["Shovel crew", "Snow blower"],
  "Salting & de-icing": ["Salt spreader"],
  "Roof snow removal": ["Roof rake / roof gear"],
  "Lawn mowing": ["Riding mower", "Push mower"],
  "Hedges & garden care": ["Hedge trimmer", "Trimmer / edger"],
  "Yard cleanup": ["Leaf blower", "Trailer / dump truck"],
  "Landscaping project": ["Landscaping tools", "Trailer / dump truck"],
};
