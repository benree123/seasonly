"use client";

import FaqItem from "@/components/FaqItem";
import { faqGroupsFor } from "@/lib/faq";
import { useLocale } from "@/lib/i18n";

const slug = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]+/g, "-");

// Topic buttons at the top of the FAQ page, in the visitor's language
export function FaqTopicLinks() {
  const { locale } = useLocale();
  return (
    <div className="mt-8 flex flex-wrap justify-center gap-2">
      {faqGroupsFor(locale).map((g) => (
        <a
          key={g.title}
          href={`#${slug(g.title)}`}
          className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:ring-sky-300"
        >
          {g.icon} {g.title}
        </a>
      ))}
    </div>
  );
}

// All questions, grouped by topic, in the visitor's language
export function FaqGroups() {
  const { locale } = useLocale();
  return (
    <>
      {faqGroupsFor(locale).map((group) => (
        <section key={group.title} id={slug(group.title)} className="scroll-mt-24">
          <h2 className="flex items-center gap-3 text-2xl font-bold">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-xl shadow-sm ring-1 ring-slate-100">
              {group.icon}
            </span>
            {group.title}
          </h2>
          <div className="mt-6 space-y-3">
            {group.items.map((item) => (
              <FaqItem key={item.q} q={item.q} a={item.a} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
