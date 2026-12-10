// D5-1…D5-4, D5-6 in a real browser, on a local build with mock data (no Supabase writes):
// axe on every dashboard page, the table's switches and order, the form's bilingual errors
// and unsaved-changes guard, and the skills manager's abbreviation limit.
//
// Needs a signed session, so it runs only when DASHBOARD_TEST_SECRET is the server's
// SESSION_SECRET (a local test secret, never production's). Otherwise every test is skipped.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SignJWT } from "jose";

const secret = process.env.DASHBOARD_TEST_SECRET;
test.skip(!secret, "Set DASHBOARD_TEST_SECRET to the local server's SESSION_SECRET.");

const PAGES = [
  "/dashboard",
  "/dashboard/projects",
  "/dashboard/projects/new",
  "/dashboard/projects/mock-arzaq/edit",
  "/dashboard/skills",
  "/dashboard/settings"
];

test.beforeEach(async ({ context, baseURL }) => {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject("admin")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(new TextEncoder().encode(secret));
  await context.addCookies([
    { name: "dashboard_session", value: token, url: baseURL ?? "http://localhost:3000" }
  ]);
});

async function open(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(200);
  await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
}

for (const path of PAGES) {
  test(`axe: no serious or critical issues on ${path}`, async ({ page }) => {
    await open(page, path);
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical"
    );
    expect(serious.map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`)).toEqual(
      []
    );
  });
}

test("projects table: switches and order change at once (D5-1)", async ({ page }) => {
  await open(page, "/dashboard/projects");
  const rows = page.locator("tbody tr");
  const firstTitle = await rows.first().locator("td").nth(2).locator("p").first().innerText();

  await page.getByRole("button", { name: `Move ${firstTitle} down` }).click();
  await expect(page.getByText("Order simulated locally.")).toBeVisible();
  await expect(rows.nth(1)).toContainText(firstTitle);

  const featured = page.getByRole("switch", { name: `Featured: ${firstTitle}` });
  const was = await featured.getAttribute("aria-checked");
  await featured.click();
  await expect(featured).toHaveAttribute("aria-checked", was === "true" ? "false" : "true");

  // "/" focuses the search; a search turns reordering off.
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("zzz-no-match");
  await expect(page.getByText("No project matches this search.")).toBeVisible();
});

test("projects table: delete asks first (D5-6)", async ({ page }) => {
  await open(page, "/dashboard/projects");
  await page
    .locator("tbody tr")
    .first()
    .getByRole("button", { name: /^Delete / })
    .click();
  const dialog = page.getByRole("dialog", { name: "Delete this project?" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("project form: errors in both languages, slug from the title (D5-2)", async ({ page }) => {
  await open(page, "/dashboard/projects/new");
  await page.getByRole("button", { name: "Create project" }).click();

  const titleError = page.locator("#title_en-error");
  await expect(titleError).toContainText("English title is required.");
  await expect(titleError.locator('[lang="ar"]')).toContainText("مطلوب");

  await page.getByLabel("Title (English)").fill("Water Meter Billing");
  await expect(page.getByLabel("Slug (the project's address)")).toHaveValue("water-meter-billing");

  // The Arabic tab shows that its title is missing.
  await page.getByRole("tab", { name: /العربية/ }).click();
  await expect(page.locator("#title_ar-error")).toContainText("Arabic title is required.");

  // With errors on screen, still no serious or critical axe issue (A7 review).
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
      .map(
        (violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(" | ")}`
      )
  ).toEqual([]);
});

test("project form: leaving with unsaved changes asks first (D5-2)", async ({ page }) => {
  await open(page, "/dashboard/projects/mock-arzaq/edit");
  await page.getByLabel("Title (English)").fill("Arzaq, edited");

  let asked = false;
  page.once("dialog", async (dialog) => {
    asked = true;
    await dialog.dismiss();
  });
  await page.getByRole("link", { name: "Skills" }).first().click();
  expect(asked).toBe(true);
  await expect(page).toHaveURL(/\/dashboard\/projects\/mock-arzaq\/edit$/);
});

test("skills manager: the abbreviation fits the tile (D5-4)", async ({ page }) => {
  await open(page, "/dashboard/skills");
  const abbr = page.locator("#skill-abbr-new");
  await abbr.fill("ABCDEF");
  await expect(abbr).toHaveValue("ABCD");

  await page.locator("#skill-name-new").fill("Docker Compose");
  await page.getByRole("button", { name: "Add skill" }).click();
  await expect(page.getByText("Change simulated locally.", { exact: false })).toBeVisible();
});
