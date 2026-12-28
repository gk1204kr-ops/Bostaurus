import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/styles/tokens.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Bostaurus Lab", template: "%s · Bostaurus Lab" },
  description: "Bostaurus Lab internal workspace",
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
