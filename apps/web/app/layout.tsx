import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { LOCALE, strings } from "@/lib/strings";
import "./globals.css";

// Self-hosted: bundled at build time from the `pretendard` npm package. No CDN at runtime.
const pretendard = localFont({
  src: "../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: strings.appName, template: `%s · ${strings.appName}` },
  description: strings.meta.description,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={LOCALE} className={pretendard.variable}>
      <body>{children}</body>
    </html>
  );
}
