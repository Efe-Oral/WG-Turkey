import "server-only";
import type { CampusStop } from "@/components/home/CampusLine";
import { distanceKm, getProvinceCampuses, type Campus } from "@/lib/campuses";
import { DEFAULT_CAMPUS_KM } from "@/lib/listings/constants";
import { createPublicClient } from "@/lib/supabase/public";

/** The campuses most students go to, shown as stops on the homepage line. */
const LINE_STOPS = [
  "baskent",
  "hacettepe-beytepe",
  "bilkent",
  "odtu",
  "tobb-etu",
  "gazi",
  "ankara-tandogan",
  "aybu-cinnah",
  "hacettepe-sihhiye",
  "ankara-cebeci",
];

export type HomeCampuses = { stops: CampusStop[]; all: Campus[] };

/**
 * Line stops ordered west to east, each with the number of live listings
 * within the default distance of the "near my campus" filter.
 */
export async function getHomeCampuses(provinceId: string): Promise<HomeCampuses> {
  const [campuses, { data: points }] = await Promise.all([
    getProvinceCampuses(provinceId),
    createPublicClient()
      .from("public_listings")
      .select("public_lat, public_lng")
      .eq("status", "active")
      .eq("province_id", provinceId)
      .not("public_lat", "is", null)
      .limit(2000),
  ]);

  const located = (points ?? []).map((point) => ({
    lat: point.public_lat as number,
    lng: point.public_lng as number,
  }));

  const stops = campuses
    .filter((campus) => LINE_STOPS.includes(campus.slug))
    .sort((a, b) => a.lng - b.lng)
    .map((campus) => ({
      slug: campus.slug,
      name: campus.name,
      count: located.filter((point) => distanceKm(point, campus) <= DEFAULT_CAMPUS_KM).length,
    }));

  return { stops, all: campuses };
}
