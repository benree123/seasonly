import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import LocalTime from "@/components/LocalTime";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/pricing";
import {
  DISPUTE_REASONS,
  DISPUTE_RESOLUTIONS,
  DISPUTE_STATUS_LABELS,
  LIVE_STATUSES,
  STATUS_LABELS,
  STATUS_STYLES,
  TIMELINE,
  TIMELINE_ORDER,
} from "@/lib/jobStatus";
import AutoRefresh from "./AutoRefresh";
import CompanyControls from "./CompanyControls";
import HomeownerControls from "./HomeownerControls";
import PayAndApprove from "./PayAndApprove";
import AddCardButton from "@/components/AddCardButton";
import { money } from "@/lib/fees";
import { hasPlanFor } from "@/lib/subscriptions";
import AiNotes from "@/components/AiNotes";
import TranslateButton from "@/components/TranslateButton";
import InspectionCard from "@/components/InspectionCard";
import CrewBriefing from "./CrewBriefing";
import type { Briefing } from "@/lib/crewBriefing";
import type { Inspection } from "@/lib/inspection";
import type { PhotoAssessment } from "@/lib/photoQuote";

export const metadata: Metadata = { title: "Job · Seasonly" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Job = {
  id: string;
  ai_assessment: PhotoAssessment | null;
  season: string;
  service: string;
  location: string;
  timing: string;
  details: string;
  photo_url: string | null;
  status: string;
  created_at: string;
  property_size: string;
  frequency: string;
  estimate_low: number | null;
  estimate_high: number | null;
  accepted_response_id: string | null;
  eta_minutes: number | null;
  en_route_at: string | null;
  on_site_at: string | null;
  completed_at: string | null;
  confirmed_at: string | null;
  before_photo_url: string | null;
  after_photo_url: string | null;
  crew_lat: number | null;
  crew_lng: number | null;
  crew_location_at: string | null;
};

type Booking = {
  price: number | null;
  start_note: string | null;
  message: string | null;
  companies: {
    owner_id: string;
    name: string;
    phone: string | null;
    city: string;
    insured: boolean;
    crew_size: number;
    verification_status: string;
    rating_avg: number;
    rating_count: number;
    jobs_completed: number;
    province: string;
    gst_hst_number: string | null;
  } | null;
};

export default function JobPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <AppHeader />
      <div className="mx-auto max-w-5xl px-6 py-10">
        <Link href="/dashboard" className="text-sm font-medium text-slate-500 hover:text-slate-900">
          ← Back to dashboard
        </Link>
        <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-3xl bg-slate-200" />}>
          <JobDetail params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function JobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/jobs/${id}`);

  const supabase = await createClient();
  const { data: role } = await supabase.rpc("job_role", { p_job_id: id });
  if (role !== "homeowner" && role !== "company") notFound();

  const { data: jobRow } = await supabase
    .from("job_requests")
    .select(
      "id, ai_assessment, season, service, location, timing, details, photo_url, status, created_at, property_size, frequency, estimate_low, estimate_high, accepted_response_id, eta_minutes, en_route_at, on_site_at, completed_at, confirmed_at, before_photo_url, after_photo_url, crew_lat, crew_lng, crew_location_at"
    )
    .eq("id", id)
    .maybeSingle();
  const job = jobRow as Job | null;
  if (!job) notFound();

  const [{ data: bookingRow }, { data: dispute }, { data: review }, contactResult, { data: payment }, { data: card }, { data: hold }] = await Promise.all([
    job.accepted_response_id
      ? supabase
          .from("job_responses")
          .select(
            "price, start_note, message, companies(owner_id, name, phone, city, insured, crew_size, verification_status, rating_avg, rating_count, jobs_completed, province, gst_hst_number)"
          )
          .eq("id", job.accepted_response_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("disputes").select("reason, resolution, details, status, company_response, created_at").eq("job_id", id).maybeSingle(),
    supabase.from("reviews").select("rating, comment, created_at").eq("job_id", id).maybeSingle(),
    role === "company" ? supabase.rpc("get_job_contact", { p_job_id: id }) : Promise.resolve({ data: null }),
    supabase
      .from("payments")
      .select("id, invoice_number, total_cents, tip_cents, refunded_cents, company_payout_cents, status, paid_at")
      .eq("job_id", id)
      .maybeSingle(),
    role === "homeowner"
      ? supabase.from("stripe_customers").select("has_payment_method, card_brand, card_last4").maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("job_payment_holds").select("amount_cents, status").eq("job_id", id).maybeSingle(),
  ]);
  const reserved = hold?.status === "authorized" ? (hold.amount_cents as number) : null;

  // AI inspection of the after photo the crew submitted
  const { data: inspectionRow } = job.after_photo_url
    ? await supabase
        .from("job_inspections")
        .select("result")
        .eq("job_id", id)
        .eq("after_photo_url", job.after_photo_url)
        .maybeSingle()
    : { data: null };
  const inspection = (inspectionRow?.result as Inspection | undefined) ?? null;

  // Saved crew briefing (companies only; RLS hides it from homeowners)
  const { data: briefingRow } =
    role === "company" ? await supabase.from("job_briefings").select("briefing").eq("job_id", id).maybeSingle() : { data: null };
  const briefing = (briefingRow?.briefing as Briefing | undefined) ?? null;
  const booking = bookingRow as unknown as Booking | null;
  const contact = Array.isArray(contactResult.data) ? contactResult.data[0] : null;
  const company = booking?.companies;

  // Monthly plans change the checkout: Plus members save, Pro companies pay a lower fee
  const awaitingPayment = role === "homeowner" && job.status === "completed" && !payment && company;
  const [homeownerMember, companyPro] = awaitingPayment
    ? await Promise.all([hasPlanFor(user.id, job.season), hasPlanFor(company.owner_id, job.season)])
    : [false, false];

  const statusIndex = TIMELINE_ORDER.indexOf(job.status);
  const isLive = LIVE_STATUSES.includes(job.status);
  const showMap = (job.status === "en_route" || job.status === "on_site") && job.crew_lat != null && job.crew_lng != null;

  return (
    <>
      {isLive && <AutoRefresh />}

      {/* ---------- Header ---------- */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{job.service}</h1>
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${STATUS_STYLES[job.status]}`}>
              {STATUS_LABELS[job.status] ?? job.status}
            </span>
          </div>
          <p className="mt-2 text-slate-500">
            {job.location} · {job.timing} · requested <LocalTime iso={job.created_at} withDate />
          </p>
        </div>
        {booking?.price != null && (
          <div className="text-right">
            <p className="text-sm text-slate-500">Booked price</p>
            <p className="text-3xl font-bold">{formatPrice(booking.price)}</p>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* ---------- Timeline ---------- */}
          {job.status !== "open" && job.status !== "cancelled" && (
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Job progress</h2>
                {isLive && (
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" /> Live
                  </span>
                )}
              </div>
              <ol className="mt-6 grid grid-cols-5 gap-2">
                {TIMELINE.map((step, i) => {
                  const done = statusIndex >= i || (job.status === "disputed" && i <= 3 && job.completed_at != null);
                  const current = statusIndex === i;
                  const time = step.timeField ? (job[step.timeField as keyof Job] as string | null) : null;
                  return (
                    <li key={step.status} className="flex flex-col items-center text-center">
                      <div className="flex w-full items-center">
                        <span className={`h-0.5 flex-1 ${i === 0 ? "bg-transparent" : done ? "bg-sky-500" : "bg-slate-200"}`} />
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                            done ? "bg-sky-600 text-white" : "bg-slate-100 text-slate-400"
                          } ${current ? "ring-4 ring-sky-100" : ""}`}
                        >
                          {done ? "✓" : i + 1}
                        </span>
                        <span className={`h-0.5 flex-1 ${i === TIMELINE.length - 1 ? "bg-transparent" : statusIndex > i ? "bg-sky-500" : "bg-slate-200"}`} />
                      </div>
                      <span className={`mt-2 text-xs font-semibold ${done ? "text-slate-900" : "text-slate-400"}`}>{step.label}</span>
                      {time && (
                        <span className="text-xs text-slate-400">
                          <LocalTime iso={time} />
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
              {job.status === "en_route" && job.eta_minutes && job.en_route_at && (
                <p className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  The crew left at <LocalTime iso={job.en_route_at} /> and expected to arrive in about{" "}
                  <strong>{job.eta_minutes} minutes</strong>.
                </p>
              )}
            </section>
          )}

          {/* ---------- Live map ---------- */}
          {showMap && (
            <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-100">
              <div className="flex items-center justify-between px-6 py-4">
                <h2 className="font-semibold">Crew location</h2>
                {job.crew_location_at && (
                  <span className="text-xs text-slate-500">
                    Updated <LocalTime iso={job.crew_location_at} />
                  </span>
                )}
              </div>
              <iframe
                title="Crew location map"
                className="h-72 w-full border-0"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${job.crew_lng! - 0.012},${job.crew_lat! - 0.007},${job.crew_lng! + 0.012},${job.crew_lat! + 0.007}&layer=mapnik&marker=${job.crew_lat},${job.crew_lng}`}
              />
            </section>
          )}

          {/* ---------- Photo proof ---------- */}
          {(job.before_photo_url || job.after_photo_url || job.photo_url) && (
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <h2 className="font-semibold">Photos</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {[
                  { url: job.photo_url, label: "Your request", time: job.created_at },
                  { url: job.before_photo_url, label: "Before", time: job.on_site_at },
                  { url: job.after_photo_url, label: "After (proof)", time: job.completed_at },
                ]
                  .filter((p) => p.url)
                  .map((p) => (
                    <figure key={p.label}>
                      <a href={p.url!} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url!} alt={p.label} className="h-40 w-full rounded-xl object-cover ring-1 ring-slate-100" />
                      </a>
                      <figcaption className="mt-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{p.label}</span>
                        {p.time && (
                          <>
                            {" · "}
                            <LocalTime iso={p.time} withDate />
                          </>
                        )}
                      </figcaption>
                    </figure>
                  ))}
              </div>
            </section>
          )}

          {/* ---------- Problem report ---------- */}
          {dispute && (
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-red-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Problem report</h2>
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                  {DISPUTE_STATUS_LABELS[dispute.status] ?? dispute.status}
                </span>
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Problem</dt>
                  <dd className="font-medium">{DISPUTE_REASONS.find((r) => r.value === dispute.reason)?.label}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Asked for</dt>
                  <dd className="font-medium">{DISPUTE_RESOLUTIONS.find((r) => r.value === dispute.resolution)?.label}</dd>
                </div>
              </dl>
              {dispute.details && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">{dispute.details}</p>}
              {dispute.company_response && (
                <p className="mt-3 text-sm">
                  <span className="font-semibold">Company response:</span> {dispute.company_response}
                </p>
              )}
            </section>
          )}

          {/* ---------- Review ---------- */}
          {review && (
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <h2 className="font-semibold">Review</h2>
              <p className="mt-2 text-2xl text-amber-400" aria-label={`${review.rating} out of 5 stars`}>
                {"★".repeat(review.rating)}
                <span className="text-slate-200">{"★".repeat(5 - review.rating)}</span>
              </p>
              {review.comment && <p className="mt-2 text-slate-700">{review.comment}</p>}
            </section>
          )}

          {/* ---------- AI inspection ---------- */}
          {inspection && <InspectionCard inspection={inspection} />}

          {/* ---------- Payment reserved at booking ---------- */}
          {!payment && reserved != null && (
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-emerald-50 p-6 ring-1 ring-emerald-100">
              <div>
                <h2 className="font-semibold text-emerald-900">🔒 Payment secured</h2>
                <p className="mt-1 text-sm text-emerald-900/75">
                  {role === "company"
                    ? "The customer's card has been reserved for this job. You'll be paid as soon as they approve your after photo."
                    : "This amount is reserved on your card, not charged. You're only charged after the job is done and you approve it."}
                </p>
              </div>
              <p className="text-2xl font-bold text-emerald-900">{money(reserved)}</p>
            </section>
          )}

          {/* ---------- Payment ---------- */}
          {payment && (
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <div>
                <h2 className="font-semibold">
                  {payment.status === "refunded" ? "Refunded" : payment.status === "partially_refunded" ? "Partly refunded" : "Paid"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Invoice #{payment.invoice_number} · <LocalTime iso={payment.paid_at} withDate />
                  {payment.tip_cents > 0 ? ` · includes ${money(payment.tip_cents)} tip` : ""}
                  {payment.refunded_cents > 0 ? ` · ${money(payment.refunded_cents)} refunded` : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">
                  {money(role === "company" ? payment.company_payout_cents : payment.total_cents)}
                </p>
                {role === "company" && <p className="text-xs text-slate-500">your payout</p>}
                <Link href={`/invoices/${payment.id}`} className="text-sm font-semibold text-sky-600 hover:text-sky-500">
                  View invoice →
                </Link>
              </div>
            </section>
          )}

          {/* ---------- Job details ---------- */}
          <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <h2 className="font-semibold">Job details</h2>
            <p className="mt-3 text-slate-700">{job.details}</p>
            <TranslateButton text={job.details} />
            <AiNotes assessment={job.ai_assessment} />
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Size</dt>
                <dd className="font-medium capitalize">{job.property_size === "xlarge" ? "Extra large" : job.property_size}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Frequency</dt>
                <dd className="font-medium capitalize">{job.frequency.replace("-", " ")}</dd>
              </div>
              {job.estimate_low != null && (
                <div>
                  <dt className="text-slate-500">Upfront estimate</dt>
                  <dd className="font-medium">
                    {formatPrice(job.estimate_low)} – {formatPrice(job.estimate_high ?? job.estimate_low)}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>

        {/* ---------- Sidebar ---------- */}
        <aside className="space-y-6">
          {role === "homeowner" && company && (
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Your pro</p>
              <h2 className="mt-2 text-xl font-bold">{company.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {company.city}
                {company.phone ? ` · ${company.phone}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                {company.verification_status === "verified" && (
                  <span className="rounded-full bg-sky-50 px-2.5 py-1 font-semibold text-sky-700">✓ Verified</span>
                )}
                {company.insured && <span className="rounded-full bg-green-50 px-2.5 py-1 font-semibold text-green-700">Insured</span>}
                {company.rating_count > 0 && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">
                    ★ {Number(company.rating_avg).toFixed(1)} ({company.rating_count})
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
                  {company.jobs_completed} jobs done
                </span>
              </div>
              {booking?.start_note && <p className="mt-3 text-sm text-slate-600">{booking.start_note}</p>}
            </section>
          )}

          {role === "company" && ["matched", "en_route", "on_site"].includes(job.status) && (
            <CrewBriefing jobId={job.id} initial={briefing} />
          )}

          {role === "company" && contact && (
            <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Customer</p>
              <h2 className="mt-2 text-xl font-bold">{contact.contact_name}</h2>
              <a href={`mailto:${contact.contact_email}`} className="mt-1 block text-sm text-sky-600 hover:text-sky-500">
                {contact.contact_email}
              </a>
            </section>
          )}

          <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 font-semibold">{role === "company" ? "Update the job" : "Actions"}</h2>
            {role === "company" ? (
              ["matched", "en_route", "on_site"].includes(job.status) || (job.status === "disputed" && dispute?.status === "open") ? (
                <CompanyControls jobId={job.id} status={job.status} disputeOpen={dispute?.status === "open"} />
              ) : (
                <p className="text-sm text-slate-500">Nothing to do right now.</p>
              )
            ) : (
              <div className="space-y-5">
                {job.status === "completed" && !payment && booking?.price != null && company && (
                  card?.has_payment_method ? (
                    <PayAndApprove
                      jobId={job.id}
                      price={Number(booking.price)}
                      province={company.province}
                      gstHstNumber={company.gst_hst_number}
                      homeownerMember={homeownerMember}
                      companyPro={companyPro}
                      reservedCents={reserved}
                      cardLabel={card.card_last4 ? `${card.card_brand ?? "card"} ending ${card.card_last4}` : null}
                    />
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-600">Add a payment card to approve and pay for this job.</p>
                      <AddCardButton next={`/jobs/${job.id}`} />
                    </div>
                  )
                )}
                <HomeownerControls jobId={job.id} status={job.status} hasReview={Boolean(review)} hasDispute={Boolean(dispute)} />
              </div>
            )}
          </section>

          {job.season === "winter" && (
            <section className="rounded-3xl bg-sky-50 p-6 ring-1 ring-sky-100">
              <h2 className="font-semibold text-sky-900">🛡️ Slip-and-Fall Shield</h2>
              <p className="mt-2 text-sm leading-relaxed text-sky-900/80">
                Seasonly records the weather, times and photos at every step of this winter job. Useful proof for insurance
                if someone slips on the property.
              </p>
              <Link href={`/jobs/${job.id}/shield`} className="mt-3 inline-block text-sm font-semibold text-sky-700 hover:text-sky-600">
                View the Shield record →
              </Link>
            </section>
          )}

          <section className="rounded-3xl bg-slate-900 p-6 text-white">
            <h2 className="font-semibold">The Seasonly Guarantee</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              Every job needs photo proof before it&apos;s marked complete. If something isn&apos;t right, report it and
              the company will re-do the work or refund you.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
