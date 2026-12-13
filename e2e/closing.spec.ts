// P4-7 acceptance (D-037): "Education, contact, footer: contrast ≥ 4.5:1 on the dark block". Both
// directions, on the home page, with the mock settings (src/data/mock-settings.ts).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mockSiteSettings } from "../src/data/mock-settings";

async function open(page: Page, locale: "ar" | "en", width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/${locale}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
}

const education = (page: Page) => page.locator("[data-education]");
const contact = (page: Page) => page.locator("[data-contact]");
const footer = (page: Page) => page.locator("[data-site-footer]");

type Rgb = [number, number, number];
const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

for (const locale of ["ar", "en"] as const) {
  test.describe(locale, () => {
    test("every text on the dark block has at least 4.5:1 contrast", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, locale);
      const { background, accent, texts } = await education(page).evaluate((section) => {
        const rgb = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
        const texts: Array<{ text: string; opacity: number; color: number[] }> = [];
        const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const el = walker.currentNode.parentElement!;
          const text = walker.currentNode.textContent!.trim();
          if (!text) continue;
          const style = getComputedStyle(el);
          // Outlined words are filled with the background: their stroke is what is read.
          let opacity = 1;
          for (let node: Element | null = el; node; node = node.parentElement) {
            opacity *= Number(getComputedStyle(node).opacity);
          }
          const outlined = parseFloat(style.webkitTextStrokeWidth) > 0;
          texts.push({
            text,
            opacity,
            color: rgb(outlined ? style.webkitTextStrokeColor : style.color)
          });
        }
        return {
          background: rgb(getComputedStyle(section).backgroundColor),
          accent: rgb(
            getComputedStyle(section.querySelector("[data-underlined]")!).backgroundImage
          ),
          texts
        };
      });
      expect(background).toEqual([20, 20, 20]);
      expect(texts.length).toBeGreaterThanOrEqual(13);
      for (const { text, opacity, color } of texts) {
        expect(opacity, `${text}: not faded`).toBe(1);
        expect(color, `${text}: an opaque colour`).toHaveLength(3);
        expect(contrast(color as Rgb, background as Rgb), text).toBeGreaterThanOrEqual(4.5);
      }
      // The last words also sit on their accent underline.
      const underlined = texts.at(-1)!;
      expect(
        contrast(underlined.color as Rgb, accent.slice(0, 3) as Rgb),
        underlined.text
      ).toBeGreaterThanOrEqual(4.5);
    });

    test("education: the heading on two lines, four labelled rows", async ({ page }) => {
      await open(page, locale);
      const heading = education(page).getByRole("heading", { level: 2 });
      await expect(heading).toHaveText(locale === "ar" ? "هندسة الحاسوب" : "Computer Engineering");
      await expect(education(page)).toHaveAccessibleName(
        locale === "ar" ? "هندسة الحاسوب" : "Computer Engineering"
      );
      await expect(education(page).locator("dt")).toHaveCount(4);
      await expect(education(page).locator("dd")).toHaveCount(4);
      await expect(education(page).locator("dd").first()).toHaveText(
        locale === "ar" ? "بكالوريوس هندسة الحاسوب" : "B.Eng. in Computer Engineering"
      );
      // Full-bleed: edge to edge, whatever the container.
      const box = (await education(page).boundingBox())!;
      const width = await page.evaluate(() => document.documentElement.clientWidth);
      expect([box.x, box.width]).toEqual([0, width]);
    });

    test("every header link has its section", async ({ page }) => {
      await open(page, locale);
      const ids = await page
        .locator("[data-site-header] nav a")
        .evaluateAll((links) => links.map((a) => new URL((a as HTMLAnchorElement).href).hash));
      const sections = new Set(ids); // the desktop and the mobile menu list the same ones
      expect(sections.size).toBe(4);
      for (const id of sections) await expect(page.locator(`section${id}`), id).toHaveCount(1);
    });

    test("contact: the settings' links, named, with 44px targets", async ({ page }) => {
      await open(page, locale);
      const email = mockSiteSettings.email;
      const note = locale === "ar" ? "(يفتح في نافذة جديدة)" : "(opens in a new tab)";

      const big = contact(page).getByRole("heading", { level: 2 }).getByRole("link");
      await expect(big).toHaveAttribute("href", `mailto:${email}`);
      await expect(big).toHaveAccessibleName(
        locale === "ar" ? /^لنتحدث\s?\. البريد الإلكتروني$/ : /^Let's talk\s?\. Email$/
      );

      const links = contact(page).locator("li a");
      const expected: Array<[string, string]> = [
        [`mailto:${email}`, email],
        ["https://wa.me/12025550123", `${locale === "ar" ? "واتساب" : "WhatsApp"} ${note}`],
        [mockSiteSettings.github, `GitHub ${note}`],
        [mockSiteSettings.linkedin, `LinkedIn ${note}`]
      ];
      await expect(links).toHaveCount(expected.length);
      for (const [index, [href, name]] of expected.entries()) {
        const link = links.nth(index);
        await expect(link).toHaveAttribute("href", href);
        await expect(link).toHaveAccessibleName(name);
        if (index > 0) {
          await expect(link).toHaveAttribute("target", "_blank");
          await expect(link).toHaveAttribute("rel", "noopener noreferrer");
        }
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    });

    test("contact: the underline grows from the start side on hover and focus", async ({
      page,
      browserName
    }) => {
      test.skip(
        browserName === "webkit",
        "Safari's Tab skips links unless the visitor turns it on"
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, locale);
      const link = contact(page).locator("li a").nth(1);
      await expect(link).toHaveCSS("background-size", "0px 2px");
      await expect(link).toHaveCSS(
        "background-position",
        locale === "ar" ? "100% 100%" : "0px 100%"
      );
      await link.hover();
      await expect(link).toHaveCSS("background-size", "100% 2px");
      await page.mouse.move(0, 0);
      await expect(link).toHaveCSS("background-size", "0px 2px");
      await contact(page).locator("li a").first().focus();
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS("background-size", "100% 2px");
      await expect(link).toHaveCSS("outline-style", "solid");
    });

    test("footer: outside main, the year, a decorative wordmark", async ({ page }) => {
      await open(page, locale);
      await expect(page.getByRole("contentinfo")).toHaveCount(1);
      await expect(page.locator("main [data-site-footer]")).toHaveCount(0);
      const year = new Date().toLocaleDateString("en", { timeZone: "Asia/Gaza", year: "numeric" });
      await expect(footer(page)).toContainText(
        locale === "ar" ? `© ${year} محمد صالحة` : `© ${year} Mohammed Salha`
      );
      await expect(footer(page)).toContainText(
        locale === "ar" ? "صُمّم وبُني في غزة" : "Designed and built in Gaza"
      );
      await expect(page.locator("[data-wordmark]")).toHaveAttribute("aria-hidden", "true");
    });

    // The design is Arabic only: "Engineering" ran over the rows at 1280px and past the screen at
    // 320px, and the Arabic wordmark was cut off on phones.
    for (const width of [320, 360, 768, 900, 1024, 1280, 1920]) {
      test(`${width}px: the giant words fit and cover nothing`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await open(page, locale, width);
        const layout = await page.evaluate(() => {
          // Up to `last`, when given: the screen-reader text after it is clipped, not laid out.
          const textBox = (selector: string, last?: string) => {
            const range = document.createRange();
            range.selectNodeContents(document.querySelector(selector)!);
            if (last) range.setEndAfter(document.querySelector(`${selector} ${last}`)!);
            return range.getBoundingClientRect();
          };
          const screen = document.documentElement.clientWidth;
          const inside = (box: DOMRect) => box.left >= 0 && box.right <= screen;
          const heading = textBox("#education-heading");
          const rows = document.querySelector("[data-education] dl")!.getBoundingClientRect();
          const apart =
            heading.right <= rows.left || rows.right <= heading.left || heading.bottom <= rows.top;
          return {
            heading: inside(heading),
            apart,
            contact: inside(textBox("[data-contact] h2 a", ".text-accent")),
            wordmark: inside(textBox("[data-wordmark]"))
          };
        });
        expect(layout).toEqual({ heading: true, apart: true, contact: true, wordmark: true });
      });
    }

    test("360px: no sideways scroll; the stack stays on the start side", async ({ page }) => {
      await open(page, locale, 360);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBe(0);
      const label = (await education(page).locator("dt").last().boundingBox())!;
      const value = (await education(page).locator("dd bdi").boundingBox())!;
      expect(value.y).toBeGreaterThan(label.y); // wrapped under its label
      const start = (box: { x: number; width: number }) =>
        Math.round(locale === "ar" ? box.x + box.width : box.x);
      expect(Math.abs(start(value) - start(label))).toBeLessThanOrEqual(1);
    });

    test("no axe violations", async ({ browser }) => {
      const context = await browser.newContext({ reducedMotion: "reduce" });
      const page = await context.newPage();
      await open(page, locale);
      const results = await new AxeBuilder({ page })
        .include("[data-education]")
        .include("[data-contact]")
        .include("[data-site-footer]")
        .analyze();
      expect(results.violations).toEqual([]);
      await context.close();
    });

    test("a row's label shifts 12px on hover without resizing the row; not under reduced motion", async ({
      page
    }) => {
      for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        // 960px (Arabic) and 1200px (English): widths where a narrower row would wrap its value.
        await open(page, locale, locale === "ar" ? 960 : 1200);
        const row = education(page).locator("dl > div").last();
        const height = (await row.boundingBox())!.height;
        await row.hover();
        await expect(row.locator("dt")).toHaveCSS(
          "translate",
          reducedMotion === "reduce" ? "none" : locale === "ar" ? "-12px" : "12px"
        );
        expect((await row.boundingBox())!.height).toBe(height);
      }
    });

    test("a long email wraps inside the screen", async ({ page }) => {
      await open(page, locale, 360);
      const link = contact(page).locator("li a").first();
      // Change and measure in one step: hydration may replace the edited element in between.
      const box = await link.evaluate((el) => {
        el.querySelector("bdi")!.textContent =
          `${"long.name.".repeat(6)}@${"subdomain.".repeat(3)}example.com`;
        const { left, right, height } = el.getBoundingClientRect();
        return { left, right, height };
      });
      expect(box.height).toBeGreaterThan(44); // it did wrap
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(360);
    });

    test("on paper the sections are not blank", async ({ page }) => {
      await open(page, locale);
      await page.emulateMedia({ media: "print" });
      const faded = await page.evaluate(
        () =>
          [...document.querySelectorAll("main h2, main dt, main dd")].filter((el) => {
            for (let node: Element | null = el; node; node = node.parentElement) {
              if (Number(getComputedStyle(node).opacity) < 1 && !node.closest("[hidden]"))
                return true;
            }
            return false;
          }).length
      );
      expect(faded).toBe(0);
    });

    test("labels are drawn in the design fonts, not a system fallback", async ({
      page,
      browserName
    }) => {
      test.skip(browserName !== "chromium", "Uses the DevTools protocol, which only Chromium has");
      await open(page, locale);
      const session = await page.context().newCDPSession(page);
      await session.send("DOM.enable");
      await session.send("CSS.enable");
      const { root } = await session.send("DOM.getDocument");
      const { nodeId } = await session.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: "[data-education] p"
      });
      const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
      expect(fonts.length).toBeGreaterThan(0);
      for (const font of fonts) expect(font.familyName).toContain("IBM Plex");
    });
  });
}
