// Monthly subscription plans. Shared by the pricing page (browser) and the server.
// Change prices or perks here; Stripe prices are created automatically from these values.

export type Audience = "homeowner" | "company";
export type PlanId = "summer" | "winter" | "both";

export const PLAN_IDS: PlanId[] = ["summer", "winter", "both"];

// Monthly price in cents (CAD), before tax
export const PLAN_PRICES: Record<PlanId, number> = {
  summer: 2900,
  winter: 2900,
  both: 4900,
};

// Companies on a plan pay a lower Seasonly fee on jobs in the seasons it covers
export const PRO_FEE_RATE = 0.08;
// Homeowners on a plan get this much off the job price in the seasons it covers (paid by Seasonly)
export const MEMBER_DISCOUNT_RATE = 0.05;

export const BRAND: Record<Audience, string> = { homeowner: "Seasonly Plus", company: "Seasonly Pro" };

export const PLAN_INFO: Record<PlanId, { name: string; seasons: string; emoji: string }> = {
  summer: { name: "Summer", seasons: "Landscaping season", emoji: "🌿" },
  winter: { name: "Winter", seasons: "Snow removal season", emoji: "❄️" },
  both: { name: "Both seasons", seasons: "Year-round, best value", emoji: "🍁" },
};

export function planPerks(audience: Audience, plan: PlanId): string[] {
  const seasonWork =
    plan === "both" ? "snow removal and landscaping" : plan === "summer" ? "landscaping and yard work" : "snow removal";
  const where = plan === "both" ? "all year" : plan === "summer" ? "on summer jobs" : "on winter jobs";
  if (audience === "company") {
    return [
      `Receive and quote ${seasonWork} jobs`,
      `Low ${PRO_FEE_RATE * 100}% Seasonly fee per job (instead of 12%)`,
      "Pro badge and higher ranking in smart matching",
      "Cancel any time, no contract",
    ];
  }
  return [
    `Book ${seasonWork} with vetted local pros`,
    `${MEMBER_DISCOUNT_RATE * 100}% off every job ${where}`,
    "Live tracking, photo proof and the Seasonly Guarantee",
    "Cancel any time, no contract",
  ];
}

export const planCovers = (plan: PlanId | null | undefined, season: string) =>
  plan === "both" || plan === season;

export const lookupKey = (audience: Audience, plan: PlanId) => `seasonly_${audience}_${plan}_monthly`;
