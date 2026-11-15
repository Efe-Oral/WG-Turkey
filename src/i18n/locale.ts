import { useLocale } from "next-intl";
import type { AppLocale } from "./config";

/** The active language, typed. Works in client and non-async server components. */
export function useAppLocale(): AppLocale {
  return useLocale() as AppLocale;
}
