<script setup lang="ts">
import { useId } from "vue";
import type { GoalkeeperRecord } from "@ministrosfc/shared";

/**
 * Goalkeeper record of any player who has kept goal, whatever their current
 * position: games, goals conceded and clean sheets (games with none conceded).
 */
const props = defineProps<{ goalkeeper: GoalkeeperRecord | null }>();

const { t } = useI18n();
const uid = useId();

const items = computed(() => [
  { label: t("playerPositions.arquero.partidos"), value: props.goalkeeper?.games ?? 0 },
  {
    label: t("playerPositions.arquero.golesRecibidos"),
    value: props.goalkeeper?.goalsConceded ?? 0,
  },
  {
    label: t("playerPositions.arquero.vallasInvictas"),
    value: props.goalkeeper?.cleanSheets ?? 0,
  },
]);
</script>

<template>
  <section v-if="goalkeeper" :aria-labelledby="`${uid}-title`">
    <UiSheetHeading :id="`${uid}-title`">{{
      t("playerPositions.arquero.titulo")
    }}</UiSheetHeading>
    <UiSheetTotals :items="items" :columns="3" class="mt-3" />
  </section>
</template>
