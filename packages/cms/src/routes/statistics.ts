import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { validate, uuidSchema } from "../middleware/validation";
import { StatisticsService } from "../services/StatisticsService";
import { TournamentModel } from "../models/Tournament";
import {
  featureCacheControl,
  requireAuthUnlessFeature,
} from "../middleware/feature-access";
import { z } from "zod";
import {
  ApiResponse,
  AppSettingKey,
  OPTION_FILTER_ALL,
  TopScorerDTO,
} from "@ministrosfc/shared";
import { PlayerStatus } from "@prisma/client";
import {
  topScorersQuerySchema,
  playersStatsQuerySchema,
  teamStatsQuerySchema,
} from "../types/statistics";
import { setCacheControl } from "../utils/http-cache";

const router = Router();

// Team and rival statistics follow the "Hacer públicas las estadísticas" flag: public while
// it is on (default), sign-in required while it is off. GET routes only.
const statisticsAccess = requireAuthUnlessFeature(
  AppSettingKey.FEATURE_STATISTICS_PUBLIC,
);

// GET /api/v1/statistics/players - All players aggregated (public + extended)
router.get(
  "/players",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { year, rivalId, tournamentName, playerId, status } =
        playersStatsQuerySchema.parse(req.query);
      const playerStatus: PlayerStatus | undefined =
        status === OPTION_FILTER_ALL
          ? undefined
          : (status as PlayerStatus | undefined);
      const data = await StatisticsService.getAllPlayerStats({
        year,
        rivalId,
        tournamentName,
        playerId,
        status: playerStatus,
      });
      setCacheControl(res, "public, max-age=300");
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/players/:id/positions - Positions played (grouped) + goalkeeper record
router.get(
  "/players/:id/positions",
  validate(uuidSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await StatisticsService.getPlayerPositions(req.params.id!);
      setCacheControl(res, "public, max-age=300");
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/players/:id - Single player career stats
router.get(
  "/players/:id",
  validate(uuidSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, year } = req.query as Record<string, string>;
      const result = await StatisticsService.getPlayerStats(
        req.params.id!,
        tournamentId,
        year ? parseInt(year, 10) : undefined,
      );
      setCacheControl(res, "public, max-age=300");
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/top-scorers - Top scorers list
router.get(
  "/top-scorers",
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = topScorersQuerySchema.parse(req.query);

      let tournamentId = query.tournamentId;
      if (!tournamentId && query.tournamentName) {
        const tournament = await TournamentModel.findByNameAndYear(
          query.tournamentName,
          query.year,
        );
        if (!tournament) {
          // tournamentName was explicitly provided but matched nothing — return empty
          setCacheControl(res, "public, max-age=60");
          res.json({ data: [] } as ApiResponse<TopScorerDTO[]>);
          return;
        }
        tournamentId = tournament.id;
      }

      const data = await StatisticsService.getTopScorers(
        tournamentId,
        query.limit,
        query.status === OPTION_FILTER_ALL
          ? undefined
          : (query.status as PlayerStatus | undefined),
        query.year,
      );
      setCacheControl(res, "public, max-age=300");
      res.json({ data } as ApiResponse<TopScorerDTO[]>);
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/tournaments/:id - Tournament stats + Ministros record
router.get(
  "/tournaments/:id",
  validate(uuidSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await StatisticsService.getTournamentStats(req.params.id!);
      setCacheControl(res, "public, max-age=300");
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  },
);

// ── Team stats endpoints (Feature 017) — follow the statistics flag (spec 028) ──

// GET /api/v1/statistics/years — global years range (public)
router.get(
  "/years",
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await StatisticsService.getGameYears();
      setCacheControl(res, "public, max-age=300");
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/team/summary
router.get(
  "/team/summary",
  statisticsAccess,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await StatisticsService.getTeamSummary();
      setCacheControl(res, featureCacheControl(res.locals.featureEnabled === true));
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/team/by-year
router.get(
  "/team/by-year",
  statisticsAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, rivalId } = teamStatsQuerySchema.parse(req.query);
      const data = await StatisticsService.getTeamStatsByYear({
        tournamentId,
        rivalId,
      });
      setCacheControl(res, featureCacheControl(res.locals.featureEnabled === true));
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/team/by-tournament
router.get(
  "/team/by-tournament",
  statisticsAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { year, rivalId, tournamentName, playgroundId } =
        teamStatsQuerySchema.parse(req.query);
      const data = await StatisticsService.getTeamStatsByTournament({
        year,
        rivalId,
        tournamentName,
        playgroundId,
      });
      setCacheControl(res, featureCacheControl(res.locals.featureEnabled === true));
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/team/by-rival
router.get(
  "/team/by-rival",
  statisticsAccess,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { year, tournamentId, tournamentName, rivalId, playgroundId } =
        teamStatsQuerySchema.parse(req.query);
      const data = await StatisticsService.getTeamStatsByRival({
        year,
        tournamentId,
        tournamentName,
        rivalId,
        playgroundId,
      });
      setCacheControl(res, featureCacheControl(res.locals.featureEnabled === true));
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/players/:id/rivals
router.get(
  "/players/:id/rivals",
  statisticsAccess,
  validate(uuidSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await StatisticsService.getPlayerRivalStats(req.params.id!);
      setCacheControl(res, featureCacheControl(res.locals.featureEnabled === true));
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/v1/statistics/team/rivals/:rivalId
router.get(
  "/team/rivals/:rivalId",
  statisticsAccess,
  validate(z.object({ rivalId: z.uuid() }), "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { year, playgroundId } = teamStatsQuerySchema.parse(req.query);
      const data = await StatisticsService.getRivalStats(req.params.rivalId!, {
        year,
        playgroundId,
      });
      setCacheControl(res, featureCacheControl(res.locals.featureEnabled === true));
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

export { router as statisticsRouter };
