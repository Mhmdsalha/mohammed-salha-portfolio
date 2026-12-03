// P4-7 (D-037): the contact section with missing settings (the e2e tests only see the full mock
// settings), and the footer's year.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SiteSettings } from "@/types";

const data = vi.hoisted(() => ({ settings: {} as SiteSettings }));

vi.mock("@/lib/site-settings", () => ({ getSiteSettings: async () => data.settings }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}#${Object.values(values).join("/")}` : key
}));

const { ContactSection } = await import("@/components/sections/home/ContactSection");
const { SiteFooter } = await import("@/components/site/SiteFooter");

const empty: SiteSettings = {
  whatsapp: "",
  phone: "",
  email: "",
  github: "",
  linkedin: "",
  twitter: "",
  khamsat: "",
  mostaql: ""
};
const render = async (settings: Partial<SiteSettings>) => {
  data.settings = { ...empty, ...settings };
  return renderToStaticMarkup(await ContactSection({ locale: "en" }));
};
const bigLink = (html: string) => html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)![1]!;

describe("ContactSection", () => {
  it("falls back to the next way to write when there is no email", async () => {
    const html = bigLink(await render({ whatsapp: "+1 202 555 0123" }));
    expect(html).toContain('href="https://wa.me/12025550123"');
    expect(html).toContain("contact.whatsapp");
    expect(html).toContain("featured.newTab");
  });

  it("keeps the words without any link when nothing is set", async () => {
    const html = await render({});
    expect(bigLink(html)).toContain("contact.cta");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("<ul");
  });
});

describe("SiteFooter", () => {
  afterEach(() => vi.useRealTimers());

  it("shows the year in Gaza, ungrouped", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-31T22:30:00Z") }); // 00:30 on 1 January in Gaza
    expect(renderToStaticMarkup(await SiteFooter({ locale: "en" }))).toContain("rights#2027");
  });
});
