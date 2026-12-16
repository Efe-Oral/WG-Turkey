import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUser, testEmail } from "../helpers/auth";
import { adminDb } from "../helpers/env";

test.setTimeout(90_000);

test.describe("result cards", () => {
  test("show an icon row and the nearest campus", async ({ page }) => {
    await page.goto("/ankara");
    const card = page.locator("main article").first();
    await expect(card.getByText(/: [\d,]+ km$/)).toBeVisible();
    await expect(page.getByRole("list", { name: "Öne çıkan özellikler" }).first()).toBeVisible();
  });
});

test.describe("campus filter", () => {
  test("narrows the results and shows the distance to that campus", async ({ page }) => {
    await page.goto("/ankara?kampus=aybu-cinnah&mesafe=2");
    const count = Number((await page.getByText(/^\d+ ilan$/).innerText()).split(" ")[0]);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(40);

    // Every card measures to the chosen campus, within the chosen distance.
    const distances = await page
      .locator("main article")
      .getByText(/^Yıldırım Beyazıt Cinnah: /)
      .allInnerTexts();
    expect(distances.length).toBeGreaterThan(0);
    for (const text of distances) {
      expect(Number(text.split(": ")[1]!.replace(" km", "").replace(",", "."))).toBeLessThanOrEqual(2.1);
    }
  });
});

test.describe("map view", () => {
  test("the toggle shows a map with a preview per listing", async ({ page }) => {
    await page.goto("/ankara");
    await page.getByRole("link", { name: "Harita" }).click();
    await expect(page).toHaveURL(/gorunum=harita/);
    await expect(page.getByTestId("results-map")).toBeVisible();

    const dot = page.locator('path.leaflet-interactive[fill="#35E5FD"]').first();
    await expect(dot).toBeAttached({ timeout: 15_000 });
    await dot.click({ force: true });
    await expect(page.locator(".leaflet-popup-content a")).toContainText("TL");

    await page.getByRole("link", { name: "Liste" }).click();
    await expect(page).not.toHaveURL(/gorunum/);
    await expect(page.locator("main article").first()).toBeVisible();
  });

  test("has no axe violations", async ({ page }) => {
    await page.goto("/ankara?gorunum=harita");
    await expect(page.getByTestId("results-map")).toBeVisible();
    const results = await new AxeBuilder({ page }).exclude(".leaflet-container").analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe("listing detail", () => {
  test("shows campus distances, the owner's commute and household icons", async ({ page }) => {
    const userId = await createTestUser(testEmail("kampus"), { firstName: "Kerem", lastName: "Kampüs" });
    const [{ data: place }, { data: campus }] = await Promise.all([
      adminDb.from("listings").select("province_id, district_id, lat, lng").eq("status", "active").not("lat", "is", null).limit(1).single(),
      adminDb.from("campuses").select("id, name").eq("slug", "odtu").single(),
    ]);

    try {
      const { data: listing } = await adminDb
        .from("listings")
        .insert({
          owner_id: userId,
          status: "active",
          category: "room",
          title: `Kampüs testi ${Date.now()}`,
          slug: "kampus-testi",
          province_id: place!.province_id,
          district_id: place!.district_id,
          lat: place!.lat,
          lng: place!.lng,
          rent: 9000,
          household_size: 3,
          residents_female: 1,
          residents_male: 1,
          smoking: "not_allowed",
          has_pets: true,
          commute_campus_id: campus!.id,
          commute_mode: "metro",
          commute_min: 15,
          published_at: new Date().toISOString(),
        })
        .select("public_number")
        .single();

      await page.goto(`/ilan/${listing!.public_number}-kampus-testi`);
      await expect(page.getByRole("heading", { name: "Kampüslere uzaklık" })).toBeVisible();
      await expect(page.getByText(`${campus!.name}: 15 dk, metroyla`)).toBeVisible();
      await expect(page.getByText("Evde evcil hayvan var")).toBeVisible();
      await expect(page.getByText("Ev sakinleri: 1 kadın, 1 erkek")).toBeVisible();
    } finally {
      await deleteTestUser(userId);
    }
  });

  test("a half-filled commute note is dropped, not rejected", async () => {
    const { listingRowSchema, EMPTY_FORM } = await import("../../src/lib/listings/schema");
    const row = listingRowSchema.parse({ ...EMPTY_FORM, commute_mode: "bus", commute_min: "20" });
    expect(row.commute_mode).toBeNull();
    expect(row.commute_min).toBeNull();
  });
});
