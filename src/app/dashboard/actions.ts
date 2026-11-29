"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { hasPlanFor } from "@/lib/subscriptions";
import { placeHold } from "@/lib/holds";
import { createClient } from "@/lib/supabase/server";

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

  const { data: job } = await ctx.supabase.from("job_requests").select("season").eq("id", jobId).maybeSingle();
  if (!job) return { status: "error", message: "This job is no longer available." };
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

  const { error } = await ctx.supabase.from("job_responses").insert({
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
  const { error } = await ctx.supabase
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
