import Link from "next/link";
import { logOut } from "@/app/auth/actions";

// Top bar for logged-in pages
export default function AppHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/dashboard" className="text-xl font-bold tracking-tight">
          Seasonly
        </Link>
        <form action={logOut}>
          <button className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900">
            Log out
          </button>
        </form>
      </div>
    </header>
  );
}
