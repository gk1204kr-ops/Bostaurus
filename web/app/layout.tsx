import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { fetchPublicCms } from "@/lib/cms";
import "./globals.css";
import "./home.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3001"),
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
  const cms = await fetchPublicCms();
  return (
    <html lang="en">
      <body>
        <SiteHeader settings={cms.settings} />
        {children}
        <SiteFooter settings={cms.settings} />
      </body>
    </html>
  );
}
