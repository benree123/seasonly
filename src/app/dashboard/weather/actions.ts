"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PROPERTY_SIZES, SERVICES, type PropertySize } from "@/lib/constants";
import { geocode } from "@/lib/weather";
import { runWeatherSweep } from "@/lib/autopilot";
import { hasPlanFor } from "@/lib/subscriptions";

export type AutopilotState = { status: "idle" | "saved" | "error" | "checked"; message?: string };

const AUTOPILOT_SERVICES = SERVICES.winter.filter((s) => s !== "Salting & de-icing");

// Homeowner turns Storm Autopilot on/off or changes its settings
export async function saveAutopilot(_prev: AutopilotState, formData: FormData): Promise<AutopilotState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "homeowner") return { status: "error", message: "Only homeowners can use Storm Autopilot." };
  if (!(await hasPlanFor(user.id, "winter"))) {
    return { status: "error", message: "Storm Autopilot needs the Winter or Both plan." };
  }

  const location = String(formData.get("location") ?? "").trim().slice(0, 100);
  const service = String(formData.get("service") ?? "");
  const propertySize = String(formData.get("property_size") ?? "") as PropertySize;
  const threshold = Number(formData.get("threshold_cm"));
  const saltOnFreeze = formData.get("salt_on_freeze") === "on";
  const active = formData.get("active") === "on";

  if (location.length < 2) return { status: "error", message: "Enter your city (e.g. Toronto or Ottawa, ON)." };
  if (!AUTOPILOT_SERVICES.includes(service)) return { status: "error", message: "Choose a snow service." };
  if (!PROPERTY_SIZES.includes(propertySize)) return { status: "error", message: "Choose your property size." };
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 50) {
    return { status: "error", message: "Choose a trigger between 1 and 50 cm." };
  }

  const place = await geocode(location);
  if (!place) return { status: "error", message: `We couldn't find "${location}". Try just your city name.` };

  const settings = {
    location,
    place_label: place.label,
    lat: place.lat,
    lng: place.lng,
    service,
    property_size: propertySize,
    threshold_cm: threshold,
    salt_on_freeze: saltOnFreeze,
    active,
    updated_at: new Date().toISOString(),
  };

  const supabase = await createClient();
  const { data: existing } = await supabase.from("autopilot_rules").select("id").maybeSingle();
  const { error } = existing
    ? await supabase.from("autopilot_rules").update(settings).eq("id", existing.id)
    : await supabase.from("autopilot_rules").insert({ ...settings, homeowner_id: user.id });
  if (error) {
    console.error("Saving autopilot failed:", error.message);
    return { status: "error", message: "Couldn't save your settings. Please try again." };
  }

  revalidatePath("/dashboard");
  return { status: "saved", message: active ? `Storm Autopilot is on for ${place.label}.` : "Storm Autopilot is paused." };
}

// "Check the forecast now" button: runs the Autopilot for this homeowner right away
export async function checkAutopilotNow(): Promise<AutopilotState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "homeowner") return { status: "error", message: "Please log in again." };
  const result = await runWeatherSweep({ force: true, onlyHomeownerId: user.id });
  revalidatePath("/dashboard");
  if (!result.checked) return { status: "error", message: "Turn Storm Autopilot on first." };
  if (result.stormJobs || result.saltJobs) {
    return {
      status: "checked",
      message: `Done: ${result.stormJobs ? "snow clearing" : ""}${result.stormJobs && result.saltJobs ? " and " : ""}${
        result.saltJobs ? "salting" : ""
      } requested. Companies near you can quote now.`,
    };
  }
  return { status: "checked", message: "Forecast checked. Nothing to book right now. We'll keep watching." };
}
