-- Feature 026 backfill check. Read-only except for a transaction that is
-- always rolled back. Run after `prisma migrate deploy` on a scratch or dev DB:
--   psql "$DATABASE_URL" -f prisma/checks/participant-position-backfill.sql
-- Expected output: every `*_violations` value is 0.

BEGIN;

-- 1. Appearances of players with a default position have that position
--    (true right after the migration, before any import or admin edit).
SELECT count(*) AS backfill_missing_violations
FROM "GameParticipant" gp
JOIN "Player" p ON p."id" = gp."playerId"
WHERE p."position" IS NOT NULL
  AND gp."position" IS NULL;

-- 2. Appearances of players without a default stay null.
SELECT count(*) AS null_default_violations
FROM "GameParticipant" gp
JOIN "Player" p ON p."id" = gp."playerId"
WHERE p."position" IS NULL
  AND gp."position" IS NOT NULL;

-- 3. Changing a default never touches stored appearances.
CREATE TEMP TABLE _before AS
  SELECT "id", "position" FROM "GameParticipant";

UPDATE "Player" SET "position" = 'GK' WHERE "position" IS DISTINCT FROM 'GK';

SELECT count(*) AS default_change_violations
FROM "GameParticipant" gp
JOIN _before b ON b."id" = gp."id"
WHERE gp."position" IS DISTINCT FROM b."position";

ROLLBACK;
