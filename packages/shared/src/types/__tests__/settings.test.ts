import {
  APP_SETTING_DEFINITIONS,
  AppSettingKey,
  SettingSection,
  findAppSettingDefinition,
  isBooleanSettingDefinition,
  isIntegerSettingDefinition,
} from "../settings";

describe("settings registry", () => {
  it("registers the statistics flag as a public boolean that defaults to on", () => {
    const flag = findAppSettingDefinition(AppSettingKey.FEATURE_STATISTICS_PUBLIC);
    expect(flag).toMatchObject({
      type: "boolean",
      default: true,
      public: true,
      section: SettingSection.FEATURE_FLAGS,
    });
  });

  it("keeps the minimum games setting public in the players section", () => {
    const minimum = findAppSettingDefinition(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES);
    expect(minimum).toMatchObject({ type: "integer", default: 2, min: 1, max: 4, public: true, section: SettingSection.PLAYERS });
  });

  it("gives every definition a section and an explicit public value", () => {
    for (const definition of APP_SETTING_DEFINITIONS) {
      expect(Object.values(SettingSection)).toContain(definition.section);
      expect(typeof definition.public).toBe("boolean");
    }
  });

  it("narrows definitions by type", () => {
    const flag = findAppSettingDefinition(AppSettingKey.FEATURE_STATISTICS_PUBLIC)!;
    const minimum = findAppSettingDefinition(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES)!;
    expect(isBooleanSettingDefinition(flag)).toBe(true);
    expect(isIntegerSettingDefinition(flag)).toBe(false);
    expect(isIntegerSettingDefinition(minimum)).toBe(true);
  });

  it("returns undefined for an unknown key", () => {
    expect(findAppSettingDefinition("nope.unknown")).toBeUndefined();
  });
});
