import { SERVICE_EQUIPMENT, type PropertySize } from "./constants";

// Rule-based smart matching. Scores how well a company fits a job (0–100) and explains why.
// Later, AI and real distance data can replace or refine these rules.

export type MatchCompany = {
  city: string;
  services: string[];
  equipment: string[];
  crew_size: number;
  insured: boolean;
  accepting_jobs: boolean;
  max_jobs_per_day: number;
  rating_avg?: number;
  rating_count?: number;
  verification_status?: string;
  pro?: boolean; // on a Seasonly Pro monthly plan for this season
};

export type MatchJob = {
  service: string;
  location: string;
  property_size: string;
};

export type MatchResult = {
  score: number;
  eligible: boolean;
  reasons: string[];
};

const CREW_NEEDED: Record<PropertySize, number> = { small: 1, medium: 1, large: 2, xlarge: 3 };

export function scoreMatch(company: MatchCompany, job: MatchJob, activeJobs = 0): MatchResult {
  const reasons: string[] = [];

  if (!company.services.includes(job.service)) {
    return { score: 0, eligible: false, reasons: ["Doesn't offer this service"] };
  }

  let score = 30; // offers the service
  reasons.push("Offers this service");

  const neededEquipment = SERVICE_EQUIPMENT[job.service] ?? [];
  if (neededEquipment.length === 0 || neededEquipment.some((item) => company.equipment.includes(item))) {
    score += 20;
    reasons.push("Has the right equipment");
  }

  if (job.location.toLowerCase().includes(company.city.toLowerCase())) {
    score += 25;
    reasons.push(`Based in ${company.city}`);
  }

  if (company.insured) {
    score += 10;
    reasons.push("Insured");
  }

  const crewNeeded = CREW_NEEDED[job.property_size as PropertySize] ?? 1;
  if (company.crew_size >= crewNeeded) {
    score += 10;
    reasons.push(company.crew_size > 1 ? `Crew of ${company.crew_size}` : "Crew size fits the job");
  }

  // Trust: verified companies and strong track records rank higher
  if (company.verification_status === "verified") {
    score += 5;
    reasons.push("Verified");
  }
  if (company.pro) {
    score += 5;
    reasons.push("Seasonly Pro");
  }
  const ratingCount = company.rating_count ?? 0;
  const ratingAvg = Number(company.rating_avg ?? 0);
  if (ratingCount > 0) {
    if (ratingAvg >= 4.5) score += 5;
    else if (ratingAvg < 3.5) score -= 15;
    reasons.push(`Rated ${ratingAvg.toFixed(1)}★ (${ratingCount})`);
  }
  const lowRated = ratingCount >= 5 && ratingAvg < 3.5;

  // Workload: companies with room in today's schedule rank higher
  const capacityLeft = company.max_jobs_per_day - activeJobs;
  if (capacityLeft > 0) {
    score += Math.min(5, capacityLeft);
    if (capacityLeft >= 3) reasons.push("Has availability");
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    eligible: company.accepting_jobs && capacityLeft > 0 && !lowRated,
    reasons,
  };
}

// How many jobs a company has been booked for in the last 24 hours (used for workload balancing)
export function countRecentBookings(responses: { status: string; created_at: string }[]) {
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  return responses.filter((r) => r.status === "accepted" && new Date(r.created_at).getTime() > dayAgo).length;
}
