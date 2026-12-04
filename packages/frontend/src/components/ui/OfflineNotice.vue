<script setup lang="ts">
import { useOnlineStatus } from "~/composables/useOnlineStatus";

/**
 * Thin strip shown while the device has no connection (spec 038): what the visitor sees comes
 * from what the app stored on an earlier visit and may be out of date. Placed in the `sheet`
 * layout; it takes no props.
 */
const { t } = useI18n();
const { offline } = useOnlineStatus();
</script>

<template>
  <p
    v-if="offline"
    role="status"
    class="bg-sheet-ink px-4 py-2 text-center text-sm text-sheet-paper"
  >
    {{ t("offline.notice") }}
  </p>
</template>
