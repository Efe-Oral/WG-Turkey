import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildOwnerNotice, type ConsentChannel } from "./owner";

export type ProxyListingItem = {
  listingId: string;
  publicNumber: number;
  slug: string;
  title: string;
  status: string;
  ownerName: string | null;
  ownerEmail: string | null;
  /** The owner has logged in at least once since the listing was entered. */
  ownerActive: boolean;
  channel: ConsentChannel;
  consentOn: string;
  note: string | null;
  notifiedAt: string | null;
  /** Ready to paste into WhatsApp or Instagram, once the listing is live. */
  notice: string | null;
};

export async function getProxyListings(): Promise<ProxyListingItem[]> {
  const db = createAdminClient();

  const { data: rows } = await db
    .from("proxy_listings")
    .select("listing_id, owner_id, consent_channel, consent_on, consent_note, owner_notified_at, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (!rows || rows.length === 0) return [];

  const ownerIds = [...new Set(rows.map((row) => row.owner_id))];
  const [{ data: listings }, { data: profiles }, { data: auth }] = await Promise.all([
    db
      .from("listings")
      .select("id, public_number, slug, title, status")
      .in("id", rows.map((row) => row.listing_id)),
    db.from("profiles").select("id, first_name").in("id", ownerIds),
    db.auth.admin.listUsers({ perPage: 1000 }),
  ]);

  const listingById = new Map((listings ?? []).map((listing) => [listing.id, listing]));
  const nameById = new Map((profiles ?? []).map((profile) => [profile.id, profile.first_name]));
  const userById = new Map((auth?.users ?? []).map((user) => [user.id, user]));

  const items = await Promise.all(
    rows.map(async (row): Promise<ProxyListingItem | null> => {
      const listing = listingById.get(row.listing_id);
      if (!listing) return null;
      const user = userById.get(row.owner_id);
      const notice =
        listing.status === "active" ? await buildOwnerNotice(listing.id) : null;

      return {
        listingId: listing.id,
        publicNumber: listing.public_number,
        slug: listing.slug,
        title: listing.title,
        status: listing.status,
        ownerName: nameById.get(row.owner_id) ?? null,
        ownerEmail: user?.email ?? null,
        ownerActive: Boolean(user?.last_sign_in_at),
        channel: row.consent_channel,
        consentOn: row.consent_on,
        note: row.consent_note,
        notifiedAt: row.owner_notified_at,
        notice: notice?.text ?? null,
      };
    }),
  );

  return items.filter((item): item is ProxyListingItem => item !== null);
}

export type ProxyOwner = {
  name: string | null;
  email: string | null;
  channel: ConsentChannel;
  consentOn: string;
};

/** Who the admin is acting for on the edit page. */
export async function getProxyOwner(listingId: string): Promise<ProxyOwner | null> {
  const db = createAdminClient();

  const { data: row } = await db
    .from("proxy_listings")
    .select("owner_id, consent_channel, consent_on")
    .eq("listing_id", listingId)
    .maybeSingle();
  if (!row) return null;

  const [{ data: profile }, { data: auth }] = await Promise.all([
    db.from("profiles").select("first_name").eq("id", row.owner_id).maybeSingle(),
    db.auth.admin.getUserById(row.owner_id),
  ]);

  return {
    name: profile?.first_name ?? null,
    email: auth.user?.email ?? null,
    channel: row.consent_channel,
    consentOn: row.consent_on,
  };
}
