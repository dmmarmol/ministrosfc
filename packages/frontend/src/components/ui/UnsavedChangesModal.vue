<script setup lang="ts">
import { computed } from "vue";
import ConfirmationModal from "~/components/ui/ConfirmationModal.vue";
import type { UnsavedChangesGuard } from "~/composables/useUnsavedChangesGuard";

/**
 * "You have unsaved changes" confirmation shown by `useUnsavedChangesGuard`.
 * Put `<UiUnsavedChangesModal :guard="guard" />` in any admin edit page.
 */
const props = defineProps<{ guard: UnsavedChangesGuard }>();
const { t } = useI18n();

// Closing the dialog any other way (Escape, backdrop) means "keep editing".
const open = computed({
  get: () => !!props.guard.open.value,
  set: (value: boolean) => {
    if (!value) props.guard.stay();
  },
});
</script>

<template>
  <ConfirmationModal
    v-model:open="open"
    :title="t('unsavedChanges.titulo')"
    :description="t('unsavedChanges.descripcion')"
    :confirm-text="t('unsavedChanges.salir')"
    :cancel-text="t('unsavedChanges.seguir')"
    :on-confirm="guard.leave"
    :on-cancel="guard.stay"
  />
</template>
