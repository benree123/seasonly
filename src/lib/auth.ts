import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: "homeowner" | "company";
};

// Returns the logged-in user with their profile, or null for guests.
// `cache` makes sure we only look it up once per request, even if several components ask.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).single();

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile?.full_name ?? String(user.user_metadata?.full_name ?? ""),
    role: profile?.role === "company" ? "company" : "homeowner",
  };
});
