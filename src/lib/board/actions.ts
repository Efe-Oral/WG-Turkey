"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveViewer } from "@/lib/auth/viewer";
import { createClient } from "@/lib/supabase/server";

/** Plenty for any flat hunt, and the board still fits a screen. */
const MAX_COLUMNS = 10;

const BOARD_PATH = "/hesabim/favoriler";
const nameSchema = z.string().trim().min(1).max(40);
const idSchema = z.uuid();

type Result = { ok: true } | { ok: false; error: "invalid" | "limit" | "failed" };

export async function createColumn(
  name: string,
): Promise<{ ok: true; id: string } | { ok: false; error: "invalid" | "limit" | "failed" }> {
  const viewer = await getActiveViewer();
  const parsed = nameSchema.safeParse(name);
  if (!viewer || !parsed.success) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const { count } = await supabase
    .from("favorite_columns")
    .select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_COLUMNS) return { ok: false, error: "limit" };

  const { data, error } = await supabase
    .from("favorite_columns")
    .insert({ user_id: viewer.id, name: parsed.data, position: count ?? 0 })
    .select("id")
    .single();

  revalidatePath(BOARD_PATH);
  return error || !data ? { ok: false, error: "failed" } : { ok: true, id: data.id };
}

export async function renameColumn(columnId: string, name: string): Promise<Result> {
  const viewer = await getActiveViewer();
  const parsed = nameSchema.safeParse(name);
  if (!viewer || !parsed.success || !idSchema.safeParse(columnId).success) {
    return { ok: false, error: "invalid" };
  }

  // Row Level Security limits this to the viewer's own columns.
  const { error } = await (await createClient())
    .from("favorite_columns")
    .update({ name: parsed.data })
    .eq("id", columnId);

  revalidatePath(BOARD_PATH);
  return error ? { ok: false, error: "failed" } : { ok: true };
}

/** Its cards go back to the first column, they are not removed. */
export async function deleteColumn(columnId: string): Promise<Result> {
  const viewer = await getActiveViewer();
  if (!viewer || !idSchema.safeParse(columnId).success) return { ok: false, error: "invalid" };

  const { error } = await (await createClient())
    .from("favorite_columns")
    .delete()
    .eq("id", columnId);

  revalidatePath(BOARD_PATH);
  return error ? { ok: false, error: "failed" } : { ok: true };
}

const moveSchema = z.object({
  columnId: idSchema.nullable(),
  /** The target column's cards in their new order, the moved one included. */
  order: z.array(idSchema).min(1).max(500),
});

/** Puts cards into a column in the given order (null is the first column). */
export async function moveCards(input: z.infer<typeof moveSchema>): Promise<Result> {
  const viewer = await getActiveViewer();
  const parsed = moveSchema.safeParse(input);
  if (!viewer || !parsed.success) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const { columnId, order } = parsed.data;

  if (columnId) {
    const { count } = await supabase
      .from("favorite_columns")
      .select("id", { count: "exact", head: true })
      .eq("id", columnId);
    if (!count) return { ok: false, error: "invalid" };
  }

  const results = await Promise.all(
    order.map((listingId, position) =>
      supabase
        .from("favorites")
        .update({ column_id: columnId, position })
        .eq("user_id", viewer.id)
        .eq("listing_id", listingId),
    ),
  );

  revalidatePath(BOARD_PATH);
  return results.some((result) => result.error) ? { ok: false, error: "failed" } : { ok: true };
}

export async function removeFavorite(listingId: string): Promise<Result> {
  const viewer = await getActiveViewer();
  if (!viewer || !idSchema.safeParse(listingId).success) return { ok: false, error: "invalid" };

  const { error } = await (await createClient())
    .from("favorites")
    .delete()
    .eq("user_id", viewer.id)
    .eq("listing_id", listingId);

  revalidatePath(BOARD_PATH);
  return error ? { ok: false, error: "failed" } : { ok: true };
}
