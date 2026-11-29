// P4-4 acceptance (D-034): "WAI-ARIA tabs pattern; reduced motion disables autoplay", plus the
// ticket: featured order, 6.5 s autoplay with progress, pause on hover/focus/hidden tab, arrows
// and swipe. Both directions, on the preview route (three featured mock projects without a DB).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, locale: "ar" | "en", width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${locale}/preview`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0); // away from the stage, so hover does not pause autoplay
}

const tabs = (page: Page) => page.locator("[data-featured] [role=tab]");
const selectedIndex = (page: Page) =>
  tabs(page).evaluateAll((els) =>
    els.findIndex((el) => el.getAttribute("aria-selected") === "true")
  );
const running = (page: Page) =>
  page.locator("[data-carousel-stage]").evaluate((el) => el.hasAttribute("data-running"));

/**
 * Back to the first slide, for tests that need a known start: autoplay may already have moved on
 * while a slow page loaded. Clicking a tab also pauses autoplay (focus inside).
 */
async function fromFirst(page: Page) {
  await tabs(page).first().click();
  expect(await selectedIndex(page)).toBe(0);
}

const setVisibility = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((value) => {
    Object.defineProperty(document, "visibilityState", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

for (const locale of ["ar", "en"] as const) {
  const forward = locale === "ar" ? "ArrowLeft" : "ArrowRight";
  const backward = locale === "ar" ? "ArrowRight" : "ArrowLeft";

  test(`${locale}: a complete WAI-ARIA tabs pattern`, async ({ page }) => {
    await open(page, locale);
    await fromFirst(page);
    await expect(page.locator("[data-featured] [role=tablist]")).toHaveAttribute(
      "aria-label",
      /.+/
    );
    await expect(tabs(page)).toHaveCount(3);

    const wiring = await tabs(page).evaluateAll((els) =>
      els.map((tab) => {
        const panel = document.getElementById(tab.getAttribute("aria-controls")!);
        return {
          selected: tab.getAttribute("aria-selected"),
          tabindex: tab.getAttribute("tabindex"),
          panelRole: panel?.getAttribute("role"),
          labelledBy: panel?.getAttribute("aria-labelledby") === tab.id,
          panelHidden: panel?.hidden
        };
      })
    );
    expect(wiring).toEqual([
      {
        selected: "true",
        tabindex: "0",
        panelRole: "tabpanel",
        labelledBy: true,
        panelHidden: false
      },
      {
        selected: "false",
        tabindex: "-1",
        panelRole: "tabpanel",
        labelledBy: true,
        panelHidden: true
      },
      {
        selected: "false",
        tabindex: "-1",
        panelRole: "tabpanel",
        labelledBy: true,
        panelHidden: true
      }
    ]);
    // Server-rendered: every slide's title is in the page, only the first shown.
    await expect(page.locator("[data-featured] [role=tabpanel] h3")).toHaveCount(3);
    await expect(page.locator("[data-featured] [role=tabpanel]:visible")).toHaveCount(1);
  });

  test(`${locale}: arrow keys (mirrored), Home and End move focus and selection`, async ({
    page
  }) => {
    await open(page, locale);
    await fromFirst(page);
    await page.keyboard.press(forward);
    expect(await selectedIndex(page)).toBe(1);
    await expect(tabs(page).nth(1)).toBeFocused();
    await page.keyboard.press("End");
    expect(await selectedIndex(page)).toBe(2);
    await page.keyboard.press(forward); // wraps to the first
    expect(await selectedIndex(page)).toBe(0);
    await page.keyboard.press(backward); // and back to the last
    expect(await selectedIndex(page)).toBe(2);
    await page.keyboard.press("Home");
    expect(await selectedIndex(page)).toBe(0);
    await expect(tabs(page).first()).toBeFocused();
    // Only the selected tab is in the Tab order (roving tabindex).
    await page.keyboard.press("Tab");
    await expect(tabs(page).nth(1)).not.toBeFocused();
  });

  test(`${locale}: next and previous buttons, counter and announcement`, async ({ page }) => {
    await open(page, locale);
    const next = page.getByRole("button", {
      name: locale === "ar" ? "المشروع التالي" : "Next project"
    });
    const previous = page.getByRole("button", {
      name: locale === "ar" ? "المشروع السابق" : "Previous project"
    });
    await fromFirst(page);
    await next.click();
    expect(await selectedIndex(page)).toBe(1);
    await expect(page.locator("[data-featured] span.tabular-nums")).toHaveText("02 / 03");
    // Using the controls stops autoplay (focus inside), so the change is announced.
    await expect(page.locator("[data-featured] [aria-live=polite]")).toHaveText(/2.*3/);
    await previous.click();
    await previous.click();
    expect(await selectedIndex(page)).toBe(2);
  });

  test(`${locale}: autoplay advances and pauses on hover, focus, hidden tab and the button`, async ({
    page
  }) => {
    test.slow();
    await open(page, locale);
    expect(await running(page)).toBe(true);
    // Whatever slide it is on, the next one follows within 6.5 s (plus slack for a slow machine).
    const start = await selectedIndex(page);
    await expect.poll(() => selectedIndex(page), { timeout: 9000 }).toBe((start + 1) % 3);

    // Hover pauses, and the progress bar stops with it.
    await page.locator("[data-carousel-stage]").hover();
    expect(await running(page)).toBe(false);
    await expect(page.locator("[data-progress]")).toHaveCSS("animation-play-state", "paused");
    await page.mouse.move(0, 0);
    expect(await running(page)).toBe(true);

    // Focus inside pauses.
    await tabs(page).nth(1).focus();
    expect(await running(page)).toBe(false);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    expect(await running(page)).toBe(true);

    // A hidden tab pauses.
    await setVisibility(page, "hidden");
    expect(await running(page)).toBe(false);
    await setVisibility(page, "visible");
    expect(await running(page)).toBe(true);

    // The pause button stops it until pressed again (WCAG 2.2.2), and says so.
    const pause = page.locator("[data-featured] button[aria-pressed]");
    await pause.click();
    await page.mouse.move(0, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    expect(await running(page)).toBe(false);
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    const before = await selectedIndex(page);
    await page.waitForTimeout(7000);
    expect(await selectedIndex(page)).toBe(before);
  });

  test(`${locale}: a swipe toward the line start shows the next slide`, async ({ page }) => {
    await open(page, locale, 390);
    const frame = page.locator("[data-featured] [role=tabpanel]:visible article > div").first();
    await frame.scrollIntoViewIfNeeded();
    await fromFirst(page);
    await page.mouse.move(0, 0);
    const box = (await frame.boundingBox())!;
    const y = box.y + box.height / 2;
    // Toward the start: rightward in Arabic, leftward in English.
    const [from, to] =
      locale === "ar" ? [box.x + 40, box.x + box.width - 40] : [box.x + box.width - 40, box.x + 40];
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(to, y, { steps: 5 });
    await page.mouse.up();
    expect(await selectedIndex(page)).toBe(1);
  });

  test(`${locale}: fits at 360px and has no serious accessibility issues`, async ({ page }) => {
    // Measured during the slide's entrance too, when its copy starts 48px past the inline end.
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto(`/${locale}/preview`, { waitUntil: "domcontentloaded" });
    for (let i = 0; i < 8; i++) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        360
      );
      await page.waitForTimeout(150);
    }
    await open(page, locale);
    const results = await new AxeBuilder({ page }).include("[data-featured]").analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? "")
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test("reduced motion: no autoplay, no pause button, no slide animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "ar");
  expect(await running(page)).toBe(false);
  await expect(page.locator("[data-featured] button[aria-pressed]")).toHaveCount(0);
  await expect(page.locator("[data-progress]")).toHaveCSS("animation-name", "none");
  const names = await page
    .locator("[data-featured] [role=tabpanel]:visible, [data-featured] [role=tabpanel]:visible *")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
  expect(names.every((name) => name === "none")).toBe(true);
  await page.waitForTimeout(7000);
  expect(await selectedIndex(page)).toBe(0);
});
