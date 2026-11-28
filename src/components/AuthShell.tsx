import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { SEASON_IMAGES } from "@/lib/constants";

// Shared split-screen layout for the login and sign-up pages
export default function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-white text-slate-900 lg:grid-cols-2">
      {/* Photo side (desktop only) */}
      <div className="relative isolate hidden overflow-hidden lg:block">
        <Image src={SEASON_IMAGES.winter} alt="" fill priority sizes="50vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/20" />
        <div className="flex h-full flex-col justify-between p-12">
          <Link href="/" className="text-2xl font-bold tracking-tight text-white">
            Seasonly
          </Link>
          <div>
            <p className="max-w-md text-3xl font-bold leading-tight text-white">
              Snow removal in winter. Yard work in summer. One place to get it done.
            </p>
            <p className="mt-4 max-w-md text-white/70">
              Homeowners describe the job, local companies respond. Simple, fast and fair.
            </p>
          </div>
        </div>
      </div>

      {/* Form side */}
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="text-2xl font-bold tracking-tight lg:hidden">
          Seasonly
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-slate-600">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </main>
  );
}
