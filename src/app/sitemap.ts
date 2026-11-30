import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// The public pages search engines should list
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/services", "/ai", "/how-it-works", "/for-companies", "/plans", "/about", "/faq", "/contact", "/signup", "/login", "/terms", "/privacy"];
  return pages.map((path) => ({
    url: `${SITE}${path}`,
    changeFrequency: path === "" || path === "/plans" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/plans" ? 0.8 : 0.5,
  }));
}
