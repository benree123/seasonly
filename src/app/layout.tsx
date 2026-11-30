import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import HelpChat from "@/components/HelpChat";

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
    default: "Seasonly · Snow removal & landscaping, one trusted app",
    template: "%s",
  },
  description:
    "Book vetted local snow removal and landscaping crews in Canada. Upfront prices, live tracking, photo proof, and pay only after the job is done.",
  applicationName: "Seasonly",
  keywords: ["snow removal", "snow plowing", "landscaping", "lawn mowing", "Canada", "Toronto", "Ottawa"],
  openGraph: {
    type: "website",
    siteName: "Seasonly",
    title: "Seasonly · Snow removal & landscaping, one trusted app",
    description: "Upfront prices, live tracking, photo proof, and pay only after the job is done.",
    locale: "en_CA",
  },
};

export const viewport: Viewport = { themeColor: "#081a2e" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        {/* Reads the current page, so it renders inside Suspense */}
        <Suspense fallback={null}>
          <HelpChat />
        </Suspense>
      </body>
    </html>
  );
}
