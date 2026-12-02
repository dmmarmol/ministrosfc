import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAdminAccess } from "../middleware/access-guards";
import { optionalAuthenticate } from "../middleware/auth";
import { setCacheControl } from "../utils/http-cache";
import { SettingsService } from "../services/SettingsService";
import { updateSettingBodySchema } from "../types/settings";
import { validate } from "../middleware/validation";
import { logger } from "../utils/logger";
import { UserRole, type UpdateAppSettingResponse } from "@ministrosfc/shared";

const router = Router();

// GET /api/v1/settings - Admins get every setting; anonymous and non-admin callers
// only the settings marked `public` in the registry (same response shape).
// The response depends on who asks, so it varies on Authorization and is only
// publicly cacheable for anonymous callers.
router.get(
  "/",
  optionalAuthenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const adminView = req.user?.role === UserRole.ADMIN;
      res.vary("Authorization");
      if (req.headers.authorization) {
        setCacheControl(res, "private, max-age=0");
      } else {
        setCacheControl(res, "public, max-age=60");
      }
      res.json({ data: await SettingsService.list({ adminView }) });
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
