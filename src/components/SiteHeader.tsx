import MarketingHeader from "./marketing/MarketingHeader";

// Public info pages (About, FAQ, Contact) use the same top bar as the homepage
export default function SiteHeader() {
  return <MarketingHeader />;
}
