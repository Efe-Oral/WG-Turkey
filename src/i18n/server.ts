import "server-only";
import { getLocale } from "next-intl/server";
import type { AppLocale } from "./config";

/** The active language, typed, for async server components and metadata. */
export async function getAppLocale(): Promise<AppLocale> {
  return (await getLocale()) as AppLocale;
}
