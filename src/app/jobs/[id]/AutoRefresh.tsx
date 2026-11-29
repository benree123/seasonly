"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Keeps the job page up to date while the job is in progress (checks every 15 seconds).
export default function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(timer);
  }, [router, seconds]);
  return null;
}
