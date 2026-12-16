"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveViewer, type Viewer } from "@/lib/auth/viewer";
import { logEvent } from "@/lib/events/log";
import { EMPTY_FORM, listingRowSchema } from "@/lib/listings/schema";
import { DEFAULT_CITY } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { CONSENT_CHANNELS, isProxyListing, notifyProxyOwner } from "./owner";

async function requireAdmin(): Promise<Viewer | null> {
  const viewer = await getActiveViewer();
  return viewer?.profile.role === "admin" ? viewer : null;
}

const startSchema = z.object({
  email: z.email().trim().toLowerCase().max(254),
  firstName: z.string().trim().min(1).max(50),
  channel: z.enum(CONSENT_CHANNELS),
  consentOn: z.iso.date(),
  note: z.string().trim().max(500),
});

export type StartProxyInput = z.input<typeof startSchema>;

export type StartProxyResult =
  | { ok: true; publicNumber: number }
  | { ok: false; error: "invalid" | "ownEmail" | "banned" | "failed" };

/**
 * Finds or creates the owner's account, then opens an empty draft that belongs
 * to the owner. The admin fills it in on the next page.
 */
export async function startProxyListing(input: StartProxyInput): Promise<StartProxyResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: "failed" };

  const parsed = startSchema.safeParse(input);
  const today = new Date().toISOString().slice(0, 10);
  if (!parsed.success || parsed.data.consentOn > today) {
    return { ok: false, error: "invalid" };
  }
  const { email, firstName, channel, consentOn, note } = parsed.data;
  if (email === admin.email?.toLowerCase()) return { ok: false, error: "ownEmail" };

  const db = createAdminClient();

  const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
  let ownerId = users?.users.find((user) => user.email?.toLowerCase() === email)?.id;

  if (!ownerId) {
    // Confirmed already: the owner proves the address by logging in with it.
    const { data: created, error } = await db.auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (error || !created.user) return { ok: false, error: "failed" };
    ownerId = created.user.id;
  }

  const { data: profile } = await db
    .from("profiles")
    .select("first_name, banned_at")
    .eq("id", ownerId)
    .maybeSingle();
  if (!profile) return { ok: false, error: "failed" };
  if (profile.banned_at) return { ok: false, error: "banned" };
  if (!profile.first_name) {
    await db.from("profiles").update({ first_name: firstName }).eq("id", ownerId);
  }

  const { data: city } = await db
    .from("provinces")
    .select("id")
    .eq("slug", DEFAULT_CITY)
    .maybeSingle();

  const row = listingRowSchema.parse({ ...EMPTY_FORM, province_id: city?.id ?? "" });
  const { data: listing, error: insertError } = await db
    .from("listings")
    .insert({ ...row, slug: "", word_count: 0, owner_id: ownerId })
    .select("id, public_number")
    .single();
  if (insertError) return { ok: false, error: "failed" };

  const { error: proxyError } = await db.from("proxy_listings").insert({
    listing_id: listing.id,
    owner_id: ownerId,
    posted_by: admin.id,
    consent_channel: channel,
    consent_on: consentOn,
    consent_note: note || null,
  });
  if (proxyError) {
    await db.from("listings").delete().eq("id", listing.id);
    return { ok: false, error: "failed" };
  }

  await logEvent({ name: "listing_draft_created", userId: ownerId, listingId: listing.id });
  revalidatePath("/admin/sahibi-adina");

  return { ok: true, publicNumber: listing.public_number };
}

/** Sends the "your listing is live" email again. */
export async function resendOwnerNotice(listingId: string): Promise<{ ok: boolean }> {
  if (!(await requireAdmin())) return { ok: false };
  if (!z.uuid().safeParse(listingId).success || !(await isProxyListing(listingId))) {
    return { ok: false };
  }

  const ok = await notifyProxyOwner(listingId);
  revalidatePath("/admin/sahibi-adina");

  return { ok };
}
