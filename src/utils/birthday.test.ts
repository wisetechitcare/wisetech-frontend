import { describe, expect, it } from "vitest";
import { ageFrom, formatBirthday, isYearless } from "./birthday";

describe("birthday without a year", () => {
  it("knows the placeholder year", () => {
    expect(isYearless("1904-03-12")).toBe(true);
    expect(isYearless("1990-03-12")).toBe(false);
  });

  it("shows no year and no age for an unknown year", () => {
    expect(formatBirthday("1904-03-12")).toBe("12 Mar");
    expect(formatBirthday("1990-03-12")).toBe("12 Mar 1990");
    expect(ageFrom("1904-03-12")).toBeNull();
    expect(ageFrom("1990-03-12", new Date("2026-03-12"))).toBe(36);
  });
});
