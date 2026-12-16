import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Luggage } from "lucide-react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { TrackOnce } from "@/components/analytics/Trackers";
import { ContactCard } from "@/components/detail/ContactCard";
import { DescriptionTabs } from "@/components/detail/DescriptionTabs";
import { FeatureGrid } from "@/components/detail/FeatureGrid";
import { Gallery } from "@/components/detail/Gallery";
import {
  buildFeatureItems,
  buildHouseholdItems,
  buildWantedItems,
} from "@/components/detail/listing-facts";
import { CampusDistances } from "@/components/detail/CampusDistances";
import { ListingMap } from "@/components/detail/ListingMap";
import { ResultNavigation } from "@/components/detail/ResultNavigation";
import { StickyContactBar } from "@/components/detail/StickyContactBar";
import { Breadcrumb } from "@/components/listings/Breadcrumb";
import { ListingCard } from "@/components/listings/ListingCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { getViewer } from "@/lib/auth/viewer";
import { isPhoneVerificationEnabled } from "@/lib/features";
import {
  formatArea,
  formatCurrency,
  formatDate,
  formatDuration,
  formatResponseTime,
} from "@/lib/format";
import { CATEGORIES, CATEGORY_SLUGS } from "@/lib/listings/constants";
import {
  getDistrictsWithListings,
  getListing,
  getListingPhotos,
  getOwnerResponseMinutes,
  getSimilarListings,
  listingPath,
  parseListingParam,
  photoUrl,
} from "@/lib/listings/detail";
import { getPendingListing, getViewerExtras } from "@/lib/listings/owner-view";
import type { ListingDetail } from "@/lib/listings/types";
import { absoluteUrl } from "@/lib/site";
import { locative } from "@/lib/turkish";
import { getAppLocale } from "@/i18n/server";
import { getProvinceCampuses, nearestCampuses } from "@/lib/campuses";
import { withCampus } from "@/lib/listings/search";

type PageProps = { params: Promise<{ listing: string }> };

async function loadListing(param: string): Promise<ListingDetail> {
  const publicNumber = parseListingParam(param);
  if (!publicNumber) notFound();

  const listing = await getListing(publicNumber);
  if (listing) return listing;

  const viewer = await getViewer();
  const pending = viewer ? await getPendingListing(publicNumber, viewer) : null;
  if (!pending) notFound();

  return pending;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = await getAppLocale();
  const { listing: param } = await params;
  const listing = await loadListing(param);
  const t = await getTranslations("detail");

  const title = t("metaTitle", {
    title: listing.title,
    district: listing.district_name,
    city: listing.province_name,
    price: formatCurrency(listing.total_monthly, locale),
  });
  const description = [
    listing.desc_room,
    listing.desc_location,
    listing.desc_household,
    listing.desc_other,
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 155);
  const canonical = absoluteUrl(listingPath(listing));

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: listing.status === "active", follow: true },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      images: listing.cover_path ? [photoUrl(listing.cover_path)] : undefined,
    },
  };
}

function CostRow({
  label,
  value,
  total = false,
}: {
  label: string;
  value: string;
  total?: boolean;
}) {
  return (
    <div
      className={
        total
          ? "mt-1 flex justify-between gap-4 border-t border-black pt-2 font-bold"
          : "flex justify-between gap-4 py-1"
      }
    >
      <dt className={total ? undefined : "text-graphite"}>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-4 text-h2 font-bold">{children}</h2>;
}

/** Each block of the page is set off by a rule, not boxed in a card. */
function Section({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`border-t border-black/12 pt-6 ${className ?? ""}`}>{children}</section>
  );
}

export default async function ListingPage({ params }: PageProps) {
  const locale = await getAppLocale();
  const { listing: param } = await params;
  const listing = await loadListing(param);

  // Old or missing slugs land on the one real URL.
  if (param !== listingPath(listing).replace("/ilan/", "")) {
    permanentRedirect(listingPath(listing));
  }

  const [t, enums, breadcrumb, viewer, photos, similarRaw, districts, campuses] = await Promise.all([
    getTranslations("detail"),
    getTranslations("enums"),
    getTranslations("breadcrumb"),
    getViewer(),
    getListingPhotos(listing.id),
    getSimilarListings(listing),
    getDistrictsWithListings(listing.province_id),
    getProvinceCampuses(listing.province_id),
  ]);
  const similar = await withCampus(similarRaw, listing.province_id);
  const nearest =
    listing.public_lat !== null && listing.public_lng !== null
      ? nearestCampuses({ lat: listing.public_lat, lng: listing.public_lng }, campuses, 4)
      : [];
  const commuteCampus = campuses.find((campus) => campus.id === listing.commute_campus_id);
  const commute =
    commuteCampus && listing.commute_mode && listing.commute_min
      ? t("commuteLine", {
          campus: commuteCampus.name,
          minutes: listing.commute_min,
          mode: enums(`commuteMode.${listing.commute_mode}`),
        })
      : null;

  const categoryPath = `/${listing.province_slug}/${CATEGORY_SLUGS[listing.category]}`;
  const crumbs = [
    { label: breadcrumb("home"), href: "/" },
    { label: listing.province_name, href: `/${listing.province_slug}` },
    { label: enums(`category.${listing.category}`), href: categoryPath },
    { label: listing.title },
  ];

  const isPending = (listing.status as string) === "pending_review";

  if (listing.status !== "active" && !isPending) {
    return (
      <div className="mx-auto max-w-page px-4 py-8 md:px-6">
        <h1 className="text-h1 font-semibold">{t("unavailable")}</h1>
        <p className="mt-1 text-black/60">{listing.title}</p>
        <div className="mt-4">
          <Breadcrumb items={crumbs} />
        </div>
        {similar.length > 0 ? (
          <section className="mt-6">
            <SectionTitle>{t("similar")}</SectionTitle>
            <ul className="flex flex-col gap-3">
              {similar.map((item) => (
                <li key={item.id}>
                  <ListingCard listing={item} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    );
  }

  const [responseMinutes, extras] = await Promise.all([
    getOwnerResponseMinutes(listing.owner_id),
    viewer
      ? getViewerExtras(listing.id)
      : Promise.resolve({ descriptions: null, note: null }),
  ]);
  const text = extras.descriptions ?? listing;

  const isRoom = listing.category === "room";
  const notSpecified = t("notSpecified");
  const money = (value: number | null) =>
    value === null ? notSpecified : formatCurrency(value, locale);

  const tabs = [
    { value: "room", label: t("tabRoom"), text: text.desc_room },
    { value: "location", label: t("tabLocation"), text: text.desc_location },
    { value: "household", label: t("tabHousehold"), text: text.desc_household },
    { value: "other", label: t("tabOther"), text: text.desc_other },
  ].filter((tab): tab is { value: string; label: string; text: string } =>
    Boolean(tab.text?.trim()),
  );

  const homeItems = buildHouseholdItems(listing, t, enums, locale);
  const wantedItems = buildWantedItems(listing, t, enums);
  const features = buildFeatureItems(listing, t, enums);
  const [card, preview] = await Promise.all([
    getTranslations("card"),
    getTranslations("preview"),
  ]);
  const place = locative(listing.district_name);
  const provincePlace = locative(listing.province_name);
  const phoneFeatureEnabled = isPhoneVerificationEnabled();
  const hasMaskedText = !viewer && tabs.some((tab) => tab.text.includes("•••"));

  const address = [
    listing.street,
    listing.neighborhood,
    listing.district_name,
    listing.province_name,
  ]
    .filter(Boolean)
    .join(", ");
  const keyFacts = [
    { label: t("perMonth"), value: formatCurrency(listing.total_monthly, locale) },
    listing.size_m2
      ? { label: isRoom ? t("roomSize") : t("flatSize"), value: formatArea(listing.size_m2, locale) }
      : null,
    listing.available_from
      ? {
          label: t("availableLabel"),
          value: listing.available_to
            ? `${formatDate(listing.available_from, locale)} - ${formatDate(listing.available_to, locale)}`
            : formatDate(listing.available_from, locale),
        }
      : null,
    isRoom && listing.household_size
      ? { label: t("householdLabel"), value: t("householdValue", { count: listing.household_size }) }
      : null,
  ].filter((fact) => fact !== null);

  return (
    <div className="mx-auto max-w-page px-4 py-6 md:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Accommodation",
          name: listing.title,
          url: absoluteUrl(listingPath(listing)),
          image: listing.cover_path ? photoUrl(listing.cover_path) : undefined,
          floorSize: listing.size_m2
            ? { "@type": "QuantitativeValue", value: listing.size_m2, unitCode: "MTK" }
            : undefined,
          address: {
            "@type": "PostalAddress",
            addressLocality: listing.district_name,
            addressRegion: listing.province_name,
            addressCountry: "TR",
          },
          offers: {
            "@type": "Offer",
            price: listing.total_monthly,
            priceCurrency: "TRY",
            availability: "https://schema.org/InStock",
          },
        }}
      />

      <TrackOnce
        name="listing_view"
        listingId={listing.id}
        provinceId={listing.province_id}
        districtId={listing.district_id}
      />
      {isPending ? (
        <p role="status" className="mb-4 rounded-card bg-cyan px-4 py-3 font-medium">
          {preview("pendingBanner")}
        </p>
      ) : null}

      <StickyContactBar
        listingId={listing.id}
        publicNumber={listing.public_number}
        ownerName={listing.owner_name ?? card("anonymous")}
        ownerType={card(listing.owner_account_type)}
      />

      <div className="flex flex-col-reverse gap-8 md:flex-row">
        <aside className="md:w-[300px] md:shrink-0">
          <div className="md:sticky md:top-4">
            <ContactCard
              listing={listing}
              phoneFeatureEnabled={phoneFeatureEnabled}
              initialNote={extras.note}
            />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-8">
          <ResultNavigation publicNumber={listing.public_number} />

          <header>
            <h1 className="text-h1 font-bold">{listing.title}</h1>
            <p className="mt-1 text-graphite">{address}</p>
            {listing.rental_term === "sublet" &&
            listing.available_from &&
            listing.available_to ? (
              <p className="mt-3 inline-flex items-center gap-2 rounded-pill bg-cyan px-3 py-1 text-meta font-semibold">
                <Luggage aria-hidden="true" size={16} />
                {t("subletBadge", {
                  from: formatDate(listing.available_from, locale),
                  to: formatDate(listing.available_to, locale),
                })}
              </p>
            ) : null}
          </header>

          <div>
            <Gallery
              listingId={listing.id}
              title={listing.title}
              photos={photos.map((photo) => ({
                id: photo.id,
                url: photoUrl(photo.storage_path),
              }))}
            />
            <p className="mt-2 flex flex-wrap gap-x-4 text-small text-graphite">
              <span>{t("listingNumber", { number: listing.public_number })}</span>
              <span>{t("online", { time: formatDuration(listing.published_at, locale) })}</span>
            </p>
          </div>

          {/* The facts people compare first, the same columns as on the result card. */}
          <dl className="grid grid-cols-2 gap-y-4 sm:flex sm:divide-x sm:divide-black/12">
            {keyFacts.map(({ label, value }) => (
              <div key={label} className="min-w-0 sm:px-5 sm:first:pl-0">
                <dt className="text-meta text-graphite">{label}</dt>
                <dd className="text-h2 font-bold">{value}</dd>
              </div>
            ))}
          </dl>

          <Section>
            <SectionTitle>{t("costTitle")}</SectionTitle>
            <dl className="max-w-md">
              <CostRow label={t("rent")} value={money(listing.rent)} />
              <CostRow label={t("dues")} value={money(listing.dues)} />
              <CostRow
                label={t("utilities")}
                value={
                  listing.utilities_included
                    ? t("includedInRent")
                    : money(listing.utilities_estimate)
                }
              />
              <CostRow label={t("otherCosts")} value={money(listing.other_costs)} />
              <CostRow
                label={t("totalCost")}
                value={formatCurrency(listing.total_monthly, locale)}
                total
              />
            </dl>
            <dl className="mt-4 max-w-md">
              <CostRow label={t("depositOnce")} value={money(listing.deposit)} />
            </dl>
            {responseMinutes !== null ? (
              <p className="mt-3 text-meta text-graphite">
                {t("responseTime", { time: formatResponseTime(responseMinutes, locale) })}
              </p>
            ) : null}
          </Section>

          {tabs.length > 0 ? (
            <Section>
              <SectionTitle>{t("descriptionTitle")}</SectionTitle>
              <DescriptionTabs label={t("tabsLabel")} tabs={tabs} />
              {hasMaskedText ? (
                <p className="text-meta text-graphite">{t("maskedNote")}</p>
              ) : null}
            </Section>
          ) : null}

          {isRoom && (homeItems.length > 0 || wantedItems.length > 0) ? (
            <Section>
              <SectionTitle>{t("homeDetails")}</SectionTitle>
              <div className="grid gap-6 lg:grid-cols-2">
                {homeItems.length > 0 ? (
                  <div>
                    <h3 className="mb-3 font-semibold">{t("homeHeading")}</h3>
                    <FeatureGrid items={homeItems} />
                  </div>
                ) : null}
                {wantedItems.length > 0 ? (
                  <div>
                    <h3 className="mb-3 font-semibold">{t("wantedHeading")}</h3>
                    <FeatureGrid items={wantedItems} />
                  </div>
                ) : null}
              </div>
            </Section>
          ) : null}

          {features.length > 0 ? (
            <Section>
              <SectionTitle>{t("featuresTitle")}</SectionTitle>
              <FeatureGrid items={features} columns={2} />
            </Section>
          ) : null}

          {nearest.length > 0 || commute ? (
            <Section>
              <SectionTitle>{t("campusTitle")}</SectionTitle>
              <CampusDistances commute={commute} campuses={nearest} />
            </Section>
          ) : null}

          {listing.public_lat !== null && listing.public_lng !== null ? (
            <Section className="flex flex-col gap-3">
              <SectionTitle>{t("mapTitle")}</SectionTitle>
              <ListingMap
                lat={listing.public_lat}
                lng={listing.public_lng}
                label={t("mapLabel")}
              />
              <p className="text-meta text-graphite">{t("mapNote")}</p>
              <Link href={`/${listing.province_slug}/${listing.district_slug}`}>
                {t("nearby")}
              </Link>
            </Section>
          ) : null}

          <Breadcrumb items={crumbs} />

          <div className="grid gap-4 text-meta sm:grid-cols-3">
            <section>
              <h2 className="mb-1 font-semibold">{t("moreInDistrict", { place, name: listing.district_name })}</h2>
              <ul>
                {CATEGORIES.map((category) => (
                  <li key={category}>
                    <Link
                      href={`/${listing.province_slug}/${listing.district_slug}/${CATEGORY_SLUGS[category]}`}
                      className="inline-block py-1 font-normal"
                    >
                      {enums(`category.${category}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h2 className="mb-1 font-semibold">{t("nearbyDistricts")}</h2>
              <ul>
                {districts
                  .filter((item) => item.slug !== listing.district_slug)
                  .slice(0, 6)
                  .map((item) => (
                    <li key={item.slug}>
                      <Link
                        href={`/${listing.province_slug}/${item.slug}`}
                        className="inline-block py-1 font-normal"
                      >
                        {item.name}
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
            <section>
              <h2 className="mb-1 font-semibold">
                {t("categoriesIn", { place: provincePlace, name: listing.province_name })}
              </h2>
              <ul>
                {CATEGORIES.map((category) => (
                  <li key={category}>
                    <Link
                      href={`/${listing.province_slug}/${CATEGORY_SLUGS[category]}`}
                      className="inline-block py-1 font-normal"
                    >
                      {enums(`category.${category}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
