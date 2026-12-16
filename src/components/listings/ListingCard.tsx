import clsx from "clsx";
import { BadgeCheck, GraduationCap, ImageOff, Luggage } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import {
  formatArea,
  formatDate,
  formatKm,
  formatMonthlyPrice,
  formatRelativeTime,
} from "@/lib/format";
import { listingPath, photoUrl } from "@/lib/listings/detail";
import type { ListingSummary } from "@/lib/listings/types";
import { isPhoneVerificationEnabled } from "@/lib/features";
import { buildCardIcons } from "./card-icons";
import { FavoriteButton } from "./FavoriteButton";
import type { AppLocale } from "@/i18n/config";
import { useAppLocale } from "@/i18n/locale";

const MAX_DOTS = 5;

type ListingCardProps = {
  listing: ListingSummary;
  /** Above the fold: the first card is the page's main image. */
  priority?: boolean;
};

// The ablative ending of a year follows how its last digit is said.
const YEAR_SUFFIX = ["dan", "den", "den", "ten", "ten", "ten", "dan", "den", "den", "dan"];

function fromDate(value: string, locale: AppLocale): string {
  const date = formatDate(value, locale);
  if (locale !== "tr") return date;
  return `${date}'${YEAR_SUFFIX[Number(date.at(-1))]}`;
}

export function ListingCard({ listing, priority = false }: ListingCardProps) {
  const locale = useAppLocale();
  const t = useTranslations("card");
  const enums = useTranslations("enums");

  const residents =
    (listing.residents_female ?? 0) + (listing.residents_male ?? 0);
  const kind =
    listing.category === "room"
      ? listing.household_size
        ? t("household", { count: listing.household_size })
        : enums("category.room")
      : listing.category === "flat" && listing.room_layout
        ? t("flatWithLayout", { layout: listing.room_layout })
        : enums(`category.${listing.category}`);
  // Plain commas read as one phrase: "3 kişilik ev, Çankaya, Tunalı Hilmi".
  const place = [
    kind,
    listing.district_name,
    listing.neighborhood,
    listing.category === "room" ? listing.street : null,
  ]
    .filter(Boolean)
    .join(", ");

  // The facts people compare between listings, each in its own column.
  const facts: { label: string; value: string }[] = [];
  if (listing.size_m2) {
    facts.push({
      label: t(listing.category === "room" ? "roomSize" : "size"),
      value: formatArea(listing.size_m2, locale),
    });
  }
  if (listing.available_from) {
    facts.push({
      label: t("available"),
      value: listing.available_to
        ? `${formatDate(listing.available_from, locale)} - ${formatDate(listing.available_to, locale)}`
        : t("fromDate", { date: fromDate(listing.available_from, locale) }),
    });
  }
  if (listing.category === "room" && residents > 0) {
    facts.push({
      label: t("flatmates"),
      value: t("flatmateCount", { count: residents }),
    });
  }

  const dots = Math.min(listing.photo_count, MAX_DOTS);
  const icons = buildCardIcons(listing, t, enums);
  const campus = listing.campus;
  const badges = [
    listing.owner_account_type === "business" ? { key: "business", text: t("business") } : null,
    listing.rental_term === "sublet" ? { key: "sublet", text: enums("term.sublet") } : null,
  ].filter((badge) => badge !== null);

  return (
    <article className="relative flex flex-col overflow-hidden rounded-card border border-black/12 bg-white md:flex-row">
      <div className="relative aspect-4/3 w-full shrink-0 bg-mist md:aspect-auto md:min-h-[210px] md:w-[280px]">
        {listing.cover_path ? (
          <Image
            src={photoUrl(listing.cover_path)}
            alt=""
            fill
            sizes="(min-width: 768px) 280px, 100vw"
            priority={priority}
            className="object-cover"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-meta text-graphite">
            <ImageOff aria-hidden="true" size={24} />
            {t("noPhoto")}
          </div>
        )}
        {listing.is_boosted ? (
          <span className="absolute top-0 left-0 rounded-br-card bg-cyan px-3 py-1 text-small font-semibold">
            {t("boosted")}
          </span>
        ) : null}
        {dots > 1 ? (
          <div
            role="img"
            aria-label={t("photoCount", { count: listing.photo_count })}
            className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1 rounded-pill bg-black/40 px-2 py-1"
          >
            {Array.from({ length: dots }, (_, index) => (
              <span
                key={index}
                className={clsx(
                  "size-1.5 rounded-pill",
                  index === 0 ? "bg-white" : "bg-white/60",
                )}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pr-10">
          <p className="text-price font-bold">
            {formatMonthlyPrice(listing.total_monthly, locale)}
          </p>
          {badges.map(({ key, text }) => (
            <span
              key={key}
              className="inline-flex items-center gap-1 rounded-pill border border-black/20 px-2 text-small font-medium"
            >
              {key === "sublet" ? <Luggage aria-hidden="true" size={13} /> : null}
              {text}
            </span>
          ))}
        </div>
        <h2 className="mt-1 truncate text-body leading-snug font-semibold">
          {/* The ::after layer makes the whole card one link. */}
          <Link
            href={listingPath(listing)}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {listing.title}
          </Link>
        </h2>
        <p className="truncate text-meta text-graphite">{place}</p>

        {facts.length > 0 ? (
          <dl className="mt-3 flex divide-x divide-black/12">
            {facts.map(({ label, value }) => (
              <div key={label} className="min-w-0 px-3 first:pl-0">
                <dt className="text-small text-graphite">{label}</dt>
                <dd className="text-meta font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {icons.length > 0 || campus ? (
          // Above the card link so the hover labels show.
          <div className="relative z-10 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            {campus ? (
              <p className="inline-flex items-center gap-1.5 text-meta font-medium">
                <GraduationCap aria-hidden="true" size={16} />
                {t("campusDistance", {
                  campus: campus.name,
                  km: formatKm(campus.km, locale),
                })}
              </p>
            ) : null}
            {icons.length > 0 ? (
              <ul className="flex items-center gap-2.5 text-graphite" aria-label={t("iconsLabel")}>
                {icons.map(({ key, icon: Icon, label }) => (
                  <li key={key} title={label}>
                    <Icon aria-hidden="true" size={16} />
                    <span className="sr-only">{label}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="flex min-w-0 items-center gap-2 text-meta">
            <Avatar
              name={listing.owner_name ?? t("anonymous")}
              src={listing.owner_avatar_url ?? undefined}
              size={24}
              className="shrink-0 text-small"
            />
            <span className="truncate">
              {listing.owner_name ?? t("anonymous")}
            </span>
            {listing.owner_phone_verified && isPhoneVerificationEnabled() ? (
              <BadgeCheck
                role="img"
                aria-label={t("verified")}
                size={16}
                className="shrink-0"
              />
            ) : null}
          </span>
          <span className="shrink-0 text-meta text-graphite">
            {formatRelativeTime(listing.published_at, locale)}
          </span>
        </div>
      </div>

      <div className="absolute top-2 right-2 z-10 md:top-3">
        <FavoriteButton listingId={listing.id} />
      </div>
    </article>
  );
}
