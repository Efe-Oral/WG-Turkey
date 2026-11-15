"use server";

import { cookies } from "next/headers";
import { isAppLocale, LOCALE_COOKIE } from "./config";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Setting the cookie makes Next.js re-render the current page in the new language. */
export async function setLocale(locale: string): Promise<void> {
  if (!isAppLocale(locale)) return;

  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
    sameSite: "lax",
  });
}
