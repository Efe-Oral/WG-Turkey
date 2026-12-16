import clsx from "clsx";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

export type CampusStop = {
  slug: string;
  name: string;
  /** Active listings within the default campus distance. */
  count: number;
};

/**
 * The campuses drawn as stops on a transit line, west to east like the city
 * itself. Each stop opens the "near my campus" search. Labels alternate above
 * and below the line on wide screens, as on a metro map; phones get a vertical
 * line instead.
 */
export async function CampusLine({ city, stops }: { city: string; stops: CampusStop[] }) {
  const t = await getTranslations("home");

  return (
    <nav aria-label={t("campusLineLabel")}>
      <ul
        className={clsx(
          "relative flex flex-col md:flex-row md:justify-between md:px-14",
          // The line itself, behind the stops.
          "before:absolute before:top-5 before:bottom-5 before:left-[9px] before:w-1 before:rounded-pill before:bg-black",
          "md:before:top-1/2 md:before:right-14 md:before:bottom-auto md:before:left-14 md:before:h-1 md:before:w-auto md:before:-translate-y-1/2",
        )}
      >
        {stops.map((stop, index) => {
          const below = index % 2 === 1;
          return (
            <li key={stop.slug} className="relative md:flex md:h-36 md:w-0 md:flex-col md:items-center md:justify-center">
              <Link
                href={`/${city}?kampus=${stop.slug}`}
                className="group flex min-h-11 items-center gap-3 font-normal hover:no-underline md:min-h-0"
              >
                <span
                  aria-hidden="true"
                  className="relative z-10 size-[22px] shrink-0 rounded-pill border-4 border-black bg-white group-hover:bg-black md:size-6"
                />
                <span
                  className={clsx(
                    "flex flex-col leading-tight md:absolute md:left-1/2 md:w-28 md:-translate-x-1/2 md:items-center md:text-center",
                    below ? "md:top-[calc(50%+18px)]" : "md:bottom-[calc(50%+18px)]",
                  )}
                >
                  <span className="font-bold group-hover:underline">{stop.name}</span>
                  <span className="text-meta">
                    {stop.count > 0 ? t("campusCount", { count: stop.count }) : t("campusEmpty")}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
