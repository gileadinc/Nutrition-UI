import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { VisitTracker } from "@/components/Analytics";
import { ToastViewport } from "@/components/Toast/ToastViewport";
import { SessionKeepAlive } from "@/lib/auth";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/constants";
// Design-system tokens (--navy-*, --teal-*, ...) consumed by CSS Modules via var().
// Imported here, not via @import in globals.css: Tailwind's postcss import resolver
// resolves relative paths from the project root under Turbopack and fails.
import "@/styles/tokens.css";
import "@/styles/gate.css";
import "@/styles/logart.css";
import "@/styles/discover.css";
import "@/styles/tour.css";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  icons: {
    icon: [
      { url: "/brand/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/brand/favicon-16.png", type: "image/png", sizes: "16x16" },
      { url: "/brand/favicon-48.png", type: "image/png", sizes: "48x48" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: "/",
    images: [{ url: "/img/brand/ft-logo-swoosh-1600.webp", width: 1600, height: 1600, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: ["/img/brand/ft-logo-swoosh-1600.webp"],
  },
};

export const viewport: Viewport = { themeColor: "#FBFBFB" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {/* useSearchParams() in client screens needs a Suspense boundary above it. */}
        <Suspense fallback={null}>{children}</Suspense>
        <ToastViewport />
        <VisitTracker />
        <SessionKeepAlive />
      </body>
    </html>
  );
}
