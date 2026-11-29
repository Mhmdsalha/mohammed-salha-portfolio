// P4-3 (D-033): the clock shows Gaza's local time, including its own summer-time dates.
import { describe, expect, it } from "vitest";
import { gazaTime, msToNextMinute } from "@/lib/gaza-time";

describe("gazaTime", () => {
  it("formats 24-hour HH:MM in Asia/Gaza, winter and summer", () => {
    expect(gazaTime(new Date("2026-01-15T10:05:00Z"))).toBe("12:05"); // UTC+2
    expect(gazaTime(new Date("2026-07-15T10:05:00Z"))).toBe("13:05"); // UTC+3
    expect(gazaTime(new Date("2026-07-15T21:59:00Z"))).toBe("00:59"); // next day, padded
  });

  it("uses Gaza's dates, not the machine's zone or Jerusalem's (A7 review)", () => {
    // On these days Gaza is UTC+2 while Jerusalem is UTC+3: without timeZone: "Asia/Gaza" a
    // machine in Israel's time zone would show 15:00 and still pass the tests above.
    expect(gazaTime(new Date("2026-03-27T12:00:00Z"))).toBe("14:00");
    expect(gazaTime(new Date("2026-10-24T12:00:00Z"))).toBe("14:00");
  });
});

describe("msToNextMinute", () => {
  it("waits until the next minute boundary", () => {
    expect(msToNextMinute(Date.UTC(2026, 0, 1, 10, 5, 0))).toBe(60_000);
    expect(msToNextMinute(Date.UTC(2026, 0, 1, 10, 5, 59, 500))).toBe(500);
  });
});
