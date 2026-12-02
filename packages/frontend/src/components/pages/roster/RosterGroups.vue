<script setup lang="ts">
import PlayerFicha from "~/components/player/PlayerFicha.vue";

export interface RosterGroup {
  title: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  items: any[];
}

export interface RosterPlayerStats {
  gamesPlayed: number;
  goals: number;
  assists: number;
}

defineProps<{
  groups: RosterGroup[];
  statsById: Map<string, RosterPlayerStats>;
  showStatus: boolean;
  statusLabel: (_status: unknown) => string;
}>();
</script>

<template>
  <section
    v-for="g in groups"
    :key="g.title"
    class="mt-8"
    :aria-labelledby="`line-${g.title}`"
  >
    <UiSheetHeading :id="`line-${g.title}`" size="lg" :count="g.items.length" class="mb-3">{{ g.title }}</UiSheetHeading>
    <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      <li v-for="p in g.items" :key="p.id" class="flex">
        <div class="flex w-full">
          <PlayerFicha
            :player="p"
            :stats="statsById.get(p.id) ?? null"
            :status-label="showStatus ? statusLabel(p.status) : null"
          />
        </div>
      </li>
    </ul>
  </section>
</template>
