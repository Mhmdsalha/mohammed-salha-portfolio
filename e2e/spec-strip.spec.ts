// P4-3 acceptance (D-033): "One column below 560 px; clock hydrates without mismatch warnings",
// in both directions, on the preview route.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const gazaNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Gaza",
    hour: "2-digit",
    minute: "2-digit"
  });

async function open(page: Page, locale: "ar" | "en", width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${locale}/preview`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
}

/** How many distinct column positions the strip's cells sit in. */
const columns = (page: Page) =>
  page
    .locator("[data-spec-strip] > div")
    .evaluateAll(
      (cells) => new Set(cells.map((cell) => Math.round(cell.getBoundingClientRect().x))).size
    );

for (const locale of ["ar", "en"] as const) {
  test(`${locale}: four labelled cells, one column below 560px`, async ({ page }) => {
    await open(page, locale, 1280);
    const strip = page.locator("[data-spec-strip]");
    await expect(strip.locator("dt")).toHaveCount(4);
    await expect(strip.locator("dd")).toHaveCount(4);
    await expect(strip.locator("li")).toHaveCount(4);
    expect(await columns(page)).toBe(4);

    for (const [width, expected] of [
      [360, 1],
      [559, 1],
      [560, 2],
      [768, 2]
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      expect(await columns(page), `${width}px`).toBe(expected);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${width}px`
      ).toBeLessThanOrEqual(width);
    }
  });

  test(`${locale}: the clock hydrates without warnings and shows Gaza time`, async ({
    page,
    request
  }) => {
    // The server's HTML has the placeholder, never a time (SPEC V-5, R1).
    const html = await (await request.get(`/${locale}/preview`)).text();
    expect(html).toMatch(/<time[^>]*data-gaza-clock[^>]*>--:--<\/time>/);

    const problems: string[] = [];
    page.on("console", (message) => {
      if (/hydrat|did not match|mismatch/i.test(message.text())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await open(page, locale, 1280);

    const clock = page.locator("[data-gaza-clock]");
    await expect(clock).toHaveText(/^\d{2}:\d{2}$/);
    const shown = await clock.textContent();
    // Allow for the minute turning over between the page and this check.
    const now = gazaNow();
    const [h, m] = now.split(":").map(Number);
    const before = new Date(Date.UTC(2000, 0, 1, h!, m! - 1)).toISOString().slice(11, 16);
    expect([now, before]).toContain(shown);
    expect(problems).toEqual([]);
    // Its label is there for screen readers.
    await expect(page.locator("[data-spec-strip] .sr-only").last()).not.toBeEmpty();
  });

  test(`${locale}: no serious accessibility issues in the strip`, async ({ page }) => {
    await open(page, locale, 1280);
    const results = await new AxeBuilder({ page }).include("[data-spec-strip]").analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? "")
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test("reduced motion: the strip's cells and dot do not animate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "ar", 1280);
  const names = await page
    .locator("[data-spec-strip], [data-spec-strip] *")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
  expect(names.every((name) => name === "none")).toBe(true);
});
