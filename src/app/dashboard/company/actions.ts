"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SEASONS, SERVICES, type Season } from "@/lib/constants";

type Field = "name" | "city" | "postal_code" | "phone" | "description" | "seasons" | "services";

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

  const fieldErrors: CompanyFormState["fieldErrors"] = {};
  if (name.length < 2 || name.length > 80) fieldErrors.name = "Please enter your company name.";
  if (city.length < 2 || city.length > 60) fieldErrors.city = "Please enter the main city you serve.";
  if (postalCode.length > 10) fieldErrors.postal_code = "That postal code looks too long.";
  if (phone && !PHONE_PATTERN.test(phone)) fieldErrors.phone = "Please enter a valid phone number.";
  if (description.length > 500) fieldErrors.description = "Please keep the description under 500 characters.";
  if (seasons.length === 0) fieldErrors.seasons = "Choose at least one season.";
  if (seasons.length > 0 && services.length === 0) fieldErrors.services = "Choose at least one service you offer.";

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
    },
    { onConflict: "owner_id" }
  );

  if (error) {
    console.error("Failed to save company:", error.message);
    return { status: "error", message: "We couldn't save your company profile. Please try again." };
  }

  redirect("/dashboard?saved=company");
}
