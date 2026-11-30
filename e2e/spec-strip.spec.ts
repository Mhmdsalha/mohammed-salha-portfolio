// P4-3 acceptance (D-033): "One column below 560 px; clock hydrates without mismatch warnings",
// in both directions, on the preview route.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const gazaAt = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Gaza",
    hour: "2-digit",
    minute: "2-digit"
  });

async function open(page: Page, locale: "ar" | "en", width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${locale}/preview`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
}

/**
 * Waits until the entrance animations inside `selector` have finished: axe measures colour
 * contrast on what is painted, and text half-way through a fade-in fails it (flaky otherwise).
 * Endless loops, scroll-driven reveals and the carousel's progress bar are left out.
 */
const settled = (page: Page, selector: string) =>
  page.waitForFunction(
    (sel) =>
      document
        .querySelector(sel)!
        .getAnimations({ subtree: true })
        .every(
          (a) =>
            a.playState !== "running" ||
            // Not entrances: endless loops (the status dot), scroll-driven reveals, the bar.
            a.effect?.getComputedTiming().iterations === Infinity ||
            a.timeline !== document.timeline ||
            (a as CSSAnimation).animationName === "progress"
        ),
    selector
  );

/** How many distinct column positions the strip's cells sit in. */
const columns = (page: Page) =>
  page
    .locator("[data-spec-strip] > div")
    .evaluateAll(
      (cells) => new Set(cells.map((cell) => Math.round(cell.getBoundingClientRect().x))).size
    );

for (const locale of ["ar", "en"] as const) {
  test(`${locale}: four labelled cells, one column below 560px, never one alone`, async ({
    page
  }) => {
    await open(page, locale, 1280);
    const strip = page.locator("[data-spec-strip]");
    await expect(strip.locator("dt")).toHaveCount(4);
    await expect(strip.locator("dd")).toHaveCount(4);
    await expect(strip.locator("li")).toHaveCount(4);
    expect(await columns(page)).toBe(4);

    // One column below 560, two up to 1023, four from 1024: never a cell alone next to an empty
    // block (A7 review: the auto-fit grid gave 3 + 1 between about 816 and 1066px).
    for (const [width, expected] of [
      [320, 1],
      [359, 1],
      [559, 1],
      [560, 2],
      [768, 2],
      [900, 2],
      [1023, 2],
      [1024, 4]
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      expect(await columns(page), `${width}px`).toBe(expected);
      // The strip itself never overflows (the page's header is checked from 360px up).
      const box = await strip.evaluate((el) => ({
        scroll: el.scrollWidth,
        client: el.clientWidth
      }));
      expect(box.scroll, `${width}px`).toBeLessThanOrEqual(box.client);
    }
  });

  test(`${locale}: the stack chips read left to right, as in the design`, async ({ page }) => {
    await open(page, locale, 1280);
    const xs = await page
      .locator("[data-spec-strip] li")
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().x));
    expect(xs[0]).toBeLessThan(xs[1]!); // Next.js before TypeScript, from the left
  });

  test.describe("in a browser far from Gaza", () => {
    // Another zone than the test machine's, so dropping timeZone: "Asia/Gaza" fails (A7 review).
    test.use({ timezoneId: "America/Los_Angeles" });

    test(`${locale}: the clock hydrates without warnings and shows Gaza time`, async ({
      page,
      request
    }) => {
      // The server's HTML has a hidden placeholder and no <time> yet (SPEC V-5, R1).
      const html = await (await request.get(`/${locale}/preview`)).text();
      expect(html).toMatch(
        /<span aria-hidden="true" data-gaza-clock-placeholder[^>]*>--:--<\/span>/
      );
      expect(html).not.toMatch(/data-gaza-clock[ >]/);

      const problems: string[] = [];
      page.on("console", (message) => {
        if (/hydrat|did not match|mismatch|#418|#423|#425/i.test(message.text())) {
          problems.push(message.text());
        }
      });
      page.on("pageerror", (error) => problems.push(error.message));
      await open(page, locale, 1280);

      const clock = page.locator("[data-gaza-clock]");
      await expect(clock).toHaveText(/^\d{2}:\d{2}$/);
      const shown = (await clock.textContent())!;
      expect(await clock.getAttribute("datetime")).toBe(shown);
      // Allow for the minute turning over between the page and this check.
      const now = Date.now();
      expect([gazaAt(now), gazaAt(now - 60_000)]).toContain(shown);
      expect(problems).toEqual([]);
      await expect(page.locator("[data-gaza-clock-placeholder]")).toHaveCount(0);
      // Its label is there for screen readers.
      await expect(page.locator("[data-spec-strip] .sr-only").last()).not.toBeEmpty();
    });
  });

  test(`${locale}: no serious accessibility issues in the strip`, async ({ page }) => {
    await open(page, locale, 1280);
    await settled(page, "[data-spec-strip]");
    const results = await new AxeBuilder({ page }).include("[data-spec-strip]").analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? "")
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test("reduced motion: the strip does not animate, and hovering moves nothing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "ar", 1280);
  const names = await page
    .locator("[data-spec-strip], [data-spec-strip] *")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
  expect(names.every((name) => name === "none")).toBe(true);

  // No rotate or scale on the icon when its cell is hovered (D-022).
  const cell = page.locator("[data-spec-strip] > div").nth(1);
  await cell.hover();
  await page.waitForTimeout(700);
  const icon = await cell
    .locator("dt > span[aria-hidden='true']")
    .evaluate((el) => [getComputedStyle(el).rotate, getComputedStyle(el).scale]);
  expect(icon).toEqual(["none", "none"]);
});
