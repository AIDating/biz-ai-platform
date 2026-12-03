import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { ro } from "@/i18n/ro";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: {
    default: ro.meta.title,
    template: "%s · REDLINE",
  },
  description: ro.meta.description,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro" className={`${outfit.variable} h-full`}>
      <body className="min-h-full bg-white antialiased">{children}</body>
    </html>
  );
}
