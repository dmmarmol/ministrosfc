<script setup lang="ts">
import { GamesSort } from "@ministrosfc/shared";
import LimitSelect from "~/components/ui/LimitSelect.vue";

/** Heading of the games box: "Cantidad" (how many games) and the order. */
const limit = defineModel<string>("limit", { default: "50" });
const sort = defineModel<GamesSort>("sort", { default: GamesSort.NEWEST });

const { t } = useI18n();
</script>

<template>
  <div
    class="grid gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 sm:grid-cols-2"
    role="search"
  >
    <LimitSelect id="gamesLimit" v-model="limit" />
    <label class="block" for="gamesSort">
      <span class="sheet-label">{{ t("adminPlayerGames.orden") }}</span>
      <select id="gamesSort" v-model="sort" class="sheet-field mt-1">
        <option :value="GamesSort.NEWEST">
          {{ t("adminPlayerGames.masRecientes") }}
        </option>
        <option :value="GamesSort.OLDEST">
          {{ t("adminPlayerGames.masAntiguos") }}
        </option>
      </select>
    </label>
  </div>
</template>
