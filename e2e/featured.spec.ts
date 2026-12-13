// P4-4 acceptance (D-034): "WAI-ARIA tabs pattern; reduced motion disables autoplay", plus the
// ticket: featured order, 6.5 s autoplay with progress, pause on hover/focus/hidden tab, arrows
// and swipe. Both directions, on the preview route (three featured mock projects without a DB).
// Pauses and resumes are checked by watching slides change or not change, not only by state.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

const ADVANCE_MS = 6500;

async function open(page: Page, locale: "ar" | "en", width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${locale}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0); // away from the section, so the mouse does not pause autoplay
}

const tabs = (page: Page) => page.locator("[data-featured] [role=tab]");
const selectedIndex = (page: Page) =>
  tabs(page).evaluateAll((els) =>
    els.findIndex((el) => el.getAttribute("aria-selected") === "true")
  );
const toggle = (page: Page) => page.locator("[data-autoplay-toggle]");

/** Back to the first slide. Clicking a tab is an interaction, so it also stops rotation (APG). */
async function fromFirst(page: Page) {
  await tabs(page).first().click();
  expect(await selectedIndex(page)).toBe(0);
}

/** Waits a full slide's time and checks that nothing moved. */
async function expectNoAdvance(page: Page) {
  const before = await selectedIndex(page);
  await page.waitForTimeout(ADVANCE_MS + 1000);
  expect(await selectedIndex(page)).toBe(before);
}

/** Checks that the next slide follows within one slide's time (plus slack). */
async function expectAdvance(page: Page) {
  const before = await selectedIndex(page);
  await expect
    .poll(() => selectedIndex(page), { timeout: ADVANCE_MS + 3000 })
    .toBe((before + 1) % 3);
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

const setVisibility = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((value) => {
    Object.defineProperty(document, "visibilityState", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

for (const locale of ["ar", "en"] as const) {
  const forward = locale === "ar" ? "ArrowLeft" : "ArrowRight";
  const backward = locale === "ar" ? "ArrowRight" : "ArrowLeft";

  test(`${locale}: a complete WAI-ARIA tabbed carousel`, async ({ page }) => {
    await open(page, locale);
    await fromFirst(page);
    const section = page.locator("[data-featured]");
    await expect(section).toHaveAttribute("aria-roledescription", /.+/);
    await expect(section.locator("[role=tablist]")).toHaveAttribute("aria-label", /.+/);
    await expect(tabs(page)).toHaveCount(3);

    const wiring = await tabs(page).evaluateAll((els) =>
      els.map((tab) => {
        const panel = document.getElementById(tab.getAttribute("aria-controls")!)!;
        return {
          selected: tab.getAttribute("aria-selected"),
          tabindex: tab.getAttribute("tabindex"),
          role: panel.getAttribute("role"),
          slide: Boolean(panel.getAttribute("aria-roledescription")),
          labelledBy: panel.getAttribute("aria-labelledby") === tab.id,
          visible: getComputedStyle(panel).visibility === "visible"
        };
      })
    );
    const row = (selected: boolean) => ({
      selected: String(selected),
      tabindex: selected ? "0" : "-1",
      role: "tabpanel",
      slide: true,
      labelledBy: true,
      visible: selected
    });
    expect(wiring).toEqual([row(true), row(false), row(false)]);
    // Server-rendered: every slide's title is in the page, only one is visible.
    await expect(section.locator("[role=tabpanel] h3")).toHaveCount(3);
    await expect(section.locator("[role=tabpanel]:visible")).toHaveCount(1);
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

  test(`${locale}: next and previous buttons, counter and one announcement`, async ({ page }) => {
    await open(page, locale);
    const next = page.getByRole("button", {
      name: locale === "ar" ? "المشروع التالي" : "Next project"
    });
    const previous = page.getByRole("button", {
      name: locale === "ar" ? "المشروع السابق" : "Previous project"
    });
    await fromFirst(page);
    const live = page.locator("[data-featured] [aria-live=polite]");
    await expect(live).toHaveText(""); // tabs announce themselves; no second announcement
    await next.click();
    expect(await selectedIndex(page)).toBe(1);
    await expect(page.locator("[data-featured] span.tabular-nums")).toHaveText("02 / 03");
    await expect(live).toHaveText(/2.*3/);
    await previous.click();
    await previous.click();
    expect(await selectedIndex(page)).toBe(2);
  });

  test(`${locale}: autoplay advances; a mouse over it pauses it until it leaves`, async ({
    page
  }) => {
    test.slow();
    await open(page, locale);
    await expectAdvance(page);

    await page.locator("[data-carousel-stage]").hover();
    await expect(page.locator("[data-progress]")).toHaveCSS("animation-play-state", "paused");
    await expectNoAdvance(page);

    await page.mouse.move(0, 0);
    await expectAdvance(page);
  });

  test(`${locale}: any interaction stops rotation until Play, which resumes it with focus still on it`, async ({
    page
  }) => {
    test.slow();
    await open(page, locale);
    await tabs(page).nth(0).focus(); // keyboard focus entering the carousel (APG)
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expectNoAdvance(page); // stays stopped after focus leaves

    await toggle(page).focus();
    await page.keyboard.press("Enter"); // Play
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await expect(toggle(page)).toBeFocused();
    await expectAdvance(page); // A7 review: it used to stay paused here

    await page.keyboard.press("Enter"); // Pause again
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    await expectNoAdvance(page);
  });

  test(`${locale}: a hidden browser tab pauses rotation`, async ({ page }) => {
    await open(page, locale);
    await setVisibility(page, "hidden");
    await expect(page.locator("[data-progress]")).toHaveCSS("animation-play-state", "paused");
    await setVisibility(page, "visible");
    await expect(page.locator("[data-progress]")).toHaveCSS("animation-play-state", "running");
  });

  test(`${locale}: a mouse drag selects text and keeps the slide (A7 review)`, async ({ page }) => {
    await open(page, locale);
    await fromFirst(page);
    const description = page.locator("[data-featured] [data-shown] article p").first();
    const box = (await description.boundingBox())!;
    const y = box.y + 12;
    await page.mouse.move(box.x + box.width - 10, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 10, y, { steps: 6 });
    await page.mouse.up();
    expect(await selectedIndex(page)).toBe(0);
    expect(
      await page.evaluate(() => window.getSelection()?.toString().length ?? 0)
    ).toBeGreaterThan(5);
  });

  test(`${locale}: a one-sentence summary, and the screenshot keeps its size (D-041)`, async ({
    page
  }) => {
    await open(page, locale);
    const slides = page.locator("[data-featured] [role=tabpanel] article");
    await expect(slides).not.toHaveCount(0);
    // The frame stretches with the copy beside it; 480px is its own height at this width.
    const heights = await slides.evaluateAll((els) =>
      els.map((el) => (el.firstElementChild as HTMLElement).offsetHeight)
    );
    for (const height of heights) expect(height).toBeLessThanOrEqual(485);
    await expect(slides.locator("li")).toHaveCount(0);

    const arzaq = slides.filter({ has: page.locator('a[href$="/projects/arzaq-marketplace"]') });
    const summary = (await arzaq.locator("p").first().textContent())!;
    await page.goto(`/${locale}/projects/arzaq-marketplace`);
    const full = page.locator("main p", { hasText: summary }).first();
    expect((await full.textContent())!.length).toBeGreaterThan(summary.length);
  });

  test(`${locale}: the section keeps its height from slide to slide at 360px`, async ({ page }) => {
    await open(page, locale, 360);
    await fromFirst(page);
    const heights: number[] = [];
    for (let i = 0; i < 3; i++) {
      await tabs(page).nth(i).click();
      heights.push(
        await page.locator("[data-featured]").evaluate((el) => el.getBoundingClientRect().height)
      );
    }
    expect(new Set(heights).size).toBe(1);
  });

  test(`${locale}: an edge control's focus ring is not clipped (A7 review)`, async ({ page }) => {
    await open(page, locale, 360);
    const tab = tabs(page).first();
    // Mid-screen, clear of the sticky header, whose blur would tint the pixel.
    await tab.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 400));
    // Keyboard focus, so :focus-visible draws the 2px accent ring 4px outside the tab.
    await tab.focus();
    await page.keyboard.press("End");
    await page.keyboard.press("Home");
    await page.mouse.move(0, 890);
    // The ring's colour fades in from ink (transition-colors); wait until it is the accent.
    await expect(tab).toHaveCSS("outline-color", "rgb(200, 48, 42)");
    // The page scrolls smoothly; measure only once the tab has stopped moving.
    let top = NaN;
    await expect
      .poll(async () => {
        const last = top;
        top = (await tab.boundingBox())!.y;
        return top === last;
      })
      .toBe(true);
    const box = (await tab.boundingBox())!;
    // The start-side edge (left in English, right in Arabic), 5px out: the ring's middle. With
    // the first version's CSS (only overflow-x clipped) this pixel was the paper colour, and in
    // Safari's engine it was until D-043.
    const x = Math.round(locale === "ar" ? box.x + box.width + 5 : box.x - 5);
    const y = Math.round(box.y + box.height / 2);
    const png = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
    const { data } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    const [r, g, b] = data;
    // The accent (200, 48, 42); a clipped ring leaves the paper colour (243, 239, 231).
    expect(r! > 150 && g! < 110 && b! < 110, `rgb(${r}, ${g}, ${b}) at x=${x}`).toBe(true);
  });

  test(`${locale}: fits at 360px and has no serious accessibility issues`, async ({ page }) => {
    // Measured during the slide's entrance too, when its copy starts 48px past the inline end.
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto(`/${locale}`, { waitUntil: "domcontentloaded" });
    for (let i = 0; i < 8; i++) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        360
      );
      await page.waitForTimeout(150);
    }
    await open(page, locale);
    await settled(page, "[data-featured]");
    const results = await new AxeBuilder({ page }).include("[data-featured]").analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? "")
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test.describe("on a touch phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  /** A real touch swipe (touchstart/move/end), through the browser's DevTools protocol. */
  async function swipe(page: Page, fromX: number, toX: number, y: number) {
    const cdp = await page.context().newCDPSession(page);
    const point = (x: number) => [{ x, y }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(fromX) });
    for (let i = 1; i <= 5; i++) {
      const x = fromX + ((toX - fromX) * i) / 5;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(x) });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  for (const locale of ["ar", "en"] as const) {
    test(`${locale}: a swipe toward the line start shows the next slide`, async ({
      page,
      browserName
    }) => {
      test.skip(browserName !== "chromium", "Uses the DevTools protocol, which only Chromium has");
      await page.goto(`/${locale}`, { waitUntil: "load" });
      // Stop rotation first, so autoplay cannot move between reading the slide and swiping.
      await toggle(page).tap();
      await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
      const frame = page.locator("[data-featured] [data-shown] article > div").first();
      await frame.scrollIntoViewIfNeeded();
      const start = await selectedIndex(page);
      const box = (await frame.boundingBox())!;
      const y = box.y + box.height / 2;
      // Toward the start: rightward in Arabic, leftward in English.
      if (locale === "ar") await swipe(page, box.x + 40, box.x + box.width - 40, y);
      else await swipe(page, box.x + box.width - 40, box.x + 40, y);
      expect(await selectedIndex(page)).toBe((start + 1) % 3);
    });

    test(`${locale}: a tap on the slide text does not freeze autoplay (A7 review)`, async ({
      page
    }) => {
      test.slow();
      await page.goto(`/${locale}`, { waitUntil: "load" });
      const title = page.locator("[data-featured] [data-shown] h3");
      await title.scrollIntoViewIfNeeded();
      await title.tap();
      await expectAdvance(page);
    });
  }
});

test("reduced motion: no autoplay, no pause button, no slide animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "ar");
  await expect(toggle(page)).toBeHidden();
  await expect(page.locator("[data-progress]")).toHaveCSS("animation-name", "none");
  const names = await page
    .locator("[data-featured] [data-shown], [data-featured] [data-shown] *")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
  expect(names.every((name) => name === "none")).toBe(true);
  await expectNoAdvance(page);
});
