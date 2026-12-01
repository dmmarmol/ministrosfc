<script setup lang="ts">
/**
 * Searchable player dropdown. Each option shows the player's name on the left
 * and the player's status badge at the far right; players without a status
 * show only the name. The closed field shows the selected name only.
 *
 * Props: `items` ({ value: id, label: name, status? }), `modelValue` (player
 * id), `placeholder`, `loading`, `error` (loading failed: no options, error
 * text), `disabled`. Other attributes (`id`, `class`, `title`, `aria-label`)
 * fall through to the menu. Emits `update:modelValue` with the id, or "" when
 * cleared.
 */
import type { SelectItem } from "#ui/types";
import type { PlayerStatus } from "@ministrosfc/shared";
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
    placeholder?: string;
    loading?: boolean;
    error?: boolean;
    disabled?: boolean;
  }>(),
  { items: () => [] },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const placeholder = computed(
  () => props.placeholder ?? t("playerSelect.placeholder"),
);

const visibleItems = computed<PlayerItem[]>(() =>
  props.error ? [] : props.items,
);

const emptyText = computed(() => {
  if (props.error) return t("playerSelect.error");
  if (props.loading) return t("playerSelect.loading");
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
  return props.items.find((item) => item.value === props.modelValue) ?? null;
});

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
    :loading="loading"
    :disabled="disabled"
    :placeholder="placeholder"
    :search-input="{ placeholder, icon: 'i-lucide-search' }"
    :ui="{ content: 'min-w-fit sheet-portal', base: 'justify-between', item: 'items-center' }"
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
