<script setup lang="ts">
import { useSharePage } from "~/composables/useSharePage";

/**
 * Icon-only button that shares the current page through the device (spec 037). `title` may be a
 * getter so the page title is read when the visitor taps, not when the button renders.
 */
const props = defineProps<{ title: string | (() => string); url?: string }>();

const { t } = useI18n();
const { share } = useSharePage();

function onClick() {
  const title = typeof props.title === "function" ? props.title() : props.title;
  return share({ title, url: props.url });
}
</script>

<template>
  <UButton
    type="button"
    color="primary"
    variant="solid"
    size="sm"
    square
    class="size-8 justify-center"
    icon="mdi:share-variant"
    :aria-label="t('share.compartir')"
    :title="t('share.compartir')"
    @click="onClick"
  />
</template>
