import { getDistricts, getProvinceBySlug, type Province } from "@/lib/geo";
import { categoryFromSlug, type ListingCategory } from "./constants";
import { parseFilters, type SearchFilters } from "./filters";

export type ResultsParams = {
  il: string;
  segment?: string;
  ilce?: string;
  kategori?: string;
};

export type ResultsSearchParams = Record<string, string | string[] | undefined>;

export type ResolvedRoute = {
  province: Province;
  filters: SearchFilters;
  placeName: string;
};

/** Turns route params into a province and filters, or null for an unknown place. */
export async function resolveResultsRoute(
  params: ResultsParams,
  searchParams: ResultsSearchParams,
): Promise<ResolvedRoute | null> {
  const province = await getProvinceBySlug(params.il);
  if (!province) return null;

  const districts = await getDistricts(province.id);
  const known = (slug: string) => districts.find((item) => item.slug === slug);

  let pathCategory: ListingCategory | undefined;
  let pathDistrict: string | undefined;

  if (params.segment) {
    // A category wins: the seed generator guarantees no district shares its slug.
    pathCategory = categoryFromSlug(params.segment);
    if (!pathCategory) {
      if (!known(params.segment)) return null;
      pathDistrict = params.segment;
    }
  }

  if (params.ilce) {
    pathCategory = params.kategori ? categoryFromSlug(params.kategori) : undefined;
    if (!pathCategory || !known(params.ilce)) return null;
    pathDistrict = params.ilce;
  }

  const filters = parseFilters(searchParams, {
    category: pathCategory,
    district: pathDistrict,
  });

  const selected = filters.districts.map(known).filter((item) => item !== undefined);
  filters.districts = selected.map((item) => item.slug);

  return {
    province,
    filters,
    placeName: selected.length === 1 ? selected[0]!.name : province.name,
  };
}
