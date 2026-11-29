import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import AddCardButton from "@/components/AddCardButton";
import LocalTime from "@/components/LocalTime";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/fees";

export const metadata: Metadata = { title: "Billing · Seasonly" };

type PaymentRow = {
  id: string;
  invoice_number: number;
  subtotal_cents: number;
  tax_cents: number;
  tax_label: string | null;
  tip_cents: number;
  total_cents: number;
  platform_fee_cents: number;
  company_payout_cents: number;
  refunded_cents: number;
  status: string;
  paid_at: string;
  job_requests: { service: string; location: string } | null;
};

export default function BillingPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <AppHeader />
      <div className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Billing</h1>
        <Suspense fallback={<div className="mt-8 h-72 animate-pulse rounded-3xl bg-slate-200" />}>
          <BillingContent />
        </Suspense>
      </div>
    </main>
  );
}

async function BillingContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/billing");
  const supabase = await createClient();
  const isCompany = user.role === "company";

  // Row Level Security returns only this user's own payments
  const { data } = await supabase
    .from("payments")
    .select(
      "id, invoice_number, subtotal_cents, tax_cents, tax_label, tip_cents, total_cents, platform_fee_cents, company_payout_cents, refunded_cents, status, paid_at, job_requests(service, location)"
    )
    .order("paid_at", { ascending: false });
  const payments = (data ?? []) as unknown as PaymentRow[];

  const totals = payments.reduce(
    (t, p) => ({
      gross: t.gross + p.total_cents,
      tax: t.tax + p.tax_cents,
      tips: t.tips + p.tip_cents,
      fees: t.fees + p.platform_fee_cents,
      payout: t.payout + p.company_payout_cents,
      refunded: t.refunded + p.refunded_cents,
    }),
    { gross: 0, tax: 0, tips: 0, fees: 0, payout: 0, refunded: 0 }
  );

  const { data: card } = isCompany
    ? { data: null }
    : await supabase.from("stripe_customers").select("has_payment_method, card_brand, card_last4").maybeSingle();

  return (
    <div className="mt-8 space-y-6">
      {/* ---------- Summary ---------- */}
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {(isCompany
          ? [
              { label: "Customer payments", value: totals.gross },
              { label: "Tips", value: totals.tips },
              { label: "Seasonly fees", value: totals.fees },
              { label: "Your payouts", value: totals.payout },
            ]
          : [
              { label: "Total paid", value: totals.gross },
              { label: "Tax paid", value: totals.tax },
              { label: "Tips given", value: totals.tips },
              { label: "Refunded", value: totals.refunded },
            ]
        ).map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <dt className="text-sm text-slate-500">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-bold">{money(stat.value)}</dd>
          </div>
        ))}
      </dl>

      {/* ---------- Card on file / payouts ---------- */}
      {isCompany ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <p className="text-sm text-slate-600">Payouts go to your bank account automatically through Stripe.</p>
          <Link href="/dashboard/payouts" className="text-sm font-semibold text-sky-600 hover:text-sky-500">
            Manage payouts →
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <div>
            <p className="font-semibold">Payment card</p>
            <p className="text-sm text-slate-500">
              {card?.has_payment_method
                ? `${card.card_brand ?? "Card"} ending ${card.card_last4}`
                : "No card saved yet. When you book, the price is reserved on your card and only charged after the job is done and approved."}
            </p>
          </div>
          <AddCardButton
            next="/billing"
            label={card?.has_payment_method ? "Replace card" : "Add a card"}
            className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          />
        </div>
      )}

      {/* ---------- History ---------- */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h2 className="font-semibold">{isCompany ? "Earnings history" : "Payment history"}</h2>
          {payments.length > 0 && (
            <a href="/billing/export" className="text-sm font-semibold text-sky-600 hover:text-sky-500">
              Download CSV (for your accountant)
            </a>
          )}
        </div>

        {payments.length === 0 ? (
          <p className="px-6 py-12 text-center text-slate-500">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">Date</th>
                  <th className="px-6 py-3 font-semibold">Invoice</th>
                  <th className="px-6 py-3 font-semibold">Job</th>
                  <th className="px-6 py-3 text-right font-semibold">Total</th>
                  {isCompany && <th className="px-6 py-3 text-right font-semibold">Fee</th>}
                  {isCompany && <th className="px-6 py-3 text-right font-semibold">Payout</th>}
                  <th className="px-6 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-6 py-4">
                      <LocalTime iso={p.paid_at} withDate />
                    </td>
                    <td className="px-6 py-4">
                      <Link href={`/invoices/${p.id}`} className="font-semibold text-sky-600 hover:text-sky-500">
                        #{p.invoice_number}
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      {p.job_requests?.service}
                      <span className="block text-xs text-slate-400">{p.job_requests?.location}</span>
                    </td>
                    <td className="px-6 py-4 text-right font-medium">{money(p.total_cents)}</td>
                    {isCompany && <td className="px-6 py-4 text-right text-slate-500">−{money(p.platform_fee_cents)}</td>}
                    {isCompany && <td className="px-6 py-4 text-right font-semibold">{money(p.company_payout_cents)}</td>}
                    <td className="px-6 py-4 capitalize">
                      {p.status.replace("_", " ")}
                      {p.refunded_cents > 0 && <span className="block text-xs text-slate-400">{money(p.refunded_cents)} refunded</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
