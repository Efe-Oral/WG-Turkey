import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type BoardCard = {
  listingId: string;
  columnId: string | null;
  position: number;
  publicNumber: number;
  slug: string;
  title: string;
  totalMonthly: number | null;
  place: string;
  coverPath: string | null;
  /** False once the listing is paused, rented or deleted: shown greyed out. */
  available: boolean;
  note: string | null;
  /** The viewer's conversation about this listing, if they wrote to the owner. */
  conversationId: string | null;
  unread: number;
};

export type BoardColumn = { id: string; name: string };

export type Board = { columns: BoardColumn[]; cards: BoardCard[] };

/** Everything the favorites board shows, for the logged-in viewer only. */
export async function getBoard(): Promise<Board | null> {
  const viewer = await getViewer();
  if (!viewer) return null;

  const supabase = await createClient();
  const [{ data: columns }, { data: favorites }] = await Promise.all([
    supabase
      .from("favorite_columns")
      .select("id, name")
      .order("position")
      .order("created_at"),
    supabase
      .from("favorites")
      .select("listing_id, column_id, position, created_at")
      .order("position")
      .order("created_at", { ascending: false }),
  ]);

  const ids = (favorites ?? []).map((row) => row.listing_id);
  if (ids.length === 0) return { columns: columns ?? [], cards: [] };

  // The public view covers live, paused and rented listings. Deleted ones only
  // need a title to stay recognisable, read here with the service key.
  const [{ data: visible }, { data: notes }, { data: conversations }] = await Promise.all([
    supabase
      .from("public_listings")
      .select("id, public_number, slug, title, total_monthly, district_name, neighborhood, cover_path, status")
      .in("id", ids),
    supabase.from("listing_notes").select("listing_id, note").in("listing_id", ids),
    supabase
      .from("conversations")
      .select("id, listing_id, seeker_unread")
      .eq("seeker_id", viewer.id)
      .in("listing_id", ids),
  ]);

  const shown = new Map((visible ?? []).map((row) => [row.id, row]));
  const missing = ids.filter((id) => !shown.has(id));
  const { data: gone } = missing.length
    ? await createAdminClient()
        .from("listings")
        .select("id, public_number, slug, title")
        .in("id", missing)
    : { data: [] };
  const goneById = new Map((gone ?? []).map((row) => [row.id, row]));
  const noteById = new Map((notes ?? []).map((row) => [row.listing_id, row.note]));
  const chatById = new Map((conversations ?? []).map((row) => [row.listing_id, row]));

  const cards = (favorites ?? []).flatMap((favorite): BoardCard[] => {
    const live = shown.get(favorite.listing_id);
    const old = goneById.get(favorite.listing_id);
    const base = live ?? old;
    if (!base) return [];
    const chat = chatById.get(favorite.listing_id);

    return [
      {
        listingId: favorite.listing_id,
        columnId: favorite.column_id,
        position: favorite.position,
        publicNumber: base.public_number,
        slug: base.slug,
        title: base.title,
        totalMonthly: live?.total_monthly ?? null,
        place: live ? [live.district_name, live.neighborhood].filter(Boolean).join(", ") : "",
        coverPath: live?.cover_path ?? null,
        available: live?.status === "active",
        note: noteById.get(favorite.listing_id) ?? null,
        conversationId: chat?.id ?? null,
        unread: chat?.seeker_unread ?? 0,
      },
    ];
  });

  return { columns: columns ?? [], cards };
}
