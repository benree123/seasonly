"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { logJobWeather } from "@/lib/autopilot";
import { releaseHold } from "@/lib/holds";
import { createAdminClient } from "@/lib/supabase/admin";
import { AiError, aiEnabled, allowAiCall } from "@/lib/ai";
import { inspectWork, type Inspection } from "@/lib/inspection";
import { buildBriefing, type Briefing } from "@/lib/crewBriefing";
import { getLocale } from "@/lib/i18n/server";
import { PHOTO_BUCKET } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// All job updates go through database functions that check who is calling
// and whether the change is allowed (e.g. only the booked company can mark a job complete).

export type ActionResult = { ok: boolean; message?: string };

async function callRpc(fn: string, args: Record<string, unknown>, jobId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in again." };
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(`${fn} failed:`, error.message);
    // Our database functions raise friendly messages; show them, but never raw technical errors
    return { ok: false, message: error.code === "P0001" ? error.message : "Something went wrong. Please try again." };
  }
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function updateProgress(jobId: string, status: string, etaMinutes?: number | null, photoUrl?: string | null) {
  const result = await callRpc(
    "update_job_progress",
    { p_job_id: jobId, p_status: status, p_eta_minutes: etaMinutes ?? null, p_photo_url: photoUrl ?? null },
    jobId
  );
  // Slip-and-Fall Shield: record the weather at each stage (after the response, so the crew isn't kept waiting)
  if (result.ok && (status === "en_route" || status === "on_site" || status === "completed")) {
    after(() => logJobWeather(jobId, status));
  }
  return result;
}

export async function shareLocation(jobId: string, lat: number, lng: number) {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_crew_location", { p_job_id: jobId, p_lat: lat, p_lng: lng });
  return { ok: !error };
}

export async function confirmJob(jobId: string) {
  return callRpc("confirm_job", { p_job_id: jobId }, jobId);
}

export async function cancelJob(jobId: string) {
  const result = await callRpc("cancel_job", { p_job_id: jobId }, jobId);
  // Give back the amount reserved on the homeowner's card
  if (result.ok) await releaseHold(jobId);
  return result;
}

export async function leaveReview(jobId: string, rating: number, comment: string) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, message: "Please choose 1 to 5 stars." };
  return callRpc("leave_review", { p_job_id: jobId, p_rating: rating, p_comment: comment.slice(0, 1000) }, jobId);
}

export async function openDispute(jobId: string, reason: string, resolution: string, details: string) {
  return callRpc(
    "open_dispute",
    { p_job_id: jobId, p_reason: reason, p_resolution: resolution, p_details: details.slice(0, 1000) },
    jobId
  );
}

export async function respondDispute(jobId: string, status: string, response: string) {
  return callRpc("respond_dispute", { p_job_id: jobId, p_status: status, p_response: response.slice(0, 1000) }, jobId);
}

export async function markNotificationsRead() {
  const user = await getCurrentUser();
  if (!user) return;
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/", "layout");
}

/* ---------------------------------------------------------------
   AI inspector: the crew checks their work before completing the job
   --------------------------------------------------------------- */

export type InspectResult = { ok: true; inspection: Inspection } | { ok: false; message: string };

export async function inspectAfterPhoto(jobId: string, afterUrl: string): Promise<InspectResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!aiEnabled()) return { ok: false, message: "AI inspection isn't switched on." };

  const supabase = await createClient();
  const { data: role } = await supabase.rpc("job_role", { p_job_id: jobId });
  if (role !== "company") return { ok: false, message: "Only the booked company can run the inspection." };

  const bucketPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/`;
  if (!afterUrl.startsWith(bucketPrefix)) return { ok: false, message: "Please upload the after photo again." };
  if (!allowAiCall(user.id, 30)) return { ok: false, message: "AI limit reached for this hour." };

  const admin = createAdminClient();
  const { data: job } = await admin
    .from("job_requests")
    .select("status, service, details, before_photo_url, photo_url")
    .eq("id", jobId)
    .maybeSingle();
  if (!job || job.status !== "on_site") return { ok: false, message: "This job isn't in progress." };

  try {
    const inspection = await inspectWork({
      service: job.service,
      beforeUrl: job.before_photo_url ?? job.photo_url ?? null,
      afterUrl,
      details: job.details,
    });
    await admin
      .from("job_inspections")
      .upsert({ job_id: jobId, after_photo_url: afterUrl, result: inspection }, { onConflict: "job_id,after_photo_url" });
    return { ok: true, inspection };
  } catch (error) {
    console.error("AI inspection failed:", (error as Error).message);
    return { ok: false, message: error instanceof AiError ? error.message : "The AI couldn't check these photos." };
  }
}

/* ---------------------------------------------------------------
   AI crew briefing (booked company only)
   --------------------------------------------------------------- */

export async function getCrewBriefing(jobId: string): Promise<{ ok: true; briefing: Briefing } | { ok: false; message: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in again." };
  const supabase = await createClient();
  const { data: role } = await supabase.rpc("job_role", { p_job_id: jobId });
  if (role !== "company") return { ok: false, message: "Only the booked company can see the crew briefing." };
  if (!allowAiCall(user.id, 30)) return { ok: false, message: "AI limit reached for this hour." };
  try {
    const briefing = await buildBriefing(jobId, await getLocale());
    if (!briefing) return { ok: false, message: "Couldn't write the briefing. Please try again." };
    revalidatePath(`/jobs/${jobId}`);
    return { ok: true, briefing };
  } catch (error) {
    console.error("Crew briefing failed:", (error as Error).message);
    return { ok: false, message: error instanceof AiError ? error.message : "Couldn't write the briefing. Please try again." };
  }
}
