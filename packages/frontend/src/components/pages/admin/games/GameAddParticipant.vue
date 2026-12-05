<script setup lang="ts">
import { computed, ref } from "vue";
import { useToast } from "@nuxt/ui/composables";
import UiPlayerSelect from "~/components/ui/Player/Select.vue";
import { usePlayers } from "~/composables/usePlayers";
import { useInjectedGameLineup } from "~/composables/useGameLineup";

/**
 * "Anotar jugador": picking a player adds a row to the game's staged lineup.
 * Nothing is stored here; the lineup is saved with the game (spec 029).
 */
const props = withDefaults(
  defineProps<{
    /** The game's maximum number of players; null = no cap */
    maxPlayers?: number | null;
  }>(),
  { maxPlayers: null },
);

const { t } = useI18n();
const toast = useToast();
const lineup = useInjectedGameLineup();
const { fetchPlayerById } = usePlayers();

const modelValue = ref<string | null>(null);
const picking = ref(false);

const isFull = computed(
  () =>
    typeof props.maxPlayers === "number" &&
    lineup.count.value >= props.maxPlayers,
);

async function handleSelectPlayer(playerId: string | null) {
  modelValue.value = null;
  if (!playerId || isFull.value || picking.value) return;

  picking.value = true;
  try {
    const player = await fetchPlayerById(playerId);
    lineup.add({
      id: player.id,
      firstName: player.firstName,
      lastName: player.lastName,
      nickname: player.nickname,
      jerseyNumber: player.jerseyNumber,
      playerType: player.playerType,
      invitedByName: player.invitedByName ?? null,
      position: player.currentPosition ?? player.position,
    });
  } catch {
    toast.add({ description: t("adminGameForm.errorCargarJugador"), color: "error" });
  } finally {
    picking.value = false;
  }
}
</script>

<template>
  <div class="mb-4">
    <h3 class="text-md font-semibold text-gray-800">
      {{ t("adminGameForm.anotarJugador") }}
    </h3>
  </div>
  <div>
    <UiPlayerSelect
      id="player-select"
      borderless
      :disabled="isFull || picking"
      :title="
        isFull
          ? t('adminGameForm.cupoAlcanzadoTitulo')
          : t('adminGameForm.elegirJugador')
      "
      :model-value="modelValue"
      :exclude-ids="lineup.excludedIds.value"
      class="w-full"
      @update:model-value="handleSelectPlayer"
    />
  </div>
  <div
    v-if="isFull"
    class="text-sm text-warning-900 bg-warning-200 border border-warning-300 mt-4 p-4 rounded-sm"
  >
    <UIcon
      name="mdi:warning"
      size="24"
      class="inline-block mr-2 text-inherit"
    />
    <p class="mb-2">{{ t("adminGameForm.cupoAlcanzado") }}</p>
    <p>{{ t("adminGameForm.cupoAlcanzadoAyuda") }}</p>
  </div>
</template>
