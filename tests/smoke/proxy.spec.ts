import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { createTestUser, deleteTestUser, login, testEmail } from "../helpers/auth";
import { adminDb } from "../helpers/env";

test.setTimeout(180_000);

const OWNER_TEXT =
  "Merhaba, Bahçelievler 7. Caddede 3+1 evimizde bir oda boşalıyor. Kira 9.500 TL, faturalar yaklaşık 1.500 TL. Odamız 14 metrekare, eşyalı. Evde iki öğrenci var. 0532 111 22 33";

const DESCRIPTION = Array.from({ length: 8 }, () => "Oda geniş, aydınlık ve sessiz bir sokakta.").join(" ");

/** What Claude might answer, including a code fence and junk it must ignore. */
function claudeAnswer(today: string): string {
  const data = {
    district: "Çankaya",
    title: "Bahçelievler'de eşyalı oda",
    category: "room",
    neighborhood: "Bahçelievler",
    street: "7. Cadde",
    available_from: today,
    room_size_m2: 14,
    room_layout: "3+1",
    rent: "9.500",
    utilities_estimate: 1500,
    household_size: 3,
    residents_male: 1,
    residents_female: 1,
    wanted_gender: "any",
    household_types: ["student", "not-a-type"],
    furnishing: "furnished",
    desc_room: DESCRIPTION,
    heating: "nuclear",
    owner_phone: "0532 111 22 33",
  };
  return `İşte form verisi:\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\``;
}

async function jpeg(shade: number): Promise<Buffer> {
  return sharp({
    create: { width: 1200, height: 900, channels: 3, background: { r: shade, g: shade, b: shade } },
  })
    .jpeg()
    .toBuffer();
}

test.describe("post on behalf", () => {
  test("an admin enters a consenting owner's listing with the paste helper", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    const adminEmail = testEmail("vekil-admin");
    const ownerEmail = testEmail("vekil-sahip");
    const adminId = await createTestUser(adminEmail, { firstName: "Ada", lastName: "Admin" });
    await adminDb.from("profiles").update({ role: "admin" }).eq("id", adminId);
    let ownerId: string | undefined;

    try {
      await login(page, adminEmail);
      await page.goto("/admin/sahibi-adina");
      await expect(page.getByRole("heading", { level: 1, name: "Sahibi adına ilan" })).toBeVisible();

      const axe = await new AxeBuilder({ page }).analyze();
      expect(axe.violations).toEqual([]);

      await page.getByRole("textbox", { name: "İlan sahibinin e-postası *" }).fill(ownerEmail);
      await page.getByRole("textbox", { name: "İlan sahibinin adı *" }).fill("Selin");
      await page.getByRole("combobox", { name: "Onay nereden geldi *" }).selectOption("instagram");
      await page.getByRole("checkbox").check();
      await page.getByRole("button", { name: "İlanı doldurmaya başla" }).click();

      await expect(page).toHaveURL(/\/admin\/sahibi-adina\/\d+$/, { timeout: 20_000 });
      await expect(page.getByText(`Selin (${ownerEmail}) adına dolduruyorsun.`)).toBeVisible();

      // Copy for Claude puts the owner's text inside the instructions.
      await page.getByRole("textbox", { name: "İlan sahibinin metni" }).fill(OWNER_TEXT);
      await page.getByRole("button", { name: "Claude için kopyala" }).click();
      await expect(page.getByText("Kopyalandı.")).toBeVisible();
      const prompt = await page.evaluate(() => navigator.clipboard.readText());
      expect(prompt).toContain("Bahçelievler 7. Caddede");
      expect(prompt).toContain("Remove phone numbers");

      const today = new Date().toISOString().slice(0, 10);
      await page.getByRole("textbox", { name: "Claude'un cevabı" }).fill(claudeAnswer(today));
      await page.getByRole("button", { name: "Forma uygula" }).click();
      await expect(page.getByText(/alan dolduruldu/)).toBeVisible();

      await expect(page.getByRole("textbox", { name: "İlan başlığı *" })).toHaveValue(
        "Bahçelievler'de eşyalı oda",
      );
      await expect(page.getByRole("spinbutton", { name: "Kira (TL) *" })).toHaveValue("9500");
      await expect(
        page.getByRole("combobox", { name: "İlçe *" }).locator("option:checked"),
      ).toHaveText("Çankaya");
      await expect(page.getByRole("checkbox", { name: "Öğrenci evi" })).toBeChecked();

      const files = await Promise.all(
        [90, 140, 190].map(async (shade, index) => ({
          name: `foto-${index}.jpg`,
          mimeType: "image/jpeg",
          buffer: await jpeg(shade),
        })),
      );
      await page.getByTestId("photo-input").setInputFiles(files);
      await expect(page.getByTestId("photo-tile")).toHaveCount(3, { timeout: 30_000 });

      await page.getByRole("button", { name: "Yayınla" }).click();
      await expect(page).toHaveURL(/\/admin\/sahibi-adina\?yayinlandi=\d+/, { timeout: 30_000 });
      await expect(page.getByText("İlan yayında. Şimdi sahibine haber ver.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Sahibine mesajı kopyala" })).toBeVisible();

      const { data: proxy } = await adminDb
        .from("proxy_listings")
        .select("listing_id, owner_id, posted_by, consent_channel")
        .eq("posted_by", adminId)
        .single();
      ownerId = proxy!.owner_id;
      expect(proxy!.consent_channel).toBe("instagram");

      // Live at once, owned by the owner, photos in the owner's folder.
      const { data: listing } = await adminDb
        .from("listings")
        .select("status, owner_id, rent, district_id")
        .eq("id", proxy!.listing_id)
        .single();
      expect(listing).toMatchObject({ status: "active", owner_id: ownerId, rent: 9500 });

      const { data: photos } = await adminDb
        .from("listing_photos")
        .select("storage_path")
        .eq("listing_id", proxy!.listing_id);
      expect(photos).toHaveLength(3);
      for (const photo of photos!) expect(photo.storage_path.startsWith(`${ownerId}/`)).toBe(true);

      const { data: owner } = await adminDb
        .from("profiles")
        .select("first_name")
        .eq("id", ownerId)
        .single();
      expect(owner!.first_name).toBe("Selin");
    } finally {
      if (ownerId) await deleteTestUser(ownerId);
      await deleteTestUser(adminId);
    }
  });

  test("a normal user cannot open the page", async ({ page }) => {
    const email = testEmail("vekil-normal");
    const userId = await createTestUser(email, { firstName: "Nil", lastName: "Normal" });

    try {
      await login(page, email);
      const response = await page.goto("/admin/sahibi-adina");
      expect(response?.status()).toBe(404);
    } finally {
      await deleteTestUser(userId);
    }
  });
});
