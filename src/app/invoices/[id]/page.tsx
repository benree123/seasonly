import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import LocalTime from "@/components/LocalTime";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { money, PROVINCES } from "@/lib/fees";
import PrintButton from "./PrintButton";

export const metadata: Metadata = { title: "Invoice · Seasonly" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="min-h-screen bg-slate-100 py-10 text-slate-900 print:bg-white print:py-0">
      <Suspense fallback={<div className="mx-auto h-[40rem] max-w-3xl animate-pulse rounded-3xl bg-slate-200" />}>
        <Invoice params={params} />
      </Suspense>
    </main>
  );
}

async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/invoices/${id}`);

  // Reading with the user's own access first proves they're allowed to see this invoice
  const supabase = await createClient();
  const { data: payment } = await supabase.from("payments").select("*").eq("id", id).maybeSingle();
  if (!payment) notFound();

  // Then fill in names and addresses for the printout
  const admin = createAdminClient();
  const [{ data: job }, { data: company }] = await Promise.all([
    admin
      .from("job_requests")
      .select("service, location, timing, completed_at, contact_name, contact_email, frequency")
      .eq("id", payment.job_id)
      .maybeSingle(),
    admin.from("companies").select("name, city, province, phone, gst_hst_number").eq("id", payment.company_id).maybeSingle(),
  ]);

  const isCompany = user.role === "company";
  const province = PROVINCES.find((p) => p.code === company?.province)?.name ?? company?.province;

  return (
    <div className="mx-auto max-w-3xl px-6">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link href="/billing" className="text-sm font-medium text-slate-500 hover:text-slate-900">
          ← Back to billing
        </Link>
        <PrintButton />
      </div>

      <article className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200 md:p-12 print:rounded-none print:shadow-none print:ring-0">
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-2xl font-bold tracking-tight">Seasonly</p>
            <p className="mt-1 text-sm text-slate-500">Booked and paid through seasonly</p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold">{payment.refunded_cents > 0 ? "Receipt (refund applied)" : "Receipt"}</p>
            <p className="mt-1 text-sm text-slate-500">Invoice #{payment.invoice_number}</p>
            <p className="text-sm text-slate-500">
              Paid <LocalTime iso={payment.paid_at} withDate />
            </p>
          </div>
        </header>

        <div className="mt-10 grid gap-8 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Service provider</p>
            <p className="mt-2 font-semibold">{company?.name}</p>
            <p className="text-sm text-slate-600">
              {company?.city}, {province}
            </p>
            {company?.phone && <p className="text-sm text-slate-600">{company.phone}</p>}
            {company?.gst_hst_number && <p className="mt-1 text-sm text-slate-600">GST/HST #: {company.gst_hst_number}</p>}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Billed to</p>
            <p className="mt-2 font-semibold">{job?.contact_name}</p>
            <p className="text-sm text-slate-600">{job?.contact_email}</p>
            <p className="text-sm text-slate-600">{job?.location}</p>
          </div>
        </div>

        <table className="mt-10 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
              <th className="pb-3 font-semibold">Description</th>
              <th className="pb-3 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="py-3">
                {job?.service}
                <span className="block text-xs text-slate-400">
                  {job?.completed_at ? (
                    <>
                      Completed <LocalTime iso={job.completed_at} withDate />
                    </>
                  ) : (
                    job?.timing
                  )}
                </span>
              </td>
              <td className="py-3 text-right">{money(payment.subtotal_cents)}</td>
            </tr>
            {payment.tax_cents > 0 && (
              <tr>
                <td className="py-3">{payment.tax_label}</td>
                <td className="py-3 text-right">{money(payment.tax_cents)}</td>
              </tr>
            )}
            {payment.tip_cents > 0 && (
              <tr>
                <td className="py-3">Tip for the crew</td>
                <td className="py-3 text-right">{money(payment.tip_cents)}</td>
              </tr>
            )}
            {payment.member_credit_cents > 0 && (
              <tr className="text-green-700">
                <td className="py-3">Seasonly Plus savings (paid by Seasonly)</td>
                <td className="py-3 text-right">−{money(payment.member_credit_cents)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-900 font-bold">
              <td className="pt-3">Total paid (CAD)</td>
              <td className="pt-3 text-right">{money(payment.total_cents)}</td>
            </tr>
            {payment.refunded_cents > 0 && (
              <tr className="text-slate-600">
                <td className="pt-2">Refunded</td>
                <td className="pt-2 text-right">−{money(payment.refunded_cents)}</td>
              </tr>
            )}
          </tfoot>
        </table>

        {/* Company copy: shows exactly what Seasonly kept */}
        {isCompany && (
          <div className="mt-10 rounded-2xl bg-slate-50 p-5 text-sm print:border print:border-slate-200">
            <p className="font-semibold">Provider statement</p>
            <div className="mt-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer paid</span>
                <span>{money(payment.total_cents)}</span>
              </div>
              {payment.member_credit_cents > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer&apos;s Plus savings, covered by Seasonly</span>
                  <span>+{money(payment.member_credit_cents)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">
                  Seasonly fee ({Math.round(((payment.platform_fee_cents + payment.member_credit_cents) / payment.subtotal_cents) * 100)}% of job price)
                </span>
                <span>−{money(payment.platform_fee_cents + payment.member_credit_cents)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Paid out to you</span>
                <span>{money(payment.company_payout_cents)}</span>
              </div>
            </div>
          </div>
        )}

        <p className="mt-10 text-xs leading-relaxed text-slate-400">
          Payment processed securely by Stripe on behalf of {company?.name}. Questions about this job? Contact the
          provider above or reply through your Seasonly dashboard.
        </p>
      </article>
    </div>
  );
}
