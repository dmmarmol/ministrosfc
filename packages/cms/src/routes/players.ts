import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import multer from "multer";
import { authenticate, optionalAuthenticate } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import {
  validate,
  uuidSchema,
  paginationSchema,
} from "../middleware/validation";
import { PlayerService } from "../services/PlayerService";
import { z } from "zod";
import { OPTION_FILTER_ALL } from "@ministrosfc/shared";
import type { PlayerCreateDTO } from "@ministrosfc/shared";
import { PlayerType, PlayerStatus } from "@prisma/client";
import {
  playerStatusChangeSchema,
  playerStatusFormFields,
  requireStatusForManualMode,
  playerGamesQuerySchema,
  parsePlayerGamesField,
} from "../types/players";
import type { PlayerStatusChange } from "../types/players";
import { logger } from "../utils/logger";
import { setCacheControl } from "../utils/http-cache";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const playerBaseSchema = z.object({
  ...playerStatusFormFields,
  firstName: z.string().min(1).max(255),
  lastName: z.string().min(1).max(255),
  nickname: z.string().max(100).optional(),
  playerType: z.enum(PlayerType).optional(),
  position: z
    .enum([
      "GK",
      "CB",
      "RB",
      "LB",
      "RWB",
      "LWB",
      "DMF",
      "CMF",
      "AMF",
      "RMF",
      "LMF",
      "SS",
      "CF",
      "RWF",
      "LWF",
    ])
    .optional(),
  jerseyNumber: z.coerce.number().int().min(1).max(99).optional(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  height: z.coerce.number().int().min(100).max(250).optional(),
  dominantFoot: z.enum(["LEFT", "RIGHT", "AMBIDEXTROUS"]).optional(),
  nationalId: z.string().max(50).optional(),
  invitedById: z.uuid().optional(),
  "contact.phone": z.string().optional(),
  "contact.whatsapp": z.string().optional(),
  "contact.emergencyContact": z.string().optional(),
});

const playerCreateSchema = playerBaseSchema.superRefine(requireStatusForManualMode);
const playerUpdateSchema = playerBaseSchema
  .partial()
  .superRefine(requireStatusForManualMode);

const playerExtendSchema = z.preprocess(
  (value) => {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
  },
  z.array(z.enum(["invitedById", "invitedByName"])).default([]),
);

const playerFilterSchema = paginationSchema.extend({
  status: z.preprocess(
    (value) => (value === "" ? OPTION_FILTER_ALL : value),
    z.union([z.enum(PlayerStatus), z.literal(OPTION_FILTER_ALL)]).optional(),
  ),
  position: z.string().optional(),
  search: z.string().optional(),
  playerType: z.enum(PlayerType).optional(),
  extend: playerExtendSchema,
});

// GET /api/v1/players - Public
router.get(
  "/",
  optionalAuthenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = playerFilterSchema.parse(req.query);
      const { status, position, search, playerType, extend } = query;
      const hasExtend = extend.length > 0;

      if (hasExtend && !req.user) {
        res.status(401).json({
          code: "UNAUTHORIZED",
          message: "Se requiere autenticación para usar extend.",
          statusCode: 401,
        });
        return;
      }

      if (
        hasExtend &&
        req.user &&
        req.user.role !== "ADMIN" &&
        req.user.role !== "EDITOR"
      ) {
        res.status(403).json({
          code: "FORBIDDEN",
          message: "No tenés permisos suficientes para usar extend.",
          statusCode: 403,
        });
        return;
      }

      const effectiveStatus =
        status === OPTION_FILTER_ALL ? null : (status ?? PlayerStatus.ACTIVE);

      const result = await PlayerService.searchPlayers({
        status: effectiveStatus,
        position,
        search,
        playerType,
        page: query.page,
        limit: query.limit,
        extend,
      });

      setCacheControl(res, hasExtend ? "private, no-store" : "public, max-age=300");
      res.json({
        data: result.players,
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/players/:id/games - Editor or Admin (spec 039)
router.get(
  "/:id/games",
  authenticate,
  requireRole("EDITOR"),
  validate(uuidSchema, "params"),
  validate(playerGamesQuerySchema, "query"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await PlayerService.listPlayerGames(
        req.params.id!,
        playerGamesQuerySchema.parse(req.query),
      );
      setCacheControl(res, "private, no-store");
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/players/:id - Public
router.get(
  "/:id",
  validate(uuidSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const player = await PlayerService.getPlayerById(req.params.id!);
      setCacheControl(res, "public, max-age=300");
      res.json({ data: player });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/v1/players - Admin only
router.post(
  "/",
  authenticate,
  requireRole("ADMIN"),
  upload.single("photo"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = playerCreateSchema.parse(req.body);
      const photoFile = req.file
        ? {
            buffer: req.file.buffer,
            mimetype: req.file.mimetype,
            originalname: req.file.originalname,
            size: req.file.size,
          }
        : undefined;

      const player = await PlayerService.createPlayer(dto, photoFile);
      logger.info({ playerId: player.id }, "Player created");
      res.status(201).json({ data: player });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/players/:id - Admin; Editor only for the `games` field (spec 039)
router.patch(
  "/:id",
  authenticate,
  requireRole("EDITOR"),
  validate(uuidSchema, "params"),
  upload.single("photo"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { games: rawGames, ...playerFields } = req.body ?? {};
      const role = req.user!.role;

      // Player details and photo stay admin-only; nothing is written otherwise.
      if (role !== "ADMIN" && (req.file || Object.keys(playerFields).length > 0)) {
        res.status(403).json({
          code: "FORBIDDEN",
          message: "No tenés permisos suficientes.",
          statusCode: 403,
        });
        return;
      }

      const dto = playerUpdateSchema.parse(playerFields);
      const games = rawGames === undefined ? undefined : parsePlayerGamesField(rawGames);
      const photoFile = req.file
        ? {
            buffer: req.file.buffer,
            mimetype: req.file.mimetype,
            originalname: req.file.originalname,
            size: req.file.size,
          }
        : undefined;

      const player = await PlayerService.updatePlayer(
        req.params.id!,
        dto as Partial<PlayerCreateDTO>,
        photoFile,
        { games, role },
      );
      res.json({ data: player });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/players/:id/status - Editor or Admin (DT allowed for GUEST players)
router.patch(
  "/:id/status",
  authenticate,
  requireRole("DT"),
  validate(uuidSchema, "params"),
  validate(playerStatusChangeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = req.user!.role;
      const change = req.body as PlayerStatusChange;

      // T045: DT can only set status on GUEST players
      if (role === "DT") {
        const target = await PlayerService.getPlayerById(req.params.id!);
        if (target.playerType !== "GUEST") {
          res.status(403).json({
            code: "FORBIDDEN",
            message: "El rol DT solo puede cambiar el estado de jugadores invitados.",
            statusCode: 403,
          });
          return;
        }
      }

      const player = await PlayerService.setStatusSelection(
        req.params.id!,
        change,
      );

      logger.info(
        {
          playerId: player.id,
          statusMode: player.statusMode,
          status: player.status,
          adminId: req.user?.userId,
        },
        "Player status changed",
      );
      res.json({ data: player });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/v1/players/:id - Admin only
router.delete(
  "/:id",
  authenticate,
  requireRole("ADMIN"),
  validate(uuidSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await PlayerService.deletePlayer(req.params.id!);
      logger.info(
        { playerId: req.params.id, adminId: req.user?.userId },
        "Player deleted",
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

export { router as playerRouter };
