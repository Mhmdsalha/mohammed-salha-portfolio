// P4-6 (D-036, A7 review of #21): the skills total's ICU plurals, with the real message files.
// The section tests mock the translations, so without this only one Arabic form was exercised.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

const total = (locale: "ar" | "en", count: number, areas: number) =>
  createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "home.skills" })(
    "total",
    { count, areas }
  );

describe("home.skills.total", () => {
  it("uses the Arabic plural forms for tools and areas", () => {
    expect(total("ar", 1, 1)).toBe("أداة عبر مجال واحد");
    expect(total("ar", 2, 2)).toBe("أداتان عبر مجالين");
    expect(total("ar", 3, 3)).toBe("أدوات وتقنيات عبر 3 مجالات");
    expect(total("ar", 11, 4)).toBe("أداةً وتقنية عبر 4 مجالات");
    expect(total("ar", 14, 4)).toBe("أداةً وتقنية عبر 4 مجالات");
    expect(total("ar", 102, 4)).toBe("أداة وتقنية عبر 4 مجالات");
  });

  it("uses the English plural forms", () => {
    expect(total("en", 1, 1)).toBe("tool across 1 area");
    expect(total("en", 14, 4)).toBe("tools and technologies across 4 areas");
  });
});
