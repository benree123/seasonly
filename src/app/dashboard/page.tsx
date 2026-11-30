import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { after } from "next/server";
import { runWeatherSweep } from "@/lib/autopilot";
import HomeownerWeather from "./weather/HomeownerWeather";
import CompanyRadar from "./weather/CompanyRadar";
import { countRecentBookings, scoreMatch, type MatchCompany } from "@/lib/matching";
import { formatPrice } from "@/lib/pricing";
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/jobStatus";
import { acceptQuote, setAcceptingJobs } from "./actions";
import JobQuoteCard, { type JobCardData } from "./JobQuoteCard";
import AddCardButton from "@/components/AddCardButton";

export const metadata: Metadata = { title: "Dashboard · Seasonly" };

type SearchParams = Promise<{ saved?: string; view?: string; card?: string }>;

const JOB_COLUMNS =
  "id, auto_trigger, ai_assessment, season, service, location, timing, details, photo_url, status, created_at, property_size, frequency, estimate_low, estimate_high, accepted_response_id";


const FREQUENCY_LABELS: Record<string, string> = {
  "one-time": "One-time",
  weekly: "Weekly",
  biweekly: "Every 2 weeks",
  seasonal: "Seasonal contract",
};

const shortDate = (value: string) => new Date(value).toLocaleDateString("en-CA", { month: "short", day: "numeric" });

export default function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <AppHeader />
      <div className="mx-auto max-w-5xl px-6 py-10">
        {/* Reading the logged-in user happens per request, so it streams in behind Suspense */}
        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function DashboardContent({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  const { saved, view, card } = await searchParams;

  // Storm Autopilot: check forecasts in the background (runs at most every 20 minutes)
  after(() => runWeatherSweep().catch((error) => console.error("Weather sweep failed:", error)));

  return user.role === "company" ? (
    <CompanyDashboard user={user} justSaved={saved === "company"} view={view} />
  ) : (
    <HomeownerDashboard user={user} cardResult={card} />
  );
}

/* =====================================================================
   HOMEOWNER
   ===================================================================== */

type Quote = {
  id: string;
  job_id: string;
  price: number | null;
  message: string | null;
  start_note: string | null;
  status: string;
  companies: (MatchCompany & { id: string; name: string; phone: string | null; jobs_completed: number }) | null;
};

async function HomeownerDashboard({ user, cardResult }: { user: CurrentUser; cardResult?: string }) {
  const supabase = await createClient();
  const { data: billing } = await supabase.from("stripe_customers").select("has_payment_method, card_brand, card_last4").maybeSingle();
  const hasCard = Boolean(billing?.has_payment_method);
  // Row Level Security guarantees these only return this user's own requests and their quotes
  const { data: requests, error } = await supabase
    .from("job_requests")
    .select(JOB_COLUMNS)
    .order("created_at", { ascending: false });

  const jobIds = (requests ?? []).map((r) => r.id);
  const { data: quoteRows } = jobIds.length
    ? await supabase
        .from("job_responses")
        .select(
          "id, job_id, price, message, start_note, status, companies(id, name, phone, city, services, equipment, crew_size, insured, accepting_jobs, max_jobs_per_day, rating_avg, rating_count, verification_status, jobs_completed)"
        )
        .in("job_id", jobIds)
        .in("status", ["pending", "accepted"])
    : { data: [] };
  const quotes = (quoteRows ?? []) as unknown as Quote[];

  // Seasonly Pro companies (monthly plan) get a badge and a small ranking boost
  const [{ data: proWinter }, { data: proSummer }] = await Promise.all([
    supabase.rpc("pro_company_ids", { p_season: "winter" }),
    supabase.rpc("pro_company_ids", { p_season: "summer" }),
  ]);
  const proIds: Record<string, Set<string>> = {
    winter: new Set((proWinter ?? []) as string[]),
    summer: new Set((proSummer ?? []) as string[]),
  };

  const firstName = user.fullName.split(" ")[0] || "there";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">Homeowner account</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Hi {firstName} 👋</h1>
        </div>
        <Link
          href="/request"
          className="rounded-full bg-sky-600 px-6 py-3 font-semibold text-white shadow-lg transition hover:bg-sky-500"
        >
          + New request
        </Link>
      </div>

      {cardResult === "saved" && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          ✓ Card saved. When you book, the price is reserved on it and only charged after the job is done and you approve it.
        </div>
      )}
      {!hasCard && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
          <div>
            <p className="font-semibold">Add a payment card</p>
            <p className="text-sm text-slate-500">Needed to book. The price is reserved when you book and only charged after the job is done.</p>
          </div>
          <AddCardButton next="/dashboard" />
        </div>
      )}

      {/* ---------- Weather, Storm Autopilot, Grass Clock ---------- */}
      <Suspense fallback={<div className="mt-8 h-64 animate-pulse rounded-3xl bg-slate-200" />}>
        <HomeownerWeather userId={user.id} />
      </Suspense>

      <h2 className="mt-10 text-lg font-semibold">My requests</h2>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          We couldn&apos;t load your requests. Please refresh the page.
        </p>
      )}

      {!error && requests?.length === 0 && (
        <div className="mt-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-lg font-semibold">No requests yet</p>
          <p className="mt-1 text-slate-500">When you request a job, it will show up here with its quotes.</p>
          <Link
            href="/request"
            className="mt-6 inline-block rounded-full bg-sky-600 px-6 py-3 font-semibold text-white hover:bg-sky-500"
          >
            Request your first job
          </Link>
        </div>
      )}

      <ul className="mt-4 grid gap-5">
        {requests?.map((job) => {
          const jobQuotes = quotes
            .filter((q) => q.job_id === job.id && q.companies)
            .map((q) => {
              const pro = proIds[job.season]?.has(q.companies!.id) ?? false;
              return { ...q, pro, match: scoreMatch({ ...q.companies!, pro }, job) };
            })
            // Best match first, then cheapest
            .sort((a, b) => b.match.score - a.match.score || (a.price ?? 0) - (b.price ?? 0));
          const accepted = jobQuotes.find((q) => q.status === "accepted");

          return (
            <li key={job.id} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <div className="flex gap-5">
                {job.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={job.photo_url} alt="" className="hidden h-24 w-32 shrink-0 rounded-xl object-cover sm:block" />
                ) : (
                  <div
                    className={`hidden h-24 w-32 shrink-0 items-center justify-center rounded-xl text-sm font-medium sm:flex ${
                      job.season === "winter" ? "bg-sky-50 text-sky-600" : "bg-green-50 text-green-600"
                    }`}
                  >
                    {job.season === "winter" ? "Snow" : "Yard"}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">
                      {job.service}
                      {job.auto_trigger && (
                      <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 align-middle text-xs font-semibold text-sky-800">
                        {job.auto_trigger === "autopilot" ? "⚡ Storm Autopilot" : "🧊 Freeze-thaw"}
                      </span>
                    )}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                        STATUS_STYLES[job.status] ?? STATUS_STYLES.cancelled
                      }`}
                    >
                      {STATUS_LABELS[job.status] ?? job.status}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {FREQUENCY_LABELS[job.frequency] ?? job.frequency}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {job.location} · {job.timing} · {shortDate(job.created_at)}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-700">{job.details}</p>
                  {job.estimate_low != null && (
                    <p className="mt-2 text-sm text-slate-500">
                      Upfront estimate:{" "}
                      <span className="font-semibold text-slate-800">
                        {formatPrice(job.estimate_low)} – {formatPrice(job.estimate_high)}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* ---------- Booked ---------- */}
              {accepted && (
                <div className="mt-5 rounded-2xl bg-green-50 p-5 ring-1 ring-green-100">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Your pro</p>
                    <Link href={`/jobs/${job.id}`} className="text-sm font-semibold text-green-800 hover:text-green-900">
                      Track job →
                    </Link>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold">{accepted.companies?.name}</p>
                      <p className="text-sm text-slate-600">
                        {accepted.start_note ?? "They'll be in touch to confirm timing."}
                        {accepted.companies?.phone ? ` · ${accepted.companies.phone}` : ""}
                      </p>
                    </div>
                    {accepted.price != null && <p className="text-2xl font-bold">{formatPrice(accepted.price)}</p>}
                  </div>
                </div>
              )}

              {/* ---------- Quotes ---------- */}
              {job.status === "open" && (
                <div className="mt-5 border-t border-slate-100 pt-5">
                  {jobQuotes.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-sm text-slate-500">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" />
                        Waiting for quotes from local companies…
                      </p>
                      <Link href={`/jobs/${job.id}`} className="text-sm font-medium text-slate-500 hover:text-slate-900">
                        View request →
                      </Link>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm font-semibold">
                        {jobQuotes.length} quote{jobQuotes.length > 1 ? "s" : ""}
                      </p>
                      <ul className="mt-3 space-y-3">
                        {jobQuotes.map((quote, i) => (
                          <li
                            key={quote.id}
                            className={`flex flex-wrap items-center gap-4 rounded-2xl p-4 ring-1 ${
                              i === 0 ? "bg-slate-50 ring-slate-200" : "ring-slate-100"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold">{quote.companies?.name}</p>
                                {i === 0 && (
                                  <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700 ring-1 ring-green-100">
                                    Best match
                                  </span>
                                )}
                                {quote.pro && (
                                  <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700">
                                    Seasonly Pro
                                  </span>
                                )}
                                {quote.companies?.verification_status === "verified" && (
                                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                                    ✓ Verified
                                  </span>
                                )}
                                {quote.companies?.insured && (
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                    Insured
                                  </span>
                                )}
                                {(quote.companies?.rating_count ?? 0) > 0 && (
                                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                                    ★ {Number(quote.companies?.rating_avg).toFixed(1)} ({quote.companies?.rating_count})
                                  </span>
                                )}
                                <span className="text-xs text-slate-400">{quote.match.score}% match</span>
                              </div>
                              {quote.start_note && <p className="mt-1 text-sm text-slate-600">{quote.start_note}</p>}
                              {quote.message && <p className="mt-1 text-sm text-slate-500">&ldquo;{quote.message}&rdquo;</p>}
                            </div>
                            <p className="text-xl font-bold">{quote.price != null ? formatPrice(quote.price) : "-"}</p>
                            {hasCard ? (
                              <form action={acceptQuote}>
                                <input type="hidden" name="response_id" value={quote.id} />
                                <button
                                  title="Reserves the price on your card. You're only charged after the job is done."
                                  className="rounded-full bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500"
                                >
                                  Accept &amp; book
                                </button>
                              </form>
                            ) : (
                              <AddCardButton next="/dashboard" label="Add card to accept" />
                            )}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-xs text-slate-500">
                        🔒 Booking reserves the price (plus tax) on your card. You&apos;re only charged after the job is
                        done and you approve the photo proof. Cancel before the crew leaves and the reservation is released.
                      </p>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* =====================================================================
   COMPANY
   ===================================================================== */

type CompanyRow = MatchCompany & {
  id: string;
  name: string;
  description: string | null;
  phone: string | null;
  seasons: string[];
  service_radius_km: number;
  surge_multiplier: number;
  instant_book: boolean;
  jobs_completed: number;
};

type MyResponse = {
  id: string;
  job_id: string;
  price: number | null;
  status: string;
  start_note: string | null;
  created_at: string;
};

async function CompanyDashboard({ user, justSaved, view }: { user: CurrentUser; justSaved: boolean; view?: string }) {
  const firstName = user.fullName.split(" ")[0] || "there";
  const supabase = await createClient();
  const { data: companyRow } = await supabase
    .from("companies")
    .select(
      "id, name, description, city, phone, seasons, services, equipment, crew_size, insured, service_radius_km, max_jobs_per_day, accepting_jobs, surge_multiplier, instant_book, verification_status, rating_avg, rating_count, jobs_completed"
    )
    .eq("owner_id", user.id)
    .maybeSingle();
  const company = companyRow as CompanyRow | null;

  // No company profile yet: guide them to set one up
  if (!company) {
    return (
      <>
        <p className="text-sm font-medium text-slate-500">Company account</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Hi {firstName} 👋</h1>
        <div className="mt-10 rounded-3xl bg-slate-900 p-8 text-white md:p-10">
          <h2 className="text-2xl font-bold">Set up your company profile</h2>
          <p className="mt-2 max-w-xl text-white/70">
            Add your services, equipment, crew and service area. Then you&apos;ll start seeing matching jobs from
            homeowners nearby.
          </p>
          <Link
            href="/dashboard/company"
            className="mt-6 inline-block rounded-full bg-white px-6 py-3 font-semibold text-slate-900 shadow hover:bg-white/90"
          >
            Set up company profile
          </Link>
        </div>
      </>
    );
  }

  const { data: payout } = await supabase.from("payout_accounts").select("charges_enabled, details_submitted").maybeSingle();
  const canGetPaid = Boolean(payout?.charges_enabled);

  // ---------- Load my responses and the jobs ----------
  const { data: responseRows } = await supabase
    .from("job_responses")
    .select("id, job_id, price, status, start_note, created_at")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false });
  const myResponses = (responseRows ?? []) as MyResponse[];
  const respondedJobIds = new Set(myResponses.map((r) => r.job_id));

  const bookedToday = countRecentBookings(myResponses);

  // Dual-season context: show the season the company picks (or both)
  const seasonFilter = view === "winter" || view === "summer" ? [view] : company.seasons;

  const { data: openRows, error } = await supabase
    .from("job_requests")
    .select(JOB_COLUMNS)
    .eq("status", "open")
    .in("service", company.services)
    .in("season", seasonFilter)
    .order("created_at", { ascending: false })
    .limit(50);

  const newJobs = ((openRows ?? []) as JobCardData[])
    .filter((job) => !respondedJobIds.has(job.id))
    .map((job) => ({ job, match: scoreMatch(company, job, bookedToday) }))
    .sort((a, b) => b.match.score - a.match.score);

  const quotedIds = myResponses.filter((r) => r.status !== "passed").map((r) => r.job_id);
  const { data: quotedRows } = quotedIds.length
    ? await supabase.from("job_requests").select(JOB_COLUMNS).in("id", quotedIds)
    : { data: [] };
  const jobsById = new Map(((quotedRows ?? []) as JobCardData[]).map((job) => [job.id, job]));

  const pending = myResponses.filter((r) => r.status === "pending" || r.status === "declined");
  const booked = myResponses.filter((r) => r.status === "accepted");

  // Contact details are only released for booked jobs (enforced by the database function)
  const contacts = new Map<string, { contact_name: string; contact_email: string }>();
  await Promise.all(
    booked.map(async (r) => {
      const { data } = await supabase.rpc("get_job_contact", { p_job_id: r.job_id });
      if (Array.isArray(data) && data[0]) contacts.set(r.job_id, data[0]);
    })
  );

  const surge = Number(company.surge_multiplier);
  const suggestedFor = (job: JobCardData) =>
    job.estimate_low != null && job.estimate_high != null
      ? Math.round(((Number(job.estimate_low) + Number(job.estimate_high)) / 2) * surge / 5) * 5
      : null;

  const tabs = [
    { key: "all", label: "All seasons" },
    ...company.seasons.map((s) => ({ key: s, label: s === "winter" ? "Winter" : "Summer" })),
  ];
  const activeTab = view === "winter" || view === "summer" ? view : "all";

  return (
    <>
      {justSaved && (
        <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          ✓ Your company profile is saved.
        </div>
      )}

      {/* ---------- Header ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{company.name}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Hi {firstName} 👋</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {surge > 1 && (
            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-100">
              Surge {surge.toFixed(2)}× on
            </span>
          )}
          {company.instant_book && (
            <span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-100">
              Instant booking on
            </span>
          )}
          <form action={setAcceptingJobs}>
            <input type="hidden" name="accepting" value={String(!company.accepting_jobs)} />
            <button
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${
                company.accepting_jobs
                  ? "bg-green-50 text-green-700 ring-green-200 hover:bg-green-100"
                  : "bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${company.accepting_jobs ? "bg-green-500" : "bg-slate-400"}`} />
              {company.accepting_jobs ? "Accepting jobs" : "Paused"}
            </button>
          </form>
        </div>
      </div>

      {/* ---------- Stats ---------- */}
      <dl className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: "New jobs for you", value: newJobs.length },
          { label: "Quotes waiting", value: pending.filter((r) => r.status === "pending").length },
          { label: "Booked jobs", value: booked.length },
          { label: "Capacity today", value: `${bookedToday} / ${company.max_jobs_per_day}` },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <dt className="text-sm text-slate-500">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-bold">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {!canGetPaid && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 p-5 text-white">
          <div>
            <p className="font-semibold">{payout?.details_submitted ? "Payout setup under review" : "Set up payouts to get paid"}</p>
            <p className="text-sm text-white/70">
              Connect your bank account through Stripe to send quotes and receive automatic payouts.
            </p>
          </div>
          <Link href="/dashboard/payouts" className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900">
            {payout?.details_submitted ? "Check status" : "Set up payouts"}
          </Link>
        </div>
      )}

      {!company.accepting_jobs && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You&apos;re paused, so you won&apos;t be booked instantly. You can still send quotes below.
        </div>
      )}

      {/* ---------- Storm Radar (weather intelligence) ---------- */}
      <Suspense fallback={<div className="mt-8 h-64 animate-pulse rounded-3xl bg-slate-200" />}>
        <CompanyRadar company={company} />
      </Suspense>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="space-y-10">
          {/* ---------- New jobs ---------- */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">New jobs, best matches first</h2>
              {company.seasons.length > 1 && (
                <nav className="flex rounded-full bg-white p-1 ring-1 ring-slate-200">
                  {tabs.map((tab) => (
                    <Link
                      key={tab.key}
                      href={tab.key === "all" ? "/dashboard" : `/dashboard?view=${tab.key}`}
                      className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                        activeTab === tab.key ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </Link>
                  ))}
                </nav>
              )}
            </div>

            {error && (
              <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                We couldn&apos;t load jobs. Please refresh the page.
              </p>
            )}

            {!error && newJobs.length === 0 && (
              <div className="mt-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-14 text-center">
                <p className="text-lg font-semibold">You&apos;re all caught up</p>
                <p className="mt-1 text-slate-500">New requests for your services will appear here.</p>
              </div>
            )}

            <ul className="mt-4 grid gap-4">
              {newJobs.map(({ job, match }) => (
                <JobQuoteCard key={job.id} job={job} match={match} suggestedPrice={suggestedFor(job)} surge={surge} />
              ))}
            </ul>
          </section>

          {/* ---------- Booked ---------- */}
          {booked.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Booked jobs</h2>
              <ul className="mt-4 grid gap-3">
                {booked.map((r) => {
                  const job = jobsById.get(r.job_id);
                  const contact = contacts.get(r.job_id);
                  return (
                    <li key={r.id} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-green-100">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{job?.service ?? "Job"}</p>
                          <p className="text-sm text-slate-500">
                            {job?.location} · {job?.timing}
                          </p>
                          {contact && (
                            <p className="mt-2 text-sm">
                              <span className="font-medium">{contact.contact_name}</span> ·{" "}
                              <a href={`mailto:${contact.contact_email}`} className="text-sky-600 hover:text-sky-500">
                                {contact.contact_email}
                              </a>
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold">{r.price != null ? formatPrice(r.price) : "-"}</p>
                          {job?.status && (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS_STYLES[job.status] ?? ""}`}>
                              {STATUS_LABELS[job.status] ?? job.status}
                            </span>
                          )}
                          <Link href={`/jobs/${r.job_id}`} className="mt-2 block text-sm font-semibold text-sky-600 hover:text-sky-500">
                            Open job →
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* ---------- Quotes sent ---------- */}
          {pending.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Quotes sent</h2>
              <ul className="mt-4 grid gap-3">
                {pending.map((r) => {
                  const job = jobsById.get(r.job_id);
                  return (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
                      <div>
                        <p className="font-semibold">{job?.service ?? "Job"}</p>
                        <p className="text-sm text-slate-500">
                          {job?.location} · sent {shortDate(r.created_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold">{r.price != null ? formatPrice(r.price) : "-"}</p>
                        <span className={`text-xs font-semibold ${r.status === "declined" ? "text-slate-400" : "text-sky-600"}`}>
                          {r.status === "declined" ? "Homeowner chose another company" : "Waiting for homeowner"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        {/* ---------- Company card ---------- */}
        <aside className="h-fit space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 lg:sticky lg:top-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Your company</p>
            <h2 className="mt-2 text-xl font-bold">{company.name}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {company.city} · {company.service_radius_km} km radius
              {company.phone ? ` · ${company.phone}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {company.verification_status === "verified" ? (
              <span className="rounded-full bg-sky-50 px-2.5 py-1 font-semibold text-sky-700">✓ Verified</span>
            ) : (
              <Link href="/dashboard/company#verification" className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">
                {company.verification_status === "pending" ? "Verification pending" : "Get verified →"}
              </Link>
            )}
            {(company.rating_count ?? 0) > 0 && (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">
                ★ {Number(company.rating_avg).toFixed(1)} ({company.rating_count})
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">{company.jobs_completed} jobs done</span>
            {company.insured && <span className="rounded-full bg-green-50 px-2.5 py-1 font-medium text-green-700">Insured</span>}
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">Crew of {company.crew_size}</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400">Services</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {company.services.map((service) => (
                <span key={service} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {service}
                </span>
              ))}
            </div>
          </div>
          {company.equipment.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-400">Equipment</p>
              <p className="mt-1 text-sm text-slate-600">{company.equipment.join(", ")}</p>
            </div>
          )}
          <Link
            href="/dashboard/company"
            className="block rounded-full py-2.5 text-center text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Edit profile &amp; pricing
          </Link>
          <Link
            href="/dashboard/payouts"
            className="block rounded-full py-2.5 text-center text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Payouts &amp; earnings
          </Link>
        </aside>
      </div>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-4 w-32 rounded bg-slate-200" />
      <div className="mt-3 h-8 w-56 rounded bg-slate-200" />
      <div className="mt-12 space-y-4">
        <div className="h-28 rounded-2xl bg-slate-200" />
        <div className="h-28 rounded-2xl bg-slate-200" />
      </div>
    </div>
  );
}
