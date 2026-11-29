import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { syncPayoutAccount } from "@/lib/payments";
import { money, PLATFORM_FEE_RATE, calculateCharge } from "@/lib/fees";
import { openPayoutDashboard, startPayoutOnboarding } from "@/app/billing/actions";

export const metadata: Metadata = { title: "Payouts · Seasonly" };

export default function PayoutsPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <AppHeader />
      <div className="mx-auto max-w-3xl px-6 py-10">
        <Link href="/dashboard" className="text-sm font-medium text-slate-500 hover:text-slate-900">
          ← Back to dashboard
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Payouts</h1>
        <Suspense fallback={<div className="mt-8 h-72 animate-pulse rounded-3xl bg-slate-200" />}>
          <PayoutsContent />
        </Suspense>
      </div>
    </main>
  );
}

async function PayoutsContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/payouts");
  if (user.role !== "company") redirect("/dashboard");

  const supabase = await createClient();
  const { data: company } = await supabase.from("companies").select("id, name, province, gst_hst_number").eq("owner_id", user.id).maybeSingle();
  if (!company) redirect("/dashboard/company");

  // Refresh the account status from Stripe (e.g. right after onboarding)
  const account = await syncPayoutAccount(company.id);
  const ready = Boolean(account?.charges_enabled);

  const { data: payments } = await supabase
    .from("payments")
    .select("company_payout_cents, refunded_cents, total_cents, paid_at")
    .eq("company_id", company.id);
  const earned = (payments ?? []).reduce(
    (sum, p) => sum + p.company_payout_cents - Math.round((p.refunded_cents / Math.max(1, p.total_cents)) * p.company_payout_cents),
    0
  );

  // Fee example so companies see exactly what they keep
  const example = calculateCharge({ price: 100, tipPercent: 15, province: company.province, gstHstNumber: company.gst_hst_number });

  return (
    <div className="mt-8 space-y-6">
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Payout account</h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              ready ? "bg-green-50 text-green-700" : account?.details_submitted ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            {ready ? "✓ Ready to get paid" : account?.details_submitted ? "Under review by Stripe" : "Not set up"}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Seasonly uses <strong>Stripe</strong> to pay you. Homeowners are charged when they approve your work, and your
          share is sent to your bank account automatically. Stripe securely collects your banking and identity details;
          Seasonly never sees them.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {!ready && (
            <form action={startPayoutOnboarding}>
              <button className="rounded-full bg-sky-600 px-6 py-3 font-semibold text-white hover:bg-sky-500">
                {account ? "Continue setup with Stripe" : "Set up payouts with Stripe"}
              </button>
            </form>
          )}
          {account?.details_submitted && (
            <form action={openPayoutDashboard}>
              <button className="rounded-full px-6 py-3 font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
                View payouts &amp; bank details
              </button>
            </form>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-500">Earned through Seasonly</p>
          <p className="mt-1 text-3xl font-bold">{money(earned)}</p>
          <Link href="/billing" className="mt-2 inline-block text-sm font-semibold text-sky-600 hover:text-sky-500">
            See all earnings →
          </Link>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-500">Seasonly fee</p>
          <p className="mt-1 text-3xl font-bold">{Math.round(PLATFORM_FEE_RATE * 100)}%</p>
          <p className="mt-1 text-sm text-slate-500">of the job price only. No fee on tax or tips. Card processing included.</p>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
        <h2 className="text-lg font-semibold">Example: a $100 job with a 15% tip</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-500">Job price</dt>
            <dd>{money(example.subtotal)}</dd>
          </div>
          {example.taxLabel && (
            <div className="flex justify-between">
              <dt className="text-slate-500">{example.taxLabel} (you remit this)</dt>
              <dd>+ {money(example.tax)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-slate-500">Tip (100% yours)</dt>
            <dd>+ {money(example.tip)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Seasonly fee ({Math.round(PLATFORM_FEE_RATE * 100)}% of job price)</dt>
            <dd>− {money(example.platformFee)}</dd>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold">
            <dt>You receive</dt>
            <dd className="text-green-700">{money(example.companyPayout)}</dd>
          </div>
        </dl>
        {!company.gst_hst_number && (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
            You haven&apos;t added a GST/HST number, so no sales tax is added to your invoices. Add it in your company
            profile once you&apos;re registered.
          </p>
        )}
      </section>
    </div>
  );
}
