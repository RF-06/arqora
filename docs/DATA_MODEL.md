# ARQORA — Data Model Documentation

## 1. Entity Relationship Overview

ARQORA separates **catalogue reference data** from **user project instances** to avoid duplicating catalogue metadata while persisting every placed furniture item's exact coordinates, dimensions, and chosen material/colour configuration.

### Core Entities (`prisma/schema.prisma`)

1. **`User` & `UserProfile`**:
   - Core identity (`id`, `email`, `passwordHash`, `emailVerifiedAt`, `role`, `createdAt`, `updatedAt`).
   - Preferences & profile (`displayName`, `avatarUrl`, `unitPreference`, `themePreference`, `clearanceGuidelinesEnabled`).
   - `EmailPreferences` (`marketingEmails`, `projectShareEmails`, `projectActivityEmails`, `securityAlerts`).
2. **`Session` & `AuthToken`**:
   - `Session`: SHA-256 hashed session token, user agent, expiration, revocation.
   - `AuthToken`: Expiring single-use tokens for `EMAIL_VERIFICATION` and `PASSWORD_RESET`.
3. **`Project`**:
   - `id`, `ownerId`, `name`, `description`, `roomType`, `status` (`ACTIVE`, `ARCHIVED`), `version` (optimistic concurrency control), `unit` (`cm`, `m`, `ft`), `thumbnailDataUrl`, `editorPrefsJson`, `createdAt`, `updatedAt`.
4. **`Room` & Architectural Elements**:
   - `Room`: `projectId` (1:1), `shape` (`RECTANGLE` | `L_SHAPE`), `widthCm`, `depthCm`, `ceilingHeightCm`, `wallThicknessCm`, `cutoutWidthCm`, `cutoutDepthCm`, `cutoutCorner`, `floorMaterial`, `wallColor`, `trimColor`, `boundaryJson`.
   - `Opening` (Doors & Windows): `roomId`, `kind` (`DOOR` | `WINDOW`), `wall` (`NORTH` | `SOUTH` | `EAST` | `WEST` | `INNER_H` | `INNER_V`), `offsetCm`, `widthCm`, `heightCm`, `sillHeightCm`, `swingDirection` (`INWARD_LEFT` | `INWARD_RIGHT` | `OUTWARD_LEFT` | `OUTWARD_RIGHT` | `SLIDING`), `label`.
5. **`FurnitureCategory` & `FurnitureCatalogItem`**:
   - Normalized catalogue reference tables seeded from `src/data/furnitureCatalog.ts`.
   - Stores dimensions (`defaultWidthCm`, `defaultDepthCm`, `defaultHeightCm`, `minWidthCm`, `maxWidthCm`, `resizable`), `layer` (`FLOOR_RUG`, `SOLID`, `WALL_MOUNTED`, `DECOR`), `assetType` (`PROCEDURAL_ARCHITECTURAL` | `GLB`), `assetUrl`, `attribution`, `license`, and `customizationSchemaJson` (supported material/colour slots).
6. **`PlacedFurniture`**:
   - Foreign keys to `Project` and `FurnitureCatalogItem` (with `catalogItemId` preserved and `fallbackName` stored so projects survive catalogue deletions cleanly).
   - Spatial transform: `xCm`, `yCm`, `elevationCm`, `rotationDeg`, `widthCm`, `depthCm`, `heightCm`, `locked`.
   - Project-specific appearance: `materialsJson` (selected upholstery colour, wood finish, metal finish, fabric texture, etc.).
7. **`ProjectShare` & `ProjectInvitation`**:
   - `ProjectShare`: Cryptographically random 32-byte URL-safe `token`, `permission` (`VIEW`), `expiresAt`, `revokedAt`, `label`.
   - `ProjectInvitation`: Email-based invite linked to a `ProjectShare`, tracking `recipientEmail`, `status` (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`), `sentAt`.
8. **`Notification`, `EmailLog` & `ContactSubmission`**:
   - In-app notifications for project sharing and account security.
   - `EmailLog`: Server-side audit log of every email attempt (`provider`, `status`, `template`, `recipientEmail`, `subject`, `htmlBody`, `textBody`, `providerMessageId`, `errorMessage`, `createdAt`).
   - `ContactSubmission`: Validated, rate-limited support form entries.

## 2. Deletion Policy & Referential Integrity
- Deleting a `User` cascades to `Session`, `AuthToken`, `EmailPreferences`, `Notification`, and all owned `Project` records (which cascade to `Room`, `Opening`, `PlacedFurniture`, `ProjectShare`, and `ProjectInvitation`). No orphaned private projects or active share links remain after account deletion.
- Deleting a `FurnitureCatalogItem` sets `PlacedFurniture.catalogItemId` to `null` (`onDelete: SetNull`) while preserving `fallbackName`, `modelKey`, and dimensions so existing user projects never crash.
