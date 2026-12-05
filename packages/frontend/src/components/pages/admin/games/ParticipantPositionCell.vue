<script setup lang="ts">
import { computed } from "vue";
import type { Position } from "@ministrosfc/shared";
import UiPositionSelect from "~/components/ui/Position/Select.vue";
import { useInjectedGameLineup } from "~/composables/useGameLineup";

/**
 * Editable position of one participant in the game being created or edited.
 * It changes the staged lineup row only; it is saved with the game (spec 029).
 */
const props = defineProps<{
  playerId: string;
  position: Position | null;
  /** The player's own default position, shown before the placeholder text */
  defaultPosition?: Position | null;
}>();

const { t } = useI18n();
const lineup = useInjectedGameLineup();

const placeholder = computed(() =>
  props.defaultPosition
    ? t("adminGameParticipants.posicionHabitualCon", {
        position: props.defaultPosition,
      })
    : t("adminGameParticipants.posicionHabitual"),
);

function onChange(next: unknown) {
  lineup.setPosition(props.playerId, (next as Position | undefined | null) ?? null);
}
</script>

<template>
  <UiPositionSelect
    :model-value="position ?? undefined"
    :include-all="false"
    :placeholder="placeholder"
    :aria-label="t('adminGameParticipants.posicionEnPartido')"
    size="sm"
    borderless
    class="w-full"
    @update:model-value="onChange"
  />
</template>
