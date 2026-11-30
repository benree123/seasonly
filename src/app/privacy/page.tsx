import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { PRIVACY_FR } from "@/lib/legal/fr";

export const metadata: Metadata = { title: "Privacy Policy · Seasonly" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="November 29, 2026"
      updatedFr="29 novembre 2026"
      fr={PRIVACY_FR}
      intro="Your privacy matters to us. This policy explains what personal information Seasonly collects, why, and the choices you have, in line with Canada's Personal Information Protection and Electronic Documents Act (PIPEDA)."
      sections={[
        {
          heading: "What we collect",
          body: [
            "Account details (name, email, password), job details (service, city or address, property size, notes and photos you upload), company details (business name, licence number, insurance documents, payout information through Stripe), crew location while a job is in progress, payment records, ratings, messages you send us, and basic technical data such as cookies needed to keep you logged in.",
          ],
        },
        {
          heading: "Why we use it",
          body: [
            "To match homeowners with companies, show upfront prices, track jobs in real time, process payments and payouts, issue invoices and tax records, run Storm Autopilot and weather features, keep the platform safe (verification, fraud prevention, disputes), and answer your questions.",
          ],
        },
        {
          heading: "Who we share it with",
          body: [
            "Your contact details are only shared with a company after you book it. We use trusted service providers to run Seasonly, including Stripe (payments), Supabase (secure database and file storage) and Open-Meteo (weather, using only city-level locations) and Groq (AI features such as photo quotes, voice booking and the help assistant). These providers may store data outside Canada, including in the United States. We never sell your personal information.",
          ],
        },
        {
          heading: "Location",
          body: [
            "Crews share their location only while a job is underway, so homeowners can see them approaching. We stop updating it when the job is complete.",
          ],
        },
        {
          heading: "How long we keep it",
          body: [
            "We keep account information while your account is open. Payment and invoice records are kept for at least six years to meet Canadian tax requirements. Job photos and Shield records are kept so they can be used for disputes or insurance claims.",
          ],
        },
        {
          heading: "Your rights and choices",
          body: [
            "You can ask to see, correct or delete your personal information, and you can withdraw consent to optional uses at any time. We only send marketing emails with your consent, as required by Canada's Anti-Spam Legislation (CASL), and every such email has an unsubscribe link.",
          ],
        },
        {
          heading: "Security",
          body: [
            "We use encrypted connections, row-level access rules in our database, private storage for verification documents, and Stripe for card data. Seasonly never sees or stores your full card number.",
          ],
        },
        {
          heading: "Contact",
          body: [
            "For privacy questions or requests, contact us through the Contact page and choose \"General question\". We will respond within 30 days.",
          ],
        },
      ]}
    />
  );
}
