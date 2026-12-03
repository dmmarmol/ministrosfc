import { AppSettingKey } from "@ministrosfc/shared";

/**
 * i18n scope per setting key (keys contain dots, so they cannot be used as
 * message paths). A new setting needs one entry here, its messages under
 * `adminSettings.<scope>` (label and help) in `es.json`, and a registry entry
 * in `@ministrosfc/shared`.
 */
export const ADMIN_SETTING_I18N_SCOPE: Record<AppSettingKey, string> = {
  [AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES]: "adminSettings.minActiveGames",
  [AppSettingKey.FEATURE_STATISTICS_PUBLIC]: "adminSettings.statisticsPublic",
};
