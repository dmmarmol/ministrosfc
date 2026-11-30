import { prisma } from "../../config/database";
import {
  ConfirmationStatus,
  PlayerStatus,
  PlayerType,
  type Position,
} from "@prisma/client";
import type { CsvImportResultDTO } from "@ministrosfc/shared";
import { logger } from "../../utils/logger";
import {
  parseCsv,
  parseDate,
  splitName,
  ensureExternalIds,
  resolveAppearancePosition,
} from "./helpers";
import { AparicionesCols } from "./column-maps";

export interface AparicionesProgress {
  processedRows: number;
  totalRows: number;
  elapsedMs: number;
  created: number;
  updated: number;
  skipped: number;
  warnings: number;
}

/**
 * Parse apariciones.csv and upsert GameParticipant records.
 *
 * Accepts the player name → ID map built by importJugadores so that players
 * referenced by nickname or full name are resolved without extra DB lookups.
 * Players not present in the map are resolved via DB, and auto-created as
 * minimal records if not found (no appearance is ever silently lost).
 */
export async function importApariciones(
  buf: Buffer,
  result: CsvImportResultDTO,
  warnings: string[],
  playerNameToId: Map<string, string>,
  onProgress?: (progress: AparicionesProgress) => void,
): Promise<void> {
  // Ensure every row has a stable JugadorID UUID.
  // Also disambiguates the duplicate "Jugador" header (col 5 = full name, col 6 = nickname → JugadorNickname).
  const normalised = ensureExternalIds(buf, "JugadorID", [
    { header: "Jugador", occurrenceIndex: 1, newName: "JugadorNickname" },
  ]);
  const rows = parseCsv(normalised);
  const totalRows = rows.length;
  const stageStartMs = Date.now();
  const progressEveryRows = 100;

  const emitProgress = (processedRows: number): void => {
    const progress: AparicionesProgress = {
      processedRows,
      totalRows,
      elapsedMs: Date.now() - stageStartMs,
      created: result.appearances.created,
      updated: result.appearances.updated,
      skipped: result.appearances.skipped,
      warnings: warnings.length,
    };

    logger.info(progress, "CSV import apariciones progress");
    onProgress?.(progress);
  };

  emitProgress(0);

  // Default position per player, read once (used as the fallback for games with no position).
  const defaultPositionCache = new Map<string, Position | null>();
  const defaultPositionOf = async (playerId: string): Promise<Position | null> => {
    if (!defaultPositionCache.has(playerId)) {
      const player = await prisma.player.findUnique({
        where: { id: playerId },
        select: { position: true },
      });
      defaultPositionCache.set(playerId, player?.position ?? null);
    }
    return defaultPositionCache.get(playerId) ?? null;
  };

  for (const [index, row] of rows.entries()) {
    const fechaRaw = row[AparicionesCols.fecha]?.trim();
    const date = parseDate(fechaRaw ?? "");
    if (!date) {
      warnings.push(`apariciones: la fecha "${fechaRaw}" no es válida; se omitió la fila.`);
      result.appearances.skipped++;
      continue;
    }

    const rivalName = row[AparicionesCols.rival]?.trim();
    const tournamentName = row[AparicionesCols.torneo]?.trim() || null;

    // Resolve tournament and opponent in parallel
    const [tournamentIdResult, opponentIdResult] = await Promise.all([
      tournamentName
        ? (async () => {
            const gameYear = date.getUTCFullYear();
            const yearStart = new Date(Date.UTC(gameYear, 0, 1));
            const yearEnd = new Date(Date.UTC(gameYear, 11, 31));
            const t = await prisma.tournament.findFirst({
              where: {
                name: { equals: tournamentName, mode: "insensitive" },
                startDate: { gte: yearStart, lte: yearEnd },
              },
              select: { id: true },
            });
            return t?.id ?? null;
          })()
        : Promise.resolve(null),
      rivalName
        ? (async () => {
            const opponent = await prisma.opponentTeam.findFirst({
              where: { name: { equals: rivalName, mode: "insensitive" } },
              select: { id: true },
            });
            return opponent?.id ?? null;
          })()
        : Promise.resolve(null),
    ]);

    const tournamentId = tournamentIdResult;
    const opponentId = opponentIdResult;

    // Lookup game — only if we have opponent
    const game = opponentId
      ? await prisma.game.findFirst({
          where: {
            date: {
              gte: new Date(
                Date.UTC(
                  date.getUTCFullYear(),
                  date.getUTCMonth(),
                  date.getUTCDate(),
                  0,
                  0,
                  0,
                  0,
                ),
              ),
              lt: new Date(
                Date.UTC(
                  date.getUTCFullYear(),
                  date.getUTCMonth(),
                  date.getUTCDate() + 1,
                  0,
                  0,
                  0,
                  0,
                ),
              ),
            },
            opponentTeamId: opponentId,
            tournamentId: tournamentId ?? null,
          },
          select: { id: true },
        })
      : null;

    if (!game) {
      warnings.push(
        `apariciones: no se encontró un partido para la fecha ${fechaRaw} contra "${rivalName}" (${tournamentName ?? "sin torneo"}); se omitió la fila.`,
      );
      result.appearances.skipped++;
      continue;
    }

    const jugadorExternalId = row[AparicionesCols.jugadorId]?.trim() || null;
    const playerName = row[AparicionesCols.jugador]?.trim();
    if (!jugadorExternalId && !playerName) {
      result.appearances.skipped++;
      continue;
    }

    // Resolve player — prefer stable externalId, fall back to name map then DB lookup
    let resolvedPlayerId: string | undefined;

    if (jugadorExternalId) {
      const byExternal = await prisma.player.findFirst({
        where: { externalId: jugadorExternalId },
        select: { id: true },
      });
      resolvedPlayerId = byExternal?.id;
    }

    if (!resolvedPlayerId && playerName) {
      resolvedPlayerId = playerNameToId.get(playerName.toLowerCase());
    }

    if (!resolvedPlayerId && playerName) {
      const { firstName, lastName } = splitName(playerName);
      let player = await prisma.player.findFirst({
        where: {
          firstName: { equals: firstName, mode: "insensitive" },
          lastName: { equals: lastName, mode: "insensitive" },
        },
        select: { id: true },
      });

      if (!player) {
        // Auto-create minimal player so no appearance is lost
        player = await prisma.player.create({
          data: {
            firstName,
            lastName,
            playerType: PlayerType.REGISTERED,
            status: PlayerStatus.ACTIVE,
          },
          select: { id: true },
        });
        warnings.push(
          `apariciones: se creó automáticamente el jugador "${playerName}" (no estaba en jugadores.csv).`,
        );
      }

      resolvedPlayerId = player.id;
      playerNameToId.set(playerName.toLowerCase(), resolvedPlayerId);
    }

    if (!resolvedPlayerId) {
      warnings.push(
        `apariciones: no se pudo identificar al jugador (externalId="${jugadorExternalId ?? ""}", name="${playerName ?? ""}"); se omitió la fila.`,
      );
      result.appearances.skipped++;
      continue;
    }

    const isStarterRaw = row[AparicionesCols.titularSuplente]
      ?.trim()
      .toLowerCase();
    const isStarter =
      isStarterRaw === "titular"
        ? true
        : isStarterRaw === "suplente"
          ? false
          : null;

    const existing = await prisma.gameParticipant.findFirst({
      where: { gameId: game.id, playerId: resolvedPlayerId },
      select: { id: true, position: true },
    });

    // The file's position prevails; the stored one is kept on an empty cell;
    // the player's default only fills games that have no position yet.
    const rawPosition =
      row[AparicionesCols.posicion] ?? row["Posición"] ?? undefined;
    const { position, invalid } = resolveAppearancePosition({
      fileValue: rawPosition,
      stored: existing?.position ?? null,
      playerDefault: await defaultPositionOf(resolvedPlayerId),
    });
    if (invalid) {
      warnings.push(
        `apariciones: la posición "${rawPosition?.trim()}" no es válida (partido del ${fechaRaw} contra "${rivalName}", jugador "${playerName ?? jugadorExternalId ?? ""}"); se usó la posición ya registrada o la habitual del jugador.`,
      );
    }

    const appearanceData = {
      position: position as Position | null,
      goalsScored: parseInt(row[AparicionesCols.goles] ?? "0", 10) || 0,
      yellowCards: parseInt(row[AparicionesCols.amarilla] ?? "0", 10) || 0,
      redCards: parseInt(row[AparicionesCols.roja] ?? "0", 10) || 0,
      assists: parseInt(row[AparicionesCols.asistencia] ?? "0", 10) || 0,
      isStarter,
      notes: row[AparicionesCols.comentarios]?.trim() || null,
      confirmationStatus: ConfirmationStatus.CONFIRMED,
    };

    if (existing) {
      await prisma.gameParticipant.update({
        where: { id: existing.id },
        data: appearanceData,
      });
      result.appearances.updated++;
    } else {
      await prisma.gameParticipant.create({
        data: {
          gameId: game.id,
          playerId: resolvedPlayerId,
          ...appearanceData,
        },
      });
      result.appearances.created++;
    }

    const processedRows = index + 1;
    if (
      processedRows % progressEveryRows === 0 ||
      processedRows === totalRows
    ) {
      emitProgress(processedRows);
    }
  }
}
