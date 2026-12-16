import {
  ArrowUpDown,
  Car,
  Cigarette,
  CigaretteOff,
  Fence,
  Mars,
  PawPrint,
  Receipt,
  Sofa,
  Venus,
  WashingMachine,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import type { ListingSummary } from "@/lib/listings/types";

type Translate = (key: string, values?: Record<string, string | number>) => string;

export type CardIcon = { key: string; icon: LucideIcon; label: string };

/** Enough for a quick look; the detail page lists everything. */
const MAX_ICONS = 6;

const AMENITY_ICONS: [string, LucideIcon][] = [
  ["washing_machine", WashingMachine],
  ["balcony", Fence],
  ["elevator", ArrowUpDown],
  ["parking", Car],
  ["pets_allowed", PawPrint],
];

/** The small icon row on a result card, most useful facts first. */
export function buildCardIcons(
  listing: ListingSummary,
  t: Translate,
  enums: Translate,
): CardIcon[] {
  const icons: CardIcon[] = [];
  const amenities = listing.amenities ?? [];

  if (listing.furnishing === "furnished" || listing.furnishing === "partial") {
    icons.push({ key: "furnishing", icon: Sofa, label: enums(`furnishing.${listing.furnishing}`) });
  }
  if (
    (listing.internet_type && listing.internet_type !== "none") ||
    amenities.includes("internet_included")
  ) {
    icons.push({
      key: "internet",
      icon: Wifi,
      label: listing.internet_type && listing.internet_type !== "none"
        ? t("internet", { type: enums(`internet.${listing.internet_type}`) })
        : enums("amenity.internet_included"),
    });
  }
  if (listing.utilities_included) {
    icons.push({ key: "utilities", icon: Receipt, label: t("utilitiesIncluded") });
  }
  if (listing.wanted_gender === "female" || listing.wanted_gender === "male") {
    icons.push({
      key: "wanted",
      icon: listing.wanted_gender === "female" ? Venus : Mars,
      label: t("wantedGender", { value: enums(`gender.${listing.wanted_gender}`) }),
    });
  }
  if (listing.smoking) {
    icons.push({
      key: "smoking",
      icon: listing.smoking === "not_allowed" ? CigaretteOff : Cigarette,
      label: t("smoking", { value: enums(`smoking.${listing.smoking}`) }),
    });
  }
  for (const [amenity, icon] of AMENITY_ICONS) {
    if (amenities.includes(amenity)) {
      icons.push({ key: amenity, icon, label: enums(`amenity.${amenity}`) });
    }
  }

  return icons.slice(0, MAX_ICONS);
}
