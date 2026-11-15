import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext } from "@playwright/test";

// The test server defaults to Turkish (see playwright.config.ts), so English is
// chosen with the same cookie the language toggle sets.
async function useEnglish(context: BrowserContext) {
  await context.addCookies([
    { name: "NEXT_LOCALE", value: "en", url: "http://localhost:3100" },
  ]);
}

test.describe("languages", () => {
  test("English pages use English text, formats and grammar", async ({ page, context }) => {
    await useEnglish(context);

    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Find a flatshare, a room or a studio",
    );

    await page.goto("/ankara");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Flatshare rooms, studios and flats for rent in Ankara",
    );
    await expect(page.getByText(/TL \/ month/).first()).toBeVisible();
    await expect(page.getByText(/ \/ ay/)).toHaveCount(0);
  });

  test("the header toggle switches language and remembers it", async ({ page, context }) => {
    await useEnglish(context);
    await page.goto("/ankara");

    const banner = page.getByRole("banner");
    await expect(banner.getByRole("button", { name: "English" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await banner.getByRole("button", { name: "Türkçe" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ankara'da ev arkadaşı odaları, stüdyolar ve kiralık daireler",
    );

    await page.goto("/");
    await expect(page.getByRole("link", { name: "İlan ver" }).first()).toBeVisible();

    await page.getByRole("banner").getByRole("button", { name: "English" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "Post a listing" }).first()).toBeVisible();
  });

  test("the homepage shows WG Turkey, gently pulsing", async ({ page }) => {
    await page.goto("/");
    const name = page.getByText("WG Turkey", { exact: true });
    await expect(name).toBeVisible();
    await expect(name).toHaveCSS("animation-name", "breathe");

    // It stays inside the cyan area and off the search box.
    const box = await name.boundingBox();
    const search = await page.getByRole("search").or(page.locator("form")).first().boundingBox();
    expect(box && search && box.x + box.width <= search.x + 1).toBeTruthy();
  });

  test("English homepage and results have no axe violations", async ({ page, context }) => {
    await useEnglish(context);

    for (const path of ["/", "/ankara"]) {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(results.violations, path).toEqual([]);
    }
  });
});
