<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  DEFAULT_LINEUP,
  toISOWithOffset,
  type GameUpdatePayload,
} from "@ministrosfc/shared";
import type { GameFormData } from "../../../../components/pages/admin/games/GameForm.vue";
import GameForm from "../../../../components/pages/admin/games/GameForm.vue";
import GameFormHeader from "../../../../components/pages/admin/games/GameFormHeader.vue";
import PageLoading from "../../../../components/ui/PageLoading.vue";
import { useAdminGamesStore } from "../../../../stores/admin-games.js";
import { useGames } from "~/composables/useGames";
import { useUnsavedChangesGuard } from "~/composables/useUnsavedChangesGuard";
import { useAuthStore } from "~/stores/auth";
import { useQueryParams } from "~/composables/useQueryParams";
import { resolveReturnUrl } from "~/utils/returnUrl";

definePageMeta({
  layout: "admin",
  middleware: "auth",
  requiresAuth: true,
  requiresRole: "editor",
  pageTitle: "Editar Partido",
});

const route = useRoute();
const router = useRouter();
const queryParams = useQueryParams();
const store = useAdminGamesStore();
const authStore = useAuthStore();
const gameId = route.params.id as string;
// `loading` is the initial fetch; `saving` is the save in flight. The form stays
// mounted while saving so a failed save keeps everything the admin picked.
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const dirty = ref(false);
const guard = useUnsavedChangesGuard(dirty);

const { t } = useI18n();
const { updateGame, fetchGameById } = useGames();

onMounted(async () => {
  store.setSelectedGame(await fetchGameById(gameId));
  loading.value = false;
});

useHead(() => ({
  title: store.selectedGame
    ? `Editar partido vs. ${store.selectedGame?.opponentTeam.name} – Administración`
    : "Editar partido",
}));

/** Form */
async function handleSubmit(payload: GameFormData) {
  if (saving.value) return;
  saving.value = true;
  error.value = "";

  try {
    // One request: the game fields and the full lineup (spec 029).
    const body: GameUpdatePayload = {
      opponentTeamId: payload.opponentTeamId,
      competitionType: payload.competitionType,
      tournamentId: payload.tournamentId,
      date: payload.time
        ? toISOWithOffset(payload.date, payload.time)
        : payload.date,
      notes: payload.notes,
      playgroundId: payload.playgroundId ?? null,
      maxPlayers: payload.maxPlayers ?? null,
      lineup: payload.lineup ?? DEFAULT_LINEUP,
      participants: payload.participants,
      // Anyone who can edit a game can record its goals; the status stays admin-only.
      homeTeamScore: payload.homeTeamScore ?? null,
      awayTeamScore: payload.awayTeamScore ?? null,
    };
    if (authStore.isAdmin) body.status = payload.status;

    await updateGame(gameId, body);

    guard.allowLeave();
    await router.push(
      resolveReturnUrl(queryParams.get("returnUrl"), "/admin/games"),
    );
  } catch (e: any) {
    error.value = e?.message ?? t("adminGameForm.errorGuardar");
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="space-y-4">
    <UiUnsavedChangesModal :guard="guard" />
    <header class="mb-4">
      <UiBackButton to="/admin/games" label="Volvé a partidos" />
    </header>

    <GameFormHeader
      :title="t('adminGameForm.tituloEditar')"
      :submit-label="t('adminGameForm.guardarCambios')"
      :loading="saving"
      :disabled="loading"
    />

    <PageLoading
      v-if="loading"
      :loading="loading"
      :data="store.selectedGame"
      loadingMessage="Cargando partido…"
      emptyMessage="No se encontró el partido solicitado."
    />
    <div v-else>
      <GameForm
        :game="store.selectedGame"
        v-model:dirty="dirty"
        @submit="handleSubmit"
        :error="error"
        :loading="saving"
      />
    </div>
  </div>
</template>
