-- Baseline migration for the shared Qaryati schema.
-- Generated from schema model definitions; DO NOT edit after running in shared environments.
-- Run `npx prisma migrate deploy` to apply.

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'EDITOR', 'REVIEWER', 'VIEWER');
CREATE TYPE "VillageNameKind" AS ENUM ('ALTERNATIVE', 'HISTORICAL', 'TRANSLITERATION', 'FORMER');
CREATE TYPE "SourceType" AS ENUM ('CENSUS', 'GOVERNMENT', 'ACADEMIC', 'BOOK', 'WEBSITE', 'ARCHIVE', 'OTHER');
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'DISPUTED', 'REJECTED');
CREATE TYPE "LandmarkType" AS ENUM ('ARCHAEOLOGICAL', 'HERITAGE', 'RELIGIOUS', 'SPRING', 'VIEWPOINT', 'OTHER');
CREATE TYPE "FacilityType" AS ENUM ('SCHOOL', 'CLINIC', 'LIBRARY', 'COMMUNITY_CENTER', 'PARK', 'SPORTS', 'OTHER');
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'ARCHIVE', 'VERIFY', 'CONFLICT');

-- CreateTable Governorate
CREATE TABLE "Governorate" (
    "id" UUID NOT NULL,
    "nameAr" VARCHAR(120) NOT NULL,
    "nameEn" VARCHAR(120),
    "code" VARCHAR(30) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Governorate_pkey" PRIMARY KEY ("id")
);

-- CreateTable Village
CREATE TABLE "Village" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "nameAr" VARCHAR(160) NOT NULL,
    "nameEn" VARCHAR(160),
    "nameOrigin" TEXT,
    "nameOriginSourceId" UUID,
    "governorateId" UUID NOT NULL,
    "localAuthority" VARCHAR(200),
    "locationDescription" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "elevationMeters" INTEGER,
    "landAreaKm2" DECIMAL(12,3),
    "historicalOverview" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Village_pkey" PRIMARY KEY ("id")
);

-- CreateTable VillageAlias
CREATE TABLE "VillageAlias" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "language" VARCHAR(10),
    "kind" "VillageNameKind" NOT NULL,
    "sourceId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VillageAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable VillageNeighbor
CREATE TABLE "VillageNeighbor" (
    "villageId" UUID NOT NULL,
    "neighborId" UUID NOT NULL,
    "note" VARCHAR(250),
    CONSTRAINT "VillageNeighbor_pkey" PRIMARY KEY ("villageId", "neighborId")
);

-- CreateTable Source
CREATE TABLE "Source" (
    "id" UUID NOT NULL,
    "referenceCode" VARCHAR(120),
    "title" VARCHAR(300) NOT NULL,
    "publisher" VARCHAR(200) NOT NULL,
    "type" "SourceType" NOT NULL,
    "url" TEXT,
    "publishedYear" INTEGER,
    "citationNote" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateTable PopulationRecord
CREATE TABLE "PopulationRecord" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "referenceYear" INTEGER NOT NULL,
    "population" INTEGER NOT NULL,
    "sourceId" UUID NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING'::"VerificationStatus",
    "notes" TEXT,
    "conflictNote" TEXT,
    "createdById" UUID,
    "verifiedById" UUID,
    "verifiedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PopulationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable HistoricalEvent
CREATE TABLE "HistoricalEvent" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "eventYear" INTEGER,
    "sourceId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HistoricalEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable Landmark
CREATE TABLE "Landmark" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "LandmarkType" NOT NULL,
    "description" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "sourceId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Landmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable HeritageItem
CREATE TABLE "HeritageItem" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "sourceId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HeritageItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable AgricultureItem
CREATE TABLE "AgricultureItem" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "cropName" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "sourceId" UUID,
    CONSTRAINT "AgricultureItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable EconomicActivity
CREATE TABLE "EconomicActivity" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "sourceId" UUID,
    CONSTRAINT "EconomicActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable Facility
CREATE TABLE "Facility" (
    "id" UUID NOT NULL,
    "villageId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "FacilityType" NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Facility_pkey" PRIMARY KEY ("id")
);

-- CreateTable User
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(250) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'VIEWER'::"UserRole",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable AuditLog
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "entityType" VARCHAR(80) NOT NULL,
    "entityId" UUID NOT NULL,
    "action" "AuditAction" NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "requestId" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Governorate_nameAr_key" ON "Governorate"("nameAr");
CREATE UNIQUE INDEX "Governorate_code_key" ON "Governorate"("code");
CREATE UNIQUE INDEX "Village_slug_key" ON "Village"("slug");
CREATE INDEX "Village_governorateId_nameAr_idx" ON "Village"("governorateId", "nameAr");
CREATE INDEX "Village_nameAr_idx" ON "Village"("nameAr");
CREATE UNIQUE INDEX "VillageAlias_villageId_name_kind_key" ON "VillageAlias"("villageId", "name", "kind");
CREATE INDEX "VillageAlias_name_idx" ON "VillageAlias"("name");
CREATE UNIQUE INDEX "Source_referenceCode_key" ON "Source"("referenceCode");
CREATE INDEX "Source_type_isActive_idx" ON "Source"("type", "isActive");
CREATE UNIQUE INDEX "PopulationRecord_villageId_referenceYear_sourceId_key" ON "PopulationRecord"("villageId", "referenceYear", "sourceId");
CREATE INDEX "PopulationRecord_villageId_archivedAt_referenceYear_idx" ON "PopulationRecord"("villageId", "archivedAt", "referenceYear" DESC);
CREATE INDEX "PopulationRecord_sourceId_idx" ON "PopulationRecord"("sourceId");
CREATE INDEX "PopulationRecord_status_archivedAt_idx" ON "PopulationRecord"("status", "archivedAt");
CREATE INDEX "HistoricalEvent_villageId_eventYear_idx" ON "HistoricalEvent"("villageId", "eventYear");
CREATE INDEX "Landmark_villageId_type_idx" ON "Landmark"("villageId", "type");
CREATE INDEX "HeritageItem_villageId_category_idx" ON "HeritageItem"("villageId", "category");
CREATE UNIQUE INDEX "AgricultureItem_villageId_cropName_key" ON "AgricultureItem"("villageId", "cropName");
CREATE INDEX "EconomicActivity_villageId_idx" ON "EconomicActivity"("villageId");
CREATE INDEX "Facility_villageId_type_idx" ON "Facility"("villageId", "type");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "AuditLog_entityType_entityId_createdAt_idx" ON "AuditLog"("entityType", "entityId", "createdAt" DESC);
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt" DESC);
ALTER TABLE "Village" ADD CONSTRAINT "Village_nameOriginSourceId_fkey" FOREIGN KEY ("nameOriginSourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Village" ADD CONSTRAINT "Village_governorateId_fkey" FOREIGN KEY ("governorateId") REFERENCES "Governorate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VillageAlias" ADD CONSTRAINT "VillageAlias_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VillageAlias" ADD CONSTRAINT "VillageAlias_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VillageNeighbor" ADD CONSTRAINT "VillageNeighbor_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VillageNeighbor" ADD CONSTRAINT "VillageNeighbor_neighborId_fkey" FOREIGN KEY ("neighborId") REFERENCES "Village"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Source" ADD CONSTRAINT "Source_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PopulationRecord" ADD CONSTRAINT "PopulationRecord_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PopulationRecord" ADD CONSTRAINT "PopulationRecord_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PopulationRecord" ADD CONSTRAINT "PopulationRecord_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PopulationRecord" ADD CONSTRAINT "PopulationRecord_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "HistoricalEvent" ADD CONSTRAINT "HistoricalEvent_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HistoricalEvent" ADD CONSTRAINT "HistoricalEvent_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Landmark" ADD CONSTRAINT "Landmark_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Landmark" ADD CONSTRAINT "Landmark_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "HeritageItem" ADD CONSTRAINT "HeritageItem_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HeritageItem" ADD CONSTRAINT "HeritageItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AgricultureItem" ADD CONSTRAINT "AgricultureItem_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AgricultureItem" ADD CONSTRAINT "AgricultureItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EconomicActivity" ADD CONSTRAINT "EconomicActivity_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EconomicActivity" ADD CONSTRAINT "EconomicActivity_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Application/DB invariants missing from generic ORM validation:
ALTER TABLE "PopulationRecord" ADD CONSTRAINT "population_nonnegative" CHECK ("population" >= 0);
ALTER TABLE "PopulationRecord" ADD CONSTRAINT "population_reference_year_range" CHECK ("referenceYear" BETWEEN 1500 AND 2100);
ALTER TABLE "Source" ADD CONSTRAINT "source_publication_year_range" CHECK ("publishedYear" IS NULL OR "publishedYear" BETWEEN 1500 AND 2100);
ALTER TABLE "Village" ADD CONSTRAINT "village_lat_range" CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90);
ALTER TABLE "Village" ADD CONSTRAINT "village_lon_range" CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180);
ALTER TABLE "Village" ADD CONSTRAINT "village_land_area_nonnegative" CHECK ("landAreaKm2" IS NULL OR "landAreaKm2" >= 0);
ALTER TABLE "Landmark" ADD CONSTRAINT "landmark_lat_range" CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90);
ALTER TABLE "Landmark" ADD CONSTRAINT "landmark_lon_range" CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180);
ALTER TABLE "VillageNeighbor" ADD CONSTRAINT "neighbor_no_self_reference" CHECK ("villageId" <> "neighborId");
