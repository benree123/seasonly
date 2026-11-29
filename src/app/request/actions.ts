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

  const jobId = crypto.randomUUID();
  const { error } = await supabase.from("job_requests").insert({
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
