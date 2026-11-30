"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth";
import { serverT } from "@/lib/i18n/server";

export type ContactState = { status: "idle" | "sent" | "error"; message?: string };

const TOPICS = ["General question", "Help with a job", "Company / partnership", "Billing", "Press"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Hidden "website" field: real people leave it empty, spam bots fill it in
  if (String(formData.get("website") ?? "")) return { status: "sent" };

  const t = await serverT();
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const email = String(formData.get("email") ?? "").trim().slice(0, 200);
  const topic = String(formData.get("topic") ?? "");
  const message = String(formData.get("message") ?? "").trim().slice(0, 3000);

  if (name.length < 2) return { status: "error", message: t("Please enter your name.") };
  if (!EMAIL.test(email)) return { status: "error", message: t("Please enter a valid email so we can reply.") };
  if (!TOPICS.includes(topic)) return { status: "error", message: t("Please choose a topic.") };
  if (message.length < 10) return { status: "error", message: t("Please write a little more (at least 10 characters).") };

  const user = await getCurrentUser();
  const { error } = await createAdminClient()
    .from("contact_messages")
    .insert({ name, email, topic, message, user_id: user?.id ?? null });
  if (error) {
    console.error("Contact message failed:", error.message);
    return { status: "error", message: t("Something went wrong. Please try again in a minute.") };
  }
  return { status: "sent", message: t("Thanks, {name}! We'll reply to {email} within 1 business day.", { name: name.split(" ")[0], email }) };
}
