<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAsyncData, useHead, useNuxtApp } from "nuxt/app";
import { PLAYER_GAME_STAT_MAX } from "@ministrosfc/shared";
import { useAuthStore } from "~/stores/auth";
import PlayerDeleteModal from "~/components/player/PlayerDeleteModal.vue";
import PlayerForm, {
  type PlayerFormData,
} from "~/components/pages/admin/players/PlayerForm.vue";
import GameFormHeader from "~/components/pages/admin/games/GameFormHeader.vue";
import PlayerGamesPanel from "~/components/pages/admin/players/PlayerGamesPanel.vue";
import { usePlayerGames } from "~/composables/usePlayerGames";
import { useUnsavedChangesGuard } from "~/composables/useUnsavedChangesGuard";
import { useQueryParams } from "~/composables/useQueryParams";
import { resolveReturnUrl } from "~/utils/returnUrl";

definePageMeta({
  layout: "admin",
  middleware: "auth",
  requiresAuth: true,
  requiresRole: "editor",
  pageTitle: "Editar Jugador",
});

const { $api } = useNuxtApp();
const authStore = useAuthStore();
const queryParams = useQueryParams();
const showDeleteModal = ref(false);
const router = useRouter();
const route = useRoute();
const id = route.params.id as string;

const { t } = useI18n();
const FORM_ID = "player-form";

const { data, pending } = await useAsyncData(`edit-player-${id}`, () =>
  $api<{ data: any }>(`/api/v1/players/${id}`),
);
const player = computed(() => data.value?.data ?? null);

const initialFormData = computed(() => {
  if (!player.value) return {};

  return {
    firstName: player.value.firstName ?? "",
    lastName: player.value.lastName ?? "",
    nickname: player.value.nickname ?? "",
    position: player.value.position ?? undefined,
    jerseyNumber: player.value.jerseyNumber
      ? String(player.value.jerseyNumber)
      : undefined,
    dateOfBirth: player.value.dateOfBirth
      ? player.value.dateOfBirth.split("T")[0]
      : "",
    status: player.value.status,
    // Keeps a pinned player pinned when only other fields change
    statusMode: player.value.statusMode,
    photo: player.value.photoUrl ?? undefined,
  };
});

useHead(() => ({
  title: player.value
    ? `Editar ${player.value.firstName} ${player.value.lastName} – Administración`
    : "Editar jugador",
}));

// The games list and its pending edits (spec 039). Nothing is stored until Guardá.
const games = await usePlayerGames(id);
const { limit, sort, rowsWithDrafts, pending: gamesPending, error: gamesError } =
  games;

const loading = ref(false);
const error = ref("");

// Unsaved edits to the player fields or to any game row hold back navigation.
const formDirty = ref(false);
const guard = useUnsavedChangesGuard(
  () => formDirty.value || games.dirty.value,
);
const returnTo = computed(() =>
  resolveReturnUrl(queryParams.get("returnUrl"), "/admin/players"),
);

async function submit(data: PlayerFormData) {
  error.value = "";
  if (games.hasInvalid.value) {
    error.value = t("adminPlayerGames.statEntera", { max: PLAYER_GAME_STAT_MAX });
    return;
  }
  const changedGames = games.payload();

  // Only an admin may change player details; an editor sends the games alone.
  let body: FormData | PlayerFormData = data;
  if (!authStore.isAdmin) {
    if (!changedGames) {
      guard.allowLeave();
      await router.push(returnTo.value);
      return;
    }
    body = new FormData();
  }
  if (changedGames) {
    (body as unknown as FormData).append("games", JSON.stringify(changedGames));
  }

  loading.value = true;
  try {
    await $api(`/api/v1/players/${id}`, { method: "PATCH", body });
    guard.allowLeave();
    await router.push(returnTo.value);
  } catch (e: any) {
    // Drafts and form values stay as they are so the user can retry.
    error.value = e?.message ?? t("adminPlayerForm.errorGuardar");
  } finally {
    loading.value = false;
  }
}

async function confirmDelete() {
  if (!player.value) return;
  loading.value = true;
  try {
    await $api(`/api/v1/players/${id}`, { method: "DELETE" });
    guard.allowLeave();
    await router.push(
      resolveReturnUrl(queryParams.get("returnUrl"), "/admin/players"),
    );
  } catch (e: any) {
    showDeleteModal.value = false;
    error.value = e?.message ?? "No se pudo eliminar el jugador.";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div>
    <div class="mb-4">
      <UiBackButton to="/admin/players" label="Volvé a jugadores" />
    </div>
    <GameFormHeader
      :title="t('adminPlayerForm.tituloEditar')"
      :submit-label="t('adminPlayerForm.guardarCambios')"
      :form-id="FORM_ID"
      :cancel-to="returnTo"
      :loading="loading"
      :disabled="pending || !player"
    />

    <UiUnsavedChangesModal :guard="guard" />

    <!-- Delete confirmation modal (admin only) -->
    <PlayerDeleteModal
      v-if="showDeleteModal && player"
      :player="{
        id: player.id,
        firstName: player.firstName,
        lastName: player.lastName,
      }"
      @confirm="confirmDelete"
      @cancel="showDeleteModal = false"
    />

    <div class="grid gap-6 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
      <div>
        <div v-if="pending" class="space-y-4">
          <div
            v-for="i in 5"
            :key="i"
            class="h-10 bg-gray-200 animate-pulse rounded-lg"
          />
        </div>
        <div v-else-if="player" class="form-wrapper relative">
          <p
            v-if="!authStore.isAdmin"
            class="mb-3 text-xs text-gray-600"
            data-testid="player-readonly-note"
          >
            {{ t("adminPlayerGames.soloLectura") }}
          </p>
          <!-- Editors can only change the games list: player fields are read-only -->
          <fieldset :disabled="!authStore.isAdmin" class="contents">
            <PlayerForm
              :initial-data="initialFormData"
              :form-id="FORM_ID"
              hide-submit
              v-model:dirty="formDirty"
              @submit="submit"
              :playerId="player.id"
            >
              <template #buttons>
                <UButton
                  v-if="authStore.isAdmin"
                  variant="outline"
                  color="error"
                  @click="showDeleteModal = true"
                >
                  Eliminar
                </UButton>
              </template>
            </PlayerForm>
          </fieldset>

          <UiLoadingOverlay v-if="loading" />

          <p
            v-if="error"
            class="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2 mt-3"
          >
            {{ error }}
          </p>
        </div>
      </div>

      <PlayerGamesPanel
        v-if="player"
        v-model:limit="limit"
        v-model:sort="sort"
        :rows="rowsWithDrafts"
        :pending="gamesPending"
        :error="gamesError"
        @update:draft="games.setDraft"
      />
    </div>
  </div>
</template>
