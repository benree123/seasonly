"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { logJobWeather } from "@/lib/autopilot";
import { releaseHold } from "@/lib/holds";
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
