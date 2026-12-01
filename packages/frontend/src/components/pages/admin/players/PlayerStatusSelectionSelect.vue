<script setup lang="ts">
import { computed } from "vue";
import type { SelectItem } from "#ui/types";
import {
  PLAYER_STATUS_SELECTION_AUTO,
  PlayerStatus,
  PlayerStatusMode,
  type PlayerStatusSelection,
} from "@ministrosfc/shared";
import UiPlayerStatusBadge from "~/components/ui/Player/Status/Badge.vue";
import { resolveSelectedValue } from "~/utils/object";
import { fromStatusSelection, toStatusSelection } from "~/utils/player-status";

/**
 * Admin-only status control (spec 025): Activo / Inactivo pin the status, Auto
 * hands it to the calculation. Public screens keep using UiPlayerStatusSelect.
 */
const { t } = useI18n();

const props = defineProps<{
  status?: PlayerStatus;
  statusMode?: PlayerStatusMode;
}>();

const emit = defineEmits<{
  (e: "update:status", value: PlayerStatus): void;
  (e: "update:statusMode", value: PlayerStatusMode): void;
}>();

const items: SelectItem[] = [
  { value: PlayerStatus.ACTIVE, label: t("common.activo") },
  { value: PlayerStatus.INACTIVE, label: t("common.inactivo") },
  { value: PLAYER_STATUS_SELECTION_AUTO, label: t("common.auto") },
];

const selection = computed(() =>
  toStatusSelection({ status: props.status, statusMode: props.statusMode }),
);

const isAuto = computed(() => selection.value === PLAYER_STATUS_SELECTION_AUTO);

function handleUpdate(value: unknown) {
  const selected = resolveSelectedValue(value);
  const allowed: string[] = [
    PlayerStatus.ACTIVE,
    PlayerStatus.INACTIVE,
    PLAYER_STATUS_SELECTION_AUTO,
  ];
  if (!selected || !allowed.includes(selected as string)) return;

  const payload = fromStatusSelection(selected as PlayerStatusSelection);
  emit("update:statusMode", payload.statusMode);
  // Auto keeps the current (resulting) status; only a pin sends one
  if (payload.status) emit("update:status", payload.status);
}
</script>

<template>
  <div class="space-y-1">
    <USelectMenu
      v-bind="$attrs"
      :model-value="selection"
      :items="items"
      value-key="value"
      label-key="label"
      :search-input="false"
      :placeholder="t('adminPlayersStatusSelection.label')"
      @update:model-value="handleUpdate"
    />
    <p v-if="isAuto" class="flex items-center gap-2 text-xs text-gray-500">
      <UiPlayerStatusBadge v-if="props.status" :status="props.status" />
      <span>{{ t("adminPlayersStatusSelection.autoHint") }}</span>
    </p>
  </div>
</template>
