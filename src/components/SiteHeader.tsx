import Link from "next/link";
import HomeLink from "./HomeLink";
import MobileMenu from "./MobileMenu";

// Light top bar for public info pages (About, Contact, Terms, Privacy)
export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <HomeLink className="text-xl font-bold tracking-tight">Seasonly</HomeLink>
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/plans" className="hidden rounded-full px-4 py-2 text-slate-600 hover:text-slate-900 sm:block">
            Pricing
          </Link>
          <Link href="/about" className="hidden rounded-full px-4 py-2 text-slate-600 hover:text-slate-900 sm:block">
            About
          </Link>
          <Link href="/faq" className="hidden rounded-full px-4 py-2 text-slate-600 hover:text-slate-900 sm:block">
            FAQ
          </Link>
          <Link href="/contact" className="hidden rounded-full px-4 py-2 text-slate-600 hover:text-slate-900 sm:block">
            Contact
          </Link>
          <Link href="/login" className="rounded-full px-4 py-2 text-slate-600 hover:text-slate-900">
            Log in
          </Link>
          <Link href="/signup" className="rounded-full bg-sky-600 px-4 py-2 text-white shadow-sm hover:bg-sky-500">
            Sign up
          </Link>
          <MobileMenu
            items={[
              { label: "Home", href: "/" },
              { label: "Pricing", href: "/plans" },
              { label: "About us", href: "/about" },
              { label: "FAQ", href: "/faq" },
              { label: "Contact us", href: "/contact" },
            ]}
          />
        </nav>
      </div>
    </header>
  );
}
