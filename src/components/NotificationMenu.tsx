"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { markNotificationsRead } from "@/app/jobs/actions";
import LocalTime from "./LocalTime";

type Item = { id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };

export default function NotificationMenu({ items, unread }: { items: Item[]; unread: number }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (panel.current && !panel.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) void markNotificationsRead();
  }

  return (
    <div className="relative" ref={panel}>
      <button
        onClick={toggle}
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8Z" />
          <path strokeLinecap="round" d="M10.3 20a1.9 1.9 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
          <p className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">Notifications</p>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">You&apos;re all caught up.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {items.map((item) => (
                <li key={item.id} className={!item.read_at ? "bg-sky-50/60" : ""}>
                  <Link
                    href={item.link ?? "/dashboard"}
                    onClick={() => setOpen(false)}
                    className="block px-4 py-3 hover:bg-slate-50"
                  >
                    <p className="text-sm font-semibold">{item.title}</p>
                    {item.body && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{item.body}</p>}
                    <p className="mt-1 text-xs text-slate-400">
                      <LocalTime iso={item.created_at} withDate />
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
