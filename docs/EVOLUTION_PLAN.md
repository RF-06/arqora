# ArqoRa — Major Product Evolution Plan (Phases 1–8)

## 1. Root-Cause Audit Summary
1. **Colour Imbalance (`globals.css` + UI components)**: Primary buttons, active navigation, active view switchers, active tabs, and active category pills were all switched to `#D45D2A`, causing orange to overpower sage green.
2. **3D Dragging Bug (`src/components/editor/Canvas3D.tsx` L317–365)**:
   - `e.target.setPointerCapture(e.pointerId)` failed silently because `e.target` in R3F is a `THREE.Mesh`, not a DOM element.
   - `onPointerOut` terminated drags whenever pointer velocity outpaced the mesh silhouette, making furniture freeze/stick mid-drag.
   - Calling `updateItem()` on every pointermove triggered full Zustand + spatial validation + React re-renders every frame while `OrbitControls` lagged 1 frame behind state.
3. **First-Time Greeting Bug (`DashboardClient.tsx` L154)**: Hardcodes `"Welcome back, {name}"` regardless of registration/onboarding state because `User` lacks `loginCount` / `onboardingCompletedAt`.
4. **Generic AI Copy Audit**: Found `"Private projects by default · Encrypted passwords"` (`register/page.tsx`), `"Return to your rooms, dimensions, and 3D layouts"` / `"ARQORA Spatial Planning Platform"` (`login/page.tsx`), and uppercase `ARQORA` text strings instead of the custom **`ArqoRa`** vector wordmark.
5. **Basic Customisation**: `buildFurnitureGroup.ts` binds whole furniture sections to 2–3 broad material slots instead of independent component IDs (e.g. wardrobe body vs doors vs door frames vs handles vs base).
6. **Limited Catalogue & Missing Custom Builder / Variations**: Currently 18 items, no user-created parametric furniture builder, no per-wall accent colours, and no saved design variations for visual comparison.

## 2. Non-Destructive Schema Additions (`prisma/schema.prisma`)
- `User`: add `loginCount Int @default(0)`, `onboardingCompletedAt DateTime?`, `savedColorsJson String @default("[]")`
- `Room`: add `accentWallsJson String @default("{}")`, `ceilingColor String @default("#FAF8F2")`
- `PlacedFurniture`: add `customFurnitureId String?`, `customPartsJson String?`
- New table `CustomFurniture`: user-owned reusable parametric furniture blueprints (`id`, `ownerId`, `name`, `categoryId`, `widthCm`, `depthCm`, `heightCm`, `partsJson`, `defaultMaterialsJson`)
- New table `ProjectVariation`: saved room styling & layout snapshots per project (`id`, `projectId`, `name`, `roomSnapshotJson`, `furnitureSnapshotJson`, `createdAt`)

## 3. Library Evaluation (Phase 7 Landing Page)
- **Kept & Leveraged**: `@react-three/fiber` + `@react-three/drei` (live interactive 3D hero room & customizable 3D sofa), `gsap` + `@gsap/react` ScrollTrigger (scroll-driven empty-to-furnished room choreography), `motion/react` (declarative UI state transitions & reduced-motion support), and custom-adapted React Bits (`SplitText` / `SpotlightCard`) architectural motion patterns.
- **Excluded Intentionally**: `Vanta.js` (decorative background blobs unrelated to furniture/architecture) and `Lenis` inside editor/3D canvases (interferes with WebGL orbit scroll zoom).
