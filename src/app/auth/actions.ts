"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthFormState = {
  status: "idle" | "error" | "check-email";
  message?: string;
  fieldErrors?: Partial<Record<"full_name" | "email" | "password" | "role", string>>;
  email?: string;
  values?: { full_name?: string; email?: string }; // re-filled into the form after an error
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Only allow redirects to pages on our own site (prevents "open redirect" attacks)
function safeNext(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "");

  const fieldErrors: AuthFormState["fieldErrors"] = {};
  if (role !== "homeowner" && role !== "company") fieldErrors.role = "Please choose an account type.";
  if (fullName.length < 2 || fullName.length > 80) fieldErrors.full_name = "Please enter your full name.";
  if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (password.length < 8) fieldErrors.password = "Use at least 8 characters.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", values: { full_name: fullName, email }, message: "Please fix the highlighted fields.", fieldErrors };
  }

  const headerList = await headers();
  const origin = headerList.get("origin") ?? `http://${headerList.get("host")}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role }, // our database trigger copies these into `profiles`
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    if (error.status === 429) {
      return { status: "error", values: { full_name: fullName, email }, message: "Too many attempts. Please wait a few minutes and try again." };
    }
    if (/already registered/i.test(error.message)) {
      return { status: "error", values: { full_name: fullName, email }, message: "An account with this email already exists. Try logging in instead." };
    }
    if (/password/i.test(error.message)) {
      return { status: "error", values: { full_name: fullName, email }, message: error.message, fieldErrors: { password: error.message } };
    }
    console.error("Sign-up failed:", error.message);
    return { status: "error", values: { full_name: fullName, email }, message: "We couldn't create your account. Please try again." };
  }

  // Supabase hides whether an email is already registered; an empty identities list means it is.
  if (data.user && data.user.identities?.length === 0) {
    return { status: "error", values: { full_name: fullName, email }, message: "An account with this email already exists. Try logging in instead." };
  }

  // If email confirmation is turned off in Supabase, the user is logged in right away
  if (data.session) redirect("/dashboard");

  return { status: "check-email", email };
}

export async function logIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/dashboard"));

  if (!EMAIL_PATTERN.test(email) || !password) {
    return { status: "error", values: { email }, message: "Please enter your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (/email not confirmed/i.test(error.message)) {
      return { status: "error", values: { email }, message: "Please confirm your email first. Check your inbox for the link we sent." };
    }
    if (error.status === 429) {
      return { status: "error", values: { email }, message: "Too many attempts. Please wait a few minutes and try again." };
    }
    return { status: "error", values: { email }, message: "Incorrect email or password." };
  }

  redirect(next);
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
