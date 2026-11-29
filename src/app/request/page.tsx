import { Suspense } from "react";
import type { Metadata } from "next";
import RequestForm from "./RequestForm";

export const metadata: Metadata = { title: "Request a job · Seasonly" };

export default function RequestPage() {
  // The form reads the URL (?season=&service=), so it loads inside a Suspense boundary
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <RequestForm />
    </Suspense>
  );
}
