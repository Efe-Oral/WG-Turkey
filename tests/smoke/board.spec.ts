import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createTestUser, deleteTestUser, login, testEmail } from "../helpers/auth";
import { adminDb } from "../helpers/env";

test.setTimeout(120_000);

const SHOTS = process.env.SHOTS_DIR;

async function activeListings(count: number) {
  const { data } = await adminDb
    .from("listings")
    .select("id, title")
    .eq("status", "active")
    .order("published_at", { ascending: false })
    .limit(count);
  return data!;
}

/** Drags with real mouse steps, as dnd-kit needs pointer movement to start. */
async function drag(page: Page, from: string, to: string) {
  const source = page.locator("main").getByRole("link", { name: from, exact: true });
  const target = page.getByRole("region", { name: to }).locator("ul");
  const start = (await source.locator("xpath=ancestor::article").boundingBox())!;
  const end = (await target.boundingBox())!;

  await page.mouse.move(start.x + start.width / 2, start.y + 30);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2 + 10, start.y + 40, { steps: 5 });
  await page.mouse.move(end.x + end.width / 2, end.y + 40, { steps: 20 });
  await page.mouse.move(end.x + end.width / 2, end.y + 45, { steps: 5 });
  await page.mouse.up();
}

test.describe("favorites board", () => {
  test("columns are created from suggestions and cards move between them", async ({ page }) => {
    const email = testEmail("pano");
    const userId = await createTestUser(email, { firstName: "Pelin", lastName: "Pano" });
    const listings = await activeListings(3);

    try {
      await adminDb.from("favorites").insert(
        listings.map((listing) => ({ user_id: userId, listing_id: listing.id })),
      );
      await adminDb
        .from("listing_notes")
        .insert({ user_id: userId, listing_id: listings[0]!.id, note: "Metroya yakın, sor." });

      await login(page, email);
      await page.goto("/hesabim/favoriler");
      await expect(page.getByRole("heading", { level: 1, name: "Favorilerim" })).toBeVisible();
      const inbox = page.getByRole("region", { name: "Yeni kaydedilenler" });
      await expect(inbox.locator("article")).toHaveCount(3);
      await expect(page.getByText("Metroya yakın, sor.")).toBeVisible();

      await page.getByRole("button", { name: "Beğendim" }).click();
      const liked = page.getByRole("region", { name: "Beğendim" });
      await expect(liked).toBeVisible();

      await drag(page, listings[1]!.title, "Beğendim");
      await expect(liked.locator("article")).toHaveCount(1);
      await expect(inbox.locator("article")).toHaveCount(2);

      // The move is saved.
      await expect
        .poll(async () => {
          const { data } = await adminDb
            .from("favorites")
            .select("column_id")
            .eq("user_id", userId)
            .eq("listing_id", listings[1]!.id)
            .single();
          return data?.column_id ?? null;
        })
        .not.toBeNull();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/board.png`, fullPage: true });

      await page.reload();
      await expect(page.getByRole("region", { name: "Beğendim" }).locator("article")).toHaveCount(1);

      // Deleting a column sends its cards back to the first one.
      await page.getByRole("button", { name: "Beğendim sütununu sil" }).click();
      await expect(inbox.locator("article")).toHaveCount(3);
    } finally {
      await deleteTestUser(userId);
    }
  });

  test("a listing that is no longer live stays on the board, greyed out", async ({ page }) => {
    const email = testEmail("panogri");
    const userId = await createTestUser(email, { firstName: "Gül", lastName: "Gri" });
    const ownerId = await createTestUser(testEmail("panosahip"));
    const { data: place } = await adminDb
      .from("listings")
      .select("province_id, district_id")
      .eq("status", "active")
      .limit(1)
      .single();

    try {
      const { data: listing } = await adminDb
        .from("listings")
        .insert({
          owner_id: ownerId,
          status: "rented",
          title: `Kiralanmış oda ${Date.now()}`,
          slug: "kiralanmis-oda",
          province_id: place!.province_id,
          district_id: place!.district_id,
          rent: 8000,
          published_at: new Date().toISOString(),
          rented_at: new Date().toISOString(),
        })
        .select("id, title")
        .single();
      await adminDb.from("favorites").insert({ user_id: userId, listing_id: listing!.id });

      await login(page, email);
      await page.goto("/hesabim/favoriler");
      const card = page.locator("article").filter({ hasText: listing!.title });
      await expect(card).toBeVisible();
      await expect(card.getByText("Artık yayında değil")).toBeVisible();

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    } finally {
      await deleteTestUser(userId);
      await deleteTestUser(ownerId);
    }
  });
});

test.describe("application message", () => {
  test("is saved once and offered in grey when writing to an owner", async ({ page }) => {
    const email = testEmail("basvuru");
    const userId = await createTestUser(email, { firstName: "Ayşe", lastName: "Başvuru" });
    const [listing] = await activeListings(1);
    const { data: numbered } = await adminDb
      .from("listings")
      .select("public_number")
      .eq("id", listing!.id)
      .single();
    const text = "Merhaba, ben Ayşe. Hacettepe'de okuyorum, düzenli ve sakin biriyim.";

    try {
      await login(page, email);
      await page.goto("/hesabim/sablonlar");
      await page.getByLabel("Başvuru mesajı", { exact: true }).fill(text);
      await page.getByRole("button", { name: "Kaydet" }).click();
      await expect(page.getByText("Başvuru mesajın kaydedildi.")).toBeVisible({ timeout: 15_000 });

      await page.goto(`/mesaj/yeni?ilan=${numbered!.public_number}`);
      const box = page.getByRole("textbox", { name: "Mesajın:" });
      await expect(box).toHaveAttribute("placeholder", text);
      await expect(box).toHaveValue("");

      await box.focus();
      await page.keyboard.press("Tab");
      await expect(box).toHaveValue(text);
    } finally {
      await deleteTestUser(userId);
    }
  });
});

test.describe("sublet", () => {
  test("needs the landlord's permission and shows a badge", async ({ page }) => {
    const ownerId = await createTestUser(testEmail("altkira"));
    const { data: place } = await adminDb
      .from("listings")
      .select("province_id, district_id")
      .eq("status", "active")
      .limit(1)
      .single();

    try {
      const { data: listing } = await adminDb
        .from("listings")
        .insert({
          owner_id: ownerId,
          status: "active",
          rental_term: "sublet",
          sublet_permission: true,
          title: `Yaz için alt kiralık oda ${Date.now()}`,
          slug: "alt-kiralik-oda",
          province_id: place!.province_id,
          district_id: place!.district_id,
          rent: 7000,
          available_from: "2027-06-15",
          available_to: "2027-09-15",
          published_at: new Date().toISOString(),
        })
        .select("public_number")
        .single();

      await page.goto("/ankara?sure=sublet");
      const card = page.locator("main article").filter({ hasText: "Yaz için alt kiralık oda" });
      await expect(card.getByText("Alt kiralama")).toBeVisible();

      await page.goto(`/ilan/${listing!.public_number}-alt-kiralik-oda`);
      await expect(page.getByText("Alt kiralama: 15.06.2027 - 15.09.2027")).toBeVisible();
    } finally {
      await deleteTestUser(ownerId);
    }
  });

  test("publishing a sublet without permission is refused", async () => {
    const { listingRowSchema, EMPTY_FORM, checkPublishable } = await import(
      "../../src/lib/listings/schema"
    );
    const row = listingRowSchema.parse({ ...EMPTY_FORM, rental_term: "sublet" });
    const fields = checkPublishable(row, 0).map((error: { field: string }) => error.field);
    expect(fields).toContain("sublet_permission");
    expect(fields).toContain("available_to");
  });
});
