import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import LocalTime from "@/components/LocalTime";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { isLive, type SubscriptionRow } from "@/lib/subscriptions";
import { BRAND, PLAN_INFO, PLAN_PRICES } from "@/lib/plans";
import { money } from "@/lib/fees";
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/jobStatus";
import { decideDispute, markMessage, reviewCompany, runSweepNow } from "./actions";
import InspectionCard from "@/components/InspectionCard";
import type { Inspection } from "@/lib/inspection";

export const metadata: Metadata = { title: "Admin · Seasonly" };

type Params = Promise<{ tab?: string; done?: string }>;

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "verify", label: "Verification" },
  { key: "disputes", label: "Disputes" },
  { key: "subscriptions", label: "Subscriptions" },
  { key: "jobs", label: "Jobs" },
  { key: "messages", label: "Messages" },
  { key: "log", label: "Audit log" },
];

const card = "rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100";
const input = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none";

export default function AdminPage({ searchParams }: { searchParams: Params }) {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <AppHeader />
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-slate-200" />}>
          <AdminContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function AdminContent({ searchParams }: { searchParams: Params }) {
  await requireAdmin();
  const { tab = "overview", done } = await searchParams;
  const db = createAdminClient();

  // Small lookups used by several tabs
  const [{ data: usersPage }, { data: profiles }] = await Promise.all([
    db.auth.admin.listUsers({ perPage: 1000 }),
    db.from("profiles").select("id, full_name, role"),
  ]);
  const emailOf = new Map((usersPage?.users ?? []).map((u) => [u.id, u.email ?? ""]));
  const nameOf = new Map((profiles ?? []).map((p) => [p.id as string, (p.full_name as string) || "—"]));
  const [{ count: pendingCount }, { count: disputeCount }, { count: messageCount }] = await Promise.all([
    db.from("companies").select("id", { count: "exact", head: true }).eq("verification_status", "pending"),
    db.from("disputes").select("id", { count: "exact", head: true }).eq("status", "open"),
    db.from("contact_messages").select("id", { count: "exact", head: true }).eq("handled", false),
  ]);
  const badges: Record<string, number> = {
    verify: pendingCount ?? 0,
    disputes: disputeCount ?? 0,
    messages: messageCount ?? 0,
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-sky-600">Seasonly admin</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Control room</h1>
        </div>
      </div>

      <nav className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin?tab=${t.key}`}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              tab === t.key ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
            }`}
          >
            {t.label}
            {badges[t.key] ? <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">{badges[t.key]}</span> : null}
          </Link>
        ))}
      </nav>

      {done && <p className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-800">{done}</p>}

      <div className="mt-6">
        {tab === "verify" ? (
          <VerifyTab emailOf={emailOf} />
        ) : tab === "disputes" ? (
          <DisputesTab nameOf={nameOf} />
        ) : tab === "subscriptions" ? (
          <SubscriptionsTab emailOf={emailOf} nameOf={nameOf} />
        ) : tab === "jobs" ? (
          <JobsTab nameOf={nameOf} />
        ) : tab === "messages" ? (
          <MessagesTab />
        ) : tab === "log" ? (
          <LogTab />
        ) : (
          <OverviewTab profiles={(profiles ?? []) as { role: string }[]} />
        )}
      </div>
    </>
  );
}

/* ---------------- Overview ---------------- */

async function OverviewTab({ profiles }: { profiles: { role: string }[] }) {
  const db = createAdminClient();
  const [{ data: subs }, { data: jobs }, { data: payments }, { data: sweep }, { count: autopilotHomes }] = await Promise.all([
    db.from("subscriptions").select("*"),
    db.from("job_requests").select("status, auto_trigger"),
    db.from("payments").select("total_cents, platform_fee_cents, tip_cents, refunded_cents, member_credit_cents"),
    db.from("app_state").select("updated_at").eq("key", "weather_sweep").maybeSingle(),
    db.from("autopilot_rules").select("id", { count: "exact", head: true }).eq("active", true),
  ]);

  const live = ((subs ?? []) as SubscriptionRow[]).filter((s) => isLive(s));
  const mrr = live.reduce((sum, s) => sum + PLAN_PRICES[s.plan], 0);
  const pay = (payments ?? []).reduce(
    (t, p) => ({
      gmv: t.gmv + p.total_cents,
      fees: t.fees + p.platform_fee_cents,
      tips: t.tips + p.tip_cents,
      refunds: t.refunds + p.refunded_cents,
      credits: t.credits + (p.member_credit_cents ?? 0),
    }),
    { gmv: 0, fees: 0, tips: 0, refunds: 0, credits: 0 }
  );
  const jobCount = (status: string) => (jobs ?? []).filter((j) => j.status === status).length;

  const stats = [
    { label: "Homeowners", value: String(profiles.filter((p) => p.role === "homeowner").length) },
    { label: "Companies", value: String(profiles.filter((p) => p.role === "company").length) },
    { label: "Paying subscribers", value: String(live.length) },
    { label: "Monthly recurring revenue", value: money(mrr), highlight: true },
    { label: "Customer payments (GMV)", value: money(pay.gmv) },
    { label: "Seasonly job fees", value: money(pay.fees) },
    { label: "Tips to crews", value: money(pay.tips) },
    { label: "Refunded", value: money(pay.refunds) },
  ];

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-2xl p-5 shadow-sm ring-1 ${s.highlight ? "bg-sky-600 text-white ring-sky-600" : "bg-white ring-slate-100"}`}>
            <dt className={`text-sm ${s.highlight ? "text-white/80" : "text-slate-500"}`}>{s.label}</dt>
            <dd className="mt-1 text-2xl font-bold">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-semibold">Jobs</h2>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center text-sm">
            {["open", "matched", "en_route", "on_site", "completed", "confirmed", "disputed", "cancelled"].map((status) => (
              <div key={status} className="rounded-xl bg-slate-50 p-3">
                <dd className="text-xl font-bold">{jobCount(status)}</dd>
                <dt className="text-slate-500">{STATUS_LABELS[status] ?? status}</dt>
              </div>
            ))}
            <div className="rounded-xl bg-sky-50 p-3">
              <dd className="text-xl font-bold text-sky-800">{(jobs ?? []).filter((j) => j.auto_trigger).length}</dd>
              <dt className="text-sky-700">By Autopilot</dt>
            </div>
          </dl>
        </section>

        <section className={card}>
          <h2 className="font-semibold">Plans</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {(["company", "homeowner"] as const).flatMap((audience) =>
              (["summer", "winter", "both"] as const).map((plan) => {
                const n = live.filter((s) => s.audience === audience && s.plan === plan).length;
                return (
                  <li key={`${audience}-${plan}`} className="flex justify-between">
                    <span className="text-slate-600">
                      {BRAND[audience]} · {PLAN_INFO[plan].name}
                    </span>
                    <span className="font-semibold">
                      {n} · {money(n * PLAN_PRICES[plan])}/mo
                    </span>
                  </li>
                );
              })
            )}
          </ul>
          <p className="mt-4 text-xs text-slate-500">Seasonly Plus savings paid by Seasonly so far: {money(pay.credits)}</p>
        </section>
      </div>

      <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
        <div>
          <h2 className="font-semibold">Storm Autopilot</h2>
          <p className="text-sm text-slate-500">
            {autopilotHomes ?? 0} homes on Autopilot · last forecast check{" "}
            {sweep?.updated_at ? <LocalTime iso={sweep.updated_at} withDate /> : "never"}
          </p>
        </div>
        <form action={runSweepNow}>
          <button className="rounded-full bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500">Check all forecasts now</button>
        </form>
      </section>
    </div>
  );
}

/* ---------------- Verification ---------------- */

async function VerifyTab({ emailOf }: { emailOf: Map<string, string> }) {
  const db = createAdminClient();
  const { data: companies } = await db
    .from("companies")
    .select("id, owner_id, name, city, province, phone, license_number, insurance_doc_path, insured, verification_status, verification_note, verified_at, created_at")
    .order("created_at", { ascending: false });
  const list = companies ?? [];
  const pending = list.filter((c) => c.verification_status === "pending");
  const others = list.filter((c) => c.verification_status !== "pending");

  // Private documents: short-lived links that only work for 10 minutes
  const docLinks = new Map<string, string>();
  await Promise.all(
    pending.map(async (c) => {
      if (!c.insurance_doc_path) return;
      const { data } = await db.storage.from("company-docs").createSignedUrl(c.insurance_doc_path, 600);
      if (data?.signedUrl) docLinks.set(c.id, data.signedUrl);
    })
  );

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">Waiting for review ({pending.length})</h2>
      {pending.length === 0 && <p className={`${card} text-center text-slate-500`}>No companies waiting. 🎉</p>}
      {pending.map((c) => (
        <section key={c.id} className={card}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold">{c.name}</h3>
              <p className="text-sm text-slate-500">
                {c.city}, {c.province} · {c.phone ?? "no phone"} · {emailOf.get(c.owner_id) ?? "—"}
              </p>
              <p className="mt-2 text-sm">
                Licence / registration: <span className="font-semibold">{c.license_number ?? "—"}</span> · Says insured:{" "}
                <span className="font-semibold">{c.insured ? "Yes" : "No"}</span>
              </p>
            </div>
            {docLinks.get(c.id) ? (
              <a href={docLinks.get(c.id)} target="_blank" rel="noreferrer" className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white">
                Open insurance document ↗
              </a>
            ) : (
              <span className="text-sm text-red-600">No document uploaded</span>
            )}
          </div>
          <form action={reviewCompany} className="mt-5 grid gap-3 md:grid-cols-[1fr_auto_auto]">
            <input type="hidden" name="company_id" value={c.id} />
            <input name="note" placeholder="Reason (required to reject), e.g. policy expired" className={input} />
            <button name="decision" value="approve" className="rounded-xl bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-500">
              ✓ Approve
            </button>
            <button name="decision" value="reject" className="rounded-xl bg-red-50 px-5 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100">
              Reject
            </button>
          </form>
          <p className="mt-2 text-xs text-slate-400">
            Check: business name matches, policy is current, general liability coverage (ideally $2M+), licence number is valid.
          </p>
        </section>
      ))}

      <h2 className="pt-4 text-lg font-semibold">All companies</h2>
      <Table
        head={["Company", "City", "Owner", "Status", "Updated"]}
        rows={others.map((c) => [
          c.name,
          `${c.city}, ${c.province}`,
          emailOf.get(c.owner_id) ?? "—",
          <span key="s" className="capitalize">
            {c.verification_status}
            {c.verification_note && <span className="block text-xs text-slate-400">{c.verification_note}</span>}
          </span>,
          c.verified_at ? <LocalTime key="t" iso={c.verified_at} withDate /> : "—",
        ])}
      />
    </div>
  );
}

/* ---------------- Disputes ---------------- */

const REASONS: Record<string, string> = {
  no_show: "Crew didn't show up",
  incomplete: "Work not finished",
  damage: "Property damaged",
  quality: "Poor quality",
  other: "Other",
};

async function DisputesTab({ nameOf }: { nameOf: Map<string, string> }) {
  const db = createAdminClient();
  const { data: disputes } = await db
    .from("disputes")
    .select("id, job_id, reason, resolution, details, status, company_response, admin_note, created_at, resolved_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const list = disputes ?? [];
  const jobIds = list.map((d) => d.job_id);
  const [{ data: jobs }, { data: payments }] = jobIds.length
    ? await Promise.all([
        db
          .from("job_requests")
          .select("id, service, location, homeowner_id, before_photo_url, after_photo_url, job_responses!job_responses_job_id_fkey(price, status, companies(name))")
          .in("id", jobIds),
        db.from("payments").select("job_id, total_cents, tip_cents, refunded_cents, tip_payment_intent_id").in("job_id", jobIds),
      ])
    : [{ data: [] }, { data: [] }];
  const { data: inspections } = jobIds.length
    ? await db.from("job_inspections").select("job_id, result, created_at").in("job_id", jobIds).order("created_at", { ascending: false })
    : { data: [] };
  const inspectionOf = new Map<string, Inspection>();
  for (const row of inspections ?? []) if (!inspectionOf.has(row.job_id)) inspectionOf.set(row.job_id, row.result as Inspection);
  type JobInfo = {
    id: string;
    service: string;
    location: string;
    homeowner_id: string;
    before_photo_url: string | null;
    after_photo_url: string | null;
    job_responses: { price: number; status: string; companies: { name: string } | null }[];
  };
  const jobOf = new Map(((jobs ?? []) as unknown as JobInfo[]).map((j) => [j.id, j]));
  const payOf = new Map((payments ?? []).map((p) => [p.job_id, p]));

  const open = list.filter((d) => d.status === "open");
  const closed = list.filter((d) => d.status !== "open");

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">Open ({open.length})</h2>
      {open.length === 0 && <p className={`${card} text-center text-slate-500`}>No open disputes.</p>}
      {open.map((d) => {
        const job = jobOf.get(d.job_id);
        const booked = job?.job_responses.find((r) => r.status === "accepted");
        const pay = payOf.get(d.job_id);
        const refundable = pay
          ? (pay.total_cents - (pay.tip_payment_intent_id ? pay.tip_cents : 0) - pay.refunded_cents) / 100
          : 0;
        return (
          <section key={d.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-red-600">{REASONS[d.reason] ?? d.reason} · wants a {d.resolution}</p>
                <h3 className="mt-1 text-lg font-bold">{job?.service}</h3>
                <p className="text-sm text-slate-500">
                  {job?.location} · Homeowner: {nameOf.get(job?.homeowner_id ?? "") ?? "—"} · Company: {booked?.companies?.name ?? "—"} ·
                  Opened <LocalTime iso={d.created_at} withDate />
                </p>
              </div>
              <p className="text-right text-sm">
                {pay ? (
                  <>
                    Paid <span className="font-semibold">{money(pay.total_cents)}</span>
                    {pay.refunded_cents > 0 && <span className="block text-slate-400">{money(pay.refunded_cents)} refunded</span>}
                  </>
                ) : (
                  <span className="text-slate-500">Not paid yet</span>
                )}
              </p>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-red-50 p-4 text-sm">
                <p className="font-semibold text-red-800">Homeowner says</p>
                <p className="mt-1 text-red-900/80">{d.details || "No details."}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 text-sm">
                <p className="font-semibold">Company says</p>
                <p className="mt-1 text-slate-600">{d.company_response || "No response yet."}</p>
              </div>
            </div>
            {inspectionOf.get(d.job_id) && (
              <div className="mt-4">
                <InspectionCard inspection={inspectionOf.get(d.job_id)!} />
              </div>
            )}
            {(job?.before_photo_url || job?.after_photo_url) && (
              <div className="mt-4 flex gap-3">
                {[job.before_photo_url, job.after_photo_url].map((url, i) =>
                  url ? (
                    <a key={url} href={url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-sky-600 hover:text-sky-500">
                      {i === 0 ? "Before photo ↗" : "After photo ↗"}
                    </a>
                  ) : null
                )}
              </div>
            )}
            <form action={decideDispute} className="mt-5 space-y-3">
              <input type="hidden" name="dispute_id" value={d.id} />
              <textarea name="note" required rows={2} placeholder="Your decision and why (both sides will see this)" className={input} />
              <div className="flex flex-wrap items-center gap-2">
                <button name="decision" value="redo" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
                  Order a re-do
                </button>
                {pay && refundable > 0 && (
                  <>
                    <input
                      name="refund"
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={refundable}
                      defaultValue={refundable.toFixed(2)}
                      className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      aria-label="Refund amount"
                    />
                    <button name="decision" value="refund" className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">
                      Refund homeowner
                    </button>
                  </>
                )}
                <button name="decision" value="close" className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
                  Close: side with company
                </button>
              </div>
            </form>
          </section>
        );
      })}

      <h2 className="pt-4 text-lg font-semibold">Closed</h2>
      <Table
        head={["Opened", "Job", "Reason", "Outcome", "Decision"]}
        rows={closed.map((d) => [
          <LocalTime key="t" iso={d.created_at} withDate />,
          jobOf.get(d.job_id)?.service ?? "—",
          REASONS[d.reason] ?? d.reason,
          d.status.replace("_", " "),
          d.admin_note ?? d.company_response ?? "—",
        ])}
      />
    </div>
  );
}

/* ---------------- Subscriptions ---------------- */

async function SubscriptionsTab({ emailOf, nameOf }: { emailOf: Map<string, string>; nameOf: Map<string, string> }) {
  const { data } = await createAdminClient().from("subscriptions").select("*").order("updated_at", { ascending: false });
  const subs = (data ?? []) as SubscriptionRow[];
  return (
    <Table
      head={["Customer", "Type", "Plan", "Status", "Renews / ends"]}
      rows={subs.map((s) => [
        <span key="n">
          {nameOf.get(s.user_id) ?? "—"}
          <span className="block text-xs text-slate-400">{emailOf.get(s.user_id)}</span>
        </span>,
        BRAND[s.audience],
        `${PLAN_INFO[s.plan].name} · ${money(PLAN_PRICES[s.plan])}`,
        <span key="s" className={isLive(s) ? "font-semibold text-green-700" : "text-slate-500"}>
          {s.status}
          {s.cancel_at_period_end ? " (cancelling)" : ""}
        </span>,
        s.current_period_end ? <LocalTime key="d" iso={s.current_period_end} withDate /> : "—",
      ])}
      empty="No subscriptions yet."
    />
  );
}

/* ---------------- Jobs ---------------- */

async function JobsTab({ nameOf }: { nameOf: Map<string, string> }) {
  const { data } = await createAdminClient()
    .from("job_requests")
    .select("id, service, location, status, homeowner_id, auto_trigger, estimate_low, estimate_high, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <Table
      head={["Requested", "Service", "Where", "Homeowner", "Estimate", "Status"]}
      rows={(data ?? []).map((j) => [
        <LocalTime key="t" iso={j.created_at} withDate />,
        <span key="s">
          {j.service}
          {j.auto_trigger && <span className="ml-1 text-xs font-semibold text-sky-700">{j.auto_trigger === "autopilot" ? "⚡ Autopilot" : "🧊 Freeze-thaw"}</span>}
        </span>,
        j.location,
        nameOf.get(j.homeowner_id) ?? "Guest",
        j.estimate_low != null ? `$${Math.round(j.estimate_low)}–$${Math.round(j.estimate_high)}` : "—",
        <span key="st" className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${STATUS_STYLES[j.status] ?? ""}`}>
          {STATUS_LABELS[j.status] ?? j.status}
        </span>,
      ])}
      empty="No jobs yet."
    />
  );
}

/* ---------------- Contact messages ---------------- */

async function MessagesTab() {
  const { data } = await createAdminClient()
    .from("contact_messages")
    .select("*")
    .order("handled", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(100);
  const messages = data ?? [];
  if (messages.length === 0) return <p className={`${card} text-center text-slate-500`}>No messages yet.</p>;
  return (
    <div className="space-y-4">
      {messages.map((m) => (
        <section key={m.id} className={`${card} ${m.handled ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">{m.topic}</p>
              <p className="mt-1 font-semibold">
                {m.name}{" "}
                <a href={`mailto:${m.email}`} className="font-normal text-sky-600 hover:text-sky-500">
                  {m.email}
                </a>
              </p>
              <p className="text-xs text-slate-400">
                <LocalTime iso={m.created_at} withDate />
                {m.user_id ? " · has an account" : " · visitor"}
              </p>
            </div>
            <form action={markMessage}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="handled" value={m.handled ? "false" : "true"} />
              <button className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
                {m.handled ? "Mark as new" : "✓ Mark handled"}
              </button>
            </form>
          </div>
          <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{m.message}</p>
        </section>
      ))}
    </div>
  );
}

/* ---------------- Audit log ---------------- */

async function LogTab() {
  const { data } = await createAdminClient().from("admin_actions").select("*").order("created_at", { ascending: false }).limit(100);
  return (
    <Table
      head={["When", "Admin", "Action", "Target", "Note"]}
      rows={(data ?? []).map((a) => [
        <LocalTime key="t" iso={a.created_at} withDate />,
        a.admin_email,
        a.action.replaceAll("_", " "),
        `${a.target_type} ${String(a.target_id).slice(0, 8)}`,
        a.note ?? "—",
      ])}
      empty="No admin actions yet."
    />
  );
}

function Table({ head, rows, empty = "Nothing here yet." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  if (rows.length === 0) return <p className={`${card} text-center text-slate-500`}>{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-3xl bg-white shadow-sm ring-1 ring-slate-100">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-5 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, i) => (
            <tr key={i} className="align-top hover:bg-slate-50">
              {row.map((cell, j) => (
                <td key={j} className="px-5 py-3">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
