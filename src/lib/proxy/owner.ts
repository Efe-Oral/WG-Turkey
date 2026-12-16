import "server-only";
import { sendEmail } from "@/lib/email/send";
import { listingPath } from "@/lib/listings/urls";
import { absoluteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

export const CONSENT_CHANNELS = [
  "whatsapp",
  "instagram",
  "facebook",
  "email",
  "phone",
  "in_person",
  "other",
] as const;
export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];

/** True when an admin entered this listing for its owner. */
export async function isProxyListing(listingId: string): Promise<boolean> {
  const { count } = await createAdminClient()
    .from("proxy_listings")
    .select("listing_id", { count: "exact", head: true })
    .eq("listing_id", listingId);

  return (count ?? 0) > 0;
}

export type OwnerNotice = { to: string; subject: string; text: string };

/**
 * What the owner is told once the listing is live. The admin can also copy it
 * into WhatsApp or Instagram, the channel the owner agreed on.
 */
export async function buildOwnerNotice(listingId: string): Promise<OwnerNotice | null> {
  const db = createAdminClient();

  const { data: listing } = await db
    .from("listings")
    .select("owner_id, title, public_number, slug, status")
    .eq("id", listingId)
    .maybeSingle();
  if (!listing || listing.status !== "active") return null;

  const [{ data: profile }, { data: auth }] = await Promise.all([
    db.from("profiles").select("first_name").eq("id", listing.owner_id).maybeSingle(),
    db.auth.admin.getUserById(listing.owner_id),
  ]);
  const email = auth.user?.email;
  if (!email) return null;

  const greeting = profile?.first_name ? `Merhaba ${profile.first_name},` : "Merhaba,";
  const text = [
    greeting,
    "",
    `Konuştuğumuz gibi "${listing.title}" ilanını EvArkadaşıAra'da yayınladık:`,
    absoluteUrl(listingPath(listing)),
    "",
    `İlgilenenlerin mesajları bu e-posta adresine (${email}) bildirim olarak gelir.`,
    `İlanını düzenlemek, durdurmak veya mesajlara cevap vermek için ${absoluteUrl("/hesabim/ilanlarim")} adresinden aynı e-posta adresiyle giriş yapman yeterli. Şifre yok, e-postana bir giriş bağlantısı gelir.`,
    "",
    "İlanın kaldırılmasını istersen bu mesaja cevap vermen yeterli.",
    "",
    "EvArkadaşıAra",
  ].join("\n");

  return { to: email, subject: "EvArkadaşıAra: ilanın yayında", text };
}

/** Emails the owner (when email is set up) and records the attempt. */
export async function notifyProxyOwner(listingId: string): Promise<boolean> {
  const notice = await buildOwnerNotice(listingId);
  if (!notice) return false;

  const sent = await sendEmail(notice);
  if (sent) {
    await createAdminClient()
      .from("proxy_listings")
      .update({ owner_notified_at: new Date().toISOString() })
      .eq("listing_id", listingId);
  }

  return sent;
}
