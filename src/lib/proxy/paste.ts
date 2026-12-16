import {
  AMENITIES,
  BATHROOM_FEATURES,
  BUILDING_AGES,
  BUILDING_TYPES,
  CATEGORIES,
  EXTRA_HOUSEHOLD_TYPES,
  FLOORING_TYPES,
  FLOORS,
  HEATING_TYPES,
  HOUSEHOLD_TYPES,
  INTERNET_SPEEDS,
  INTERNET_TYPES,
  LANGUAGES,
  RENTAL_TERMS,
  ROOM_LAYOUTS,
} from "@/lib/listings/constants";
import type { ListingFormValues } from "@/lib/listings/schema";

/*
 * The paste helper: the admin copies a prompt with the owner's text into
 * claude.ai, then pastes Claude's JSON answer back. Nothing here calls an API,
 * so it costs nothing beyond the admin's own Claude plan.
 */

type Field =
  | { kind: "text"; max: number; hint: string }
  | { kind: "int"; max: number; hint: string }
  | { kind: "date"; hint: string }
  | { kind: "bool"; hint: string }
  | { kind: "choice"; options: readonly string[]; hint: string }
  | { kind: "list"; options: readonly string[]; hint: string };

type FillableKey = Exclude<
  keyof ListingFormValues,
  | "province_id"
  | "district_id"
  | "lat"
  | "lng"
  | "postal_code"
  | "commute_campus_id"
  | "commute_mode"
  | "commute_min"
  | "show_phone"
>;

const money = (hint: string): Field => ({ kind: "int", max: 10_000_000, hint });
const people = (hint: string): Field => ({ kind: "int", max: 20, hint });
const age = (hint: string): Field => ({ kind: "int", max: 120, hint });
const description = (hint: string): Field => ({ kind: "text", max: 4000, hint });

const FIELDS: Record<FillableKey, Field> = {
  title: {
    kind: "text",
    max: 80,
    hint: "short Turkish title, max 80 characters; write one if the text has none",
  },
  category: {
    kind: "choice",
    options: CATEGORIES,
    hint: "room = a room in a shared flat, studio = a studio flat, flat = a whole flat",
  },
  rental_term: {
    kind: "choice",
    options: RENTAL_TERMS,
    hint: "open_ended unless an end date is given; sublet when the owner rents out their own room for a while",
  },
  neighborhood: { kind: "text", max: 120, hint: "mahalle, without the word Mahallesi" },
  street: { kind: "text", max: 160, hint: "street or avenue name" },
  building_no: { kind: "text", max: 20, hint: "building number" },
  available_from: { kind: "date", hint: "move-in date" },
  available_to: { kind: "date", hint: "end date, only for fixed-term or sublet" },
  building_type: { kind: "choice", options: BUILDING_TYPES, hint: "apartment, site/complex, detached house, residence" },
  floor: { kind: "choice", options: FLOORS, hint: "floor; basement = bodrum, ground = giriş/zemin, garden = bahçe katı" },
  room_size_m2: { kind: "int", max: 500, hint: "size of the room in m²" },
  flat_size_m2: { kind: "int", max: 2000, hint: "size of the whole flat in m²" },
  room_layout: { kind: "choice", options: ROOM_LAYOUTS, hint: "Turkish layout like 3+1" },
  transit_walk_min: { kind: "int", max: 240, hint: "minutes on foot to the nearest bus, metro or dolmuş stop" },
  building_age: { kind: "choice", options: BUILDING_AGES, hint: "building age in years" },
  rent: money("monthly rent for this room or flat in TL"),
  dues: money("monthly aidat in TL"),
  utilities_estimate: money("monthly bills (electricity, water, gas, internet) in TL"),
  other_costs: money("other monthly costs in TL"),
  deposit: { kind: "int", max: 100_000_000, hint: "depozito in TL" },
  utilities_included: { kind: "bool", hint: "true when bills are included in the rent" },
  household_size: people("people living in the flat in total, including the new flatmate"),
  residents_female: people("women living there now, not counting the new flatmate"),
  residents_male: people("men living there now, not counting the new flatmate"),
  residents_age_min: age("youngest current resident's age"),
  residents_age_max: age("oldest current resident's age"),
  wanted_gender: { kind: "choice", options: ["any", "female", "male"], hint: "who is wanted as flatmate" },
  wanted_age_min: age("minimum age wanted"),
  wanted_age_max: age("maximum age wanted"),
  smoking: { kind: "choice", options: ["allowed", "balcony", "not_allowed"], hint: "smoking rule" },
  has_pets: { kind: "bool", hint: "true when a pet already lives in the flat" },
  languages: { kind: "list", options: LANGUAGES, hint: "languages spoken in the flat" },
  household_types: {
    kind: "list",
    options: [...HOUSEHOLD_TYPES, ...EXTRA_HOUSEHOLD_TYPES],
    hint: "student = students, employed = working people, women/men/mixed = who lives there",
  },
  desc_room: description("about the room and flat, in the owner's own Turkish words"),
  desc_location: description("about the area and transport, owner's words"),
  desc_household: description("about the flatmates and life at home, owner's words"),
  desc_other: description("anything else, owner's words"),
  furnishing: { kind: "choice", options: ["furnished", "partial", "unfurnished"], hint: "eşyalı, yarı eşyalı, eşyasız" },
  heating: { kind: "choice", options: HEATING_TYPES, hint: "kombi, merkezi, soba, klima, yerden ısıtma" },
  internet_type: { kind: "choice", options: INTERNET_TYPES, hint: "internet connection" },
  internet_speed: { kind: "choice", options: INTERNET_SPEEDS, hint: "Mbit, round down to one of the options" },
  bathroom: { kind: "list", options: BATHROOM_FEATURES, hint: "küvet, duş, private = own bathroom" },
  flooring: { kind: "choice", options: FLOORING_TYPES, hint: "floor covering" },
  amenities: {
    kind: "list",
    options: AMENITIES,
    hint: "only what the text says exists",
  },
  sublet_permission: {
    kind: "bool",
    hint: "true only when the text says the landlord allows subletting",
  },
};

function describe(key: string, field: Field): string {
  switch (field.kind) {
    case "text":
      return `- ${key} (text): ${field.hint}`;
    case "int":
      return `- ${key} (whole number): ${field.hint}`;
    case "date":
      return `- ${key} (YYYY-MM-DD): ${field.hint}`;
    case "bool":
      return `- ${key} (true/false): ${field.hint}`;
    case "choice":
      return `- ${key} (one of ${field.options.join(", ")}): ${field.hint}`;
    case "list":
      return `- ${key} (array of ${field.options.join(", ")}): ${field.hint}`;
  }
}

/** The text the admin pastes into claude.ai. */
export function buildClaudePrompt(ownerText: string, today: string): string {
  const fields = Object.entries(FIELDS).map(([key, field]) => describe(key, field));

  return [
    "Turn this Turkish flatshare listing into JSON for a listing form.",
    "",
    "Rules:",
    "- Answer with one JSON object only, in a ```json code block, and nothing else.",
    "- Leave out every field the text does not clearly state. Do not guess.",
    "- Money is in Turkish lira as a whole number: \"8.500 TL\" becomes 8500.",
    `- Today is ${today}. Turn relative dates like "hemen" or "1 Şubat" into YYYY-MM-DD.`,
    "- Descriptions keep the owner's own words in Turkish. Remove phone numbers, email addresses, links, social media handles and people's surnames from them.",
    "- \"district\" is the ilçe name, like Çankaya or Yenimahalle.",
    "",
    "Fields:",
    "- district (text): ilçe name",
    ...fields,
    "",
    "Listing text:",
    '"""',
    ownerText.trim(),
    '"""',
  ].join("\n");
}

export type PasteResult = {
  values: Partial<ListingFormValues>;
  district: string | null;
  filled: number;
};

/** Reads Claude's answer. Anything unexpected is dropped, never trusted. */
export function parseClaudeAnswer(answer: string): PasteResult | null {
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start < 0 || end <= start) return null;

  let data: unknown;
  try {
    data = JSON.parse(answer.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const input = data as Record<string, unknown>;

  const values: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(FIELDS)) {
    const value = readField(field, input[key]);
    if (value !== undefined) values[key] = value;
  }

  const district =
    typeof input.district === "string" && input.district.trim()
      ? input.district.trim().slice(0, 60)
      : null;

  return {
    values: values as Partial<ListingFormValues>,
    district,
    filled: Object.keys(values).length + (district ? 1 : 0),
  };
}

function readField(field: Field, raw: unknown): unknown {
  if (raw === null || raw === undefined || raw === "") return undefined;

  switch (field.kind) {
    case "text":
      return typeof raw === "string" ? raw.trim().slice(0, field.max) : undefined;
    case "int": {
      const number =
        typeof raw === "number"
          ? raw
          : typeof raw === "string"
            ? Number(raw.replace(/[.\s]/g, "").replace(",", "."))
            : Number.NaN;
      if (!Number.isFinite(number) || number < 0 || number > field.max) return undefined;
      return String(Math.round(number));
    }
    case "date":
      return typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
    case "bool":
      return typeof raw === "boolean" ? raw : undefined;
    case "choice": {
      const value = String(raw);
      return field.options.includes(value) ? value : undefined;
    }
    case "list": {
      if (!Array.isArray(raw)) return undefined;
      const items = raw.map(String).filter((item) => field.options.includes(item));
      return items.length > 0 ? [...new Set(items)] : undefined;
    }
  }
}
