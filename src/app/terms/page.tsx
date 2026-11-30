import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { TERMS_FR } from "@/lib/legal/fr";

export const metadata: Metadata = { title: "Terms of Service · Seasonly" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="November 29, 2026"
      updatedFr="29 novembre 2026"
      fr={TERMS_FR}
      intro="These terms explain how Seasonly works for homeowners and for the companies that do the work. By creating an account or booking a service, you agree to them."
      sections={[
        {
          heading: "What Seasonly is",
          body: [
            "Seasonly is an online marketplace that connects homeowners with independent snow removal and landscaping companies. The companies are independent businesses, not Seasonly employees, and they are responsible for the work they perform.",
          ],
        },
        {
          heading: "Accounts and plans",
          body: [
            "You must be at least 18 and give accurate information. A monthly plan (Summer, Winter or Both) is required to book or receive jobs. Plans renew every month until cancelled. When you cancel, you keep access until the end of the month you have already paid for. Switching plans adjusts your next bill for the days used.",
          ],
        },
        {
          heading: "Prices and payment",
          body: [
            "Upfront estimates are shown before you book. The final price is the quote you accept. When you book, the job price plus applicable GST/HST is reserved (authorized) on your saved card. It is charged only after the job is marked complete with photo proof and you approve it. If the job is cancelled before the crew is on the way, the reservation is released. If a reservation expires before the job is done, your saved card is charged at approval instead. Optional tips are charged separately at approval and go entirely to the company.",
            "Seasonly keeps a service fee from each job price (12%, or 8% for companies on a Seasonly Pro plan). Seasonly Plus discounts are paid by Seasonly and do not reduce what the company is paid. Payments are processed by Stripe.",
          ],
        },
        {
          heading: "Storm Autopilot",
          body: [
            "If you turn on Storm Autopilot, you authorize Seasonly to post a job on your behalf when the forecast reaches the trigger you set. You are only charged if a company completes the job and you approve it. Forecasts can be wrong, and you can pause Autopilot at any time.",
          ],
        },
        {
          heading: "Company responsibilities",
          body: [
            "Companies must hold valid insurance and any licences required where they work, keep their documents up to date, complete jobs as quoted, upload honest before-and-after photos, and treat customers and property with care. Seasonly may suspend companies with low ratings, expired insurance or repeated complaints.",
          ],
        },
        {
          heading: "Problems, disputes and the Seasonly Guarantee",
          body: [
            "If a job isn't done properly, report it from the job page before approving payment. The company can re-do the work or offer a refund. If you can't agree, the Seasonly team will review the photos and records and make a final decision on refunds made through the platform.",
          ],
        },
        {
          heading: "Weather information and Slip-and-Fall Shield",
          body: [
            "Weather data and Shield records are provided for convenience and are based on third-party forecasts. They are not a guarantee of conditions and do not replace your own duties as a property owner or your insurance.",
          ],
        },
        {
          heading: "Limits of liability",
          body: [
            "To the extent allowed by law, Seasonly is not responsible for the work performed by companies, for damage they cause, or for indirect losses. Claims about the work itself should be made against the company and its insurance. Nothing in these terms limits rights you have under Canadian consumer protection laws.",
          ],
        },
        {
          heading: "Changes and contact",
          body: [
            "We may update these terms and will tell you about important changes. These terms are governed by the laws of Ontario and the federal laws of Canada that apply there. Questions? Reach us through the Contact page.",
          ],
        },
      ]}
    />
  );
}
