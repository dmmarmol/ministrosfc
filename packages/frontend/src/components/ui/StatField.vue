<script setup lang="ts">
import { computed, ref } from "vue";
import { UInput } from "#components";

/**
 * Editable number shown as plain text with no border. Clicking it (or pressing
 * Enter or Space on it) switches to an input with a border, which tells the
 * user it is being edited. Enter stores the value; Escape drops it; leaving the
 * input drops it too, unless `commitOnBlur` is set. The value is never changed
 * here: the owner receives the typed text through `commit` and decides.
 *
 * Used by the game form participants table and by the admin player games list.
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null;
    /** Text shown for a zero value. */
    emptyText?: string;
    /** Shows the field with an error border even when it is not being edited. */
    invalid?: boolean;
    /** Keep what was typed when the input loses focus (default: drop it). */
    commitOnBlur?: boolean;
    type?: "text" | "number";
    min?: number;
    max?: number;
    step?: number;
    ariaLabel?: string;
  }>(),
  {
    modelValue: null,
    emptyText: "0",
    invalid: false,
    commitOnBlur: false,
    type: "text",
  },
);

const emit = defineEmits<{ (e: "commit", value: string): void }>();

const editing = ref(false);
const draft = ref("");

const raw = computed(() => (props.modelValue == null ? "" : String(props.modelValue)));
const shown = computed(() => {
  if (raw.value === "") return "–";
  return Number(raw.value) ? raw.value : props.emptyText;
});

function start() {
  draft.value = raw.value;
  editing.value = true;
}

function commit() {
  emit("commit", draft.value);
  editing.value = false;
}

function cancel() {
  draft.value = raw.value;
  editing.value = false;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Enter") commit();
  else if (event.key === "Escape") cancel();
}

function onBlur() {
  if (props.commitOnBlur) commit();
  else cancel();
}
</script>

<template>
  <UInput
    v-if="editing"
    :model-value="draft"
    class="editable-cell"
    :type="type"
    :min="min"
    :max="max"
    :step="step"
    :color="invalid ? 'error' : undefined"
    :aria-label="ariaLabel"
    autofocus
    @update:model-value="draft = String($event ?? '')"
    @keydown="onKeydown"
    @blur="onBlur"
  />
  <div
    v-else
    role="button"
    tabindex="0"
    class="editable-cell inline-block min-w-8 cursor-pointer rounded px-2 py-1 text-center"
    :class="invalid ? 'ring-1 ring-error' : ''"
    :aria-label="ariaLabel"
    @click="start"
    @keydown.enter.prevent="start"
    @keydown.space.prevent="start"
  >
    {{ shown }}
  </div>
</template>
