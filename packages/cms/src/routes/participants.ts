import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { authenticate } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { requireEditorAccess } from "../middleware/access-guards";
import { validate } from "../middleware/validation";
import { ParticipationService } from "../services/ParticipationService";
import { GameService } from "../services/GameService";
import { z } from "zod";
import { ConfirmationStatus, type Position as DbPosition } from "@prisma/client";
import { Position } from "@ministrosfc/shared";
import {
  addParticipantBodySchema,
  participantPositionBodySchema,
} from "../types/participants";
import { createError } from "../middleware/error-handler";
import { ErrorCode } from "../utils/error-codes";

// This router is mounted at /api/v1/games/:gameId/participants
// Express mergeParams needed to access :gameId
const router = Router({ mergeParams: true });

const confirmSchema = z.object({
  friends: z
    .array(z.object({ name: z.string().min(1).max(255) }))
    .max(10)
    .optional(),
});

const statusUpdateSchema = z.object({
  status: z.enum(ConfirmationStatus),
});

const participantStatsUpdateSchema = z
  .object({
    goalsScored: z.coerce.number().int().min(0).optional(),
    assists: z.coerce.number().int().min(0).optional(),
    yellowCards: z.coerce.number().int().min(0).optional(),
    redCards: z.coerce.number().int().min(0).optional(),
  })
  .refine(
    (value) =>
      Object.values(value).some(
        (fieldValue) => fieldValue !== undefined && fieldValue !== null,
      ),
    {
      message: "Tenés que proporcionar al menos un campo estadístico.",
    },
  );

const gameIdSchema = z.object({ gameId: z.uuid() });
const gameParticipantParamsSchema = z.object({
  gameId: z.uuid(),
  participantId: z.uuid(),
});

const signupSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("self") }),
  z.object({
    mode: z.literal("guest"),
    firstName: z.string().min(1).max(255),
    lastName: z.string().max(255),
    position: z.enum(Position).optional().nullable(),
  }),
  z.object({
    mode: z.literal("proxy"),
    targetPlayerId: z.uuid("Debe tener un formato UUID válido."),
  }),
]);

// GET /api/v1/games/:gameId/participants - Public
router.get(
  "/",
  validate(gameIdSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const participants = await ParticipationService.getParticipants(
        req.params.gameId!,
      );
      res.json({ data: participants });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/v1/games/:gameId/participants/confirm - Player auth (legacy)
router.post(
  "/confirm",
  authenticate,
  requireRole("PLAYER"),
  validate(gameIdSchema, "params"),
  validate(confirmSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await ParticipationService.confirmParticipation(
        req.params.gameId!,
        req.user!.userId,
        req.body,
      );
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/v1/games/:gameId/participants/signup - Player auth (T020)
router.post(
  "/signup",
  authenticate,
  requireRole("PLAYER"),
  validate(gameIdSchema, "params"),
  validate(signupSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = req.body;
      let result;
      try {
        result = await ParticipationService.signupParticipant(
          req.params.gameId!,
          req.user!.userId,
          dto,
        );
      } catch (err: any) {
        // Mode-aware P2002 mapping (unique constraint)
        if (err?.code === "P2002") {
          const mode: string = dto.mode ?? "self";
          if (mode === "proxy") {
            throw createError(
              "Otro usuario ya inscribió a este jugador en el partido.",
              409,
              ErrorCode.PROXY_CONFLICT,
            );
          } else {
            throw createError(
              "Ya estás inscripto en este partido.",
              409,
              ErrorCode.SIGNUP_DUPLICATE,
            );
          }
        }
        throw err;
      }
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/v1/games/:gameId/participants/self - PLAYER self-unregistration (T065)
// MUST be registered BEFORE /:participantId to avoid Express matching "self" as participantId
router.delete(
  "/self",
  authenticate,
  requireRole("PLAYER"),
  validate(z.object({ gameId: z.uuid() }), "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await ParticipationService.selfUnregister(
        req.params.gameId!,
        req.user!.userId,
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/v1/games/:gameId/participants/:participantId - Add a player to a game
// Optional body { position }: the position played in this game (default: the player's own)
router.post(
  "/:participantId",
  requireEditorAccess,
  validate(gameParticipantParamsSchema, "params"),
  validate(addParticipantBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const game = await GameService.addParticipantToGame(
        req.params.gameId!,
        req.params.participantId!,
        (req.body?.position ?? null) as DbPosition | null,
      );
      res.status(201).json({ data: game });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/games/:gameId/participants/:participantId/position - Change the position played in this game
// Any game status; token required, EDITOR or ADMIN only (requireEditorAccess).
router.patch(
  "/:participantId/position",
  requireEditorAccess,
  validate(gameParticipantParamsSchema, "params"),
  validate(participantPositionBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const game = await GameService.updateParticipantPosition(
        req.params.gameId!,
        req.params.participantId!,
        req.body.position as DbPosition | null,
      );
      res.json({ data: game });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/games/:gameId/participants/:participantId/stats - Update participant game stats
router.patch(
  "/:participantId/stats",
  authenticate,
  requireRole("EDITOR"),
  validate(gameParticipantParamsSchema, "params"),
  validate(participantStatsUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const game = await GameService.updateParticipantStats(
        req.params.gameId!,
        req.params.participantId!,
        req.body,
      );
      res.json({ data: game });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/games/:gameId/participants/:participantId - Remove a player from a game
router.patch(
  "/:participantId",
  authenticate,
  requireRole("EDITOR"),
  validate(gameParticipantParamsSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const game = await GameService.removeParticipantFromGame(
        req.params.gameId!,
        req.params.participantId!,
      );
      res.json({ data: game });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/games/:gameId/participants/:playerId/status - Admin or player (own status)
router.patch(
  "/:playerId/status",
  authenticate,
  requireRole("PLAYER"),
  validate(z.object({ gameId: z.uuid(), playerId: z.uuid() }), "params"),
  validate(statusUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { gameId, playerId } = req.params as {
        gameId: string;
        playerId: string;
      };
      const { status } = req.body as { status: ConfirmationStatus };
      const result = await ParticipationService.updateParticipationStatus(
        gameId,
        playerId!,
        status,
        req.user!.userId,
      );
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  },
);

export { router as participantRouter };
