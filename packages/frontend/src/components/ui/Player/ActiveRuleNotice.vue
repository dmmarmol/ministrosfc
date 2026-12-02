<script setup lang="ts">
import { computed } from "vue";
import { PLAYER_STATUS_WINDOW_GAMES } from "@ministrosfc/shared";
import { usePublicSettings } from "~/composables/usePublicSettings";
import { useSettingsCookies } from "~/composables/useSettingsCookies";
import { SettingsCookieKey } from "~/utils/settingsCookie";

/**
 * Small informational notice that explains what "active" means. Place it
 * directly above any public player list that can be filtered by active /
 * inactive status; it needs no props.
 *
 * - The minimum comes from the admin setting (the same one the automatic
 *   status rule uses); until it loads, or if it cannot be read, the registry
 *   default is shown, so there is no spinner and no layout jump.
 * - The visitor can close it. The choice is kept in the settings cookie
 *   (`useSettingsCookies`), which the server render also reads, so a
 *   dismissed notice never flashes. Dismissing hides it on every list.
 * - It has nothing to do with the statistics feature flag.
 */
const { t } = useI18n();
const { minActiveGames } = usePublicSettings();
const cookies = useSettingsCookies();

const dismissed = computed(
  () => cookies.get(SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED) === true,
);

function dismiss() {
  cookies.set(SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED, true);
}
</script>

<template>
  <UAlert
    v-if="!dismissed"
    variant="soft"
    color="info"
    close
    class="text-sm"
    :description="
      t('playerActiveRule.message', {
        min: minActiveGames,
        window: PLAYER_STATUS_WINDOW_GAMES,
      })
    "
    @update:open="dismiss"
  />
</template>
