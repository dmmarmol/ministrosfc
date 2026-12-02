<script setup lang="ts">
import { computed, ref, watch } from "vue";

/**
 * Goals scored by Ministros FC and by the rival (spec 029). Both optional:
 * empty means "no score". An entry that is not a whole number from 0 up marks
 * the form value as NaN so the form can refuse to save, and shows a message.
 */
type ScoreKey = "homeTeamScore" | "awayTeamScore";
type ScoreForm = { [K in ScoreKey]?: number | null };

const props = defineProps<{ form: ScoreForm }>();
const { t } = useI18n();

const text = ref<Record<ScoreKey, string>>({
  homeTeamScore: toText(props.form.homeTeamScore),
  awayTeamScore: toText(props.form.awayTeamScore),
});

function toText(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function parse(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function onInput(key: ScoreKey, value: string | number | undefined) {
  text.value[key] = String(value ?? "");
  props.form[key] = parse(text.value[key]);
}

// Keep the inputs in step when the form is filled from elsewhere (a saved draft).
watch(
  () => [props.form.homeTeamScore, props.form.awayTeamScore],
  () => {
    for (const key of ["homeTeamScore", "awayTeamScore"] as const) {
      const current = props.form[key];
      if (Number.isNaN(current)) continue;
      if (parse(text.value[key]) !== current) text.value[key] = toText(current);
    }
  },
);

const invalid = computed(
  () =>
    Number.isNaN(props.form.homeTeamScore) ||
    Number.isNaN(props.form.awayTeamScore),
);
</script>

<template>
  <div>
    <div class="grid grid-cols-2 gap-4">
      <div>
        <label
          for="homeTeamScore"
          class="block text-xs font-medium text-gray-700 mb-1"
          >{{ t("adminGameForm.golesMinistros") }}</label
        >
        <UInput
          id="homeTeamScore"
          type="text"
          inputmode="numeric"
          class="w-full"
          :model-value="text.homeTeamScore"
          @update:model-value="onInput('homeTeamScore', $event)"
        />
      </div>
      <div>
        <label
          for="awayTeamScore"
          class="block text-xs font-medium text-gray-700 mb-1"
          >{{ t("adminGameForm.golesRival") }}</label
        >
        <UInput
          id="awayTeamScore"
          type="text"
          inputmode="numeric"
          class="w-full"
          :model-value="text.awayTeamScore"
          @update:model-value="onInput('awayTeamScore', $event)"
        />
      </div>
    </div>
    <p v-if="invalid" class="mt-1 text-xs text-red-600" role="alert">
      {{ t("adminGameForm.golesInvalidos") }}
    </p>
  </div>
</template>
