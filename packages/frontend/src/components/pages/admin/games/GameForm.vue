<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import {
  CompetitionType,
  DEFAULT_MAX_PLAYERS,
  GameLineupIssue,
  formatDateInput,
  formatTimeInput,
  validateGameLineup,
  type Game,
  type GameCreatePayload,
  type GameUpdatePayload,
} from "@ministrosfc/shared";
import GameFormFields from "./GameFormFields.vue";
import GameScoreFields from "./GameScoreFields.vue";
import GameParticipantsFields from "./GameParticipantsFields.vue";
import GameAddParticipant from "./GameAddParticipant.vue";
import { useDirtyTracker } from "~/composables/useDirtyTracker";
import { useOpponentTeams } from "~/composables/useOpponentTeams";
import { useTournaments } from "~/composables/useTournaments";
import {
  lineupRowsFromParticipants,
  provideGameLineup,
  useGameLineup,
  type LineupRow,
} from "~/composables/useGameLineup";
import type { GameCreationDraft } from "~/utils/gameCreationDraft";

export type GameFormData = GameCreatePayload &
  GameUpdatePayload & {
    expectedUpdatedAt: string;
  };

const props = withDefaults(
  defineProps<{
    game?: Game | null;
    loading?: boolean;
    error?: string;
    initialDraft?: GameCreationDraft | null;
  }>(),
  {
    game: null,
    loading: false,
    error: "",
    initialDraft: null,
  },
);
const emit = defineEmits<{
  (e: "submit", payload: GameFormData): void;
  (e: "create-team", payload: GameFormData, rows: LineupRow[]): void;
  /** True while the form holds changes that were not saved (page unsaved-changes guard). */
  (e: "update:dirty", dirty: boolean): void;
}>();

const { t } = useI18n();

const form = reactive<Omit<GameFormData, "participants">>({
  opponentTeamId: "",
  date: "",
  time: "",
  playgroundId: null as string | null,
  maxPlayers: DEFAULT_MAX_PLAYERS as number | null,
  competitionType: CompetitionType.FRIENDLY as CompetitionType,
  tournamentId: "",
  expectedUpdatedAt: "",
  homeTeamScore: null as number | null,
  awayTeamScore: null as number | null,
});

// The players picked for this game. Saved together with the game, never before.
const lineup = useGameLineup();
provideGameLineup(lineup);

watch(
  () => props.game,
  (game) => {
    if (!game) {
      form.opponentTeamId = "";
      form.date = "";
      form.time = "";
      form.playgroundId = null;
      form.maxPlayers = DEFAULT_MAX_PLAYERS;
      form.competitionType = CompetitionType.FRIENDLY;
      form.tournamentId = "";
      form.homeTeamScore = null;
      form.awayTeamScore = null;
      lineup.reset([]);
      return;
    }

    form.opponentTeamId = game.opponentTeamId ?? "";
    form.date = formatDateInput(game.date);
    form.time = formatTimeInput(game.date);
    form.playgroundId = game.playgroundId ?? null;
    form.maxPlayers = game.maxPlayers ?? DEFAULT_MAX_PLAYERS;
    form.competitionType = game.competitionType;
    form.tournamentId = game.tournamentId ?? "";
    form.homeTeamScore = game.homeTeamScore ?? null;
    form.awayTeamScore = game.awayTeamScore ?? null;
    form.expectedUpdatedAt = game.updatedAt ?? "";
    lineup.reset(lineupRowsFromParticipants(game.participants ?? []));
  },
  { immediate: true },
);

watch(
  () => props.initialDraft,
  (draft) => {
    if (!draft) return;
    form.opponentTeamId = draft.newOpponentTeamId ?? draft.opponentTeamId;
    form.date = draft.date;
    form.time = draft.time;
    form.playgroundId = draft.playgroundId;
    form.maxPlayers = draft.maxPlayers;
    form.competitionType = draft.competitionType;
    form.tournamentId = draft.tournamentId;
    form.homeTeamScore = draft.homeTeamScore ?? null;
    form.awayTeamScore = draft.awayTeamScore ?? null;
    lineup.reset(draft.participants ?? []);
  },
  { immediate: true },
);

const { fetchTournaments } = useTournaments();
const { fetchOpponentTeams } = useOpponentTeams();

const [teamsData, tournamentData] = await Promise.all([
  fetchOpponentTeams(),
  fetchTournaments(),
]);

// Loaded values count as clean; whatever the user changes after this is not.
const { dirty } = useDirtyTracker(() => ({
  ...form,
  expectedUpdatedAt: undefined,
  participants: lineup.toPayload(),
}));
watch(dirty, (value) => emit("update:dirty", value), { immediate: true });

const maxPlayers = computed(() =>
  typeof form.maxPlayers === "number" && Number.isFinite(form.maxPlayers)
    ? form.maxPlayers
    : null,
);

const lineupIssues = ref<GameLineupIssue[]>([]);

const lineupMessages = computed(() =>
  lineupIssues.value.map((issue) => {
    switch (issue) {
      case GameLineupIssue.DUPLICATE_PLAYER:
        return t("adminGameForm.errores.duplicatePlayer");
      case GameLineupIssue.OVER_CAP:
        return t("adminGameForm.errores.overCap", {
          count: lineup.count.value,
          max: maxPlayers.value ?? 0,
        });
      case GameLineupIssue.GOALS_REQUIRE_TEAM_SCORE:
        return t("adminGameForm.errores.goalsRequireTeamScore");
      case GameLineupIssue.PLAYER_GOALS_EXCEED_TEAM_SCORE:
        return t("adminGameForm.errores.playerGoalsExceedTeamScore", {
          players: lineup.goalsTotal.value,
          team: form.homeTeamScore ?? 0,
        });
    }
  }),
);

// The messages clear as soon as the values are consistent again.
watch(
  [() => lineup.rows.value, maxPlayers, () => form.homeTeamScore],
  () => {
    if (lineupIssues.value.length) lineupIssues.value = currentIssues();
  },
  { deep: true },
);

// A goals input holding something that is not a whole number from 0 up (NaN).
const scoreInvalid = computed(
  () => Number.isNaN(form.homeTeamScore) || Number.isNaN(form.awayTeamScore),
);

function currentIssues(): GameLineupIssue[] {
  return validateGameLineup({
    participants: lineup.toPayload(),
    maxPlayers: maxPlayers.value,
    homeTeamScore: Number.isNaN(form.homeTeamScore) ? null : form.homeTeamScore,
  });
}

function payload(): GameFormData {
  return { ...form, participants: lineup.toPayload() };
}

function handleSubmit() {
  lineupIssues.value = currentIssues();
  if (scoreInvalid.value || lineupIssues.value.length) return;
  emit("submit", payload());
}
</script>
<template>
  <form id="game-form" @submit.prevent="handleSubmit">
    <div class="grid grid-cols-1 max-w-full xl:grid-cols-6 gap-4">
      <div class="xl:col-span-2">
        <div
          class="bg-surface justify-start rounded-xl shadow-sm border border-gray-100 p-6 space-y-4"
        >
          <p
            v-if="error"
            class="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2"
          >
            {{ error }}
          </p>
          <ul
            v-if="lineupMessages.length"
            class="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2 space-y-1"
            role="alert"
          >
            <li v-for="message in lineupMessages" :key="message">
              {{ message }}
            </li>
          </ul>
          <div class="flex flex-col gap-y-4">
            <GameFormFields
              :form="form"
              :teamsData="teamsData"
              :tournament-data="tournamentData"
              @create-team="emit('create-team', payload(), lineup.rows.value)"
            />
            <GameScoreFields :form="form" />
          </div>
          <hr class="border-gray-300" />
          <div>
            <GameAddParticipant :max-players="maxPlayers" />
          </div>
        </div>
      </div>
      <div class="xl:col-span-4">
        <div
          class="bg-surface rounded-xl shadow-sm border border-gray-100 p-6 space-y-4"
        >
          <div class="mb-4">
            <h3 class="text-md font-semibold text-gray-800">
              {{ t("adminGameForm.participantes", { count: lineup.count.value }) }}
            </h3>
          </div>
          <GameParticipantsFields />
        </div>
      </div>
    </div>
  </form>
</template>
