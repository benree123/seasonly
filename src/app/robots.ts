import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Tells search engines what to index: public pages yes, private app pages no
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/request", "/jobs", "/billing", "/invoices", "/admin", "/api", "/dev"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
