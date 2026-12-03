import type { Metadata } from "next";
import { Suspense } from "react";
import { HomepageV1 } from "@/components/homepage-v1/homepage-v1";
import { getCurrentUser } from "@/lib/auth";
import { getDictionary, getLocale } from "@/i18n";
import "./homepage-v1.css";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    title: { absolute: dict.meta.title },
    description: dict.meta.description,
  };
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const [dict, locale, user] = await Promise.all([getDictionary(), getLocale(), getCurrentUser()]);
  return <HomepageV1 dict={dict} locale={locale} loggedIn={Boolean(user)} />;
}
