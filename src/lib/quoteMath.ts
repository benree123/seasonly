// Quote coach maths (shared by browser and server, so the win chance updates live as the price changes).

export type CoachParams = {
  reference: number; // fair price for this job (estimate midpoint, blended with real market prices)
  bonus: number; // trust boost from verification / ratings / Pro (percentage points)
  competitors: number; // other quotes already sent on this job
};

// Rough chance (%) that the homeowner picks this quote at this price
export function winChance(price: number, p: CoachParams): number {
  if (!Number.isFinite(price) || price <= 0 || p.reference <= 0) return 0;
  const ratio = price / p.reference;
  let chance = ratio <= 0.9 ? 78 : ratio <= 1 ? 68 : ratio <= 1.1 ? 55 : ratio <= 1.2 ? 40 : ratio <= 1.35 ? 26 : 12;
  chance += p.bonus;
  chance -= Math.min(30, p.competitors * 8); // more quotes = more competition
  if (ratio < 0.7) chance -= 10; // suspiciously cheap quotes are trusted less
  return Math.max(5, Math.min(92, Math.round(chance)));
}

export const roundTo5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
