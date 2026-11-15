"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { LOCALES, type AppLocale } from "@/i18n/config";
import { useAppLocale } from "@/i18n/locale";

// Each language is named in itself, so a visitor can always find their own.
const NAMES: Record<AppLocale, string> = { en: "English", tr: "Türkçe" };

export function LanguageToggle() {
  const t = useTranslations("header");
  const current = useAppLocale();
  const [pending, startTransition] = useTransition();

  return (
    <div
      role="group"
      aria-label={t("language")}
      className="inline-flex shrink-0 rounded-pill border border-black/20 p-0.5 text-meta"
    >
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() => {
            if (locale !== current) startTransition(() => setLocale(locale));
          }}
          className={clsx(
            "min-w-9 cursor-pointer rounded-pill px-2 py-1 font-semibold uppercase",
            locale === current ? "bg-cyan text-black" : "text-black/60 hover:text-black",
            pending && "cursor-wait",
          )}
        >
          {locale}
          {/* Spoken as "EN English", so the name still contains the visible text. */}
          <span className="sr-only"> {NAMES[locale]}</span>
        </button>
      ))}
    </div>
  );
}
