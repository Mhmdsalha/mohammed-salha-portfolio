// P4-5 acceptance (D-035): "Archive: all projects with a github_url, hover fill, link to case
// study. Projects without a GitHub URL never render." Both directions, on the preview route, with
// the mock projects (all three have a repository; the filter itself is unit-tested).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

const SLUGS = ["al-nakhba-real-estate", "arzaq-marketplace", "saree3-pos"];

async function open(page: Page, locale: "ar" | "en", width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${locale}/preview`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // Rows fade in as they scroll into view; bring the whole list in before measuring.
  await page.locator("[data-archive] ul").scrollIntoViewIfNeeded();
  await page.locator("[data-archive] li").last().scrollIntoViewIfNeeded();
}

const rows = (page: Page) => page.locator("[data-archive] li > a");

/** Waits for the row's transitions (fill, colour, title shift, arrow turn) to finish. */
const transitionsDone = (page: Page, index: number) =>
  page.waitForFunction(
    (i) =>
      document
        .querySelectorAll("[data-archive] li > a")
        [i]!.getAnimations({ subtree: true })
        .every((a) => a.playState !== "running" || a.timeline !== document.timeline),
    index
  );

/** The fill's vertical scale (the ::before transform), 0 hidden, 1 full. */
const fillScale = (page: Page, index: number) =>
  rows(page)
    .nth(index)
    .evaluate((el) => {
      const style = getComputedStyle(el, "::before");
      if (style.scale && style.scale !== "none") return Number(style.scale.split(" ").at(-1));
      return new DOMMatrix(style.transform).d;
    });

for (const locale of ["ar", "en"] as const) {
  test.describe(locale, () => {
    test("one row per project with a repository, linking to its case study", async ({ page }) => {
      await open(page, locale);
      const section = page.locator("[data-archive]");
      await expect(section).toHaveAttribute("id", "work");
      await expect(section.getByRole("heading", { level: 2 })).toHaveText(
        locale === "ar" ? "كل المشاريع" : "All projects"
      );
      await expect(rows(page)).toHaveCount(SLUGS.length);
      const hrefs = await rows(page).evaluateAll((links) =>
        links.map((a) => a.getAttribute("href"))
      );
      expect(hrefs).toEqual(SLUGS.map((slug) => `/${locale}/projects/${slug}`));

      // The visible count and its spoken form.
      await expect(section.locator("header [aria-hidden]")).toHaveText("(03)");
      await expect(section.locator("header .sr-only")).toHaveText(
        locale === "ar" ? "3 مشاريع" : "3 projects"
      );

      // The row's text names the link: title first, then kind, stack and label.
      await expect(rows(page).first()).toHaveAccessibleName(
        locale === "ar"
          ? /^النخبة للعقارات\s*تطبيق ويب\s*Next\.js\s*TypeScript\s*ويب$/
          : /^Al Nakhba Real Estate\s*Web app\s*Next\.js\s*TypeScript\s*Web$/
      );
      // A label wins over the kind in the pill.
      await expect(rows(page).nth(1).locator("[data-pill]")).toHaveText(
        locale === "ar" ? "تدريبي" : "Training"
      );
    });

    test("the link opens the case study", async ({ page }) => {
      await open(page, locale);
      await rows(page).nth(1).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/projects/arzaq-marketplace$`));
    });

    test("hover fills the row and moves the title toward the line end", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open(page, locale);
      const row = rows(page).first();
      const title = row.locator("span").nth(1);
      await transitionsDone(page, 0);
      expect(await fillScale(page, 0)).toBe(0);
      const before = (await title.boundingBox())!;

      await row.hover();
      await transitionsDone(page, 0);
      expect(await fillScale(page, 0)).toBe(1);
      await expect(row).toHaveCSS("color", "rgb(255, 255, 255)");
      await expect(row.locator("[data-pill]")).toHaveCSS("border-top-color", "rgb(255, 255, 255)");
      const after = (await title.boundingBox())!;
      expect(Math.round(after.x - before.x)).toBe(locale === "ar" ? -14 : 14);
      await expect(row.locator("svg")).toHaveCSS("rotate", locale === "ar" ? "45deg" : "-45deg");
      // Mirrored in English, so the turned arrow points along the line there too (A7 review).
      await expect(row.locator("svg")).toHaveCSS("scale", locale === "ar" ? "none" : "-1 1");

      await page.mouse.move(5, 5);
      await transitionsDone(page, 0);
      expect(await fillScale(page, 0)).toBe(0);
    });

    test("keyboard focus fills the row too, with a focus ring", async ({ page }) => {
      await open(page, locale);
      await page.keyboard.press("Tab"); // keyboard modality, so focus() shows :focus-visible
      await rows(page).nth(2).focus();
      await transitionsDone(page, 2);
      expect(await fillScale(page, 2)).toBe(1);
      await expect(rows(page).nth(2)).toHaveCSS("outline-style", "solid");
    });

    test("below 640px the number and arrow hide; no sideways scroll at 360px", async ({ page }) => {
      await open(page, locale, 360);
      const first = rows(page).first();
      await expect(first.locator("span").first()).toBeHidden();
      await expect(first.locator("svg")).toBeHidden();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBe(0);

      await page.setViewportSize({ width: 640, height: 900 });
      await expect(first.locator("span").first()).toBeVisible();
      await expect(first.locator("svg")).toBeVisible();
    });

    test("no axe violations", async ({ browser }) => {
      const context = await browser.newContext();
      const page = await context.newPage();
      await open(page, locale);
      await transitionsDone(page, 0);
      await page.waitForFunction(() =>
        [...document.querySelectorAll("[data-archive] li")].every(
          (li) => getComputedStyle(li).opacity === "1"
        )
      );
      const results = await new AxeBuilder({ page }).include("[data-archive]").analyze();
      expect(results.violations).toEqual([]);
      await context.close();
    });
  });
}

/** The colour painted at a point, read from a 1px screenshot. */
async function pixel(page: Page, x: number, y: number) {
  const png = await page.screenshot({
    clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 }
  });
  const { data } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  return [data[0]!, data[1]!, data[2]!] as const;
}

for (const locale of ["ar", "en"] as const) {
  test(`${locale}: reduced motion: the row still fills, visibly, but nothing moves`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, locale);
    const row = rows(page).last();
    const title = row.locator("span").nth(1);
    const before = (await title.boundingBox())!;
    await row.hover();
    expect(await fillScale(page, 2)).toBe(1);
    const after = (await title.boundingBox())!;
    expect(after.x).toBe(before.x);
    await expect(row.locator("svg")).toHaveCSS("rotate", "none");
    await expect(page.locator("[data-archive] li").first()).toHaveCSS("animation-name", "none");

    // The fill is painted, not hidden behind the page: a point in the row's bottom padding, at
    // the line start, is the accent (200, 48, 42), not the paper (243, 239, 231).
    const box = (await row.boundingBox())!;
    const x = locale === "ar" ? box.x + box.width - 4 : box.x + 4;
    const [r, g, b] = await pixel(page, x, box.y + box.height - 6);
    expect(r > 150 && g < 110 && b < 110, `rgb(${r}, ${g}, ${b})`).toBe(true);
  });
}
