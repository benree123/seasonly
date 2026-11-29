// Transparent pricing maths, shared by the browser (to show the breakdown) and the server (to charge).
// All amounts are in cents to avoid rounding errors.

import { MEMBER_DISCOUNT_RATE, PRO_FEE_RATE } from "./plans";

export const PLATFORM_FEE_RATE = 0.12; // Seasonly's commission on the job price (not on tax or tips)
export const TIP_OPTIONS = [0, 10, 15, 20];

export const PROVINCES: { code: string; name: string }[] = [
  { code: "AB", name: "Alberta" },
  { code: "BC", name: "British Columbia" },
  { code: "MB", name: "Manitoba" },
  { code: "NB", name: "New Brunswick" },
  { code: "NL", name: "Newfoundland and Labrador" },
  { code: "NS", name: "Nova Scotia" },
  { code: "NT", name: "Northwest Territories" },
  { code: "NU", name: "Nunavut" },
  { code: "ON", name: "Ontario" },
  { code: "PE", name: "Prince Edward Island" },
  { code: "QC", name: "Quebec" },
  { code: "SK", name: "Saskatchewan" },
  { code: "YT", name: "Yukon" },
];

// GST/HST only. Provincial sales taxes (PST/QST) are not handled yet; confirm rates with an accountant.
const HST_RATES: Record<string, number> = { ON: 0.13, NB: 0.15, NL: 0.15, NS: 0.14, PE: 0.15 };

export function salesTax(province: string, gstHstNumber: string | null | undefined) {
  // Companies that aren't registered for GST/HST don't charge it
  if (!gstHstNumber) return { rate: 0, label: null as string | null };
  const hst = HST_RATES[province];
  return hst ? { rate: hst, label: `HST ${Math.round(hst * 100)}%` } : { rate: 0.05, label: "GST 5%" };
}

export type ChargeBreakdown = {
  subtotal: number;
  tax: number;
  taxLabel: string | null;
  tip: number;
  memberCredit: number; // Seasonly Plus discount, paid by Seasonly (the company is not affected)
  total: number;
  platformFee: number;
  companyPayout: number;
};

export function calculateCharge(input: {
  price: number; // job price in dollars
  tipPercent: number;
  province: string;
  gstHstNumber: string | null | undefined;
  companyPro?: boolean; // company has a Seasonly Pro plan for this job's season
  homeownerMember?: boolean; // homeowner has a Seasonly Plus plan for this job's season
}): ChargeBreakdown {
  const subtotal = Math.round(input.price * 100);
  const { rate, label } = salesTax(input.province, input.gstHstNumber);
  const tax = Math.round(subtotal * rate);
  const tip = Math.round((subtotal * input.tipPercent) / 100);
  const memberCredit = input.homeownerMember ? Math.round(subtotal * MEMBER_DISCOUNT_RATE) : 0;
  const total = subtotal + tax + tip - memberCredit;
  // Seasonly's fee pays for the member discount, so the company's payout stays the same
  const grossFee = Math.round(subtotal * (input.companyPro ? PRO_FEE_RATE : PLATFORM_FEE_RATE));
  const platformFee = grossFee - memberCredit;
  return { subtotal, tax, taxLabel: label, tip, memberCredit, total, platformFee, companyPayout: total - platformFee };
}

export const money = (cents: number) =>
  (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD" });
