"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useAppLocale } from "@/i18n/locale";
import { formatMonthlyPrice } from "@/lib/format";
import { listingPath, photoUrl } from "@/lib/listings/urls";

const CYAN = "#35E5FD";
const GRAPHITE = "#484848";

export type ResultsMapPoint = {
  public_number: number;
  slug: string;
  title: string;
  total_monthly: number;
  cover_path: string | null;
  lat: number;
  lng: number;
};

type ResultsMapProps = {
  points: ResultsMapPoint[];
  campuses: { slug: string; name: string; lat: number; lng: number }[];
  /** Where the map starts when there is nothing to show. */
  center: { lat: number; lng: number };
};

/**
 * Every matching listing as a dot at its approximate (public) point, with the
 * campuses for orientation. A dot opens a small preview with a link.
 */
export function ResultsMap({ points, campuses, center }: ResultsMapProps) {
  const t = useTranslations("search");
  const locale = useAppLocale();
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;

    const start = async () => {
      // Leaflet touches window on import, so it loads in the browser only.
      const { default: L } = await import("leaflet");
      if (cancelled || !container.current) return;

      map = L.map(container.current, { scrollWheelZoom: true }).setView(
        [center.lat, center.lng],
        12,
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      for (const campus of campuses) {
        L.circleMarker([campus.lat, campus.lng], {
          radius: 5,
          color: GRAPHITE,
          weight: 2,
          fillColor: "#ffffff",
          fillOpacity: 1,
        })
          .bindTooltip(campus.name)
          .addTo(map);
      }

      for (const point of points) {
        L.circleMarker([point.lat, point.lng], {
          radius: 9,
          color: GRAPHITE,
          weight: 1,
          fillColor: CYAN,
          fillOpacity: 0.85,
        })
          .bindPopup(() => popupContent(point, formatMonthlyPrice(point.total_monthly, locale)))
          .addTo(map);
      }

      if (points.length > 0) {
        map.fitBounds(
          L.latLngBounds(points.map((point) => [point.lat, point.lng])),
          { padding: [32, 32], maxZoom: 15 },
        );
      }
    };

    void start();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [points, campuses, center, locale]);

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={container}
        role="region"
        aria-label={t("mapLabel")}
        data-testid="results-map"
        className="relative z-0 h-[70vh] min-h-96 overflow-hidden rounded-card border border-black/12"
      />
      <p className="text-meta text-black/60">{t("mapNote")}</p>
    </div>
  );
}

/** Built with DOM calls, so listing titles can never inject markup. */
function popupContent(point: ResultsMapPoint, price: string): HTMLElement {
  const link = document.createElement("a");
  link.href = listingPath(point);
  link.className = "flex w-48 flex-col gap-1 text-graphite hover:no-underline";

  if (point.cover_path) {
    const image = document.createElement("img");
    image.src = photoUrl(point.cover_path);
    image.alt = "";
    image.className = "aspect-4/3 w-full rounded object-cover";
    link.append(image);
  }

  const priceLine = document.createElement("strong");
  priceLine.textContent = price;
  const title = document.createElement("span");
  title.textContent = point.title;
  title.className = "line-clamp-2";
  link.append(priceLine, title);
  return link;
}
