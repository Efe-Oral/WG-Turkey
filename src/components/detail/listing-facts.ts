import {
  ArrowUpDown,
  Bath,
  BrickWall,
  Building2,
  Bus,
  Cake,
  Cigarette,
  CigaretteOff,
  House,
  Languages,
  Mars,
  Ruler,
  UserRound,
  Users,
  Venus,
  VenusAndMars,
  Car,
  Fence,
  Flame,
  Layers,
  PawPrint,
  Sofa,
  Utensils,
  WashingMachine,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import type { AppLocale } from "@/i18n/config";
import { formatArea } from "@/lib/format";
import type { ListingDetail } from "@/lib/listings/types";

type Translate = (key: string, values?: Record<string, string | number>) => string;

const AMENITY_ICONS: Record<string, LucideIcon> = {
  parking: Car,
  elevator: ArrowUpDown,
  balcony: Fence,
  washing_machine: WashingMachine,
  dishwasher: Utensils,
  pets_allowed: PawPrint,
};

/** Section 5.3 item 8: only what the lister actually filled in. */
export function buildFeatureItems(
  listing: ListingDetail,
  t: Translate,
  enums: Translate,
): { icon: LucideIcon; label: string }[] {
  const items: { icon: LucideIcon; label: string }[] = [];

  if (listing.building_age) {
    items.push({
      icon: Building2,
      label: t("buildingAge", { value: listing.building_age }),
    });
  }
  if (listing.floor) {
    items.push({
      icon: Layers,
      label: t("floor", { value: floorLabel(listing.floor, enums) }),
    });
  }
  if (listing.transit_walk_min !== null) {
    items.push({
      icon: Bus,
      label: t("transitWalk", { minutes: listing.transit_walk_min }),
    });
  }
  if (listing.furnishing) {
    items.push({ icon: Sofa, label: enums(`furnishing.${listing.furnishing}`) });
  }
  if (listing.heating) {
    items.push({
      icon: Flame,
      label: t("heatingLabel", { value: enums(`heating.${listing.heating}`) }),
    });
  }
  if (listing.bathroom.length > 0) {
    items.push({
      icon: Bath,
      label: t("bathroomLabel", {
        value: listing.bathroom.map((item) => enums(`bathroom.${item}`)).join(", "),
      }),
    });
  }
  if (listing.internet_type) {
    const type = enums(`internet.${listing.internet_type}`);
    items.push({
      icon: Wifi,
      label: t("internetLabel", {
        value:
          listing.internet_speed && listing.internet_type !== "none"
            ? t("internetSpeed", { type, speed: listing.internet_speed })
            : type,
      }),
    });
  }
  if (listing.flooring) {
    items.push({
      icon: BrickWall,
      label: t("floorType", { value: enums(`flooring.${listing.flooring}`) }),
    });
  }
  for (const amenity of listing.amenities) {
    const icon = AMENITY_ICONS[amenity];
    if (icon) items.push({ icon, label: enums(`amenity.${amenity}`) });
  }

  return items;
}

type Item = { icon: LucideIcon; label: string };

/** "Who lives here", like WG-Gesucht's WG-Details, one icon per fact. */
export function buildHouseholdItems(
  listing: ListingDetail,
  t: Translate,
  enums: Translate,
  locale: AppLocale,
): Item[] {
  const items: Item[] = [];
  const female = listing.residents_female ?? 0;
  const male = listing.residents_male ?? 0;

  if (listing.household_size) {
    items.push({
      icon: Users,
      label: listing.room_size_m2
        ? t("roomInFlat", {
            size: formatArea(listing.room_size_m2, locale),
            count: listing.household_size,
          })
        : t("householdOnly", { count: listing.household_size }),
    });
  }
  if (listing.flat_size_m2) {
    items.push({
      icon: Ruler,
      label: t("flatSizeLine", { size: formatArea(listing.flat_size_m2, locale) }),
    });
  }
  if (female + male > 0) {
    const parts = [
      female ? t("residentsFemale", { count: female }) : null,
      male ? t("residentsMale", { count: male }) : null,
    ].filter(Boolean);
    items.push({
      icon: female && male ? VenusAndMars : female ? Venus : Mars,
      label: t("residentsLine", { value: parts.join(", ") }),
    });
  }
  if (listing.residents_age_min && listing.residents_age_max) {
    items.push({
      icon: Cake,
      label: t("ageLine", { min: listing.residents_age_min, max: listing.residents_age_max }),
    });
  }
  if (listing.household_types.length > 0) {
    items.push({
      icon: House,
      label: listing.household_types.map((type) => enums(`houseType.${type}`)).join(", "),
    });
  }
  if (listing.languages.length > 0) {
    items.push({
      icon: Languages,
      label: listing.languages.map((language) => enums(`language.${language}`)).join(", "),
    });
  }
  if (listing.smoking) {
    items.push({
      icon: listing.smoking === "not_allowed" ? CigaretteOff : Cigarette,
      label: t("smokingLine", { value: enums(`smoking.${listing.smoking}`) }),
    });
  }
  if (listing.has_pets) {
    items.push({ icon: PawPrint, label: t("petsAtHome") });
  }

  return items;
}

/** Who the household is looking for. */
export function buildWantedItems(
  listing: ListingDetail,
  t: Translate,
  enums: Translate,
): Item[] {
  const items: Item[] = [];

  if (listing.wanted_gender) {
    items.push({
      icon:
        listing.wanted_gender === "female"
          ? Venus
          : listing.wanted_gender === "male"
            ? Mars
            : UserRound,
      label: t("wantedGender", { value: enums(`gender.${listing.wanted_gender}`) }),
    });
  }
  if (listing.wanted_age_min && listing.wanted_age_max) {
    items.push({
      icon: Cake,
      label: t("wantedAge", { min: listing.wanted_age_min, max: listing.wanted_age_max }),
    });
  }

  return items;
}

export function floorLabel(floor: string, enums: Translate): string {
  return /^\d/.test(floor)
    ? enums("floorNumber", { floor })
    : enums(`floor.${floor}`);
}
