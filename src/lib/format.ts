import { intlLocale, type AppLocale } from "@/i18n/config";

const TIME_ZONE = "Europe/Istanbul";

type Unit = "minute" | "hour" | "day" | "month" | "year";

const WORDS = {
  tr: {
    perMonth: "ay",
    justNow: "az önce",
    yesterday: "dün",
    ago: (text: string) => `${text} önce`,
    unit: (count: number, unit: Unit) =>
      `${count} ${{ minute: "dakika", hour: "saat", day: "gün", month: "ay", year: "yıl" }[unit]}`,
  },
  en: {
    perMonth: "month",
    justNow: "just now",
    yesterday: "yesterday",
    ago: (text: string) => `${text} ago`,
    unit: (count: number, unit: Unit) => `${count} ${unit}${count === 1 ? "" : "s"}`,
  },
} satisfies Record<AppLocale, unknown>;

function numberFormat(locale: AppLocale) {
  return new Intl.NumberFormat(intlLocale(locale));
}

/** "12.500 TL", "12,500 TL" */
export function formatCurrency(amount: number, locale: AppLocale): string {
  return `${numberFormat(locale).format(amount)} TL`;
}

/** "12.500 TL / ay", "12,500 TL / month" */
export function formatMonthlyPrice(amount: number, locale: AppLocale): string {
  return `${formatCurrency(amount, locale)} / ${WORDS[locale].perMonth}`;
}

/** "15 m²" */
export function formatArea(squareMeters: number, locale: AppLocale): string {
  return `${numberFormat(locale).format(squareMeters)} m²`;
}

/** "2,4 km", "2.4 km": one decimal under 10 km, whole numbers above. */
export function formatKm(km: number, locale: AppLocale): string {
  return `${new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: km < 10 ? 1 : 0,
  }).format(km)} km`;
}

/** "01.12.2026", "01/12/2026" */
export function formatDate(date: Date | string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date(date));
}

/** "01.12.2026 14:30" */
export function formatDateTime(date: Date | string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  })
    .format(new Date(date))
    .replace(",", "");
}

/** "Haziran 2026", "June 2026" */
export function formatMonthYear(date: Date | string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date(date));
}

/** The largest whole unit since the date, or null under a minute. */
function elapsed(date: Date | string, now: Date): [number, Unit] | null {
  const minutes = Math.floor((now.getTime() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return null;
  if (minutes < 60) return [minutes, "minute"];

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return [hours, "hour"];

  const days = Math.floor(hours / 24);
  if (days < 30) return [days, "day"];

  const months = Math.floor(days / 30);
  if (months < 12) return [months, "month"];

  return [Math.floor(months / 12), "year"];
}

/** "3 saat önce", "dün"; "3 hours ago", "yesterday". */
export function formatRelativeTime(
  date: Date | string,
  locale: AppLocale,
  now: Date = new Date(),
): string {
  const words = WORDS[locale];
  const span = elapsed(date, now);
  if (!span) return words.justNow;

  const [count, unit] = span;
  if (unit === "day" && count === 1) return words.yesterday;
  return words.ago(words.unit(count, unit));
}

/** "3 saat", "3 hours": used in "Online: 3 hours". */
export function formatDuration(
  date: Date | string,
  locale: AppLocale,
  now: Date = new Date(),
): string {
  const span = elapsed(date, now);
  return WORDS[locale].unit(span?.[0] ?? 1, span?.[1] ?? "minute");
}

/** "45 dakika", "3 hours", "2 days". */
export function formatResponseTime(minutes: number, locale: AppLocale): string {
  const unit = WORDS[locale].unit;
  if (minutes < 60) return unit(Math.max(1, Math.round(minutes)), "minute");
  if (minutes < 1440) return unit(Math.round(minutes / 60), "hour");
  return unit(Math.round(minutes / 1440), "day");
}

/** Uppercases with the language's rules, so Turkish "kira" becomes "KİRA", not "KIRA". */
export function toLocaleUpperCase(text: string, locale: AppLocale): string {
  return text.toLocaleUpperCase(intlLocale(locale));
}
