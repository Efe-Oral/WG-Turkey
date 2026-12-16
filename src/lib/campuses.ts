import { cache } from "react";
import { createCachedPublicClient } from "./supabase/public";

export type Campus = {
  id: string;
  slug: string;
  name: string;
  province_id: string;
  lat: number;
  lng: number;
};

export type CampusDistance = {
  slug: string;
  name: string;
  km: number;
  /** Only for short distances, where a walk is a real option. */
  walkMin: number | null;
};

export {
  CAMPUS_DISTANCES,
  COMMUTE_MODES,
  DEFAULT_CAMPUS_KM,
  type CommuteMode,
} from "./listings/constants";

/** Walks are only estimated up to here; beyond it people take transit. */
const MAX_WALK_KM = 3;
/** Streets are longer than a straight line, and people walk about 4.8 km/h. */
const DETOUR = 1.3;
const WALK_KMH = 4.8;

export const getCampuses = cache(async (): Promise<Campus[]> => {
  const { data, error } = await createCachedPublicClient()
    .from("campuses")
    .select("id, slug, name, province_id, lat, lng")
    .order("sort_order");

  if (error) throw new Error(`Campuses: ${error.message}`);
  return data;
});

export const getProvinceCampuses = cache(async (provinceId: string): Promise<Campus[]> =>
  (await getCampuses()).filter((campus) => campus.province_id === provinceId),
);

/** Straight-line distance in kilometres (haversine). */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function toCampusDistance(
  point: { lat: number; lng: number },
  campus: Campus,
): CampusDistance {
  const km = distanceKm(point, campus);
  return {
    slug: campus.slug,
    name: campus.name,
    km: Math.round(km * 10) / 10,
    walkMin: km <= MAX_WALK_KM ? Math.max(1, Math.round(((km * DETOUR) / WALK_KMH) * 60)) : null,
  };
}

/** The closest campuses to a point, nearest first. */
export function nearestCampuses(
  point: { lat: number; lng: number },
  campuses: Campus[],
  count: number,
): CampusDistance[] {
  return campuses
    .map((campus) => toCampusDistance(point, campus))
    .sort((a, b) => a.km - b.km)
    .slice(0, count);
}
