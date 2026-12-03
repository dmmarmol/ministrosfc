/**
 * Application settings (specs 025 and 028): admin-editable values with a
 * code-side registry. The database stores only overrides; a missing row means
 * the registry default.
 *
 * Every definition carries:
 * - `section`: where the admin settings page groups it (`SettingSection`).
 * - `public`: whether `GET /api/v1/settings` returns it to non-admins too.
 *   Settings are admin-only unless `public: true` is set explicitly.
 *
 * A feature flag is a `boolean` setting in the `FEATURE_FLAGS` section; see
 * `docs/guides/FEATURE_FLAGS.md`.
 */

export enum AppSettingKey {
  /** Minimum appearances in the last four completed games to count as active. */
  PLAYERS_MIN_ACTIVE_GAMES = "players.minActiveGames",
  /** Feature flag: statistics are readable by visitors who are not signed in. */
  FEATURE_STATISTICS_PUBLIC = "features.statisticsPublic",
}

/** Groups of settings on the admin settings page. */
export enum SettingSection {
  PLAYERS = "PLAYERS",
  FEATURE_FLAGS = "FEATURE_FLAGS",
}

interface BaseSettingDefinition {
  key: AppSettingKey;
  section: SettingSection;
  /** Returned by `GET /settings` to anonymous and non-admin callers. */
  public: boolean;
}

export interface IntegerSettingDefinition extends BaseSettingDefinition {
  type: "integer";
  default: number;
  min: number;
  max: number;
}

export interface BooleanSettingDefinition extends BaseSettingDefinition {
  type: "boolean";
  default: boolean;
}

export type AppSettingDefinition =
  | IntegerSettingDefinition
  | BooleanSettingDefinition;

/** Window of most recent completed games used by the automatic status rule. */
export const PLAYER_STATUS_WINDOW_GAMES = 4;

export const APP_SETTING_DEFINITIONS: readonly AppSettingDefinition[] = [
  {
    key: AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES,
    type: "integer",
    section: SettingSection.PLAYERS,
    public: true,
    default: 2,
    min: 1,
    max: PLAYER_STATUS_WINDOW_GAMES,
  },
  {
    key: AppSettingKey.FEATURE_STATISTICS_PUBLIC,
    type: "boolean",
    section: SettingSection.FEATURE_FLAGS,
    public: true,
    default: true,
  },
];

export function findAppSettingDefinition(
  key: string,
): AppSettingDefinition | undefined {
  return APP_SETTING_DEFINITIONS.find((definition) => definition.key === key);
}

export function isBooleanSettingDefinition(
  definition: AppSettingDefinition,
): definition is BooleanSettingDefinition {
  return definition.type === "boolean";
}

export function isIntegerSettingDefinition(
  definition: AppSettingDefinition,
): definition is IntegerSettingDefinition {
  return definition.type === "integer";
}

interface BaseAppSettingDTO {
  key: AppSettingKey;
  section: SettingSection;
  isDefault: boolean;
  updatedAt: string | null;
}

export interface IntegerAppSettingDTO extends BaseAppSettingDTO {
  type: "integer";
  value: number;
  default: number;
  min: number;
  max: number;
}

export interface BooleanAppSettingDTO extends BaseAppSettingDTO {
  type: "boolean";
  value: boolean;
  default: boolean;
}

/** One setting as returned by `GET /api/v1/settings`. */
export type AppSettingDTO = IntegerAppSettingDTO | BooleanAppSettingDTO;

/** Result of `PATCH /api/v1/settings/:key`. */
export interface UpdateAppSettingResponse {
  data: Pick<AppSettingDTO, "key" | "isDefault" | "updatedAt"> & {
    value: number | boolean;
  };
  recalculated?: { toActive: number; toInactive: number };
}
