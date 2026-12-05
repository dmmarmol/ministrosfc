<script setup lang="ts">
/**
 * Searchable player dropdown. Each option shows the player's name on the left
 * and the player's status badge at the far right; players without a status
 * show only the name. The closed field shows the selected name only, with no
 * border and no chevron until it is hovered, focused or open.
 *
 * Reusable: with no `items` it loads the club's players itself (every status
 * by default, or the one in `status`), so a consumer only places it and binds
 * `v-model`. Pass `items` ({ value: id, label: name, status? }) to supply a
 * list instead; nothing is fetched then.
 *
 * Props: `modelValue` (player id), `excludeIds` (players to hide), `status`,
 * `items`, `placeholder`, `loading`, `error` (loading failed: no options,
 * error text), `disabled`. Other attributes (`id`, `class`, `title`,
 * `aria-label`, `clear`) fall through to the menu. Emits `update:modelValue`
 * with the id, or "" when cleared.
 */
import type { SelectItem } from "#ui/types";
import { OPTION_FILTER_ALL, type PlayerStatus } from "@ministrosfc/shared";
import {
  useStatisticsAvailablePlayers,
  type AvailablePlayerStatus,
} from "~/composables/useStatisticsAvailablePlayers";
import { resolveSelectedValue } from "~/utils/object";
import StatusBadge from "./Status/Badge.vue";

type PlayerItem = SelectItem & {
  value?: string;
  label?: string;
  status?: PlayerStatus | null;
};

const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    items?: PlayerItem[];
    modelValue?: string | null;
    excludeIds?: string[];
    status?: AvailablePlayerStatus;
    placeholder?: string;
    loading?: boolean;
    error?: boolean;
    disabled?: boolean;
  }>(),
  { status: OPTION_FILTER_ALL },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const placeholder = computed(
  () => props.placeholder ?? t("playerSelect.placeholder"),
);

// Without `items` the component loads the players itself.
const loadsOwnPlayers = computed(() => !props.items);
const {
  availablePlayers,
  pending: loadingOwnPlayers,
  error: ownLoadError,
} = useStatisticsAvailablePlayers(
  computed(() => props.status),
  loadsOwnPlayers,
);

const source = computed<PlayerItem[]>(
  () => props.items ?? availablePlayers.value,
);
const hasError = computed(
  () => props.error || (loadsOwnPlayers.value && !!ownLoadError.value),
);
const isLoading = computed(
  () => props.loading || (loadsOwnPlayers.value && loadingOwnPlayers.value),
);

const visibleItems = computed<PlayerItem[]>(() => {
  if (hasError.value) return [];
  const excluded = new Set(props.excludeIds ?? []);
  return excluded.size
    ? source.value.filter((item) => !excluded.has(item.value ?? ""))
    : source.value;
});

const emptyText = computed(() => {
  if (hasError.value) return t("playerSelect.error");
  if (isLoading.value) return t("playerSelect.loading");
  return t("playerSelect.empty");
});

function statusOf(item: unknown): PlayerStatus | null {
  if (item && typeof item === "object" && "status" in item) {
    return (item as { status?: PlayerStatus | null }).status ?? null;
  }
  return null;
}

function labelOf(item: unknown): string {
  if (item && typeof item === "object" && "label" in item) {
    const label = (item as { label?: unknown }).label;
    if (typeof label === "string") return label;
  }
  return "";
}

const selectedPlayer = computed<PlayerItem | null>(() => {
  if (!props.modelValue) return null;
  return (
    source.value.find((item) => item.value === props.modelValue) ?? null
  );
});

// Looks like plain text until it is hovered, focused or open: only then do the
// border and the down chevron appear (same feel as the editable stats cells).
const selectUi = {
  content: "min-w-fit sheet-portal",
  base: [
    "justify-between bg-transparent ring-transparent",
    "hover:bg-elevated hover:ring-accented",
    "focus-visible:ring-primary data-[state=open]:ring-primary",
  ].join(" "),
  trailingIcon: [
    "opacity-0 transition-opacity",
    "group-hover:opacity-100 group-focus-visible:opacity-100",
    "group-data-[state=open]:opacity-100",
  ].join(" "),
  item: "items-center",
};

function handleUpdate(value: unknown) {
  emit("update:modelValue", resolveSelectedValue(value) ?? "");
}
</script>

<template>
  <USelectMenu
    :model-value="modelValue ?? undefined"
    @update:model-value="handleUpdate"
    :items="visibleItems"
    value-key="value"
    label-key="label"
    :loading="isLoading"
    :disabled="disabled"
    :placeholder="placeholder"
    :search-input="{ placeholder, icon: 'i-lucide-search' }"
    :ui="selectUi"
  >
    <template #default>
      <span v-if="selectedPlayer" class="truncate">{{
        labelOf(selectedPlayer)
      }}</span>
      <span v-else class="truncate text-dimmed">{{ placeholder }}</span>
    </template>
    <template #item-label="{ item }">
      <div class="flex w-full items-center justify-between gap-3">
        <span class="truncate">{{ labelOf(item) }}</span>
        <StatusBadge v-if="statusOf(item)" :status="statusOf(item)!" />
      </div>
    </template>
    <template #empty>{{ emptyText }}</template>
  </USelectMenu>
</template>
