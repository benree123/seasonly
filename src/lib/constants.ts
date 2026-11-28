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
