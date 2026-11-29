import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Downloads the user's own payment history as a CSV file (tax-friendly records)
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=/billing", request.url));

  const supabase = await createClient();
  const { data } = await supabase
    .from("payments")
    .select(
      "invoice_number, paid_at, subtotal_cents, tax_label, tax_cents, tip_cents, total_cents, platform_fee_cents, company_payout_cents, refunded_cents, status, job_requests(service, location)"
    )
    .order("paid_at", { ascending: true });

  const dollars = (cents: number) => (cents / 100).toFixed(2);
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const isCompany = user.role === "company";

  const header = [
    "Invoice",
    "Date",
    "Service",
    "Location",
    "Job price",
    "Tax type",
    "Tax",
    "Tip",
    "Total",
    ...(isCompany ? ["Seasonly fee", "Payout"] : []),
    "Refunded",
    "Status",
  ];
  const rows = (data ?? []).map((p) => {
    const job = p.job_requests as unknown as { service: string; location: string } | null;
    return [
      String(p.invoice_number),
      p.paid_at.slice(0, 10),
      escape(job?.service ?? ""),
      escape(job?.location ?? ""),
      dollars(p.subtotal_cents),
      escape(p.tax_label ?? ""),
      dollars(p.tax_cents),
      dollars(p.tip_cents),
      dollars(p.total_cents),
      ...(isCompany ? [dollars(p.platform_fee_cents), dollars(p.company_payout_cents)] : []),
      dollars(p.refunded_cents),
      p.status,
    ].join(",");
  });

  const csv = [header.join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="seasonly-${isCompany ? "earnings" : "payments"}.csv"`,
    },
  });
}
