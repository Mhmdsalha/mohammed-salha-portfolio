// P4-6 acceptance (D-036): "Skills: tabs + tiles from the skills table; each tile lists projects
// using it. Tile count per tab matches the database." Both directions, on the home page, with
// the mock skills (src/data/mock-skills.ts), which stand in for the table here.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { mockSkills } from "../src/data/mock-skills";

const CATEGORIES = ["frontend", "backend", "database", "infra", "ai"] as const;
const LAST = CATEGORIES.length - 1;
const EXPECTED_COUNTS = CATEGORIES.map(
  (category) => mockSkills.filter((skill) => skill.category === category).length
);

async function open(page: Page, locale: "ar" | "en", width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${locale}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator("[data-skills] [role=tablist]").scrollIntoViewIfNeeded();
}

const section = (page: Page) => page.locator("[data-skills]");
const tabs = (page: Page) => section(page).getByRole("tab");
const shownPanel = (page: Page) => section(page).locator("[role=tabpanel]:not([hidden])");
const shownTiles = (page: Page) => shownPanel(page).locator("[data-skill-tile]");

/** Waits until no transition or entrance runs inside the section (scroll reveals excluded). */
const settled = (page: Page) =>
  page.waitForFunction(() =>
    document
      .querySelector("[data-skills]")!
      .getAnimations({ subtree: true })
      .every((a) => a.playState !== "running" || a.timeline !== document.timeline)
  );

/** The colour painted at a point, read from a 1px screenshot. */
async function pixel(page: Page, x: number, y: number) {
  const png = await page.screenshot({
    clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 }
  });
  const { data } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  return [data[0]!, data[1]!, data[2]!] as const;
}

for (const locale of ["ar", "en"] as const) {
  test.describe(locale, () => {
    test("one tab per category; each tab's tiles and count match the table", async ({ page }) => {
      await open(page, locale);
      await expect(section(page)).toHaveAttribute("id", "skills");
      await expect(section(page).getByRole("tablist")).toHaveAttribute(
        "aria-orientation",
        "vertical"
      );
      await expect(tabs(page)).toHaveCount(CATEGORIES.length);
      await expect(section(page).locator("[role=tabpanel]")).toHaveCount(CATEGORIES.length);

      for (const [index, expected] of EXPECTED_COUNTS.entries()) {
        await tabs(page).nth(index).click();
        await expect(tabs(page).nth(index)).toHaveAttribute("aria-selected", "true");
        await expect(section(page).locator("[role=tabpanel]:not([hidden])")).toHaveCount(1);
        await expect(shownTiles(page)).toHaveCount(expected);
        await expect(tabs(page).nth(index)).toContainText(String(expected).padStart(2, "0"));
      }
      const total = EXPECTED_COUNTS.reduce((a, b) => a + b, 0);
      await expect(section(page).locator("[data-skills-total]")).toHaveText(
        locale === "ar"
          ? `${total}أداةً وتقنية عبر ${CATEGORIES.length} مجالات`
          : `${total}tools and technologies across ${CATEGORIES.length} areas`
      );
    });

    test("tiles list the projects using them, and none for a skill without one", async ({
      page
    }) => {
      await open(page, locale);
      const nextjs = shownTiles(page).filter({ hasText: "Next.js" });
      await expect(nextjs).toContainText(
        locale === "ar"
          ? "استُخدمت في: النخبة للعقارات · أرزاق"
          : "Used in: Al Nakhba Real Estate · Arzaq"
      );
      await expect(nextjs.getByRole("heading", { level: 3 })).toHaveText("Next.js");
      const react = shownTiles(page).filter({ hasText: "React" });
      await expect(react.locator("p")).toHaveCount(0);
    });

    test("keyboard: arrows, Home and End move focus and selection; Tab reaches the panel", async ({
      page
    }) => {
      await open(page, locale);
      const tab = (i: number) => tabs(page).nth(i);
      await tab(0).focus();
      await page.keyboard.press("ArrowDown");
      await expect(tab(1)).toBeFocused();
      await expect(tab(1)).toHaveAttribute("aria-selected", "true");
      await expect(tab(0)).toHaveAttribute("tabindex", "-1");
      await expect(shownTiles(page)).toHaveCount(EXPECTED_COUNTS[1]!);
      await page.keyboard.press("End");
      await expect(tab(LAST)).toBeFocused();
      await page.keyboard.press("ArrowDown"); // wraps
      await expect(tab(0)).toBeFocused();
      await page.keyboard.press("ArrowUp"); // wraps back
      await expect(tab(LAST)).toBeFocused();
      await page.keyboard.press("Home");
      await expect(tab(0)).toHaveAttribute("aria-selected", "true");
      // Left and Right do nothing in a vertical tablist.
      await page.keyboard.press("ArrowLeft");
      await expect(tab(0)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(shownPanel(page)).toBeFocused();
      await expect(shownPanel(page)).toHaveAttribute(
        "aria-labelledby",
        (await tab(0).getAttribute("id"))!
      );
    });

    test("arrows count from the focused tab, and its ring shows at once (A7 review)", async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open(page, locale);
      // Focused but not selected, as after a press dragged off the tab.
      await tabs(page).nth(2).focus();
      await expect(tabs(page).nth(0)).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowDown");
      await expect(tabs(page).nth(3)).toBeFocused();
      await expect(tabs(page).nth(3)).toHaveAttribute("aria-selected", "true");
      // Straight after the key, before any 0.35s fade could finish: already the accent.
      const ring = await tabs(page)
        .nth(3)
        .evaluate((el) => getComputedStyle(el).outlineColor);
      expect(ring).toBe("rgb(200, 48, 42)");
    });

    test("tiles enter only when another tab is chosen", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open(page, locale);
      await expect(shownTiles(page).first()).toHaveCSS("animation-name", "none");
      await tabs(page).nth(1).click();
      await expect(shownTiles(page).first()).toHaveCSS("animation-name", "tile-in");
    });

    test("hover: the ink wipes in from the top start corner and the tile lifts", async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open(page, locale);
      await settled(page);
      const tile = shownTiles(page).nth(1);
      const corner = locale === "ar" ? "100% 0%" : "0% 0%";
      const clip = () => tile.evaluate((el) => getComputedStyle(el, "::before").clipPath);
      // The browser serialises the empty radius as 0px.
      expect(["0px", "0%"].map((r) => `circle(${r} at ${corner})`)).toContain(await clip());

      await tile.hover();
      await settled(page);
      expect(await clip()).toBe(`circle(150% at ${corner})`);
      await expect(tile).toHaveCSS("translate", "0px -4px");
      await expect(tile).toHaveCSS("color", "rgb(243, 239, 231)");
      await expect(tile.locator("span").first()).toHaveCSS("background-color", "rgb(200, 48, 42)");

      // The wipe is painted: the tile's far bottom corner is ink (20, 20, 20), not paper.
      const box = (await tile.boundingBox())!;
      const x = locale === "ar" ? box.x + 12 : box.x + box.width - 12;
      const [r, g, b] = await pixel(page, x, box.y + box.height - 12);
      expect(r < 60 && g < 60 && b < 60, `rgb(${r}, ${g}, ${b})`).toBe(true);
    });

    test("360px: one column of tiles, no sideways scroll", async ({ page }) => {
      await open(page, locale, 360);
      const xs = await shownTiles(page).evaluateAll((els) =>
        els.map((el) => Math.round(el.getBoundingClientRect().x))
      );
      expect(new Set(xs).size).toBe(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBe(0);
    });

    test("no axe violations", async ({ browser }) => {
      const context = await browser.newContext();
      const page = await context.newPage();
      await open(page, locale);
      await settled(page);
      await page.waitForFunction(() =>
        [...document.querySelectorAll("[data-skills] header, [data-skills] [data-skill-tile]")]
          .filter((el) => (el as HTMLElement).offsetParent)
          .every((el) => getComputedStyle(el).opacity === "1")
      );
      const results = await new AxeBuilder({ page }).include("[data-skills]").analyze();
      expect(results.violations).toEqual([]);
      await context.close();
    });

    test("reduced motion: the wipe still shows, nothing moves or enters", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, locale);
      await tabs(page).nth(1).click();
      await expect(shownTiles(page).first()).toHaveCSS("animation-name", "none");
      const tile = shownTiles(page).first();
      await tile.hover();
      await expect(tile).toHaveCSS("translate", "none");
      const box = (await tile.boundingBox())!;
      const x = locale === "ar" ? box.x + 12 : box.x + box.width - 12;
      const [r, g, b] = await pixel(page, x, box.y + box.height - 12);
      expect(r < 60 && g < 60 && b < 60, `rgb(${r}, ${g}, ${b})`).toBe(true);
    });
  });
}
