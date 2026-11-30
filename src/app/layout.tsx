import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import HelpChatLoader from "@/components/HelpChatLoader";
import { LocaleProvider } from "@/lib/i18n";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Seasonly · AI-powered snow removal & landscaping",
    template: "%s",
  },
  description:
    "The AI-powered platform for snow removal and landscaping in Canada. AI photo quotes, voice booking, live tracking, AI-checked photo proof, and pay only after the job is done.",
  applicationName: "Seasonly",
  keywords: ["AI", "AI-powered", "SaaS", "snow removal", "snow plowing", "landscaping", "lawn mowing", "Canada", "Toronto", "Ottawa"],
  openGraph: {
    type: "website",
    siteName: "Seasonly",
    title: "Seasonly · AI-powered snow removal & landscaping",
    description: "AI photo quotes, voice booking, live tracking and AI-checked photo proof. Pay only after the job is done.",
    locale: "en_CA",
  },
};

export const viewport: Viewport = { themeColor: "#081a2e" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* French visitors: hide the page for a split second until it has switched to French (max 1.5 s) */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if(/(?:^|;\\s*)lang=fr/.test(document.cookie)){var d=document.documentElement;d.classList.add('lang-pending');setTimeout(function(){d.classList.remove('lang-pending')},1500)}",
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <LocaleProvider>
          {children}
          {/* Reads the current page, so it renders inside Suspense */}
          <Suspense fallback={null}>
            <HelpChatLoader />
          </Suspense>
        </LocaleProvider>
      </body>
    </html>
  );
}
