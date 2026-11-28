"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { logIn, type AuthFormState } from "@/app/auth/actions";
import PasswordInput from "@/components/PasswordInput";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20";

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState<AuthFormState, FormData>(logIn, { status: "idle" });
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";
  const linkError = searchParams.get("error") === "confirm";

  return (
    <form action={formAction} noValidate className="space-y-5">
      {linkError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          That confirmation link didn&apos;t work or has expired. Try logging in, or sign up again.
        </div>
      )}
      {state.status === "error" && state.message && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </div>
      )}

      <input type="hidden" name="next" value={next} />

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">Email</span>
        <input name="email" type="email" autoComplete="email" defaultValue={state.values?.email} className={inputClass} />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">Password</span>
        <PasswordInput className={inputClass} autoComplete="current-password" />
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-sky-600 py-3.5 font-semibold text-white shadow-lg transition hover:bg-sky-500 disabled:opacity-70"
      >
        {isPending ? "Logging in…" : "Log in"}
      </button>

      <p className="text-center text-sm text-slate-600">
        New to Seasonly?{" "}
        <Link href="/signup" className="font-semibold text-sky-600 hover:text-sky-500">
          Create an account
        </Link>
      </p>
    </form>
  );
}
