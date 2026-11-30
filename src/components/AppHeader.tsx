import { Suspense } from "react";
import Link from "next/link";
import { logOut } from "@/app/auth/actions";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import NotificationMenu from "./NotificationMenu";
import { LanguageSwitch } from "@/lib/i18n";
import { isAdminEmail } from "@/lib/admin";

// Top bar for logged-in pages
export default function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/dashboard" className="text-xl font-bold tracking-tight">
          Seasonly
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <Suspense fallback={null}>
            <AdminLink />
          </Suspense>
          <Link href="/plans" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
            Plans
          </Link>
          <Link href="/billing" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
            Billing
          </Link>
          {/* Notifications are per user, so they load behind Suspense */}
          <Suspense fallback={<span className="h-10 w-10" />}>
            <NotificationBell />
          </Suspense>
          <form action={logOut}>
            <button className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900">
              Log out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

async function NotificationBell() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, title, body, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(10);
  const items = data ?? [];
  return <NotificationMenu items={items} unread={items.filter((n) => !n.read_at).length} />;
}

// Only admins see the Admin link
async function AdminLink() {
  const user = await getCurrentUser();
  if (!isAdminEmail(user?.email)) return null;
  return (
    <Link href="/admin" className="rounded-full bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
      Admin
    </Link>
  );
}
