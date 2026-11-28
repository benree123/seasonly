import { Suspense } from "react";
import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Log in · Seasonly" };

export default function LoginPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Log in to see your requests and responses.">
      {/* The form reads the URL (?next=, ?error=), so it loads inside a Suspense boundary */}
      <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-slate-100" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
