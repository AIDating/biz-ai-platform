import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { Suspense } from "react";
import { CookieBanner } from "@/components/legal/cookie-banner";
import { getDictionary, getLocale } from "@/i18n";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
});

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    title: {
      default: dict.meta.title,
      template: "%s · REDLINE",
    },
    description: dict.meta.description,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${outfit.variable} h-full`}>
      <body className="min-h-full bg-white antialiased">
        {children}
        <Suspense fallback={null}>
          <CookieBanner locale={locale} />
        </Suspense>
      </body>
    </html>
  );
}
