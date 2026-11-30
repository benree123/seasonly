import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import { getCurrentUser } from "@/lib/auth";
import { getSubscription, isLive } from "@/lib/subscriptions";
import { BRAND, PLAN_IDS, PLAN_INFO, PLAN_PRICES, planPerks, PRO_FEE_RATE, MEMBER_DISCOUNT_RATE, type Audience } from "@/lib/plans";
import { money } from "@/lib/fees";
import LocalTime from "@/components/LocalTime";
import { cancelPlan, choosePlan, resumePlan } from "./actions";
import { logOut } from "@/app/auth/actions";
import { LanguageSwitch, T } from "@/lib/i18n";

export const metadata: Metadata = { title: "Plans & pricing · Seasonly" };

export default function PlansPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-xl font-bold tracking-tight">
            <T>{"Seasonly"}</T>
          </Link>
          {/* Buttons depend on who's looking, so they load behind Suspense */}
          <div className="flex items-center gap-2">
            <LanguageSwitch />
            <Suspense fallback={<span className="h-10 w-40" />}>
              <PlansNav />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-12">
        <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-3xl bg-slate-200" />}>
          <PlansContent searchParams={searchParams} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}

// Logged out: Log in / Sign up. Logged in with a plan: Dashboard. Logged in without a plan: Log out.
async function PlansNav() {
  const user = await getCurrentUser();
  const button = "rounded-full px-4 py-2 text-sm font-medium ring-1";
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login?next=/plans" className={`${button} text-slate-600 ring-slate-200 hover:bg-slate-50`}>
          <T>{"Log in"}</T>
        </Link>
        <Link href="/signup" className={`${button} bg-sky-600 text-white ring-sky-600 hover:bg-sky-500`}>
          <T>{"Sign up"}</T>
        </Link>
      </div>
    );
  }
  const paid = isLive(await getSubscription(user.id));
  return (
    <div className="flex items-center gap-2">
      {paid && (
        <Link href="/dashboard" prefetch={false} className={`${button} text-slate-600 ring-slate-200 hover:bg-slate-50`}>
          <T>{"Dashboard"}</T>
        </Link>
      )}
      <form action={logOut}>
        <button className={`${button} text-slate-600 ring-slate-200 hover:bg-slate-50`}><T>{"Log out"}</T></button>
      </form>
    </div>
  );
}

async function PlansContent({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const user = await getCurrentUser();
  // Logged-in users see their own plans; visitors can switch between the two
  const audience: Audience = user ? user.role : params.for === "company" ? "company" : "homeowner";
  const current = user ? await getSubscription(user.id) : null;
  const live = isLive(current) && current?.audience === audience ? current : null;

  return (
    <div>
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-sky-600">{BRAND[audience]}</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">
          <T>{audience === "company" ? "Choose your plan to start getting jobs" : "Choose your plan to start booking"}</T>
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          {audience === "company" ? (
            <T vars={{ n: PRO_FEE_RATE * 100 }}>{"A monthly plan unlocks Seasonly for your business, with a low {n}% fee per job. Billed monthly, cancel any time."}</T>
          ) : (
            <T vars={{ n: MEMBER_DISCOUNT_RATE * 100 }}>{"A monthly plan unlocks booking on Seasonly, plus {n}% off every job. Billed monthly, cancel any time."}</T>
          )}
        </p>

        {!user && (
          <div className="mt-6 inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-200">
            {(["homeowner", "company"] as const).map((a) => (
              <Link
                key={a}
                href={`/plans?for=${a}`}
                className={`rounded-full px-5 py-2 text-sm font-semibold ${
                  audience === a ? "bg-sky-600 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <T>{a === "homeowner" ? "For homeowners" : "For companies"}</T>
              </Link>
            ))}
          </div>
        )}
      </div>

      {params.required && !live && (
        <p className="mx-auto mt-8 max-w-xl rounded-2xl bg-amber-50 px-5 py-3 text-center text-sm font-medium text-amber-800">
          <T>{user ? "You need an active plan to use Seasonly. Pick one below to continue." : "Please log in first."}</T>
        </p>
      )}

      {(params.subscribed || params.updated) && (
        <p className="mx-auto mt-8 max-w-xl rounded-2xl bg-green-50 px-5 py-3 text-center text-sm font-medium text-green-800">
          <T>{params.subscribed ? "You're subscribed! Seasonly is unlocked." : "Your plan has been updated."}</T>{" "}
          <Link href="/dashboard" prefetch={false} className="font-semibold underline">
            <T>{"Go to your dashboard →"}</T>
          </Link>
        </p>
      )}

      {/* ---------- Current plan ---------- */}
      {live && (
        <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <div>
            <p className="font-semibold">
              <T>{"Your plan:"}</T> {BRAND[audience]} <T>{PLAN_INFO[live.plan].name}</T>
            </p>
            <p className="text-sm text-slate-500">
              <T>{live.cancel_at_period_end ? "Ends on" : "Renews on"}</T>{" "}
              {live.current_period_end ? <LocalTime iso={live.current_period_end} withDate /> : "your next billing date"}
            </p>
          </div>
          <form action={live.cancel_at_period_end ? resumePlan : cancelPlan}>
            <button className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
              <T>{live.cancel_at_period_end ? "Keep my plan" : "Cancel plan"}</T>
            </button>
          </form>
        </div>
      )}

      {/* ---------- Plan cards ---------- */}
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {PLAN_IDS.map((plan) => {
          const info = PLAN_INFO[plan];
          const featured = plan === "both";
          const isCurrent = live?.plan === plan && !live.cancel_at_period_end;
          return (
            <div
              key={plan}
              className={`relative flex flex-col rounded-3xl bg-white p-7 shadow-sm ring-1 ${
                featured ? "ring-2 ring-sky-500" : "ring-slate-100"
              }`}
            >
              {featured && (
                <span className="absolute -top-3 left-7 rounded-full bg-sky-600 px-3 py-1 text-xs font-semibold text-white">
                  <T>{"Best value"}</T>
                </span>
              )}
              <p className="text-3xl">{info.emoji}</p>
              <h2 className="mt-3 text-xl font-bold"><T>{info.name}</T></h2>
              <p className="text-sm text-slate-500"><T>{info.seasons}</T></p>
              <p className="mt-5">
                <span className="text-4xl font-bold">{money(PLAN_PRICES[plan])}</span>
                <span className="text-slate-500">{" "}<T>{"/month"}</T></span>
              </p>
              {plan === "both" && (
                <p className="mt-1 text-sm font-medium text-green-700">
                  <T vars={{ amount: money(PLAN_PRICES.summer + PLAN_PRICES.winter - PLAN_PRICES.both) }}>{"Save {amount} a month vs. two plans"}</T>
                </p>
              )}
              <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-600">
                {planPerks(audience, plan).map((perk) => (
                  <li key={perk} className="flex gap-2">
                    <span className="text-green-600">✓</span>
                    <T>{perk}</T>
                  </li>
                ))}
              </ul>
              {isCurrent ? (
                <p className="mt-7 rounded-xl bg-slate-100 py-3 text-center text-sm font-semibold text-slate-600"><T>{"Current plan"}</T></p>
              ) : user ? (
                <form action={choosePlan} className="mt-7">
                  <input type="hidden" name="plan" value={plan} />
                  <button
                    className={`w-full rounded-xl py-3 font-semibold ${
                      featured ? "bg-sky-600 text-white hover:bg-sky-500" : "bg-slate-900 text-white hover:bg-slate-800"
                    }`}
                  >
                    <T vars={{ plan: info.name }}>{live ? "Switch to {plan}" : "Choose {plan}"}</T>
                  </button>
                </form>
              ) : (
                <Link
                  href={audience === "company" ? "/signup?role=company" : "/signup"}
                  className="mt-7 block rounded-xl bg-slate-900 py-3 text-center font-semibold text-white hover:bg-slate-800"
                >
                  <T>{"Sign up to choose"}</T>
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <p className="mx-auto mt-10 max-w-2xl text-center text-xs text-slate-500">
        <T>{"Prices in CAD, billed monthly by Stripe. Switching plans adjusts your next bill for the days used."}</T>{" "}
        <T>{"Cancelling keeps your perks until the end of the month you've paid for."}</T>
        {audience === "homeowner" && (
          <>
            {" "}
            <T>{"Seasonly covers the discount, so your company is always paid in full."}</T>
          </>
        )}
      </p>
    </div>
  );
}
