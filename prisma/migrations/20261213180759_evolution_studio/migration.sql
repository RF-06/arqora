-- AlterTable
ALTER TABLE "PlacedFurniture" ADD COLUMN "customFurnitureId" TEXT;
ALTER TABLE "PlacedFurniture" ADD COLUMN "customPartsJson" TEXT;

-- CreateTable
CREATE TABLE "ProjectVariation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "roomSnapshotJson" TEXT NOT NULL,
    "furnitureSnapshotJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectVariation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomFurniture" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL DEFAULT 'storage',
    "description" TEXT NOT NULL DEFAULT '',
    "widthCm" REAL NOT NULL DEFAULT 120,
    "depthCm" REAL NOT NULL DEFAULT 55,
    "heightCm" REAL NOT NULL DEFAULT 180,
    "layer" TEXT NOT NULL DEFAULT 'SOLID',
    "partsJson" TEXT NOT NULL,
    "defaultMaterialsJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CustomFurniture_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_FurnitureCatalogItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "modelKey" TEXT NOT NULL,
    "assetType" TEXT NOT NULL DEFAULT 'PROCEDURAL_ARCHITECTURAL',
    "assetUrl" TEXT,
    "license" TEXT NOT NULL DEFAULT 'CC0 / ArqoRa Architectural Original',
    "attribution" TEXT NOT NULL DEFAULT 'ArqoRa Spatial Library',
    "layer" TEXT NOT NULL DEFAULT 'SOLID',
    "defaultWidthCm" REAL NOT NULL,
    "defaultDepthCm" REAL NOT NULL,
    "defaultHeightCm" REAL NOT NULL,
    "minWidthCm" REAL NOT NULL,
    "maxWidthCm" REAL NOT NULL,
    "minDepthCm" REAL NOT NULL,
    "maxDepthCm" REAL NOT NULL,
    "resizable" BOOLEAN NOT NULL DEFAULT false,
    "frontClearanceCm" REAL NOT NULL DEFAULT 0,
    "clearanceNote" TEXT NOT NULL DEFAULT '',
    "defaultMaterialsJson" TEXT NOT NULL,
    "customizationSchemaJson" TEXT NOT NULL,
    "tagsJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FurnitureCatalogItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FurnitureCategory" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_FurnitureCatalogItem" ("assetType", "assetUrl", "attribution", "categoryId", "clearanceNote", "createdAt", "customizationSchemaJson", "defaultDepthCm", "defaultHeightCm", "defaultMaterialsJson", "defaultWidthCm", "description", "frontClearanceCm", "id", "layer", "license", "maxDepthCm", "maxWidthCm", "minDepthCm", "minWidthCm", "modelKey", "name", "resizable", "slug", "tagsJson") SELECT "assetType", "assetUrl", "attribution", "categoryId", "clearanceNote", "createdAt", "customizationSchemaJson", "defaultDepthCm", "defaultHeightCm", "defaultMaterialsJson", "defaultWidthCm", "description", "frontClearanceCm", "id", "layer", "license", "maxDepthCm", "maxWidthCm", "minDepthCm", "minWidthCm", "modelKey", "name", "resizable", "slug", "tagsJson" FROM "FurnitureCatalogItem";
DROP TABLE "FurnitureCatalogItem";
ALTER TABLE "new_FurnitureCatalogItem" RENAME TO "FurnitureCatalogItem";
CREATE UNIQUE INDEX "FurnitureCatalogItem_slug_key" ON "FurnitureCatalogItem"("slug");
CREATE INDEX "FurnitureCatalogItem_categoryId_idx" ON "FurnitureCatalogItem"("categoryId");
CREATE TABLE "new_Room" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "shape" TEXT NOT NULL DEFAULT 'RECTANGLE',
    "widthCm" REAL NOT NULL DEFAULT 520,
    "depthCm" REAL NOT NULL DEFAULT 420,
    "ceilingHeightCm" REAL NOT NULL DEFAULT 280,
    "wallThicknessCm" REAL NOT NULL DEFAULT 16,
    "cutoutWidthCm" REAL NOT NULL DEFAULT 0,
    "cutoutDepthCm" REAL NOT NULL DEFAULT 0,
    "cutoutCorner" TEXT NOT NULL DEFAULT 'TOP_RIGHT',
    "floorMaterial" TEXT NOT NULL DEFAULT 'natural_oak',
    "floorColor" TEXT NOT NULL DEFAULT '#C7A782',
    "wallColor" TEXT NOT NULL DEFAULT '#F4EFE6',
    "trimColor" TEXT NOT NULL DEFAULT '#EAE3D7',
    "ceilingColor" TEXT NOT NULL DEFAULT '#FAF8F2',
    "accentWallsJson" TEXT NOT NULL DEFAULT '{}',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Room_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Room" ("ceilingHeightCm", "cutoutCorner", "cutoutDepthCm", "cutoutWidthCm", "depthCm", "floorColor", "floorMaterial", "id", "projectId", "shape", "trimColor", "updatedAt", "wallColor", "wallThicknessCm", "widthCm") SELECT "ceilingHeightCm", "cutoutCorner", "cutoutDepthCm", "cutoutWidthCm", "depthCm", "floorColor", "floorMaterial", "id", "projectId", "shape", "trimColor", "updatedAt", "wallColor", "wallThicknessCm", "widthCm" FROM "Room";
DROP TABLE "Room";
ALTER TABLE "new_Room" RENAME TO "Room";
CREATE UNIQUE INDEX "Room_projectId_key" ON "Room"("projectId");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "emailVerifiedAt" DATETIME,
    "loginCount" INTEGER NOT NULL DEFAULT 0,
    "onboardingCompletedAt" DATETIME,
    "savedColorsJson" TEXT NOT NULL DEFAULT '[]',
    "unitPreference" TEXT NOT NULL DEFAULT 'cm',
    "themePreference" TEXT NOT NULL DEFAULT 'light',
    "clearanceGuidelinesEnabled" BOOLEAN NOT NULL DEFAULT true,
    "minWalkwayCm" INTEGER NOT NULL DEFAULT 75,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("avatarUrl", "clearanceGuidelinesEnabled", "createdAt", "displayName", "email", "emailVerifiedAt", "id", "minWalkwayCm", "passwordHash", "themePreference", "unitPreference", "updatedAt") SELECT "avatarUrl", "clearanceGuidelinesEnabled", "createdAt", "displayName", "email", "emailVerifiedAt", "id", "minWalkwayCm", "passwordHash", "themePreference", "unitPreference", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "ProjectVariation_projectId_createdAt_idx" ON "ProjectVariation"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "CustomFurniture_ownerId_updatedAt_idx" ON "CustomFurniture"("ownerId", "updatedAt");
