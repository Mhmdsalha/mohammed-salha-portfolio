// P4-4 (D-034): helpers behind the featured carousel's tabs and browser frame.
import { describe, expect, it } from "vitest";
import { displayHost, projectSummary, shortTitle, titleParts, twoDigits } from "@/lib/featured";

describe("shortTitle", () => {
  it("keeps the part before a spaced dash", () => {
    expect(shortTitle("أرزاق - منصة عمل حر")).toBe("أرزاق");
    expect(shortTitle("Saree3 POS – Point of Sale System")).toBe("Saree3 POS");
    expect(shortTitle("Al Nakhba Real Estate")).toBe("Al Nakhba Real Estate");
    expect(shortTitle("Full-Stack app")).toBe("Full-Stack app"); // an unspaced hyphen stays
  });
});

describe("titleParts", () => {
  it("splits the title at its first spaced dash", () => {
    expect(titleParts("أرزاق - منصة عمل حر")).toEqual({ name: "أرزاق", rest: "منصة عمل حر" });
    expect(titleParts("A – B - C")).toEqual({ name: "A", rest: "B - C" });
    expect(titleParts("Al Nakhba")).toEqual({ name: "Al Nakhba", rest: "" });
  });
});

describe("projectSummary", () => {
  it("is the description's first sentence, in both languages", () => {
    expect(projectSummary("منصة عربية للخدمات. تتيح نشر الطلبات.")).toBe("منصة عربية للخدمات.");
    expect(projectSummary("Built with Next.js for shops. It has a cart.")).toBe(
      "Built with Next.js for shops."
    );
    expect(projectSummary("First line\nSecond line")).toBe("First line");
    expect(projectSummary("One sentence, no full stop")).toBe("One sentence, no full stop");
    expect(projectSummary("")).toBe("");
  });

  it("does not stop at an abbreviation, a version or a list number", () => {
    for (const sentence of [
      "Built for shops, e.g. cafes and bakeries.",
      "Built by Dr. Ahmed for a clinic.",
      "Version v2. of the store.",
      "1. A store for children.",
      "بإشراف م. أحمد في الجامعة."
    ]) {
      expect(projectSummary(`${sentence} More text.`)).toBe(sentence);
    }
    expect(projectSummary("Launched in 2026. More text.")).toBe("Launched in 2026.");
  });

  it("cuts a very long first sentence, so the slide's screenshot keeps its size", () => {
    const short = projectSummary("word ".repeat(100));
    expect(short.length).toBeLessThanOrEqual(200);
    expect(short.endsWith("word…")).toBe(true);
  });
});

describe("displayHost", () => {
  it("shows the host of a live URL, without www", () => {
    expect(displayHost("https://arzaq-ps.vercel.app/")).toBe("arzaq-ps.vercel.app");
    expect(displayHost("https://www.example.com/a?b")).toBe("example.com");
    expect(displayHost(null)).toBeNull();
    expect(displayHost("not a url")).toBeNull();
  });
});

describe("twoDigits", () => {
  it("pads tab and counter numbers", () => {
    expect([1, 9, 12].map(twoDigits)).toEqual(["01", "09", "12"]);
  });
});
