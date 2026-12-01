import "@fontsource-variable/manrope";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/dm-serif-display";
import "./globals.css";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { getPublicEnv } from "@/lib/env/public";
import { SITE } from "@/lib/site";

export function generateMetadata(): Metadata {
  const { siteUrl, appEnv } = getPublicEnv();
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${SITE.name}: ${SITE.tagline}`, template: `%s | ${SITE.name}` },
    description: SITE.description,
    openGraph: {
      type: "website",
      siteName: SITE.name,
      title: `${SITE.name}: ${SITE.tagline}`,
      description: SITE.description,
      locale: "en_NG",
    },
    twitter: {
      card: "summary_large_image",
      title: `${SITE.name}: ${SITE.tagline}`,
      description: SITE.description,
    },
    robots:
      appEnv === "production" ? { index: true, follow: true } : { index: false, follow: false },
    alternates: { canonical: "/" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [{ media: "all", color: "#F5F2EB" }],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const siteUrl = getPublicEnv().siteUrl.replace(/\/$/, "");
  const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;

  return (
    <html lang="en" className="h-full" data-theme="light">
      <head>
        {googleVerification ? <meta name="google-site-verification" content={googleVerification} /> : null}
        {bingVerification ? <meta name="msvalidate.01" content={bingVerification} /> : null}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: SITE.name,
                url: siteUrl,
                description: SITE.description,
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: SITE.name,
                url: siteUrl,
                inLanguage: "en-NG",
                potentialAction: {
                  "@type": "SearchAction",
                  target: `${siteUrl}/search?q={search_term_string}`,
                  "query-input": "required name=search_term_string",
                },
              },
            ]).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
