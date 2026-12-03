import { computed } from "vue";
import {
  AppSettingKey,
  findAppSettingDefinition,
  isBooleanSettingDefinition,
  isIntegerSettingDefinition,
  type AppSettingDTO,
} from "@ministrosfc/shared";

/** Registry default of an integer setting (never a literal in the UI). */
function integerDefault(key: AppSettingKey): number {
  const definition = findAppSettingDefinition(key);
  if (!definition || !isIntegerSettingDefinition(definition)) {
    throw new Error(`${key} is not an integer setting`);
  }
  return definition.default;
}

/** Registry default of a boolean setting (feature flag). */
function booleanDefault(key: AppSettingKey): boolean {
  const definition = findAppSettingDefinition(key);
  if (!definition || !isBooleanSettingDefinition(definition)) {
    throw new Error(`${key} is not a boolean setting`);
  }
  return definition.default;
}

/**
 * Settings the public screens need, read from `GET /api/v1/settings` (the
 * server returns only the `public` settings to visitors who are not admins).
 *
 * - One shared `useAsyncData` key, so the notice, the access composable and
 *   the route guard cost a single request per page.
 * - While the request is pending, and if it fails, the registry defaults are
 *   returned and no error surfaces. The API stays the authority on access:
 *   a wrong value here can only change what the screen shows, never what the
 *   endpoints return.
 * - The returned object is awaitable (`await usePublicSettings()`): it
 *   resolves once the request settles, success or failure, and never
 *   rejects, so route middleware can wait for the flag before deciding.
 */
export function usePublicSettings() {
  const { $api } = useNuxtApp();
  // `defer` shares an in-flight request between callers (the default `cancel`
  // would abort the first caller's request when a second one asks).
  const request = useAsyncData(
    "public-settings",
    () => $api<{ data: AppSettingDTO[] }>("/api/v1/settings"),
    { dedupe: "defer" },
  );

  function find(key: AppSettingKey): AppSettingDTO | undefined {
    return request.data.value?.data.find((setting) => setting.key === key);
  }

  const minActiveGames = computed(() => {
    const setting = find(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES);
    return setting?.type === "integer"
      ? setting.value
      : integerDefault(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES);
  });

  /** Whether a feature flag is on: the value read, or the registry default. */
  function isFeatureEnabled(key: AppSettingKey): boolean {
    const setting = find(key);
    return setting?.type === "boolean" ? setting.value : booleanDefault(key);
  }

  const statisticsPublic = computed(() =>
    isFeatureEnabled(AppSettingKey.FEATURE_STATISTICS_PUBLIC),
  );

  const settings = { minActiveGames, statisticsPublic, isFeatureEnabled };
  const ready = Promise.resolve(request)
    .then(() => settings)
    .catch(() => settings);
  return Object.assign(ready, settings);
}
