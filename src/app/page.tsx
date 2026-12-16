import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { CampusLine } from "@/components/home/CampusLine";
import { ListingTile } from "@/components/home/ListingTile";
import { HomeSearch } from "@/components/listings/HomeSearch";
import { getAppLocale } from "@/i18n/server";
import { getProvinceBySlug, getProvinces } from "@/lib/geo";
import { getHomeCampuses } from "@/lib/home";
import { CATEGORIES, CATEGORY_SLUGS } from "@/lib/listings/constants";
import { EMPTY_FILTERS } from "@/lib/listings/filters";
import { searchListings, withCampus } from "@/lib/listings/search";
import { DEFAULT_CITY, LAST_CITY_COOKIE } from "@/lib/site";

const NEW_LISTINGS = 4;

/** "stüdyolar" becomes "Stüdyolar", with Turkish rules for i and ı. */
function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

export default async function HomePage() {
  const [t, enums, locale, provinces, cookieStore, campusCity] = await Promise.all([
    getTranslations("home"),
    getTranslations("enums"),
    getAppLocale(),
    getProvinces(),
    cookies(),
    getProvinceBySlug(DEFAULT_CITY),
  ]);

  const lastCity = cookieStore.get(LAST_CITY_COOKIE)?.value;
  const city =
    provinces.find((province) => province.slug === lastCity)?.slug ?? DEFAULT_CITY;

  // The launch city carries the campus line and the newest listings.
  const [campuses, latest] = campusCity
    ? await Promise.all([
        getHomeCampuses(campusCity.id),
        searchListings(campusCity.id, [], EMPTY_FILTERS),
      ])
    : [null, null];
  const newest = campusCity && latest
    ? await withCampus(latest.listings.slice(0, NEW_LISTINGS), campusCity.id)
    : [];

  const steps = [
    { title: t("step1Title"), text: t("step1Text") },
    { title: t("step2Title"), text: t("step2Text") },
    { title: t("step3Title"), text: t("step3Text") },
  ];

  return (
    <>
      <section className="on-cyan relative bg-cyan px-4 pt-10 pb-8 md:px-6 md:pt-14">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-8">
          <div className="max-w-[34rem]">
            {/* The name for German-speaking visitors: a WG is a flatshare. A
                tilted sticker above the headline; on very wide screens it moves
                into the empty space left of the content. */}
            <p className="mb-3 inline-block -rotate-6 text-h2 font-extrabold tracking-tight motion-safe:animate-breathe 2xl:absolute 2xl:top-24 2xl:left-[calc((100%-1040px)/4)] 2xl:mb-0 2xl:-translate-x-1/2 2xl:-rotate-30 2xl:text-[32px]">
              WG Turkey
            </p>
            <h1 className="text-[32px] leading-[1.05] font-extrabold tracking-tight md:text-display">
              {t("title")}
            </h1>
            <p className="mt-3 text-h3">{t("subtitle")}</p>
          </div>

          {campuses && campusCity ? (
            <div className="flex flex-col gap-3">
              <CampusLine city={campusCity.slug} stops={campuses.stops} />
              <form action={`/${campusCity.slug}`} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-meta font-semibold">
                  {t("otherCampuses")}
                  <select
                    name="kampus"
                    required
                    defaultValue=""
                    className="h-10 min-w-56 rounded-input border border-black bg-white px-3 text-body font-normal"
                  >
                    <option value="" disabled>
                      {t("chooseCampus")}
                    </option>
                    {campuses.all.map((campus) => (
                      <option key={campus.slug} value={campus.slug}>
                        {campus.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="h-10 cursor-pointer rounded-pill bg-black px-5 font-bold text-white"
                >
                  {t("showRooms")}
                </button>
              </form>
            </div>
          ) : null}

          <div className="rounded-modal bg-white p-4 md:p-5">
            <p className="mb-3 font-semibold">{t("searchTitle")}</p>
            <HomeSearch
              cities={provinces.map(({ name, slug }) => ({ name, slug }))}
              initialCity={city}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-[1088px] flex-col gap-14 px-4 py-12 md:px-6">
        {campusCity && latest && newest.length > 0 ? (
          <section aria-labelledby="yeni-ilanlar">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <h2 id="yeni-ilanlar" className="text-h2 font-bold">
                {t("newTitle", { city: campusCity.name })}
              </h2>
              <Link href={`/${campusCity.slug}`}>
                {t("allListings", { count: latest.total })}
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
              {newest.map((listing) => (
                <li key={listing.id}>
                  <ListingTile listing={listing} locale={locale} />
                </li>
              ))}
            </ul>
            <ul className="mt-8 flex flex-wrap gap-2" aria-label={t("byCategory")}>
              {CATEGORIES.map((category) => (
                <li key={category}>
                  <Link
                    href={`/${campusCity.slug}/${CATEGORY_SLUGS[category]}`}
                    className="inline-flex h-10 items-center gap-2 rounded-pill border border-black/20 px-4 hover:border-black hover:no-underline"
                  >
                    {capitalize(enums(`categoryPlural.${category}`), locale)}
                    <span className="text-graphite tabular-nums">
                      {latest.categoryCounts[category]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-5 rounded-modal bg-mist p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div className="max-w-[34rem]">
            <h2 className="text-h2 font-bold">{t("postTitle")}</h2>
            <p className="mt-2">{t("postText")}</p>
          </div>
          <Link
            href="/ilan-ver"
            className="inline-flex h-11 shrink-0 items-center self-start rounded-pill bg-black px-6 font-bold text-white hover:no-underline hover:bg-graphite md:self-auto"
          >
            {t("postButton")}
          </Link>
        </section>

        <section id="nasil-calisir" aria-labelledby="nasil-calisir-baslik" className="scroll-mt-4">
          <h2 id="nasil-calisir-baslik" className="mb-6 text-h2 font-bold">
            {t("howTitle")}
          </h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {steps.map(({ title, text }, index) => (
              <li key={title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="text-display leading-none font-extrabold text-black/20 tabular-nums"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-h3 font-bold">{title}</h3>
                  <p className="mt-1">{text}</p>
                  {index === steps.length - 1 ? (
                    <p className="mt-2 text-meta">
                      <strong>{t("safety")}</strong>{" "}
                      <Link href="/guvenlik" className="underline">
                        {t("safetyLink")}
                      </Link>
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
