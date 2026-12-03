// P4-7 (D-037): which dashboard settings become contact links. All values are reserved examples.
import { describe, expect, it } from "vitest";
import { contactLinks } from "@/lib/contact";
import type { SiteSettings } from "@/types";

const settings = (overrides: Partial<SiteSettings>): SiteSettings => ({
  whatsapp: "",
  phone: "",
  email: "",
  github: "",
  linkedin: "",
  twitter: "",
  khamsat: "",
  mostaql: "",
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

  it("never shows the phone number or the old site's other profiles", () => {
    expect(
      hrefs({
        phone: "+1 202 555 0123",
        twitter: "https://x.com/example",
        khamsat: "https://khamsat.com/user/example",
        mostaql: "https://mostaql.com/u/example"
      })
    ).toEqual([]);
  });

  it("turns WhatsApp numbers into wa.me's international digits", () => {
    expect(hrefs({ whatsapp: "001 (202) 555-0123" })).toEqual(["https://wa.me/12025550123"]);
    expect(hrefs({ whatsapp: "https://wa.me/12025550123" })).toEqual(["https://wa.me/12025550123"]);
    // Local numbers, too short, too long, not a number: no dead link.
    for (const whatsapp of ["0202 555 0123", "555", "1234567890123456", "#", "soon"]) {
      expect(hrefs({ whatsapp }), whatsapp).toEqual([]);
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
