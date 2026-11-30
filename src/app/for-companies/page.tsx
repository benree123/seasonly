import type { Metadata } from "next";
import { ForCompaniesPageContent } from "@/components/marketing/pages";

export const metadata: Metadata = { title: "For companies · Seasonly", description: "Get snow removal and landscaping jobs all year, with secured payments and AI pricing help." };

export default function Page() {
  return <ForCompaniesPageContent />;
}
