"use client";

import { useState, useTransition } from "react";
import { payAndApprove } from "@/app/billing/actions";
import { calculateCharge, money, TIP_OPTIONS } from "@/lib/fees";

// Homeowner approves the finished job and pays, with an optional tip (100% goes to the crew)
export default function PayAndApprove({
  jobId,
  price,
  province,
  gstHstNumber,
  cardLabel,
  homeownerMember = false,
  companyPro = false,
  reservedCents = null,
}: {
  jobId: string;
  price: number;
  province: string;
  gstHstNumber: string | null;
  cardLabel: string | null;
  homeownerMember?: boolean;
  companyPro?: boolean;
  reservedCents?: number | null;
}) {
  const [tip, setTip] = useState(15);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const b = calculateCharge({ price, tipPercent: tip, province, gstHstNumber, homeownerMember, companyPro });

  function pay() {
    setError(null);
    startTransition(async () => {
      const result = await payAndApprove(jobId, tip);
      if (result.redirectUrl) window.location.href = result.redirectUrl;
      else if (!result.ok) setError(result.message ?? "Payment failed.");
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {reservedCents != null
          ? "Happy with the after photo? Approve the job and the amount reserved when you booked will be charged, plus any tip."
          : "Happy with the after photo? Approve the job to pay."}{" "}
        If something isn&apos;t right, report a problem instead and you won&apos;t be charged yet.
      </p>

      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Add a tip for the crew</p>
        <div className="grid grid-cols-4 gap-2">
          {TIP_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTip(option)}
              aria-pressed={tip === option}
              className={`rounded-xl border-2 py-2 text-sm font-semibold transition ${
                tip === option ? "border-sky-500 bg-sky-50" : "border-slate-200 hover:border-slate-300"
              }`}
            >
              {option === 0 ? "None" : `${option}%`}
            </button>
          ))}
        </div>
      </div>

      {!homeownerMember && (
        <p className="text-xs text-slate-500">
          Seasonly Plus members save 5% on every job.{" "}
          <a href="/plans" className="font-semibold text-sky-600 hover:text-sky-500">See plans</a>
        </p>
      )}

      <dl className="space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-slate-500">Job price</dt>
          <dd>{money(b.subtotal)}</dd>
        </div>
        {b.taxLabel && (
          <div className="flex justify-between">
            <dt className="text-slate-500">{b.taxLabel}</dt>
            <dd>{money(b.tax)}</dd>
          </div>
        )}
        {b.tip > 0 && (
          <div className="flex justify-between">
            <dt className="text-slate-500">Tip</dt>
            <dd>{money(b.tip)}</dd>
          </div>
        )}
        {b.memberCredit > 0 && (
          <div className="flex justify-between text-green-700">
            <dt>Seasonly Plus savings</dt>
            <dd>−{money(b.memberCredit)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold">
          <dt>Total</dt>
          <dd>{money(b.total)}</dd>
        </div>
      </dl>

      <button
        disabled={pending}
        onClick={pay}
        className="w-full rounded-xl bg-green-600 py-3.5 font-semibold text-white hover:bg-green-500 disabled:opacity-70"
      >
        {pending ? "Processing payment…" : `Approve & pay ${money(b.total)}`}
      </button>
      {cardLabel && <p className="text-center text-xs text-slate-500">Charged to {cardLabel}. Payments are processed securely by Stripe.</p>}
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
