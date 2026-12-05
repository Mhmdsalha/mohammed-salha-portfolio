// P4-4 (D-034): helpers behind the featured carousel's tabs and browser frame.
import { describe, expect, it } from "vitest";
import { displayHost, shortTitle, titleParts, twoDigits } from "@/lib/featured";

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
