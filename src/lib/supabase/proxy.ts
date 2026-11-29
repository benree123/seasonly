import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_ROUTES = ["/dashboard", "/jobs", "/billing", "/invoices", "/request", "/admin"];
// These need an active monthly plan. Without one, users are sent to /plans.
// (Job pages, billing and invoices stay open so people can finish and pay for jobs already booked.)
const PAYWALLED_ROUTES = ["/dashboard", "/request"];
const AUTH_ROUTES = ["/login", "/signup"];

// Runs before every page request: refreshes the user's login session cookie,
// and does quick redirects (logged-out users away from the dashboard, logged-in users away from login).
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;

  if (!isLoggedIn && PROTECTED_ROUTES.some((route) => path.startsWith(route))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }

  // Admins (ADMIN_EMAILS) skip the paywall so they can look around the app
  const email = typeof data?.claims?.email === "string" ? data.claims.email.toLowerCase() : "";
  const isAdmin = (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((e) => e.trim()).includes(email) && email !== "";

  if (isLoggedIn && !isAdmin && PAYWALLED_ROUTES.some((route) => path.startsWith(route))) {
    // Row Level Security only returns this user's own subscription
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("status, current_period_end")
      .maybeSingle();
    const paid =
      sub &&
      ["active", "trialing"].includes(sub.status) &&
      (!sub.current_period_end || new Date(sub.current_period_end).getTime() > Date.now());
    if (!paid) {
      const url = request.nextUrl.clone();
      url.pathname = "/plans";
      url.search = "?required=1";
      return NextResponse.redirect(url);
    }
  }

  if (isLoggedIn && AUTH_ROUTES.includes(path)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
