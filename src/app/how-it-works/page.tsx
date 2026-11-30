import type { Metadata } from "next";
import { HowItWorksPageContent } from "@/components/marketing/pages";

export const metadata: Metadata = { title: "How it works · Seasonly", description: "Upfront price, card reserved at booking, photo proof, and you pay after the job." };

export default function Page() {
  return <HowItWorksPageContent />;
}
