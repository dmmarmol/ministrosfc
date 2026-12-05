<script setup lang="ts">
import { computed, ref } from "vue";
import { UInput } from "#components";

/**
 * Editable number shown as plain text with no border; the border appears on hover and focus, like `UiPlayerSelect`. Clicking it (or pressing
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

// One 1px border while editing (the theme adds a 2px focus ring on top of its own ring, and the sheet world a 3px outline, hence `outline-none!`).
const inputUi = computed(() => ({
  base: props.invalid
    ? "focus-visible:ring-1 outline-none!"
    : "ring-1 ring-inset ring-inverted focus:ring-1 focus-visible:ring-1 focus-visible:ring-inverted outline-none!",
}));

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
  cancel();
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
    :ui="inputUi"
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
    class="editable-cell inline-block min-w-8 cursor-pointer rounded px-2 py-1 text-center transition-colors hover:bg-elevated focus-visible:outline-none!"
    :class="
      invalid
        ? 'ring-1 ring-inset ring-error'
        : 'hover:ring-1 hover:ring-inset hover:ring-accented focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary'
    "
    :aria-label="ariaLabel"
    @click="start"
    @keydown.enter.prevent="start"
    @keydown.space.prevent="start"
  >
    {{ shown }}
  </div>
</template>
