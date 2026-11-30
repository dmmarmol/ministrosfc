import { ref } from "vue";
import { useRuntimeConfig } from "nuxt/app";
import { useAuthStore } from "~/stores/auth";
import type {
  AdminGame,
  Game,
  GameCreatePayload,
  GameListQuery,
  GameParticipant,
  GameUpdatePayload,
  ParticipantPositionUpdateDTO,
  Position,
} from "@ministrosfc/shared";
import type { PaginatedResponse } from "@ministrosfc/shared";

export function useGames() {
  const { t } = useI18n();
  const config = useRuntimeConfig();
  const authStore = useAuthStore();

  const games = ref<AdminGame[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const baseUrl = `${config.public.apiBaseUrl}/api/v1/games`;

  function authHeaders() {
    return { Authorization: `Bearer ${authStore.accessToken}` };
  }

  async function fetchGameById(id: string): Promise<Game> {
    loading.value = true;
    error.value = null;
    try {
      const res = await $fetch<{ data: Game }>(`${baseUrl}/${id}`);
      return res.data;
    } catch (err) {
      error.value =
        err instanceof Error ? err.message : t("errors.errorAlCargarPartidos");
    } finally {
      loading.value = false;
    }
    throw new Error(error.value ?? t("errors.errorAlCargarElPartido"));
  }

  async function fetchGames(
    query: GameListQuery = {},
  ): Promise<PaginatedResponse<AdminGame>> {
    loading.value = true;
    error.value = null;
    try {
      const res = await $fetch<PaginatedResponse<AdminGame>>(baseUrl, {
        query,
        headers: authHeaders(),
      });
      games.value = res.data;
      return res;
    } catch (err) {
      error.value =
        err instanceof Error ? err.message : t("errors.errorAlCargarPartidos");
      return { data: [], meta: { total: 0, page: 1, limit: 0, totalPages: 0 } };
    } finally {
      loading.value = false;
    }
  }

  async function createGame(payload: GameCreatePayload): Promise<Game> {
    const res = await $fetch<{ data: Game }>(baseUrl, {
      method: "POST",
      headers: authHeaders(),
      body: payload,
    });

    return res.data;
  }

  async function updateGame(
    id: string,
    payload: GameUpdatePayload,
  ): Promise<void> {
    await $fetch(`${baseUrl}/${id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: payload,
    });
  }

  async function deleteGame(id: string): Promise<void> {
    await $fetch(`${baseUrl}/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
  }

  /** Adds a player to a game; `position` is the one played in this game (default: the player's own). */
  async function addGameParticipant(
    gameId: string,
    participantId: string,
    position?: Position | null,
  ): Promise<Game> {
    const body: ParticipantPositionUpdateDTO | undefined = position
      ? { position }
      : undefined;
    const res = await $fetch<{ data: Game }>(
      `${baseUrl}/${gameId}/participants/${participantId}`,
      {
        method: "POST",
        headers: authHeaders(),
        ...(body ? { body } : {}),
      },
    );

    return res.data;
  }

  /** Changes (or clears with null) the position played in one game. Any game status. */
  async function updateGameParticipantPosition(
    gameId: string,
    participantId: string,
    position: Position | null,
  ): Promise<Game> {
    const body: ParticipantPositionUpdateDTO = { position };
    const res = await $fetch<{ data: Game }>(
      `${baseUrl}/${gameId}/participants/${participantId}/position`,
      {
        method: "PATCH",
        headers: authHeaders(),
        body,
      },
    );

    return res.data;
  }

  async function removeGameParticipant(
    gameId: string,
    participantId: string,
  ): Promise<Game> {
    const res = await $fetch<{ data: Game }>(
      `${baseUrl}/${gameId}/participants/${participantId}`,
      {
        method: "PATCH",
        headers: authHeaders(),
      },
    );

    return res.data;
  }

  type GameParticipantKeys = Pick<
    GameParticipant,
    "goalsScored" | "assists" | "yellowCards" | "redCards"
  >;

  async function updateGameParticipantStats(
    gameId: string,
    participantId: string,
    payload: Partial<GameParticipantKeys>,
  ): Promise<Game> {
    const res = await $fetch<{ data: Game }>(
      `${baseUrl}/${gameId}/participants/${participantId}/stats`,
      {
        method: "PATCH",
        headers: authHeaders(),
        body: payload,
      },
    );

    return res.data;
  }

  return {
    games,
    loading,
    error,
    fetchGameById,
    fetchGames,
    createGame,
    updateGame,
    deleteGame,
    addGameParticipant,
    removeGameParticipant,
    updateGameParticipantStats,
    updateGameParticipantPosition,
  };
}
