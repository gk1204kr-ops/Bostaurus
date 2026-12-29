import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { fetchPublicCms } from "@/lib/cms";
import { getServerCustomerSession } from "@/lib/customer-session";
import { getSiteOrigin } from "@/lib/seo";
import "./globals.css";
import "./home.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  title: {
    default: "Bostaurus Lab | Agricultural Laboratory Testing",
    template: "%s | Bostaurus Lab",
  },
  description:
    "Agricultural laboratory testing with digital booking, sample logistics, tracked workflows and verified reports.",
  keywords: [
    "agricultural laboratory",
    "soil testing",
    "water testing",
    "feed testing",
    "plant tissue testing",
    "Bostaurus Lab",
  ],
  icons: { icon: "/brand/bostaurus-mark.png" },
  openGraph: {
    title: "Bostaurus Lab",
    description: "Agriculture testing. Assured results.",
    type: "website",
    images: ["/images/hero-laboratory.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#123B75",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [cms, session] = await Promise.all([fetchPublicCms(), getServerCustomerSession()]);
  const origin = getSiteOrigin();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: cms.settings.brandName || "Bostaurus Lab",
    url: origin,
    logo: `${origin}/brand/bostaurus-mark.png`,
    telephone: cms.settings.phone,
    email: cms.settings.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: cms.settings.address,
    },
  };
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <SiteHeader
          settings={cms.settings}
          initialAuthenticated={session.authenticated}
        />
        {children}
        <SiteFooter settings={cms.settings} authenticated={session.authenticated} />
      </body>
    </html>
  );
}
