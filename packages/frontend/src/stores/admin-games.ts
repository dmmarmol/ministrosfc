import { defineStore } from "pinia";
import { type Game } from "@ministrosfc/shared";

interface AdminGamesState {
  selectedGame: Game | null;
}

export const useAdminGamesStore = defineStore("admin-games", {
  state: (): AdminGamesState => ({
    selectedGame: null,
  }),
  actions: {
    setSelectedGame(game: Game | null) {
      this.selectedGame = game;
    },
  },
});
