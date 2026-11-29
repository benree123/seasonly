import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

// Admins are listed in .env.local as ADMIN_EMAILS=you@example.com,partner@example.com
export function isAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}

// Use at the top of every admin page and action. Non-admins get a plain 404.
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || !isAdminEmail(user.email)) notFound();
  return user;
}

export async function logAdminAction(email: string, action: string, targetType: string, targetId: string, note?: string) {
  await createAdminClient()
    .from("admin_actions")
    .insert({ admin_email: email, action, target_type: targetType, target_id: targetId, note: note || null });
}
