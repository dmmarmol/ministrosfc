<script setup lang="ts">
import type { SelectItem } from "@nuxt/ui";
import type { Game } from "@ministrosfc/shared";
import { PlayerStatus, type Position } from "@ministrosfc/shared";
import UiPositionSelect from "~/components/ui/Position/Select.vue";
import { useAdminGamesStore } from "~/stores/admin-games";
import { useGames } from "~/composables/useGames";
import { useStatisticsAvailablePlayers } from "~/composables/useStatisticsAvailablePlayers";

type Props = {
  game: Game | null;
};

const props = withDefaults(defineProps<Props>(), {
  game: null,
});

const modelValue = ref<string | null>(null);
// Optional: position played in this game. Empty = the player's own default.
const chosenPosition = ref<Position | undefined>(undefined);
const { t } = useI18n();

const { availablePlayers } = useStatisticsAvailablePlayers(PlayerStatus.ACTIVE);
const nonParticipantPlayers = computed<SelectItem[]>(() => {
  return availablePlayers.value.filter((player) => {
    const playerId = player.value;
    const isPlayerAlreadyParticipating = props.game?.participants.find(
      (participant) => participant.playerId === playerId,
    );
    return !isPlayerAlreadyParticipating;
  });
});

const { addGameParticipant } = useGames();
const store = useAdminGamesStore();

watch(
  () => store.selectedParticipantId,
  () => {
    modelValue.value = null;
  },
);

// Handle the updated model value here
async function handleSelectPlayer(participantId: string | null) {
  if (!participantId || !props.game?.id) {
    store.setSelectedParticipantId(null);
    return;
  }

  if (store.isGameParticipantsFull) {
    store.setSelectedParticipantId(null);
    return;
  }

  store.setSelectedParticipantId(participantId);
  const refreshedGame = await addGameParticipant(
    props.game.id,
    participantId,
    chosenPosition.value ?? null,
  );
  chosenPosition.value = undefined;
  // Refresh the game data after adding the participant
  store.setSelectedGame(refreshedGame);
}
</script>
<template>
  <div class="mb-4">
    <h3 class="text-md font-semibold text-gray-800">Anotar jugador</h3>
  </div>
  <div class="mb-3">
    <UiPositionSelect
      v-model="chosenPosition"
      :include-all="false"
      :placeholder="t('adminGameParticipants.posicionHabitual')"
      :aria-label="t('adminGameParticipants.posicionEnPartido')"
      class="w-full"
    />
  </div>
  <div>
    <USelectMenu
      id="player-select"
      :disabled="store.isGameParticipantsFull"
      :title="
        store.isGameParticipantsFull
          ? 'Se alcanzó el cupo máximo'
          : 'Elegí un jugador'
      "
      :model-value="modelValue"
      @update:model-value="handleSelectPlayer"
      :items="nonParticipantPlayers"
      value-key="value"
      label-key="label"
      placeholder="Elegí un jugador"
      :search-input="true"
      :clear="true"
      class="w-full"
      :ui="{ content: 'min-w-fit' }"
    />
  </div>
  <div
    v-if="store.isGameParticipantsFull"
    class="text-sm text-warning-900 bg-warning-200 border border-warning-300 mt-4 p-4 rounded-sm"
  >
    <UIcon
      name="mdi:warning"
      size="24"
      class="inline-block mr-2 text-inherit"
    />
    <p class="mb-2">Se ha alcanzado el número máximo de participantes.</p>
    <p>
      Remueve a un jugador si deseas agregar uno nuevo o incrementa el cupo
      máximo.
    </p>
  </div>
</template>
