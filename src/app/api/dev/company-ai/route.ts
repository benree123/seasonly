import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { coachQuote } from "@/lib/quoteCoach";
import { buildBriefing } from "@/lib/crewBriefing";

// Development only: runs the quote coach and crew briefing on the newest open job.
export async function GET() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ ok: true });
  const { data: job } = await createAdminClient()
    .from("job_requests")
    .select("id, service, location, details, estimate_low, estimate_high")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!job) return NextResponse.json({ error: "No open job to test with" });
  const coach = await coachQuote(job.id, null).catch((e: Error) => e.message);
  await new Promise((r) => setTimeout(r, 2000));
  const briefing = await buildBriefing(job.id).catch((e: Error) => e.message);
  // The briefing above is only a test: remove the saved copy
  await createAdminClient().from("job_briefings").delete().eq("job_id", job.id);
  return NextResponse.json({ job, coach, briefing });
}
