# ARQORA — Testing & Quality Assurance Strategy

## 1. Automated Unit Tests (`tests/unit/`)
Run with `npm test` (Vitest):
- `geometry.test.ts`:
  - Metric/Imperial unit conversion (`cm`, `m`, `ft`, `in`) and round-trip precision.
  - 2D-to-3D coordinate transformation symmetry.
  - Rotated Oriented Bounding Box (OBB) corner computation.
  - Separating Axis Theorem (SAT) collision detection across rotated, flush, overlapping, and separated furniture pairs.
  - Rectangular and L-shaped room polygon containment (including flush-on-wall tolerance and rotated boundary protrusion).
  - Door swing arc intersection detection and window sill obstruction detection.
  - Clearance checks (wardrobe/drawer front access zones and narrow walkway detection) with explicit guideline classification.
- `permissions.test.ts`:
  - Project ownership checks, share token validation (active, expired, revoked), and view-only enforcement.
- `serialization.test.ts`:
  - Project state serialization/deserialization round-trip fidelity and schema validation edge cases (negative/zero/NaN dimensions).

## 2. Automated Integration Tests (`tests/integration/`)
Run with `npm test` against isolated SQLite test database / service layer:
- `auth-and-projects.test.ts`:
  - Scrypt password hashing & timing-safe verification.
  - User registration, email verification token lifecycle, password reset token consumption & reuse prevention.
  - Project creation, saving, optimistic concurrency conflict (`409`), restoration, duplication, and cascading deletion.
  - Project sharing & email invitation creation, token verification, revocation, and `EmailLog` recording.

## 3. Build, Typecheck & Visual Browser Verification
- `npm run typecheck` (`tsc --noEmit`) — zero TypeScript errors.
- `npm run build` (`prisma generate && next build`) — clean production bundle.
- Live browser E2E & visual QA across desktop and mobile viewports covering:
  - Landing page rendering & navigation
  - Registration, verification, login, dashboard
  - Room creation wizard -> 2D editor -> furniture placement -> customization -> 3D room sync -> spatial validation -> save & browser reload restore -> share link & export.
