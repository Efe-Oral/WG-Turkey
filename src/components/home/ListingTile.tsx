import { ImageOff } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { formatArea, formatKm, formatMonthlyPrice } from "@/lib/format";
import { listingPath, photoUrl } from "@/lib/listings/detail";
import type { ListingSummary } from "@/lib/listings/types";

/** A small listing preview for the homepage: photo, price, where, how far. */
export async function ListingTile({
  listing,
  locale,
}: {
  listing: ListingSummary;
  locale: AppLocale;
}) {
  const [t, enums] = await Promise.all([getTranslations("home"), getTranslations("enums")]);
  const size = listing.size_m2 ? formatArea(listing.size_m2, locale) : null;

  return (
    <article className="relative flex flex-col gap-2">
      <div className="relative aspect-4/3 overflow-hidden rounded-card bg-mist">
        {listing.cover_path ? (
          <Image
            src={photoUrl(listing.cover_path)}
            alt=""
            fill
            sizes="(min-width: 1024px) 280px, 50vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-graphite">
            <ImageOff aria-hidden="true" size={24} />
          </div>
        )}
      </div>
      <p className="text-h3 font-bold">
        {formatMonthlyPrice(listing.total_monthly, locale)}
      </p>
      <h3 className="leading-snug">
        <Link href={listingPath(listing)} className="font-medium after:absolute after:inset-0">
          {listing.title}
        </Link>
      </h3>
      <p className="text-meta text-graphite">
        {listing.district_name}, {enums(`category.${listing.category}`)}
        {size ? `, ${size}` : ""}
      </p>
      {listing.campus ? (
        <p className="text-meta text-graphite">
          {t("campusDistance", {
            campus: listing.campus.name,
            distance: formatKm(listing.campus.km, locale),
          })}
        </p>
      ) : null}
    </article>
  );
}
