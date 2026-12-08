import { NextResponse, type NextRequest } from "next/server";
import { createUnsubscribeUrl } from "@/lib/alerts/token";
import { sendEmail } from "@/lib/email/send";
import { formatMonthlyPrice } from "@/lib/format";
import { EMPTY_FILTERS, type SearchFilters } from "@/lib/listings/filters";
import { searchListings } from "@/lib/listings/search";
import type { ListingSummary } from "@/lib/listings/types";
import { listingPath } from "@/lib/listings/urls";
import { absoluteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

/** One email shows at most this many; the "see all" link covers the rest. */
const MAX_PER_EMAIL = 10;

type Alert = {
  id: string;
  user_id: string;
  province_id: string;
  district_ids: string[];
  filters: Partial<SearchFilters>;
  href: string;
  label: string;
  last_sent_at: string | null;
  created_at: string;
};

/** Listings in the saved search published after the alert last went out. */
async function findNewListings(alert: Alert): Promise<ListingSummary[]> {
  const since = new Date(alert.last_sent_at ?? alert.created_at).getTime();
  const result = await searchListings(alert.province_id, alert.district_ids, {
    ...EMPTY_FILTERS,
    ...alert.filters,
    // A week back covers missed runs; the date check below drops anything sent.
    postedWithin: 7,
    sort: "newest",
    page: 1,
  });

  return result.listings.filter(
    (listing) => new Date(listing.published_at).getTime() > since,
  );
}

function emailText(alert: Alert, listings: ListingSummary[]): string {
  const lines = listings.slice(0, MAX_PER_EMAIL).map((listing) =>
    [
      `- ${listing.title}`,
      `  ${formatMonthlyPrice(listing.total_monthly, "tr")} · ${listing.district_name}`,
      `  ${absoluteUrl(listingPath(listing))}`,
    ].join("\n"),
  );

  return [
    `"${alert.label}" aramana uyan yeni ilanlar:`,
    "",
    ...lines,
    "",
    `Tümünü gör: ${absoluteUrl(alert.href)}`,
    "",
    `Bu alarmı kapat: ${createUnsubscribeUrl(alert.id)}`,
    `Alarmlarını yönet: ${absoluteUrl("/hesabim/alarmlar")}`,
  ].join("\n");
}

/**
 * Called once a day by Vercel Cron (vercel.json). Emails each saved search the
 * listings published since its last email. Nothing new means no email.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse(null, { status: 401 });
  }

  const db = createAdminClient();
  const { data: alerts } = await db
    .from("search_alerts")
    .select(
      "id, user_id, province_id, district_ids, filters, href, label, last_sent_at, created_at",
    )
    .returns<Alert[]>();

  let matched = 0;
  let sent = 0;

  for (const alert of alerts ?? []) {
    const listings = await findNewListings(alert);
    if (listings.length === 0) continue;
    matched += 1;

    const { data } = await db.auth.admin.getUserById(alert.user_id);
    if (!data.user?.email) continue;

    const ok = await sendEmail({
      to: data.user.email,
      subject: `EvArkadaşıAra: "${alert.label}" için ${listings.length} yeni ilan`,
      text: emailText(alert, listings),
    });

    // Only a delivered email moves the window, so nothing is skipped.
    if (ok) {
      sent += 1;
      await db
        .from("search_alerts")
        .update({ last_sent_at: new Date().toISOString() })
        .eq("id", alert.id);
    }
  }

  return NextResponse.json({ alerts: alerts?.length ?? 0, matched, sent });
}
