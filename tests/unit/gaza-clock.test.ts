// P4-3 (D-033): the clock shows Gaza's local time, including its summer time change.
import { describe, expect, it } from "vitest";
import { gazaTime } from "@/components/sections/home/GazaClock";

describe("gazaTime", () => {
  it("formats 24-hour HH:MM in the Asia/Gaza time zone, winter and summer", () => {
    expect(gazaTime(new Date("2026-01-15T10:05:00Z"))).toBe("12:05"); // UTC+2
    expect(gazaTime(new Date("2026-07-15T10:05:00Z"))).toBe("13:05"); // UTC+3
    expect(gazaTime(new Date("2026-07-15T21:59:00Z"))).toBe("00:59"); // next day, padded
  });
});
