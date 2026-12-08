import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, login, testEmail } from "../helpers/auth";
import { adminDb, env } from "../helpers/env";
import { TEST_CRON_SECRET } from "../helpers/constants";

test.setTimeout(90_000);

const DAY_MS = 86_400_000;

/** Mirrors src/lib/alerts/token.ts, so the test can follow an email link. */
function unsubscribePath(alertId: string): string {
  const secret = env.RENEW_TOKEN_SECRET ?? env.SUPABASE_SECRET_KEY!;
  const signature = createHmac("sha256", secret)
    .update(`search-alert-off.${alertId}`)
    .digest("base64url");
  return `/alarm-kapat?t=${alertId}.${signature}`;
}

test.describe("search alerts", () => {
  test("a visitor saves a search, sees it in the account and deletes it", async ({ page }) => {
    const email = testEmail("alarm");
    const userId = await createTestUser(email, { firstName: "Ali", lastName: "Alarm" });

    try {
      await login(page, email);
      await page.goto("/ankara/oda");
      const heading = await page.getByRole("heading", { level: 1 }).innerText();

      await page.getByRole("button", { name: "Alarm kur" }).click();
      await expect(page.getByText("Alarm kuruldu.")).toBeVisible({ timeout: 15_000 });

      const { data: saved } = await adminDb
        .from("search_alerts")
        .select("href, label, filters")
        .eq("user_id", userId);
      expect(saved).toHaveLength(1);
      expect(saved![0]!.href).toBe("/ankara/oda");
      expect(saved![0]!.label).toBe(heading);

      await page.goto("/hesabim/alarmlar");
      const row = page.getByRole("listitem").filter({ hasText: heading });
      await expect(row).toBeVisible();
      await row.getByRole("button", { name: /^Sil/ }).click();
      await expect(row).toHaveCount(0, { timeout: 15_000 });
    } finally {
      await deleteTestUser(userId);
    }
  });

  test("the daily job finds new listings and needs its secret", async ({ request }) => {
    expect((await request.get("/api/cron/search-alerts")).status()).toBe(401);

    const userId = await createTestUser(testEmail("alarmis"));
    const { data: place } = await adminDb
      .from("listings")
      .select("province_id, district_id")
      .eq("status", "active")
      .limit(1)
      .single();

    try {
      // A listing published just now, so the job has something new to find.
      await adminDb.from("listings").insert({
        owner_id: userId,
        status: "active",
        title: `Alarm testi ${Date.now()}`,
        slug: "alarm-testi",
        province_id: place!.province_id,
        district_id: place!.district_id,
        rent: 10000,
        published_at: new Date().toISOString(),
      });

      // Nothing sent for ten days, so this week's listings all count as new.
      const { data: alert } = await adminDb
        .from("search_alerts")
        .insert({
          user_id: userId,
          province_id: place!.province_id,
          filters: {},
          href: "/ankara",
          label: "Test alarmı",
          last_sent_at: new Date(Date.now() - 10 * DAY_MS).toISOString(),
        })
        .select("id")
        .single();

      const response = await request.get("/api/cron/search-alerts", {
        headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.alerts).toBeGreaterThanOrEqual(1);
      expect(body.matched).toBeGreaterThanOrEqual(1);
      // No email service in tests, so nothing is marked as sent.
      expect(body.sent).toBe(0);

      const { data: after } = await adminDb
        .from("search_alerts")
        .select("last_sent_at")
        .eq("id", alert!.id)
        .single();
      expect(new Date(after!.last_sent_at!).getTime()).toBeLessThan(Date.now() - 9 * DAY_MS);
    } finally {
      await deleteTestUser(userId);
    }
  });

  test("the email link turns an alert off without logging in", async ({ page }) => {
    const userId = await createTestUser(testEmail("alarmkapat"));
    const { data: place } = await adminDb
      .from("listings")
      .select("province_id")
      .eq("status", "active")
      .limit(1)
      .single();

    try {
      const { data: alert } = await adminDb
        .from("search_alerts")
        .insert({
          user_id: userId,
          province_id: place!.province_id,
          filters: {},
          href: "/ankara",
          label: "Kapatılacak alarm",
        })
        .select("id")
        .single();

      // A forged link does nothing.
      await page.goto(`/alarm-kapat?t=${alert!.id}.sahte`);
      await page.getByRole("button", { name: "Alarmı kapat" }).click();
      await expect(page.getByText("Bu bağlantı geçersiz")).toBeVisible({ timeout: 15_000 });

      await page.goto(unsubscribePath(alert!.id));
      await page.getByRole("button", { name: "Alarmı kapat" }).click();
      await expect(page.getByText("Alarm kapatıldı.")).toBeVisible({ timeout: 15_000 });

      const { count } = await adminDb
        .from("search_alerts")
        .select("id", { count: "exact", head: true })
        .eq("id", alert!.id);
      expect(count).toBe(0);
    } finally {
      await deleteTestUser(userId);
    }
  });
});
