"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { hasPlanFor } from "@/lib/subscriptions";
import { placeHold } from "@/lib/holds";
import { coachQuote, type CoachResult } from "@/lib/quoteCoach";
import { allowAiCall } from "@/lib/ai";
import { getLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Every action re-checks who is calling it on the server; the database security rules check again.

async function getMyCompany() {
  const user = await getCurrentUser();
  if (!user || user.role !== "company") return null;
  const supabase = await createClient();
  const { data } = await supabase.from("companies").select("id").eq("owner_id", user.id).maybeSingle();
  return data ? { supabase, companyId: data.id as string, userId: user.id } : null;
}

export type QuoteState = { status: "idle" | "error" | "sent"; message?: string };

// Company sends a price for a job
export async function sendQuote(_prev: QuoteState, formData: FormData): Promise<QuoteState> {
  const ctx = await getMyCompany();
  if (!ctx) return { status: "error", message: "Only company accounts with a profile can send quotes." };

  const jobId = String(formData.get("job_id") ?? "");
  const price = Number(formData.get("price"));
  const startNote = String(formData.get("start_note") ?? "").trim().slice(0, 120);
  const message = String(formData.get("message") ?? "").trim().slice(0, 500);

  // Read as the company (database rules only show it jobs it's allowed to see)
  const { data: job } = await ctx.supabase.from("job_requests").select("season, status").eq("id", jobId).maybeSingle();
  if (!job || job.status !== "open") return { status: "error", message: "This job is no longer available." };
  if (!(await hasPlanFor(ctx.userId, job.season))) {
    return {
      status: "error",
      message: `Your plan doesn't cover ${job.season} jobs. Switch to the ${job.season === "winter" ? "Winter" : "Summer"} or Both plan on the Plans page.`,
    };
  }

  const { data: canGetPaid } = await ctx.supabase.rpc("company_can_get_paid", { p_company: ctx.companyId });
  if (!canGetPaid) {
    return { status: "error", message: "Set up payouts first (Dashboard → Payouts) so you can get paid for this job." };
  }

  if (!Number.isFinite(price) || price < 5 || price > 100000) {
    return { status: "error", message: "Enter a price between $5 and $100,000." };
  }

  // All checks passed: the server saves the quote (users can't write quotes directly)
  const { error } = await createAdminClient().from("job_responses").insert({
    job_id: jobId,
    company_id: ctx.companyId,
    price: Math.round(price * 100) / 100,
    start_note: startNote || null,
    message: message || null,
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") return { status: "error", message: "You've already responded to this job." };
    console.error("Failed to send quote:", error.message);
    return { status: "error", message: "We couldn't send your quote. Please try again." };
  }

  revalidatePath("/dashboard");
  return { status: "sent" };
}

// Company skips a job (it disappears from their list)
export async function passJob(formData: FormData) {
  const ctx = await getMyCompany();
  if (!ctx) return;
  const jobId = String(formData.get("job_id") ?? "");
  const { data: job } = await ctx.supabase.from("job_requests").select("status").eq("id", jobId).maybeSingle();
  if (!job || job.status !== "open") return;
  const { error } = await createAdminClient()
    .from("job_responses")
    .insert({ job_id: jobId, company_id: ctx.companyId, status: "passed" });
  if (error && error.code !== "23505") console.error("Failed to pass job:", error.message);
  revalidatePath("/dashboard");
}

// Company pauses or resumes new jobs
export async function setAcceptingJobs(formData: FormData) {
  const ctx = await getMyCompany();
  if (!ctx) return;
  const accepting = formData.get("accepting") === "true";
  const { error } = await ctx.supabase
    .from("companies")
    .update({ accepting_jobs: accepting })
    .eq("id", ctx.companyId);
  if (error) console.error("Failed to update availability:", error.message);
  revalidatePath("/dashboard");
}

// Homeowner accepts a quote. The database function does it all-or-nothing:
// accepts this quote, declines the others and marks the job as matched.
export async function acceptQuote(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const responseId = String(formData.get("response_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_response", { p_response_id: responseId });
  if (error) console.error("Failed to accept quote:", error.message);
  else {
    // Reserve the job price on the homeowner's card (charged only after the job is done)
    const { data: response } = await supabase.from("job_responses").select("job_id").eq("id", responseId).maybeSingle();
    if (response?.job_id) await placeHold(response.job_id, user);
  }
  revalidatePath("/dashboard");
}

/* ---------------------------------------------------------------
   AI quote coach
   --------------------------------------------------------------- */

export async function getQuoteCoach(jobId: string): Promise<{ ok: true; coach: CoachResult } | { ok: false; message: string }> {
  const ctx = await getMyCompany();
  if (!ctx) return { ok: false, message: "Only company accounts can use the quote coach." };
  if (!allowAiCall(ctx.userId, 40)) return { ok: false, message: "Quote coach limit reached for this hour." };
  const coach = await coachQuote(jobId, ctx.companyId, await getLocale());
  return coach ? { ok: true, coach } : { ok: false, message: "This job is no longer open." };
}
