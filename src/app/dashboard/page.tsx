import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "@/components/AppHeader";

export const metadata: Metadata = { title: "Dashboard · Seasonly" };

const statusStyles: Record<string, string> = {
  open: "bg-sky-50 text-sky-700 ring-sky-100",
  matched: "bg-amber-50 text-amber-700 ring-amber-100",
  completed: "bg-green-50 text-green-700 ring-green-100",
  cancelled: "bg-slate-100 text-slate-500 ring-slate-200",
};

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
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

async function DashboardContent({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  const { saved } = await searchParams;

  return user.role === "company" ? (
    <CompanyDashboard user={user} justSaved={saved === "company"} />
  ) : (
    <HomeownerDashboard user={user} />
  );
}

async function HomeownerDashboard({ user }: { user: CurrentUser }) {
  const supabase = await createClient();
  // Row Level Security guarantees this only ever returns this user's own requests
  const { data: requests, error } = await supabase
    .from("job_requests")
    .select("id, season, service, location, timing, details, photo_url, status, created_at")
    .order("created_at", { ascending: false });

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

      <h2 className="mt-10 text-lg font-semibold">My requests</h2>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          We couldn&apos;t load your requests. Please refresh the page.
        </p>
      )}

      {!error && requests?.length === 0 && (
        <div className="mt-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-lg font-semibold">No requests yet</p>
          <p className="mt-1 text-slate-500">When you request a job, it will show up here with its status.</p>
          <Link
            href="/request"
            className="mt-6 inline-block rounded-full bg-sky-600 px-6 py-3 font-semibold text-white hover:bg-sky-500"
          >
            Request your first job
          </Link>
        </div>
      )}

      <ul className="mt-4 grid gap-4">
        {requests?.map((job) => (
          <li key={job.id} className="flex gap-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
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
                <h3 className="font-semibold">{job.service}</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${
                    statusStyles[job.status] ?? statusStyles.cancelled
                  }`}
                >
                  {job.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {job.location} · {job.timing} ·{" "}
                {new Date(job.created_at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}
              </p>
              <p className="mt-2 line-clamp-2 text-sm text-slate-700">{job.details}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

async function CompanyDashboard({ user, justSaved }: { user: CurrentUser; justSaved: boolean }) {
  const firstName = user.fullName.split(" ")[0] || "there";
  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("name, description, city, phone, seasons, services")
    .eq("owner_id", user.id)
    .maybeSingle();

  // No company profile yet: guide them to set one up
  if (!company) {
    return (
      <>
        <p className="text-sm font-medium text-slate-500">Company account</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Hi {firstName} 👋</h1>
        <div className="mt-10 rounded-3xl bg-slate-900 p-8 text-white md:p-10">
          <h2 className="text-2xl font-bold">Set up your company profile</h2>
          <p className="mt-2 max-w-xl text-white/70">
            Add your company name, the area you serve and the services you offer. Then you&apos;ll start seeing
            matching jobs from homeowners nearby.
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

  // Open jobs for the services this company offers (Row Level Security only lets companies see open jobs)
  const { data: jobs, error } = await supabase
    .from("job_requests")
    .select("id, season, service, location, timing, details, photo_url, created_at")
    .eq("status", "open")
    .in("service", company.services)
    .order("created_at", { ascending: false })
    .limit(30);

  // Simple location matching for now: jobs whose location mentions the company's city come first
  const city = company.city.toLowerCase();
  const isNearby = (location: string) => location.toLowerCase().includes(city);
  const sortedJobs = [...(jobs ?? [])].sort((a, b) => Number(isNearby(b.location)) - Number(isNearby(a.location)));

  return (
    <>
      {justSaved && (
        <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          ✓ Your company profile is saved.
        </div>
      )}

      <p className="text-sm font-medium text-slate-500">Company account</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Hi {firstName} 👋</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* ---------- Matching jobs ---------- */}
        <section>
          <h2 className="text-lg font-semibold">Open jobs for your services</h2>

          {error && (
            <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              We couldn&apos;t load jobs. Please refresh the page.
            </p>
          )}

          {!error && sortedJobs.length === 0 && (
            <div className="mt-4 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-14 text-center">
              <p className="text-lg font-semibold">No open jobs right now</p>
              <p className="mt-1 text-slate-500">New requests for your services will appear here.</p>
            </div>
          )}

          <ul className="mt-4 grid gap-4">
            {sortedJobs.map((job) => (
              <li key={job.id} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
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
                      No photo
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{job.service}</h3>
                      {isNearby(job.location) && (
                        <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700 ring-1 ring-green-100">
                          In your area
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      {job.location} · {job.timing} ·{" "}
                      {new Date(job.created_at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}
                    </p>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-700">{job.details}</p>
                  </div>
                </div>
                <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
                  <span className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-500">
                    Respond with a price: coming next
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- Company profile card ---------- */}
        <aside className="h-fit rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Your company</p>
          <h2 className="mt-2 text-xl font-bold">{company.name}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {company.city}
            {company.phone ? ` · ${company.phone}` : ""}
          </p>
          {company.description && <p className="mt-3 text-sm leading-relaxed text-slate-600">{company.description}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {company.services.map((service: string) => (
              <span key={service} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                {service}
              </span>
            ))}
          </div>
          <Link
            href="/dashboard/company"
            className="mt-6 block rounded-full py-2.5 text-center text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Edit profile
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
