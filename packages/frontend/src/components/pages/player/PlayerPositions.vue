<script setup lang="ts">
import { ref, useId } from "vue";
import {
  PositionDisplayName,
  PositionGroup,
  type Position,
  type PositionGroupCount,
} from "@ministrosfc/shared";
import UiPositionLabel from "~/components/ui/Position/Label.vue";

/**
 * Positions a player has played, grouped by line (goalkeeper, defender,
 * midfielder, forward) with the number of games in each. A group opens to show
 * each specific position and its count; the counts add up to the group's.
 * Open/closed state is local UI state (not a filter, so not in the URL).
 */
const props = defineProps<{ groups: PositionGroupCount[] }>();

const { t } = useI18n();
const uid = useId();

const LINE: Record<PositionGroup, string> = {
  [PositionGroup.GOALKEEPER]: "gk",
  [PositionGroup.DEFENDER]: "def",
  [PositionGroup.MIDFIELDER]: "mid",
  [PositionGroup.FORWARD]: "fwd",
};

const open = ref<Set<PositionGroup>>(new Set());

function isOpen(group: PositionGroup): boolean {
  return open.value.has(group);
}

function toggle(group: PositionGroup): void {
  const next = new Set(open.value);
  if (next.has(group)) next.delete(group);
  else next.add(group);
  open.value = next;
}

/** Readable name of a position (the same names used across the site). */
const positionName = (position: Position): string =>
  PositionDisplayName[position] ?? position;

const buttonId = (group: PositionGroup) => `${uid}-btn-${group}`;
const panelId = (group: PositionGroup) => `${uid}-panel-${group}`;
</script>

<template>
  <section v-if="props.groups.length" :aria-labelledby="`${uid}-title`">
    <UiSheetHeading :id="`${uid}-title`">
      {{ t("playerPositions.posicionesJugadas") }}
    </UiSheetHeading>

    <ul class="mt-3 border-y-[3px] border-[var(--sheet-ink)]">
      <li
        v-for="g in props.groups"
        :key="g.group"
        class="border-b border-[var(--sheet-rule)] last:border-b-0"
      >
        <button
          :id="buttonId(g.group)"
          type="button"
          class="flex w-full items-center justify-between gap-3 px-3 py-3 text-left"
          :aria-expanded="isOpen(g.group)"
          :aria-controls="panelId(g.group)"
          @click="toggle(g.group)"
        >
          <span class="flex min-w-0 items-center gap-3">
            <span class="sheet-pos" :data-line="LINE[g.group]" aria-hidden="true">{{
              t(`playerPositions.siglas.${g.group}`)
            }}</span>
            <span class="sheet-display truncate text-2xl">{{
              t(`playerPositions.grupos.${g.group}`)
            }}</span>
          </span>
          <span class="flex items-baseline gap-2">
            <span class="sheet-display sheet-num text-4xl">{{ g.appearances }}</span>
            <span class="sr-only">{{ t("playerPositions.partidos", g.appearances) }}</span>
            <span aria-hidden="true" class="sheet-label">{{
              isOpen(g.group) ? "−" : "+"
            }}</span>
          </span>
        </button>

        <div
          :id="panelId(g.group)"
          role="region"
          :aria-label="
            t('playerPositions.detalleDe', {
              grupo: t(`playerPositions.grupos.${g.group}`),
            })
          "
          :hidden="!isOpen(g.group)"
        >
          <ul class="border-t border-[var(--sheet-rule)] bg-[var(--sheet-paper)]">
            <li
              v-for="p in g.positions"
              :key="p.position"
              class="flex items-center justify-between gap-3 px-3 py-2 pl-6"
            >
              <span class="flex min-w-0 items-center gap-3">
                <UiPositionLabel :position="p.position" size="sm" />
                <span data-testid="position-name" aria-hidden="true" class="truncate text-sm">{{
                  positionName(p.position)
                }}</span>
              </span>
              <span data-testid="position-count" class="sheet-num font-bold">{{
                p.appearances
              }}</span>
            </li>
          </ul>
        </div>
      </li>
    </ul>
  </section>
</template>
