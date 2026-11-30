import type { Metadata } from "next";
import { AiPageContent } from "@/components/marketing/pages";

export const metadata: Metadata = { title: "AI features · Seasonly", description: "AI photo quotes, voice booking, an AI work inspector and weather autopilot for snow and lawn care." };

export default function Page() {
  return <AiPageContent />;
}
