import { describe, it, expect } from "vitest";
import { formatPlayerDisplayName, rankedPlayerLabels } from "../playerName";

describe("formatPlayerDisplayName", () => {
  it("puts the nickname between quotes after the first name", () => {
    expect(
      formatPlayerDisplayName({ firstName: "Juan", nickname: "Pipa", lastName: "Pérez" }),
    ).toBe('Juan "Pipa" Pérez');
  });

  it("leaves out a missing nickname", () => {
    expect(formatPlayerDisplayName({ firstName: "Juan", nickname: null, lastName: "Pérez" })).toBe("Juan Pérez");
  });

  it("leaves out a missing last name", () => {
    expect(formatPlayerDisplayName({ firstName: "Juan", nickname: "Pipa", lastName: "" })).toBe('Juan "Pipa"');
    expect(formatPlayerDisplayName({ firstName: "Juan" })).toBe("Juan");
  });

  it("ignores a blank nickname", () => {
    expect(formatPlayerDisplayName({ firstName: "Juan", nickname: "  ", lastName: "Pérez" })).toBe("Juan Pérez");
  });
});

describe("rankedPlayerLabels", () => {
  it("uses the last name as title and the first name as subtitle", () => {
    expect(rankedPlayerLabels({ firstName: "Juan", lastName: "Pérez", nickname: "Pipa" })).toEqual({
      title: "Pérez",
      subtitle: "Juan",
    });
  });

  it("falls back to the first name and shows the nickname as subtitle without a last name", () => {
    expect(rankedPlayerLabels({ firstName: "Juan", lastName: "", nickname: "Pipa" })).toEqual({
      title: "Juan",
      subtitle: "“Pipa”",
    });
  });

  it("leaves the subtitle empty without a last name or a nickname", () => {
    expect(rankedPlayerLabels({ firstName: "Juan", lastName: "  ", nickname: null })).toEqual({
      title: "Juan",
      subtitle: undefined,
    });
  });

  it('treats "-" as no value for the last name and the nickname', () => {
    expect(rankedPlayerLabels({ firstName: "Juan", lastName: "-", nickname: "Pipa" })).toEqual({
      title: "Juan",
      subtitle: "“Pipa”",
    });
    expect(rankedPlayerLabels({ firstName: "Juan", lastName: "-", nickname: "-" })).toEqual({
      title: "Juan",
      subtitle: undefined,
    });
  });

  it('shows no first-name subtitle when the first name is "-"', () => {
    expect(rankedPlayerLabels({ firstName: "-", lastName: "Pérez" })).toEqual({
      title: "Pérez",
      subtitle: undefined,
    });
  });
});
