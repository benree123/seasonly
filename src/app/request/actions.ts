"use server";

import { createClient } from "@/lib/supabase/server";
import {
  FREQUENCIES,
  PHOTO_BUCKET,
  PROPERTY_SIZES,
  SERVICES,
  SNOW_DEPTHS,
  TIMINGS,
  type Frequency,
  type PropertySize,
  type Season,
} from "@/lib/constants";
import { estimatePrice } from "@/lib/pricing";
import { getCurrentUser } from "@/lib/auth";
import { hasPlanFor } from "@/lib/subscriptions";
import { after } from "next/server";
import { logJobWeather } from "@/lib/autopilot";
import { placeHold } from "@/lib/holds";
import { createAdminClient } from "@/lib/supabase/admin";
import { AiError, aiEnabled, allowAiCall } from "@/lib/ai";
import { assessPhoto, type PhotoAssessment } from "@/lib/photoQuote";
import { getLocale } from "@/lib/i18n/server";

type Field = "service" | "timing" | "location" | "details" | "contact_name" | "contact_email";

export type RequestFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<Field, string>>;
  token?: string; // changes on every successful submit
  estimate?: { low: number; high: number };
  bookedWith?: string | null; // company name when instant booking succeeded
  instantBookTried?: boolean;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Server action: runs on the server, never in the browser.
// It validates the form again (never trust the browser), recalculates the upfront price and saves the job.
export async function submitJobRequest(_prev: RequestFormState, formData: FormData): Promise<RequestFormState> {
  const get = (key: string) => String(formData.get(key) ?? "").trim();

  const season = get("season") as Season;
  const service = get("service");
  const timing = get("timing");
  const location = get("location");
  const details = get("details");
  const contactName = get("contact_name");
  const contactEmail = get("contact_email").toLowerCase();
  const photoUrl = get("photo_url");
  const propertySize = (PROPERTY_SIZES.includes(get("property_size") as PropertySize)
    ? get("property_size")
    : "medium") as PropertySize;
  const frequency = (FREQUENCIES.some((f) => f.value === get("frequency")) ? get("frequency") : "one-time") as Frequency;
  const depthValue = Number(get("snow_depth_cm"));
  const snowDepthCm = season === "winter" && SNOW_DEPTHS.some((d) => d.value === depthValue) ? depthValue : null;
  const wantsInstantBook = get("instant_book") === "true";

  if (season !== "winter" && season !== "summer") {
    return { status: "error", message: "Please choose snow removal or yard work." };
  }

  // Paywall: requests need an account with a plan that covers this season
  const user = await getCurrentUser();
  if (!user) return { status: "error", message: "Please log in and choose a plan to request a service." };
  if (!(await hasPlanFor(user.id, season))) {
    return {
      status: "error",
      message: `Your plan doesn't cover ${season === "winter" ? "snow removal" : "yard work"}. Switch to the ${
        season === "winter" ? "Winter" : "Summer"
      } or Both plan on the Plans page.`,
    };
  }

  const fieldErrors: RequestFormState["fieldErrors"] = {};
  if (!SERVICES[season].includes(service)) fieldErrors.service = "Please choose a service.";
  if (!TIMINGS.includes(timing)) fieldErrors.timing = "Please choose when you need it.";
  if (location.length < 2 || location.length > 100) fieldErrors.location = "Enter your city or postal code.";
  if (details.length < 10) fieldErrors.details = "Please add a few more details (at least 10 characters).";
  if (details.length > 1000) fieldErrors.details = "Please keep the description under 1000 characters.";
  if (contactName.length < 2 || contactName.length > 80) fieldErrors.contact_name = "Please enter your name.";
  if (!EMAIL_PATTERN.test(contactEmail)) fieldErrors.contact_email = "Please enter a valid email address.";

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors };
  }

  // Only accept photo links that point to our own storage bucket
  const storagePrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/`;
  if (photoUrl && !photoUrl.startsWith(storagePrefix)) {
    return { status: "error", message: "There was a problem with the photo. Please remove it and try again." };
  }

  // Upfront price is always calculated on the server
  const estimate = estimatePrice({ season, service, propertySize, frequency, timing, snowDepthCm });

  const supabase = await createClient();

  // If the homeowner used the AI photo quote, attach what the AI saw (read from our own records)
  let aiAssessment: PhotoAssessment | null = null;
  if (photoUrl) {
    const { data: saved } = await createAdminClient()
      .from("ai_photo_assessments")
      .select("result")
      .eq("user_id", user.id)
      .eq("photo_url", photoUrl)
      .maybeSingle();
    aiAssessment = (saved?.result as PhotoAssessment | undefined) ?? null;
  }

  // All checks passed (login, plan, server-side price): the server saves the job.
  // Users can't write job rows directly, so nobody can skip these checks.
  const jobId = crypto.randomUUID();
  const { error } = await createAdminClient().from("job_requests").insert({
    id: jobId,
    homeowner_id: user.id,
    season,
    service,
    timing,
    location,
    details,
    photo_url: photoUrl || null,
    contact_name: contactName,
    contact_email: contactEmail,
    property_size: propertySize,
    frequency,
    snow_depth_cm: snowDepthCm,
    estimate_low: estimate?.low ?? null,
    estimate_high: estimate?.high ?? null,
    ai_assessment: aiAssessment,
  });

  if (error) {
    console.error("Failed to save job request:", error.message);
    return { status: "error", message: "Something went wrong saving your request. Please try again." };
  }

  if (season === "winter") after(() => logJobWeather(jobId, "requested"));

  // Instant booking: only for logged-in homeowners, with companies that opted in
  let bookedWith: string | null = null;
  if (wantsInstantBook) {
    const { data, error: bookError } = await supabase.rpc("instant_book", { p_job_id: jobId });
    if (bookError) console.error("Instant booking failed:", bookError.message);
    bookedWith = typeof data === "string" ? data : null;
    // Instantly booked: reserve the price on the card now (charged after the job)
    if (bookedWith) await placeHold(jobId, user);
  }

  return {
    status: "success",
    token: crypto.randomUUID(),
    estimate: estimate ? { low: estimate.low, high: estimate.high } : undefined,
    bookedWith,
    instantBookTried: wantsInstantBook,
  };
}

/* ---------------------------------------------------------------
   AI photo quote
   --------------------------------------------------------------- */

export type PhotoQuoteResult = { ok: true; assessment: PhotoAssessment } | { ok: false; message: string };

export async function analyzeJobPhoto(photoUrl: string, season: string, description: string): Promise<PhotoQuoteResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in to use the AI photo quote." };
  if (season !== "winter" && season !== "summer") return { ok: false, message: "Choose snow removal or yard work first." };
  if (!aiEnabled()) return { ok: false, message: "AI photo quotes aren't switched on yet." };

  // Only photos uploaded to Seasonly's own storage can be analyzed
  const bucketPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/`;
  if (!photoUrl.startsWith(bucketPrefix)) return { ok: false, message: "Please upload the photo again." };
  if (!allowAiCall(user.id)) return { ok: false, message: "You've used the AI a lot this hour. Please try again later." };

  try {
    const assessment = await assessPhoto({ photoUrl, season, description, lang: await getLocale() });
    // Saved on the server so the job can show the AI's notes without trusting the browser
    await createAdminClient()
      .from("ai_photo_assessments")
      .upsert({ user_id: user.id, photo_url: photoUrl, season, result: assessment }, { onConflict: "user_id,photo_url" });
    return { ok: true, assessment };
  } catch (error) {
    console.error("AI photo quote failed:", (error as Error).message);
    return {
      ok: false,
      message: error instanceof AiError ? error.message : "The AI couldn't read this photo. Try a clearer daytime photo, or fill in the details yourself.",
    };
  }
}
