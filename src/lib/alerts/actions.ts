"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveViewer } from "@/lib/auth/viewer";
import { getDistricts } from "@/lib/geo";
import { buildResultsHref } from "@/lib/listings/filters";
import { resolveResultsRoute, type ResultsParams } from "@/lib/listings/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { readUnsubscribeToken } from "./token";

/** Enough for several districts or categories, small enough to stay useful. */
const MAX_ALERTS_PER_USER = 10;

const UNIQUE_VIOLATION = "23505";

const inputSchema = z.object({
  href: z.string().startsWith("/").max(2000),
  label: z.string().trim().min(1).max(300),
});

export type AlertResult = { ok: true } | { ok: false; error: "auth" | "invalid" | "limit" };

/** "/ankara/cankaya/oda?kira=9000" back into route params and query. */
function splitHref(href: string): { params: ResultsParams; query: Record<string, string> } | null {
  if (href.startsWith("//")) return null;

  const url = new URL(href, "http://localhost");
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(url.searchParams);

  if (parts.length === 1) return { params: { il: parts[0]! }, query };
  if (parts.length === 2) return { params: { il: parts[0]!, segment: parts[1] }, query };
  if (parts.length === 3) {
    return { params: { il: parts[0]!, ilce: parts[1], kategori: parts[2] }, query };
  }
  return null;
}

/** Saves the search on screen. The daily job emails what is new since the last email. */
export async function createSearchAlert(input: {
  href: string;
  label: string;
}): Promise<AlertResult> {
  const viewer = await getActiveViewer();
  if (!viewer) return { ok: false, error: "auth" };

  const parsed = inputSchema.safeParse(input);
  const split = parsed.success ? splitHref(parsed.data.href) : null;
  const route = split ? await resolveResultsRoute(split.params, split.query) : null;
  if (!parsed.success || !route) return { ok: false, error: "invalid" };

  const { province, filters } = route;
  // Page, sort and map view do not change which listings are new.
  const stored: Partial<typeof filters> = { ...filters };
  delete stored.page;
  delete stored.sort;
  delete stored.view;
  const districts = await getDistricts(province.id);
  const districtIds = districts
    .filter((district) => filters.districts.includes(district.slug))
    .map((district) => district.id);

  const db = createAdminClient();
  const { count } = await db
    .from("search_alerts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", viewer.id);
  if ((count ?? 0) >= MAX_ALERTS_PER_USER) return { ok: false, error: "limit" };

  const { error } = await db.from("search_alerts").insert({
    user_id: viewer.id,
    province_id: province.id,
    district_ids: districtIds,
    filters: stored,
    href: buildResultsHref(province.slug, { ...filters, page: 1, sort: "newest", view: undefined }),
    label: parsed.data.label,
  });

  // Saving the same search twice is fine: the first alert already covers it.
  if (error && error.code !== UNIQUE_VIOLATION) return { ok: false, error: "invalid" };

  revalidatePath("/hesabim/alarmlar");
  return { ok: true };
}

export async function deleteSearchAlert(alertId: string): Promise<{ ok: boolean }> {
  const viewer = await getActiveViewer();
  if (!viewer || !z.uuid().safeParse(alertId).success) return { ok: false };

  const { error } = await createAdminClient()
    .from("search_alerts")
    .delete()
    .eq("id", alertId)
    .eq("user_id", viewer.id);

  revalidatePath("/hesabim/alarmlar");
  return { ok: !error };
}

/** The email's unsubscribe link: no login needed, the signed token is the proof. */
export async function deleteSearchAlertFromToken(token: string): Promise<{ ok: boolean }> {
  const alertId = readUnsubscribeToken(token);
  if (!alertId || !z.uuid().safeParse(alertId).success) return { ok: false };

  const { error } = await createAdminClient().from("search_alerts").delete().eq("id", alertId);
  return { ok: !error };
}
