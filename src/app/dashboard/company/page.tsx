import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import CompanyForm from "./CompanyForm";
import VerificationCard from "./VerificationCard";

export const metadata: Metadata = { title: "Company profile · Seasonly" };

export default function CompanyProfilePage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <AppHeader />
      <div className="mx-auto max-w-3xl px-6 py-10">
        <Link href="/dashboard" className="text-sm font-medium text-slate-500 hover:text-slate-900">
          ← Back to dashboard
        </Link>
        <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-3xl bg-slate-200" />}>
          <CompanyProfile />
        </Suspense>
      </div>
    </main>
  );
}

async function CompanyProfile() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/company");
  if (user.role !== "company") redirect("/dashboard");

  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("name, description, city, postal_code, phone, seasons, services, equipment, crew_size, insured, service_radius_km, max_jobs_per_day, accepting_jobs, surge_multiplier, instant_book, verification_status, verification_note, license_number, insurance_doc_path, province, gst_hst_number")
    .eq("owner_id", user.id)
    .maybeSingle();

  return (
    <>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">
        {company ? "Edit company profile" : "Set up your company"}
      </h1>
      <p className="mt-2 text-slate-600">
        {company
          ? "Keep your details up to date so you're matched with the right jobs."
          : "Tell homeowners who you are and what you offer. It takes about two minutes."}
      </p>
      <div className="mt-8 space-y-8">
        {company && (
          <VerificationCard
            status={company.verification_status}
            licenseNumber={company.license_number}
            hasDocument={Boolean(company.insurance_doc_path)}
            rejectionNote={company.verification_note}
          />
        )}
        <CompanyForm initial={company} />
      </div>
    </>
  );
}
