-- Preserve the type field introduced by the student-four economy module.
-- Existing economic activity records are classified as INDUSTRY by default.
CREATE TYPE "EconomicActivityType" AS ENUM ('INDUSTRY', 'PROFESSION');

ALTER TABLE "EconomicActivity"
ADD COLUMN "type" "EconomicActivityType" NOT NULL DEFAULT 'INDUSTRY';

CREATE INDEX "EconomicActivity_villageId_type_idx"
ON "EconomicActivity"("villageId", "type");
