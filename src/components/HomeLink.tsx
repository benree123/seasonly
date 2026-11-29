"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Logo link to the homepage. On the homepage itself (e.g. after clicking "Cities", which adds #cities),
// a normal link does nothing, so we clear the #section and jump back to the top.
export default function HomeLink({ className, children }: { className?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <Link
      href="/"
      className={className}
      onClick={(event) => {
        if (pathname !== "/") return;
        event.preventDefault();
        window.history.pushState(null, "", "/");
        window.scrollTo(0, 0);
      }}
    >
      {children}
    </Link>
  );
}
