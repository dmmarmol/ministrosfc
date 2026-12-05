<script setup lang="ts">
import { useHead, useRouter } from "nuxt/app";
import { onMounted, ref } from "vue";
import type { GameFormData } from "../../../components/pages/admin/games/GameForm.vue";
import GameForm from "../../../components/pages/admin/games/GameForm.vue";
import GameFormHeader from "../../../components/pages/admin/games/GameFormHeader.vue";
import type { LineupRow } from "~/composables/useGameLineup";
import { toISOWithOffset, type GameCreatePayload } from "@ministrosfc/shared";
import { useGames } from "~/composables/useGames";
import { useQueryParams } from "~/composables/useQueryParams";
import { useUnsavedChangesGuard } from "~/composables/useUnsavedChangesGuard";
import { resolveReturnUrl } from "~/utils/returnUrl";
import {
  consumeGameCreationDraft,
  saveGameCreationDraft,
  type GameCreationDraft,
} from "~/utils/gameCreationDraft";

definePageMeta({
  layout: "admin",
  middleware: "auth",
  requiresAuth: true,
  requiresRole: "editor",
  pageTitle: "Crear Partido",
});
useHead({ title: "Programar partido – Administración" });

const { t } = useI18n();
const { createGame } = useGames();
const router = useRouter();
const queryParams = useQueryParams();
const loading = ref(false);
const error = ref("");
const initialDraft = ref<GameCreationDraft | null>(null);
const dirty = ref(false);
const guard = useUnsavedChangesGuard(dirty);

onMounted(() => {
  initialDraft.value = consumeGameCreationDraft();
});

async function handleCreateTeam(payload: GameFormData, rows: LineupRow[]) {
  saveGameCreationDraft({
    ...payload,
    participants: rows,
    returnUrl: initialDraft.value?.returnUrl ?? queryParams.get("returnUrl"),
  });
  // The form is kept as a draft, so leaving for the team form loses nothing.
  guard.allowLeave();
  await router.push(
    "/admin/teams/create?returnUrl=%2Fadmin%2Fgames%2Fcreate",
  );
}

async function handleSubmit(payload: GameFormData) {
  if (loading.value) return;
  loading.value = true;
  error.value = "";

  try {
    const body: GameCreatePayload = {
      opponentTeamId: payload.opponentTeamId,
      date: toISOWithOffset(payload.date, payload.time),
      competitionType: payload.competitionType,
      playgroundId: payload.playgroundId ?? null,
      maxPlayers: Number.isNaN(payload.maxPlayers as any)
        ? null
        : (payload.maxPlayers ?? null),
      participants: payload.participants,
      homeTeamScore: payload.homeTeamScore ?? null,
      awayTeamScore: payload.awayTeamScore ?? null,
    };
    if (payload.tournamentId) body.tournamentId = payload.tournamentId;

    await createGame(body);

    guard.allowLeave();
    await router.push(
      resolveReturnUrl(
        initialDraft.value?.returnUrl ?? queryParams.get("returnUrl"),
        "/admin/games",
      ),
    );
  } catch (e: any) {
    error.value = e?.message ?? t("adminGameForm.errorGuardar");
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div>
    <UiUnsavedChangesModal :guard="guard" />
    <header class="mb-4">
      <UiBackButton to="/admin/games" label="Volvé a partidos" />
    </header>
    <GameFormHeader
      :title="t('adminGameForm.tituloProgramar')"
      :submit-label="t('adminGameForm.guardar')"
      :loading="loading"
    />

    <GameForm
      :initial-draft="initialDraft"
      v-model:dirty="dirty"
      @submit="handleSubmit"
      @create-team="handleCreateTeam"
      :error="error"
      :loading="loading"
    />
  </div>
</template>
