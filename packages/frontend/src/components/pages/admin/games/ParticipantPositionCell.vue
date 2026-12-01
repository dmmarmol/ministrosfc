<script setup lang="ts">
import { ref, watch } from "vue";
import type { Position } from "@ministrosfc/shared";
import { useToast } from "@nuxt/ui/composables";
import UiPositionSelect from "~/components/ui/Position/Select.vue";
import { useGames } from "~/composables/useGames";
import { useAdminGamesStore } from "~/stores/admin-games";

/**
 * Editable position of one participant in one game (admin game page).
 * Saves on change, in any game status, and puts the previous value back with
 * an error notification when the save fails.
 */
const props = defineProps<{
  gameId: string;
  participantId: string;
  position: Position | null;
}>();

const { t } = useI18n();
const toast = useToast();
const store = useAdminGamesStore();
const { updateGameParticipantPosition } = useGames();

const current = ref<Position | null>(props.position);
const saving = ref(false);

watch(
  () => props.position,
  (value) => {
    current.value = value;
  },
);

async function onChange(next: unknown) {
  const value = (next as Position | undefined | null) ?? null;
  if (value === current.value || saving.value) return;

  const previous = current.value;
  current.value = value;
  saving.value = true;
  try {
    const refreshedGame = await updateGameParticipantPosition(
      props.gameId,
      props.participantId,
      value,
    );
    store.setSelectedGame(refreshedGame);
  } catch {
    current.value = previous;
    toast.add({
      description: t("adminGameParticipants.errorGuardarPosicion"),
      color: "error",
    });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <UiPositionSelect
    :model-value="current ?? undefined"
    :include-all="false"
    :placeholder="t('adminGameParticipants.posicionHabitual')"
    :aria-label="t('adminGameParticipants.posicionEnPartido')"
    :disabled="saving"
    size="sm"
    class="w-full"
    @update:model-value="onChange"
  />
</template>
