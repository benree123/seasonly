"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { logAdminAction, requireAdmin } from "@/lib/admin";
import { runWeatherSweep } from "@/lib/autopilot";

const back = (tab: string, done: string): never => {
  revalidatePath("/admin");
  redirect(`/admin?tab=${tab}&done=${encodeURIComponent(done)}`);
};

async function notify(userId: string | null | undefined, title: string, body: string, link: string) {
  if (!userId) return;
  await createAdminClient().from("notifications").insert({ user_id: userId, title, body, link });
}

/* ---------------- Company verification ---------------- */

export async function reviewCompany(formData: FormData) {
  const admin = await requireAdmin();
  const companyId = String(formData.get("company_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  if (decision !== "approve" && decision !== "reject") back("verify", "Choose approve or reject.");
  if (decision === "reject" && !note) back("verify", "Add a reason so the company knows what to fix.");

  const db = createAdminClient();
  const { data: company } = await db.from("companies").select("id, name, owner_id").eq("id", companyId).maybeSingle();
  if (!company) back("verify", "Company not found.");

  const approved = decision === "approve";
  await db
    .from("companies")
    .update({
      verification_status: approved ? "verified" : "rejected",
      verified_at: approved ? new Date().toISOString() : null,
      verification_note: approved ? null : note,
    })
    .eq("id", companyId);

  await notify(
    company!.owner_id,
    approved ? "✓ Your company is verified" : "Verification needs another look",
    approved
      ? "Your insurance and licence were approved. Customers now see your Verified badge."
      : `We couldn't verify your documents: ${note}. Please upload them again from your company profile.`,
    "/dashboard/company"
  );
  await logAdminAction(admin.email, approved ? "verify_company" : "reject_company", "company", companyId, note);
  back("verify", `${company!.name} ${approved ? "verified" : "rejected"}.`);
}

/* ---------------- Disputes ---------------- */

export async function decideDispute(formData: FormData) {
  const admin = await requireAdmin();
  const disputeId = String(formData.get("dispute_id") ?? "");
  const decision = String(formData.get("decision") ?? ""); // redo | refund | close
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  const refundDollars = Number(formData.get("refund") ?? 0);
  if (!["redo", "refund", "close"].includes(decision)) back("disputes", "Choose a decision.");
  if (!note) back("disputes", "Write a short note explaining the decision. Both sides will see it.");

  const db = createAdminClient();
  const { data: dispute } = await db.from("disputes").select("id, job_id, status").eq("id", disputeId).maybeSingle();
  if (!dispute || dispute.status !== "open") back("disputes", "This dispute is already closed.");

  const jobId = dispute!.job_id as string;
  const [{ data: job }, { data: payment }] = await Promise.all([
    db.from("job_requests").select("id, homeowner_id, accepted_response_id").eq("id", jobId).maybeSingle(),
    db
      .from("payments")
      .select("id, total_cents, tip_cents, refunded_cents, stripe_payment_intent_id, tip_payment_intent_id")
      .eq("job_id", jobId)
      .maybeSingle(),
  ]);
  const { data: booking } = job?.accepted_response_id
    ? await db.from("job_responses").select("companies(owner_id)").eq("id", job.accepted_response_id).maybeSingle()
    : { data: null };
  const companyOwner = (booking?.companies as unknown as { owner_id: string } | null)?.owner_id;

  // Refunds go back to the homeowner's card, pulled from the company's payout and Seasonly's fee proportionally
  let refunded = 0;
  if (decision === "refund") {
    if (!payment?.stripe_payment_intent_id) back("disputes", "The homeowner hasn't paid yet, so there's nothing to refund. Use Close instead.");
    const amount = Math.round(refundDollars * 100);
    const refundable =
      payment!.total_cents - (payment!.tip_payment_intent_id ? payment!.tip_cents : 0) - payment!.refunded_cents;
    if (!Number.isFinite(amount) || amount <= 0 || amount > refundable) {
      back("disputes", `Enter a refund between $0.01 and $${(refundable / 100).toFixed(2)}.`);
    }
    try {
      await getStripe().refunds.create(
        { payment_intent: payment!.stripe_payment_intent_id!, amount, reverse_transfer: true, refund_application_fee: true },
        { idempotencyKey: `admin-refund-${jobId}-${payment!.refunded_cents}-${amount}` }
      );
    } catch (error) {
      console.error("Admin refund failed:", error);
      back("disputes", "Stripe couldn't process the refund. Check the Stripe dashboard.");
    }
    refunded = amount;
    const total = payment!.refunded_cents + amount;
    await db
      .from("payments")
      .update({ refunded_cents: total, status: total >= payment!.total_cents - (payment!.tip_payment_intent_id ? payment!.tip_cents : 0) ? "refunded" : "partially_refunded" })
      .eq("id", payment!.id);
  }

  const now = new Date().toISOString();
  await db
    .from("disputes")
    .update({
      status: decision === "redo" ? "redo_scheduled" : decision === "refund" ? "refunded" : "resolved",
      admin_note: note,
      resolved_at: decision === "redo" ? null : now,
    })
    .eq("id", disputeId);

  // Re-do puts the job back on the timeline. Otherwise it's closed (or waits for payment if unpaid).
  await db
    .from("job_requests")
    .update(
      decision === "redo"
        ? { status: "matched", en_route_at: null, on_site_at: null, completed_at: null, confirmed_at: null }
        : payment
          ? { status: "confirmed", confirmed_at: now }
          : { status: "completed" }
    )
    .eq("id", jobId);

  const title =
    decision === "redo" ? "Seasonly decision: re-do scheduled" : decision === "refund" ? "Seasonly decision: refund issued" : "Seasonly decision: case closed";
  const body = refunded ? `${note} (Refund: $${(refunded / 100).toFixed(2)})` : note;
  await Promise.all([notify(job?.homeowner_id, title, body, `/jobs/${jobId}`), notify(companyOwner, title, body, `/jobs/${jobId}`)]);
  await logAdminAction(admin.email, `dispute_${decision}`, "dispute", disputeId, body);
  back("disputes", "Decision saved and both sides notified.");
}

/* ---------------- Weather ---------------- */

export async function runSweepNow() {
  const admin = await requireAdmin();
  const result = await runWeatherSweep({ force: true });
  await logAdminAction(admin.email, "weather_sweep", "system", "autopilot", JSON.stringify(result));
  back("overview", `Autopilot checked ${result.checked} homes: ${result.stormJobs} snow jobs and ${result.saltJobs} salting jobs created.`);
}

/* ---------------- Contact messages ---------------- */

export async function markMessage(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const handled = formData.get("handled") === "true";
  await createAdminClient().from("contact_messages").update({ handled }).eq("id", id);
  await logAdminAction(admin.email, handled ? "message_handled" : "message_reopened", "contact_message", id);
  back("messages", handled ? "Message marked as handled." : "Message moved back to new.");
}
