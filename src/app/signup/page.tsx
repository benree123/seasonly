import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import SignupForm from "./SignupForm";

export const metadata: Metadata = { title: "Create an account · Seasonly" };

export default function SignupPage() {
  return (
    <AuthShell title="Create your account" subtitle="Free for homeowners and service companies.">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
