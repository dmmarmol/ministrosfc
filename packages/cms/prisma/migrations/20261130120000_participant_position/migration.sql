-- Feature 026: position played per game appearance.
BEGIN;

ALTER TABLE "GameParticipant" ADD COLUMN "position" "Position";

CREATE INDEX "GameParticipant_playerId_position_idx"
  ON "GameParticipant"("playerId", "position");

-- Backfill: existing appearances take the player's default position so that
-- history already has a value and later default changes do not rewrite it.
-- A position in apariciones.csv overrides these values on import.
UPDATE "GameParticipant" gp
SET "position" = p."position"
FROM "Player" p
WHERE gp."playerId" = p."id"
  AND p."position" IS NOT NULL;

COMMIT;
