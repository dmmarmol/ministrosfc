import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAdminAccess } from "../middleware/access-guards";
import { SettingsService } from "../services/SettingsService";
import { updateSettingBodySchema } from "../types/settings";
import { validate } from "../middleware/validation";
import { logger } from "../utils/logger";
import type { UpdateAppSettingResponse } from "@ministrosfc/shared";

const router = Router();

// GET /api/v1/settings - Admin only: every setting with its stored value or default
router.get(
  "/",
  ...requireAdminAccess,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json({ data: await SettingsService.list() });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/v1/settings/:key - Admin only. The value is validated against the registry.
router.patch(
  "/:key",
  ...requireAdminAccess,
  validate(updateSettingBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { setting, recalculated } = await SettingsService.update(
        req.params.key!,
        req.body.value,
        req.user!.userId,
      );
      logger.info(
        { key: setting.key, value: setting.value, adminId: req.user?.userId },
        "Setting updated",
      );
      const body: UpdateAppSettingResponse = {
        data: {
          key: setting.key,
          value: setting.value,
          isDefault: setting.isDefault,
          updatedAt: setting.updatedAt,
        },
        ...(recalculated ? { recalculated } : {}),
      };
      res.json(body);
    } catch (err) {
      next(err);
    }
  },
);

export { router as settingsRouter };
