import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { defaultLocale, isAppLocale, LOCALE_COOKIE, type AppLocale } from "./config";

const MESSAGES = {
  en: () => import("../../messages/en.json"),
  tr: () => import("../../messages/tr.json"),
} satisfies Record<AppLocale, () => Promise<{ default: unknown }>>;

// The language comes from a cookie, so URLs carry no locale prefix.
export default getRequestConfig(async () => {
  const stored = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isAppLocale(stored) ? stored : defaultLocale();

  return {
    locale,
    timeZone: "Europe/Istanbul",
    messages: (await MESSAGES[locale]()).default,
  };
});
