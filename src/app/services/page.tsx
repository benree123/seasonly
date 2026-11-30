import type { Metadata } from "next";
import { ServicesPageContent } from "@/components/marketing/pages";

export const metadata: Metadata = { title: "Services · Seasonly", description: "Snow removal, salting, lawn care and landscaping across Canada, booked with an upfront price." };

export default function Page() {
  return <ServicesPageContent />;
}
