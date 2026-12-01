/**
 * Application settings (spec 025): admin-editable values with a code-side
 * registry. The database stores only overrides; a missing row means the default.
 */

export enum AppSettingKey {
  /** Minimum appearances in the last four completed games to count as active. */
  PLAYERS_MIN_ACTIVE_GAMES = "players.minActiveGames",
}

export interface IntegerSettingDefinition {
  key: AppSettingKey;
  type: "integer";
  default: number;
  min: number;
  max: number;
}

export type AppSettingDefinition = IntegerSettingDefinition;

/** Window of most recent completed games used by the automatic status rule. */
export const PLAYER_STATUS_WINDOW_GAMES = 4;

export const APP_SETTING_DEFINITIONS: readonly AppSettingDefinition[] = [
  {
    key: AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES,
    type: "integer",
    default: 2,
    min: 1,
    max: PLAYER_STATUS_WINDOW_GAMES,
  },
];

export function findAppSettingDefinition(
  key: string,
): AppSettingDefinition | undefined {
  return APP_SETTING_DEFINITIONS.find((definition) => definition.key === key);
}

/** One setting as returned by `GET /api/v1/settings`. */
export interface AppSettingDTO {
  key: AppSettingKey;
  type: AppSettingDefinition["type"];
  value: number;
  default: number;
  min: number;
  max: number;
  isDefault: boolean;
  updatedAt: string | null;
}

/** Result of `PATCH /api/v1/settings/:key`. */
export interface UpdateAppSettingResponse {
  data: Pick<AppSettingDTO, "key" | "value" | "isDefault" | "updatedAt">;
  recalculated?: { toActive: number; toInactive: number };
}
