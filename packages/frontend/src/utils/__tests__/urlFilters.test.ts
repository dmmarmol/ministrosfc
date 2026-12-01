import { describe, expect, it } from "vitest";
import {
  firstQueryValue,
  normalizeFilterText,
  resolveEnumValue,
  serializeFilterValue,
} from "../urlFilters";

describe("firstQueryValue", () => {
  it("returns an empty string for missing values", () => {
    expect(firstQueryValue(undefined)).toBe("");
    expect(firstQueryValue(null)).toBe("");
  });

  it("returns a plain string unchanged", () => {
    expect(firstQueryValue("abc")).toBe("abc");
  });

  it("returns the first value of a repeated param", () => {
    expect(firstQueryValue(["a", "b"])).toBe("a");
  });

  it("returns an empty string for an empty array or a null first entry", () => {
    expect(firstQueryValue([])).toBe("");
    expect(firstQueryValue([null, "b"])).toBe("");
  });
});

describe("normalizeFilterText", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizeFilterText("  ana  ")).toBe("ana");
  });

  it("turns whitespace-only text into an empty string", () => {
    expect(normalizeFilterText("   ")).toBe("");
  });

  it("keeps accents, ampersands and hashes", () => {
    expect(normalizeFilterText("José & Co #1")).toBe("José & Co #1");
  });
});

describe("resolveEnumValue", () => {
  const allowed = ["ACTIVE", "INACTIVE"] as const;

  it("accepts a value in the allowed set", () => {
    expect(resolveEnumValue("INACTIVE", allowed, "ACTIVE")).toBe("INACTIVE");
  });

  it("falls back for a value outside the allowed set", () => {
    expect(resolveEnumValue("banana", allowed, "ACTIVE")).toBe("ACTIVE");
  });

  it("is case sensitive", () => {
    expect(resolveEnumValue("inactive", allowed, "ACTIVE")).toBe("ACTIVE");
  });

  it("falls back for an empty value", () => {
    expect(resolveEnumValue("", allowed, "ACTIVE")).toBe("ACTIVE");
  });
});

describe("serializeFilterValue", () => {
  it("returns an empty string when the value equals the default", () => {
    expect(serializeFilterValue("ACTIVE", "ACTIVE")).toBe("");
  });

  it("returns an empty string for an empty value", () => {
    expect(serializeFilterValue("", "ACTIVE")).toBe("");
  });

  it("returns the trimmed value when it differs from the default", () => {
    expect(serializeFilterValue(" ALL ", "ACTIVE")).toBe("ALL");
  });

  it("round-trips special characters untouched", () => {
    expect(serializeFilterValue("a&b #c", "")).toBe("a&b #c");
  });
});
