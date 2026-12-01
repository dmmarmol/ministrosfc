/**
 * One-time backfill (spec 025): calculate the status of every AUTO registered
 * player from the team's recent games. Run once after `prisma migrate deploy`.
 * Safe to run again: a second run reports zero changes.
 *
 * Lives under src/jobs so it is compiled into the production image.
 *   local:      npm run backfill:player-status -w @ministrosfc/cms
 *   Fly (DEV/PRO): flyctl ssh console --app <cms-app> -C "node packages/cms/dist/jobs/backfill-player-status.js"
 */
import { prisma } from "../config/database";
import { disconnectRedis } from "../config/redis";
import { PlayerStatusService } from "../services/PlayerStatusService";

async function main() {
  const result = await PlayerStatusService.recalculate("backfill");
  console.log(
    `Player statuses recalculated: ${result.toActive} became ACTIVE, ${result.toInactive} became INACTIVE.`,
  );
}

main()
  .catch((err) => {
    console.error("Backfill failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await disconnectRedis();
  });
