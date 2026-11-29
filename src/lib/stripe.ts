import Stripe from "stripe";

// Server-only Stripe client. The secret key lives in .env.local and never reaches the browser.
let stripe: Stripe | null = null;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is missing from .env.local");
  stripe ??= new Stripe(key);
  return stripe;
}

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
