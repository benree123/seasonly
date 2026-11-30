import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ContactForm from "./ContactForm";
import { T } from "@/lib/i18n";

export const metadata: Metadata = { title: "Contact us · Seasonly" };

const HELP = [
  {
    icon: "🚨",
    title: "Problem with a job?",
    text: "Open the job and tap \"Report a problem\". It reaches the company right away and is covered by the Seasonly Guarantee.",
    link: { label: "Go to my dashboard", href: "/dashboard" },
  },
  {
    icon: "🏢",
    title: "Run a snow or landscaping company?",
    text: "Create a company account, add your insurance, and start getting matched with customers nearby.",
    link: { label: "Join as a company", href: "/signup?role=company" },
  },
  {
    icon: "💳",
    title: "Billing and plans",
    text: "See your receipts, payment card and monthly plan any time from your account.",
    link: { label: "Plans & pricing", href: "/plans" },
  },
];

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-emerald-50 text-slate-900">
      <SiteHeader />
      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-600"><T>{"Contact us"}</T></p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl"><T>{"We're here to help"}</T></h1>
          <p className="mt-5 text-lg text-slate-600">
            <T>{"Send us a message and a real person on the Seasonly team will reply within 1 business day."}</T>
          </p>
          <div className="mt-10 space-y-4">
            {HELP.map((item) => (
              <div key={item.title} className="flex gap-4 rounded-2xl bg-white/80 p-5 shadow-sm ring-1 ring-slate-100">
                <p className="text-2xl">{item.icon}</p>
                <div>
                  <p className="font-semibold"><T>{item.title}</T></p>
                  <p className="mt-1 text-sm text-slate-600"><T>{item.text}</T></p>
                  <Link href={item.link.href} className="mt-2 inline-block text-sm font-semibold text-sky-600 hover:text-sky-500">
                    <T>{item.link.label}</T> →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <ContactForm />
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
