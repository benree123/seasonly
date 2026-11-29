"use client";

import { useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { submitVerification } from "./actions";

const STATUS = {
  unverified: { label: "Not verified", style: "bg-slate-100 text-slate-600" },
  pending: { label: "Under review", style: "bg-amber-50 text-amber-700" },
  verified: { label: "✓ Verified", style: "bg-sky-50 text-sky-700" },
  rejected: { label: "Needs attention", style: "bg-red-50 text-red-700" },
} as const;

export default function VerificationCard({
  status,
  licenseNumber,
  hasDocument,
  rejectionNote,
}: {
  status: keyof typeof STATUS;
  licenseNumber: string | null;
  hasDocument: boolean;
  rejectionNote?: string | null;
}) {
  const [license, setLicense] = useState(licenseNumber ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const s = STATUS[status] ?? STATUS.unverified;

  function submit() {
    setError(null);
    if (!file) {
      setError("Please choose your insurance certificate (PDF or photo).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("That file is too large. Please choose one under 10 MB.");
      return;
    }
    startTransition(async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        setError("Please log in again.");
        return;
      }
      // Private bucket: only this company (and Seasonly) can read the document
      const extension = file.name.split(".").pop()?.toLowerCase() || "pdf";
      const path = `${data.user.id}/insurance-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("company-docs")
        .upload(path, file, { contentType: file.type || "application/pdf" });
      if (uploadError) {
        setError("Upload failed. Please use a PDF, JPG or PNG under 10 MB.");
        return;
      }
      const result = await submitVerification(license, path);
      if (result.status === "error") setError(result.message ?? "Something went wrong.");
      else setDone(true);
    });
  }

  return (
    <section id="verification" className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Verification</h2>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.style}`}>{done ? STATUS.pending.label : s.label}</span>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Verified companies get a badge, rank higher in matching and can be booked instantly. We check your business
        licence and proof of insurance.
      </p>
      {status === "rejected" && rejectionNote && !done && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="font-semibold">Why we couldn&apos;t verify you:</span> {rejectionNote}. Please upload an updated document below.
        </p>
      )}

      {status === "verified" && !done ? (
        <p className="mt-6 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-800">
          You&apos;re verified. Uploading new documents will send your profile back for review.
        </p>
      ) : null}

      {done || (status === "pending" && hasDocument) ? (
        <p className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Thanks! Your documents are under review. This usually takes 1–2 business days.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Business licence / registration number</span>
            <input
              value={license}
              onChange={(e) => setLicense(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20"
            />
          </label>
          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700">Proof of liability insurance</span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
              >
                {file ? "Change file" : "Choose file"}
              </button>
              <span className="text-sm text-slate-500">{file ? file.name : "PDF, JPG or PNG, up to 10 MB"}</span>
            </div>
            <input
              ref={input}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button
            type="button"
            disabled={pending}
            onClick={submit}
            className="rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:bg-slate-800 disabled:opacity-70"
          >
            {pending ? "Submitting…" : "Submit for verification"}
          </button>
        </div>
      )}
    </section>
  );
}
