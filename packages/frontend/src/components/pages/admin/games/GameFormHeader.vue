<script setup lang="ts">
/**
 * Title row of the game form: the title on the left, then Cancelar and the save
 * button at the far right of the same line (the save button last). The save
 * button submits the game form through the HTML `form` attribute, so it can
 * live outside the <form> element.
 */
withDefaults(
  defineProps<{
    title: string;
    submitLabel: string;
    /** A save is in flight: shows the saving label and blocks the button */
    loading?: boolean;
    /** Blocks the button without the saving label (e.g. the game is still loading) */
    disabled?: boolean;
    formId?: string;
    cancelTo?: string;
  }>(),
  {
    loading: false,
    disabled: false,
    formId: "game-form",
    cancelTo: "/admin/games",
  },
);

const { t } = useI18n();
</script>

<template>
  <div
    data-testid="game-form-header"
    class="mb-6 flex items-center justify-between gap-3"
  >
    <h2 class="text-lg font-bold text-gray-900">{{ title }}</h2>
    <div class="flex items-center gap-3">
      <UButton :to="cancelTo" variant="outline" size="md">{{
        t("common.cancelar")
      }}</UButton>
      <UButton
        type="submit"
        :form="formId"
        color="primary"
        variant="solid"
        size="md"
        :disabled="loading || disabled"
        class="font-semibold"
      >
        {{ loading ? t("adminGameForm.guardando") : submitLabel }}
      </UButton>
    </div>
  </div>
</template>
