"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signUp, type AuthFormState } from "@/app/auth/actions";
import PasswordInput from "@/components/PasswordInput";

const roles = [
  { value: "homeowner", title: "I need a service", text: "Get snow removal or yard work done." },
  { value: "company", title: "I run a company", text: "Find local customers year-round." },
] as const;

const inputClass = (error?: string) =>
  `w-full rounded-xl border bg-white px-4 py-3 outline-none transition focus:ring-4 ${
    error ? "border-red-400 focus:ring-red-500/20" : "border-slate-200 focus:border-sky-500 focus:ring-sky-500/20"
  }`;

export default function SignupForm() {
  const [state, formAction, isPending] = useActionState<AuthFormState, FormData>(signUp, { status: "idle" });
  const searchParams = useSearchParams();
  const [role, setRole] = useState<"homeowner" | "company">(
    searchParams.get("role") === "company" ? "company" : "homeowner"
  );
  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};

  if (state.status === "check-email") {
    return (
      <div className="rounded-2xl bg-sky-50 p-6 ring-1 ring-sky-100">
        <h2 className="text-xl font-bold">Check your email</h2>
        <p className="mt-2 text-slate-700">
          We sent a confirmation link to <strong>{state.email}</strong>. Click it to activate your account. You&apos;ll
          be logged in automatically.
        </p>
        <p className="mt-4 text-sm text-slate-500">Can&apos;t find it? Check your spam folder.</p>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      {state.status === "error" && state.message && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </div>
      )}

      {/* Account type */}
      <fieldset>
        <legend className="mb-2 block text-sm font-medium text-slate-700">Account type</legend>
        <input type="hidden" name="role" value={role} />
        <div className="grid grid-cols-2 gap-3">
          {roles.map((r) => (
            <button
              type="button"
              key={r.value}
              onClick={() => setRole(r.value)}
              className={`rounded-2xl border-2 p-4 text-left transition ${
                role === r.value ? "border-sky-500 bg-sky-50" : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="block font-semibold">{r.title}</span>
              <span className="mt-1 block text-sm text-slate-500">{r.text}</span>
            </button>
          ))}
        </div>
        {errors.role && <span className="mt-1.5 block text-sm text-red-600">{errors.role}</span>}
      </fieldset>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">
          {role === "company" ? "Your name (account owner)" : "Full name"}
        </span>
        <input name="full_name" autoComplete="name" defaultValue={state.values?.full_name} className={inputClass(errors.full_name)} />
        {errors.full_name && <span className="mt-1.5 block text-sm text-red-600">{errors.full_name}</span>}
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">Email</span>
        <input name="email" type="email" autoComplete="email" defaultValue={state.values?.email} className={inputClass(errors.email)} />
        {errors.email && <span className="mt-1.5 block text-sm text-red-600">{errors.email}</span>}
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-slate-700">Password</span>
        <PasswordInput className={inputClass(errors.password)} autoComplete="new-password" />
        <span className={`mt-1.5 block text-sm ${errors.password ? "text-red-600" : "text-slate-500"}`}>
          {errors.password ?? "At least 8 characters."}
        </span>
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-sky-600 py-3.5 font-semibold text-white shadow-lg transition hover:bg-sky-500 disabled:opacity-70"
      >
        {isPending ? "Creating your account…" : "Create account"}
      </button>

      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-sky-600 hover:text-sky-500">
          Log in
        </Link>
      </p>
    </form>
  );
}
