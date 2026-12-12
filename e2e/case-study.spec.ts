// P4-8, P4-9, D5-5 (D-038): the case-study page, the 404 page and /cv.pdf, in both languages with the
// mock projects. Arzaq has highlights and two pictures; Saree3 has neither.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, path: string, width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  const response = await page.goto(path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  return response!;
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const locale of ["ar", "en"] as const) {
  const ar = locale === "ar";
  test.describe(locale, () => {
    test("a project with everything: heading, links, highlights, stack, gallery, next", async ({
      page
    }) => {
      expect((await open(page, `/${locale}/projects/arzaq-marketplace`)).status()).toBe(200);
      const article = page.locator("[data-case-study]");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        ar ? /أرزاق\s+منصة عمل حر/ : /Arzaq\s+Freelance Marketplace/
      );
      await expect(article.getByRole("heading", { level: 2 })).toHaveText(
        ar
          ? ["نظرة عامة", "أبرز ما في المشروع", "التقنيات", "معرض الصور"]
          : ["Overview", "Highlights", "Stack", "Gallery"]
      );
      await expect(article.locator('a[href="https://arzaq-ps.vercel.app/"]')).toHaveAttribute(
        "target",
        "_blank"
      );
      await expect(
        article.locator('a[href="https://github.com/Mhmdsalha/arzaq"]')
      ).toHaveAccessibleName(
        ar ? "الكود على GitHub (يفتح في نافذة جديدة)" : "Code on GitHub (opens in a new tab)"
      );
      await expect(article.locator('[aria-labelledby="highlights"] li')).toHaveCount(3);
      await expect(article.locator('[aria-labelledby="stack"] li')).toHaveText([
        "Next.js",
        "Supabase",
        "Marketplace"
      ]);
      const pictures = article.locator('[aria-labelledby="gallery"] img');
      await expect(pictures).toHaveCount(2);
      for (const picture of await pictures.all()) {
        await picture.scrollIntoViewIfNeeded();
        await expect
          .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
          .toBeGreaterThan(0);
      }
      await article.getByRole("navigation").getByRole("link").click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/projects/saree3-pos$`));
    });

    test("the main picture's well is 16:9 and inside its frame on phones (D-042)", async ({
      page
    }) => {
      for (const width of [320, 390, 768]) {
        await open(page, `/${locale}/projects/saree3-pos`, width);
        const { well, inner } = await page.locator("[data-case-study]").evaluate((el) => {
          const box = el.querySelector(".aspect-video")!;
          const frame = box.parentElement!;
          const style = getComputedStyle(frame);
          const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
          return {
            well: { width: box.clientWidth, height: box.clientHeight },
            inner: frame.clientWidth - padding
          };
        });
        expect(Math.abs(well.width - inner), `${width}px`).toBeLessThanOrEqual(1);
        // A taller well means a minimum height is fighting the ratio: Safari then widens it.
        expect(Math.abs(well.height - (well.width * 9) / 16), `${width}px`).toBeLessThanOrEqual(1);
      }
    });

    test("a project without highlights or pictures leaves those parts out", async ({ page }) => {
      await open(page, `/${locale}/projects/saree3-pos`);
      await expect(page.locator("[data-case-study]").getByRole("heading", { level: 2 })).toHaveText(
        ar ? ["نظرة عامة", "التقنيات"] : ["Overview", "Stack"]
      );
      // The last project leads back to the first.
      await expect(
        page.locator("[data-case-study]").getByRole("navigation").getByRole("link")
      ).toHaveAttribute("href", `/${locale}/projects/al-nakhba-real-estate`);
    });

    test("back to the archive, and the header's links lead to the home page", async ({ page }) => {
      await open(page, `/${locale}/projects/saree3-pos`);
      await expect(page.locator("[data-site-header] nav a").first()).toHaveAttribute(
        "href",
        `/${locale}#featured`
      );
      await page.locator("[data-case-study] > a").first().click();
      await expect(page).toHaveURL(new RegExp(`/${locale}#work$`));
      await expect(page.locator("#work")).toBeInViewport();
    });

    for (const width of [360, 768, 1280]) {
      test(`${width}px: nothing overflows`, async ({ page }) => {
        for (const path of ["arzaq-marketplace", "al-nakhba-real-estate", "no-such-project"]) {
          await open(page, `/${locale}/projects/${path}`, width);
          expect(await overflow(page), path).toBe(0);
        }
      });
    }

    test("no axe violations on the case study and the 404", async ({ browser }) => {
      const context = await browser.newContext({ reducedMotion: "reduce" });
      const page = await context.newPage();
      for (const path of ["projects/arzaq-marketplace", "projects/no-such-project", "nothing"]) {
        await open(page, `/${locale}/${path}`);
        await expect(page.locator("h1")).toBeVisible();
        const results = await new AxeBuilder({ page }).analyze();
        expect(results.violations, path).toEqual([]);
      }
      await context.close();
    });

    test("an unknown project is a 404 with ways out", async ({ page }) => {
      expect((await open(page, `/${locale}/projects/no-such-project`)).status()).toBe(404);
      await expect(page.locator("[data-status-page] h1")).toHaveText(
        ar ? "الصفحة غير موجودة" : "Page not found"
      );
      await page.getByRole("link", { name: ar ? "العودة إلى الرئيسية" : "Back to home" }).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}$`));
    });

    test("the header's CV button downloads a PDF", async ({ page }) => {
      await open(page, `/${locale}`);
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.locator('[data-site-header] a[href="/cv.pdf"]').first().click()
      ]);
      expect(download.suggestedFilename()).toBe("Mohammed-Salha-CV.pdf");
    });
  });
}

test("/cv.pdf is a PDF kept out of search results", async ({ request }) => {
  const response = await request.get("/cv.pdf");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["x-robots-tag"]).toBe("noindex");
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("the home page has the stack band between the spec strip and the projects", async ({
  page
}) => {
  await open(page, "/ar");
  const band = page.getByRole("list", { name: "التقنيات التي أعمل بها" });
  await expect(band.locator("li:not([aria-hidden])")).toHaveCount(8);
  const top = async (selector: string) => (await page.locator(selector).first().boundingBox())!.y;
  expect((await band.boundingBox())!.y).toBeLessThan(await top("#featured"));
});
