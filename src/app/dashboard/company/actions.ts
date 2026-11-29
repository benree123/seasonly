"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EQUIPMENT, SEASONS, SERVICES, type Season } from "@/lib/constants";
import { PROVINCES } from "@/lib/fees";

type Field = "name" | "city" | "postal_code" | "phone" | "description" | "seasons" | "services" | "equipment" | "crew_size" | "gst_hst_number";

export type CompanyFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<Field, string>>;
};

const PHONE_PATTERN = /^[0-9+()\-.\s]{7,20}$/;

// Creates the company profile the first time, and updates it after that ("upsert").
export async function saveCompany(_prev: CompanyFormState, formData: FormData): Promise<CompanyFormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/company");
  if (user.role !== "company") {
    return { status: "error", message: "Only company accounts can set up a company profile." };
  }

  const get = (key: string) => String(formData.get(key) ?? "").trim();
  const name = get("name");
  const description = get("description");
  const city = get("city");
  const postalCode = get("postal_code").toUpperCase();
  const phone = get("phone");
  const seasons = formData
    .getAll("seasons")
    .map(String)
    .filter((s): s is Season => SEASONS.includes(s as Season));
  const allowedServices = seasons.flatMap((s) => SERVICES[s]);
  const services = formData
    .getAll("services")
    .map(String)
    .filter((s) => allowedServices.includes(s));

  const allowedEquipment = seasons.flatMap((s) => EQUIPMENT[s]);
  const equipment = formData
    .getAll("equipment")
    .map(String)
    .filter((e) => allowedEquipment.includes(e));
  const clamp = (value: number, min: number, max: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
  const crewSize = clamp(Number(get("crew_size")), 1, 100, 1);
  const radius = clamp(Number(get("service_radius_km")), 1, 200, 15);
  const maxJobs = clamp(Number(get("max_jobs_per_day")), 1, 100, 5);
  const surge = Math.min(2, Math.max(1, Math.round(Number(get("surge_multiplier")) * 20) / 20 || 1));
  const insured = get("insured") === "true";
  const acceptingJobs = get("accepting_jobs") === "true";
  const instantBook = get("instant_book") === "true";
  const province = PROVINCES.some((p) => p.code === get("province")) ? get("province") : "ON";
  const gstHstNumber = get("gst_hst_number").toUpperCase();

  const fieldErrors: CompanyFormState["fieldErrors"] = {};
  if (name.length < 2 || name.length > 80) fieldErrors.name = "Please enter your company name.";
  if (city.length < 2 || city.length > 60) fieldErrors.city = "Please enter the main city you serve.";
  if (postalCode.length > 10) fieldErrors.postal_code = "That postal code looks too long.";
  if (phone && !PHONE_PATTERN.test(phone)) fieldErrors.phone = "Please enter a valid phone number.";
  if (description.length > 500) fieldErrors.description = "Please keep the description under 500 characters.";
  // GST/HST numbers are a 9-digit business number + RT + 4 digits, e.g. 123456789 RT0001
  if (gstHstNumber && !/^\d{9}\s?RT\s?\d{4}$/.test(gstHstNumber)) {
    fieldErrors.gst_hst_number = "Use the format 123456789 RT0001.";
  }
  if (seasons.length === 0) fieldErrors.seasons = "Choose at least one season.";
  if (seasons.length > 0 && services.length === 0) fieldErrors.services = "Choose at least one service you offer.";
  if (seasons.length > 0 && equipment.length === 0) fieldErrors.equipment = "Choose the equipment you have, so we can match you to the right jobs.";

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("companies").upsert(
    {
      owner_id: user.id,
      name,
      description: description || null,
      city,
      postal_code: postalCode || null,
      phone: phone || null,
      seasons,
      services,
      equipment,
      crew_size: crewSize,
      insured,
      service_radius_km: radius,
      max_jobs_per_day: maxJobs,
      accepting_jobs: acceptingJobs,
      surge_multiplier: surge,
      instant_book: instantBook,
      province,
      gst_hst_number: gstHstNumber || null,
    },
    { onConflict: "owner_id" }
  );

  if (error) {
    console.error("Failed to save company:", error.message);
    return { status: "error", message: "We couldn't save your company profile. Please try again." };
  }

  redirect("/dashboard?saved=company");
}

export type VerificationState = { status: "idle" | "error" | "submitted"; message?: string };

// Company submits its licence number and insurance document for review.
// The database only lets this move the company to "pending"; only Seasonly can mark it "verified".
export async function submitVerification(licenseNumber: string, documentPath: string): Promise<VerificationState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "company") return { status: "error", message: "Only company accounts can be verified." };

  const license = licenseNumber.trim();
  if (license.length < 3 || license.length > 50) {
    return { status: "error", message: "Please enter your business licence or registration number." };
  }
  // The document must be in this user's own private folder
  if (!documentPath.startsWith(`${user.id}/`)) {
    return { status: "error", message: "Please upload your insurance document again." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({ license_number: license, insurance_doc_path: documentPath, verification_status: "pending" })
    .eq("owner_id", user.id);

  if (error) {
    console.error("Verification submit failed:", error.message);
    return { status: "error", message: "We couldn't submit your documents. Please try again." };
  }
  revalidatePath("/dashboard/company");
  revalidatePath("/dashboard");
  return { status: "submitted" };
}
