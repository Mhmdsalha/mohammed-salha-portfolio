// P4-7 (D-037): which dashboard settings become contact links. All values are reserved examples.
import { describe, expect, it } from "vitest";
import { contactLinks } from "@/lib/contact";
import type { SiteSettings } from "@/types";

const settings = (overrides: Partial<SiteSettings>): SiteSettings => ({
  whatsapp: "",
  email: "",
  github: "",
  linkedin: "",
  ...overrides
});
const hrefs = (overrides: Partial<SiteSettings>) =>
  contactLinks(settings(overrides)).map((link) => link.href);

describe("contactLinks", () => {
  it("lists email, WhatsApp, GitHub and LinkedIn in the design's order", () => {
    const links = contactLinks(
      settings({
        linkedin: "https://www.linkedin.com/in/example",
        github: "https://github.com/example",
        whatsapp: "+1 202 555 0123",
        email: " hello@example.com "
      })
    );
    expect(links).toEqual([
      {
        kind: "email",
        href: "mailto:hello@example.com",
        external: false,
        text: "hello@example.com"
      },
      { kind: "whatsapp", href: "https://wa.me/12025550123", external: true },
      { kind: "github", href: "https://github.com/example", external: true },
      { kind: "linkedin", href: "https://www.linkedin.com/in/example", external: true }
    ]);
  });

  it("turns WhatsApp numbers into wa.me's international digits", () => {
    expect(hrefs({ whatsapp: "001 (202) 555-0123" })).toEqual(["https://wa.me/12025550123"]);
    expect(hrefs({ whatsapp: "https://wa.me/12025550123" })).toEqual(["https://wa.me/12025550123"]);
    // Local numbers, too short, too long, not a number: no dead link.
    for (const whatsapp of ["0202 555 0123", "555", "1234567890123456", "#", "soon"]) {
      expect(hrefs({ whatsapp }), whatsapp).toEqual([]);
    }
  });

  it("reads the number out of WhatsApp links, never digits from the rest (A7 review)", () => {
    for (const whatsapp of [
      "https://api.whatsapp.com/send/?phone=12025550123&text&type=phone_number&app_absent=0",
      "https://wa.me/12025550123?text=Hello%20there",
      "https://web.whatsapp.com/send?phone=%2B12025550123"
    ]) {
      expect(hrefs({ whatsapp }), whatsapp).toEqual(["https://wa.me/12025550123"]);
    }
    for (const whatsapp of [
      "https://example.com/12025550123",
      "https://wa.me/message/ABC123",
      "+1 202 555 0123 (24/7)",
      "202 555 0123", // no country code
      "590000000"
    ]) {
      expect(hrefs({ whatsapp }), whatsapp).toEqual([]);
    }
  });

  it("understands other ways to write an international number (A7 review)", () => {
    for (const [whatsapp, digits] of [
      ["+١ ٢٠٢ ٥٥٥ ٠١٢٣", "12025550123"],
      ["+۱ ۲۰۲ ۵۵۵ ۰۱۲۳", "12025550123"],
      ["\u202a+1 202 555 0123\u202c", "12025550123"],
      ["+44 (0)20 7946 0018", "442079460018"],
      ["+970 0590000000", "970590000000"],
      ["+45 32 12 34 56", "4532123456"]
    ]) {
      expect(hrefs({ whatsapp }), whatsapp).toEqual([`https://wa.me/${digits}`]);
    }
  });

  it("leaves out unsafe or unusable values", () => {
    for (const github of ["javascript:alert(1)", "data:text/html,x", "github.com/example", "#"]) {
      expect(hrefs({ github }), github).toEqual([]);
    }
    for (const email of ["hello", "a@b", "a@example.com?bcc=b@example.com", "a b@example.com"]) {
      expect(hrefs({ email }), email).toEqual([]);
    }
  });
});
