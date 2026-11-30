import { resolveAppearancePosition } from "../../src/services/csv-import/helpers";

describe("resolveAppearancePosition", () => {
  it("a valid file value prevails over the stored value and the default", () => {
    expect(
      resolveAppearancePosition({ fileValue: "Arquero", stored: "CB", playerDefault: "CF" }),
    ).toEqual({ position: "GK", invalid: false });
  });

  it("recognises short codes and uses the first comma separated value", () => {
    expect(
      resolveAppearancePosition({ fileValue: "LB", stored: null, playerDefault: null }).position,
    ).toBe("LB");
    expect(
      resolveAppearancePosition({
        fileValue: "Defensa, Delantero",
        stored: null,
        playerDefault: null,
      }).position,
    ).toBe("CB");
  });

  it.each([undefined, null, "", "   "])(
    "an empty file value (%p) keeps the stored value",
    (fileValue) => {
      expect(
        resolveAppearancePosition({ fileValue, stored: "LWF", playerDefault: "CF" }),
      ).toEqual({ position: "LWF", invalid: false });
    },
  );

  it("an empty file value with nothing stored falls back to the default", () => {
    expect(
      resolveAppearancePosition({ fileValue: "", stored: null, playerDefault: "CF" }),
    ).toEqual({ position: "CF", invalid: false });
  });

  it("an empty file value with no stored value and no default gives null", () => {
    expect(
      resolveAppearancePosition({ fileValue: "", stored: null, playerDefault: null }),
    ).toEqual({ position: null, invalid: false });
  });

  it("an unknown file value is flagged and resolved like an empty one", () => {
    expect(
      resolveAppearancePosition({ fileValue: "Libero Total", stored: "CB", playerDefault: "CF" }),
    ).toEqual({ position: "CB", invalid: true });
    expect(
      resolveAppearancePosition({ fileValue: "Libero Total", stored: null, playerDefault: "CF" }),
    ).toEqual({ position: "CF", invalid: true });
    expect(
      resolveAppearancePosition({ fileValue: "Libero Total", stored: null, playerDefault: null }),
    ).toEqual({ position: null, invalid: true });
  });
});
