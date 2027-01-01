"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function setLocale(locale: "ro" | "en") {
  const jar = await cookies();
  jar.set("locale", locale === "en" ? "en" : "ro", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

/** Preview pages honor `?lang=`. Update the cookie and the query so the switch sticks. */
export async function setPreviewLocale(publicKey: string, locale: "ro" | "en") {
  if (!/^pk_[A-Za-z0-9_-]{6,70}$/.test(publicKey)) return;
  const next = locale === "en" ? "en" : "ro";
  await setLocale(next);
  redirect(`/preview/${encodeURIComponent(publicKey)}?lang=${next}`);
}
