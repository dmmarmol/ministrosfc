-- CreateEnum
CREATE TYPE "PlayerStatusMode" AS ENUM ('AUTO', 'MANUAL');

-- AlterTable
ALTER TABLE "Player" ADD COLUMN "statusMode" "PlayerStatusMode" NOT NULL DEFAULT 'AUTO';

-- Guests are never part of the automatic status rule
UPDATE "Player" SET "statusMode" = 'MANUAL' WHERE "playerType" = 'GUEST';

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" VARCHAR(100) NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "Player_statusMode_idx" ON "Player"("statusMode");

-- AddForeignKey
ALTER TABLE "AppSetting" ADD CONSTRAINT "AppSetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
