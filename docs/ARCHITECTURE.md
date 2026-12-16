# ARQORA — System Architecture

## 1. High-Level Layers

```
+-----------------------------------------------------------------------+
|                       Next.js 15 App Router                           |
|  Public (/, /contact, /share/[token])  |  Auth (/login, /register...) |
|  Protected App (/dashboard, /projects/new, /editor/[id], /catalogue,  |
|                 /settings)                                            |
+-----------------------------------------------------------------------+
        |                                         |
        v                                         v
+-------------------------------+   +-----------------------------------+
|   Client Spatial Studio       |   |    Next.js Route Handlers (/api)  |
| - Zustand Project Store       |   | - Auth (/api/auth/*)              |
|   (Single Source of Truth)    |   | - Projects (/api/projects/*)      |
| - 2D SVG Floor Plan Engine    |   | - Catalogue (/api/furniture/*)    |
| - 3D R3F/Three.js Room Engine |   | - Sharing (/api/shares/*)         |
| - Geometry Validation Engine  |   | - Account & Prefs (/api/account)  |
| - Export (SVG/PNG/PDF/JSON)   |   | - Contact (/api/contact)          |
+-------------------------------+   +-----------------------------------+
                                                  |
                        +-------------------------+-------------------------+
                        v                                                   v
        +-------------------------------+                   +-------------------------------+
        |     Domain Services Layer     |                   |     Prisma ORM + Database     |
        | - Auth & Session Service      |------------------>| SQLite (local) / Postgres     |
        | - Rate Limiter                |                   | Users, Sessions, Projects,    |
        | - Email Service (Resend/SMTP) |                   | Rooms, PlacedFurniture,       |
        | - Authorization / ACL Guards  |                   | Shares, Invitations, Logs     |
        +-------------------------------+                   +-------------------------------+
```

## 2. Canonical Coordinate System (2D <-> 3D Synchronization)
Every room, architectural opening, and furniture item uses a **single canonical metric coordinate system in centimeters (`cm`)**:

- **Origin `(0, 0)`**: Top-left interior corner of the room's bounding box.
- **2D X-axis**: Left -> Right (`0` to `room.widthCm`). Maps directly to 3D **X-axis** (`x_3d = (x_cm - widthCm / 2) / 100` in meters).
- **2D Y-axis**: Top (North wall) -> Bottom (South wall) (`0` to `room.depthCm`). Maps directly to 3D **Z-axis** (`z_3d = (y_cm - depthCm / 2) / 100` in meters).
- **Elevation (`elevationCm`)**: Floor `0` upwards (`0` to `room.ceilingHeightCm`). Maps directly to 3D **Y-axis** (`y_3d = elevationCm / 100` in meters).
- **Rotation (`rotationDeg`)**: Clockwise degrees in 2D plan view (`0` = facing South/+Y). Maps to 3D Y-axis rotation (`rotY_rad = -rotationDeg * Math.PI / 180`).

Because both the 2D canvas and the 3D scene read from and mutate the exact same `RoomState` + `PlacedFurnitureItem[]` inside `useEditorStore`, every placement, drag, resize, rotation, material change, or undo/redo step synchronizes instantaneously across views.

## 3. Repository Structure

- `prisma/` — Relational schema (`schema.prisma`), migrations, and development seed (`seed.ts`).
- `src/app/` — Next.js App Router pages and `/api/*` server endpoints.
- `src/components/brand/` — Modular ARQORA brand identity system (4 logo explorations + active mark).
- `src/components/ui/` — Reusable design-system primitives (Button, Input, Dialog, Drawer, Tabs, Toast, Swatch, etc.).
- `src/components/landing/` — GSAP scroll-choreographed public landing experience.
- `src/components/editor/` — Dedicated spatial workspace shell, 2D canvas, 3D R3F canvas, inspector, validation panel, export dialog, share dialog.
- `src/components/furniture/` — Catalogue grid, filters, and interactive 2D/3D furniture inspector modal/page.
- `src/engine/geometry/` — Pure computational geometry: unit conversions, OBB/SAT collision, room polygon containment, door swing intersection, clearance validation.
- `src/engine/three/` — Procedural PBR canvas textures, multi-part architectural 3D furniture builders, GLB loader wrapper, lighting rig.
- `src/data/` — Rich furniture catalogue definitions (categories, dimensions, material slots, finishes, licensing metadata).
- `src/lib/` — Prisma client, auth/crypto utilities, rate limiting, Zod schemas, export generators.
- `src/services/email/` — Transactional email templates (HTML + plain text) and multi-provider dispatcher.
- `src/store/` — Zustand editor store with undo/redo and autosave state machine.
- `tests/` — Vitest unit and integration test suites.
