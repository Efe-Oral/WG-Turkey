export const LOCALES = ["en", "tr"] as const;

export type AppLocale = (typeof LOCALES)[number];

/** Remembers the visitor's choice. URLs stay the same in both languages. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isAppLocale(value: unknown): value is AppLocale {
  return LOCALES.includes(value as AppLocale);
}

/** English unless DEFAULT_LOCALE says otherwise. The smoke tests run in Turkish. */
export function defaultLocale(): AppLocale {
  const configured = process.env.DEFAULT_LOCALE;
  return isAppLocale(configured) ? configured : "en";
}

/** The Intl locale for numbers and dates: day-first dates in both languages. */
export function intlLocale(locale: AppLocale): string {
  return locale === "tr" ? "tr-TR" : "en-GB";
}
