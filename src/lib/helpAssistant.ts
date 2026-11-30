import { chat, FAST_MODEL, parseJson, TEXT_MODEL } from "@/lib/ai";
import type { CurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FAQ_GROUPS } from "@/lib/faq";
import { STATUS_LABELS } from "@/lib/jobStatus";
import { getSubscription, isLive } from "@/lib/subscriptions";
import { BRAND, PLAN_INFO } from "@/lib/plans";
import { money } from "@/lib/fees";

// AI help assistant: answers questions from Seasonly's FAQ and, for logged-in users, their own jobs and plan.

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type HelpLink = { label: string; href: string };
export type HelpReply = { reply: string; links: HelpLink[]; handoff: boolean };

// Pages the assistant may link to (anything else is dropped)
const PAGES: HelpLink[] = [
  { label: "Book a service", href: "/request" },
  { label: "My dashboard", href: "/dashboard" },
  { label: "Plans & pricing", href: "/plans" },
  { label: "Billing & receipts", href: "/billing" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact us", href: "/contact" },
  { label: "Sign up", href: "/signup" },
  { label: "Join as a company", href: "/signup?role=company" },
  { label: "Log in", href: "/login" },
  { label: "Company profile", href: "/dashboard/company" },
  { label: "Payouts", href: "/dashboard/payouts" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
];

const FAQ_TEXT = FAQ_GROUPS.flatMap((g) => g.items.map((i) => `Q: ${i.q}\nA: ${i.a}`)).join("\n\n");

// What the assistant knows about this user (only their own data, read with their own permissions)
async function userContext(user: CurrentUser | null): Promise<{ text: string; jobLinks: HelpLink[] }> {
  if (!user) {
    return {
      text: "The visitor is NOT logged in, so you cannot see any jobs, payments or plans. If they ask about their own jobs, crew, payments or account, ask them to log in first (link /login). Otherwise answer from the FAQ and suggest signing up when relevant.",
      jobLinks: [],
    };
  }

  const supabase = await createClient();
  const sub = await getSubscription(user.id);
  const plan = isLive(sub)
    ? `${BRAND[sub!.audience]} ${PLAN_INFO[sub!.plan].name} plan, ${sub!.cancel_at_period_end ? "cancelling, ends" : "renews"} ${
        sub!.current_period_end ? new Date(sub!.current_period_end).toDateString() : "monthly"
      }`
    : "no active plan (needs one to book or receive jobs)";

  type JobRow = {
    id: string;
    service: string;
    location: string;
    status: string;
    created_at: string;
    eta_minutes: number | null;
    en_route_at: string | null;
  };
  let jobs: JobRow[] = [];
  if (user.role === "homeowner") {
    const { data } = await supabase
      .from("job_requests")
      .select("id, service, location, status, created_at, eta_minutes, en_route_at")
      .order("created_at", { ascending: false })
      .limit(5);
    jobs = (data ?? []) as JobRow[];
  } else {
    const { data } = await supabase
      .from("job_responses")
      .select("job_requests(id, service, location, status, created_at, eta_minutes, en_route_at)")
      .eq("status", "accepted")
      .order("created_at", { ascending: false })
      .limit(5);
    jobs = (data ?? []).map((r) => r.job_requests as unknown as JobRow).filter(Boolean);
  }

  const ids = jobs.map((j) => j.id);
  const [{ data: payments }, { data: holds }] = ids.length
    ? await Promise.all([
        supabase.from("payments").select("job_id, total_cents, status").in("job_id", ids),
        supabase.from("job_payment_holds").select("job_id, amount_cents, status").in("job_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  const lines = jobs.map((j, i) => {
    const pay = payments?.find((p) => p.job_id === j.id);
    const hold = holds?.find((h) => h.job_id === j.id);
    const money_ = pay
      ? `paid ${money(pay.total_cents)} (${pay.status})`
      : hold?.status === "authorized"
        ? `${money(hold.amount_cents)} reserved on card, not charged yet`
        : "not paid yet";
    const eta =
      j.status === "en_route" && j.eta_minutes && j.en_route_at
        ? `, crew left at ${new Date(j.en_route_at).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })} with ETA ${j.eta_minutes} min`
        : "";
    return `Job ${i + 1}: ${j.service} in ${j.location}, requested ${new Date(j.created_at).toDateString()}, status "${STATUS_LABELS[j.status] ?? j.status}"${eta}, payment: ${money_}. Link: /jobs/${j.id}`;
  });

  return {
    text: `Logged in as a ${user.role} named ${user.fullName.split(" ")[0] || "there"}. Plan: ${plan}.
${user.role === "homeowner" ? "Their most recent jobs" : "Their most recent booked jobs"}:
${lines.length ? lines.join("\n") : "No jobs yet."}`,
    jobLinks: jobs.map((j) => ({ label: `Open: ${j.service}`, href: `/jobs/${j.id}` })),
  };
}

export async function answerHelp(user: CurrentUser | null, history: ChatTurn[], page: string, lang: "en" | "fr" = "en"): Promise<HelpReply> {
  const { text: context, jobLinks } = await userContext(user);
  const allowed = [...PAGES, ...jobLinks];

  const system = `You are Seasonly's friendly help assistant (Seasonly is a Canadian snow removal and landscaping marketplace).
Answer ONLY using the FAQ and the account information below. If you don't know, or the user needs a human (refunds outside the app, account deletion, legal issues, complaints about a person, safety emergencies), say so and offer to connect them with the team.
Never invent prices, dates, job details or policies. Never ask for passwords or card numbers. For emergencies (injury, fire, gas leak) tell them to call 911.

FAQ:
${FAQ_TEXT}

ACCOUNT:
${context}

The user is currently on the page: ${page.slice(0, 80)}
${lang === "fr" ? "Write the reply in natural Canadian French (Québec), using \"vous\". Keep link labels exactly as given (in English); the app translates them." : "Write the reply in English."}

Reply with ONLY a JSON object:
{
  "reply": "your answer in 1-4 short sentences, plain text, friendly and specific",
  "links": [up to 2 objects {"label","href"} chosen ONLY from this list: ${JSON.stringify(allowed)}],
  "handoff": true if they should talk to a person
}`;

  const messages = [{ role: "system" as const, content: system }, ...history.slice(-10)];
  const ask = async (model: string) =>
    parseJson<{ reply?: string; links?: HelpLink[]; handoff?: boolean }>(
      await chat({ model, messages, maxTokens: 500, temperature: 0.3 })
    );
  const raw = (await ask(TEXT_MODEL).catch(() => null)) ?? (await ask(FAST_MODEL));

  const reply = String(raw?.reply ?? "").replace(/\s+/g, " ").trim().slice(0, 700);
  const links = (Array.isArray(raw?.links) ? raw!.links : [])
    .map((l) => allowed.find((a) => a.href === l?.href))
    .filter((l): l is HelpLink => Boolean(l))
    .slice(0, 2);
  return {
    reply:
      reply ||
      (lang === "fr" ? "Désolé, je n'ai pas compris. Voulez-vous contacter notre équipe?" : "Sorry, I couldn't work that out. Would you like to contact our team?"),
    links,
    handoff: Boolean(raw?.handoff),
  };
}
