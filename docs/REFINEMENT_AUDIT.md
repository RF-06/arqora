# ARQORA — Stage 1 Codebase Audit & Refinement Plan

This document records the comprehensive inspection of the existing ARQORA application prior to executing the brand identity, colour palette, catalogue preview, and 3D model quality refinements.

---

## 1. Brand Identity & Wordmark Audit
- **Current file**: `src/components/brand/ArqoraLogo.tsx`
- **Defects identified**:
  1. The active `emblem` symbol encloses an open-rectangle outline inside a dark rounded square with a small curved arc—making it visually read as a generic chat/messaging bubble rather than a distinctive architectural spatial symbol.
  2. The wordmark is rendered as uppercase plain text (`ARQORA`) using the UI body font instead of preserving the user's custom geometric handwritten lettering (`ArqoRa`).
  3. Missing dedicated vector brand assets (`public/brand/*`, standalone favicon `src/app/icon.svg`, light/dark/monochrome SVG variations).
- **Planned fix**:
  - Faithfully digitise the user's handwritten **`ArqoRa`** wordmark as custom vector paths preserving all 6 exact geometric letterforms (`A`, `r`, `q`, `o`, `R`, `a`) and intentional casing.
  - Present 4 genuinely distinct standalone architectural symbol concepts (zero chat bubbles, zero house icons, zero generic cubes) for approval before rolling out site-wide.

---

## 2. Colour Palette Audit
- **Current file**: `src/app/globals.css`, `src/components/ui/Primitives.tsx`, `src/components/layout/SiteNavbar.tsx`, `src/app/catalogue/page.tsx`, `src/components/dashboard/DashboardClient.tsx`, `src/components/editor/*`
- **Defects identified**:
  1. Current accent (`#EBA477`) is a pale pastel peach that lacks contrast and visual authority on warm cream (`#F5F0E6`).
  2. Primary buttons (`variant="primary"`), active nav pills, active category pills, and active studio view switches all default to dark charcoal (`#333B35`), leaving the interface overly muted and monochromatic.
- **Planned fix**:
  - Introduce a rich, architectural **Burnt Terracotta / Persimmon** tonal scale (`#FDF2EC` → `#F9DFD0` → `#EC9568` → `#D45D2A` primary → `#B8491C` hover/strong → `#933814` deep) harmonized with warm cream (`#F5F0E6`), ivory (`#FAF8F2`), sage (`#9EB195` / `#5F7560`), and charcoal (`#2B322C`).
  - Apply orange meaningfully across primary CTAs, active navigation & selected tabs, active catalogue categories, dashboard highlights, editor selection/tool states, empty-state accents, and interactive indicators.

---

## 3. Exposed Internal Design Annotations Audit
- **Files with exposed dev/design-exercise copy**:
  - `src/components/landing/LandingPageClient.tsx` (lines 318–389): Entire "Modular Identity Exploration" section exposing `"Light Surface (#FAF8F2)"`, `"Dark Studio Surface (#222823)"`, `"Concept 01–04"`, `"Scalability & Icon Legibility Note"`, and `"ARQORA is a coined brand name without a fixed etymology"`.
  - `src/app/settings/page.tsx`: Exposes `"Provider: local"` technical badge directly in user-facing notification preferences.
  - `src/app/login/page.tsx` & `src/app/register/page.tsx`: Clean up overly internal phrasing like `"EMAIL_PROVIDER=local"` in customer copy while keeping functional demo login clean.
- **Planned fix**:
  - Remove the internal brand-exploration section from the customer-facing landing page and replace it with a genuine customer-facing **Architectural Precision / Studio Showcase** section (preserving design documentation solely under `docs/` and source tokens).
  - Clean raw hex codes and internal dev annotations from visible product UI.

---

## 4. Furniture Catalogue Preview Audit
- **Current files**: `src/app/catalogue/page.tsx` (lines 153–181) and `src/components/editor/CatalogueSidebar.tsx` (lines 98–106).
- **Defects identified**:
  - Both the public Furniture Catalogue and the Editor Sidebar render generic coloured `<div>` boxes with a `<Box>` icon instead of recognizable visuals of the actual furniture items.
- **Planned fix**:
  - Build an offscreen **Shared WebGL Studio Thumbnail Renderer** (`src/engine/three/ThumbnailRenderer.ts` / `FurnitureThumbnail.tsx`) using the **exact same Three.js/R3F 3D furniture geometry & PBR textures** (`FurnitureModel3D` geometry builders) rendered through a single shared offscreen `THREE.WebGLRenderer` queue into cached crisp PNG data URLs (avoiding spawning 18 WebGL contexts while guaranteeing 100% visual fidelity between catalogue card, editor library thumbnail, 2D plan, and 3D room scene!).
  - Every card displays a real 3D studio render (consistent 3/4 camera framing, neutral cream studio backdrop, soft ground shadow, accurate silhouette), plus product name, category badge, dimensions, material swatches, configuration indicator, and direct 3D configure action.

---

## 5. Olive Tree Planter (`potted_plant`) Root-Cause Defect Audit
- **Current file**: `src/engine/three/FurnitureModel3D.tsx` (lines 599–639)
- **Root causes found directly in code**:
  1. **Defect A — Radial triangular soil artefacts**:
     - Line 608–611: Soil is a flat `cylinderGeometry args={[0.17, 0.17, 0.02, 20]}` placed at `y = 0.43` (overlapping the solid planter cylinder top at `y = 0.44`!). Two bugs compound here:
       a. **Z-fighting / coplanar clipping** with the solid top cap of the planter cylinder (`y = 0.22 + 0.44/2 = 0.44`, soil top `y = 0.43 + 0.01 = 0.44`) creates alternating radial triangular wedges slicing through the soil!
       b. `CylinderGeometry` top cap uses a single-ring triangle fan with flat uniform color (`#3B3129`), accentuating radial wedge shading.
     - **Fix**: Build the planter as a **hollow-rimmed lathe vessel (`LatheGeometry`)** with a proper thickened ceramic rim and recessed interior cavity, then place an organic slightly mounded **textured soil bed (`SphereGeometry` cap / subdivided displaced disc with procedural granular soil canvas texture & roughness map)** recessed cleanly 3 cm below the rim—zero Z-fighting, zero radial wedges!
  2. **Defect B — Disconnected / floating tree stem & detached branch**:
     - Line 613–615: Main trunk is centered at `y = 0.72` with length `0.65`, rotated `[0.06, 0, 0.08]`, so its bottom terminates around `y = 0.395` barely grazing the clipping zone, while secondary branch at line 617 (`position={[0.06, 0.85, 0.04]}`, `rotation={[-0.22, 0, -0.28]}`, length `0.45`) floats detached to the side of the main trunk!
     - **Fix**: Construct a physically continuous **rooted trunk + fork branches** using smooth tapered `TubeGeometry` / connected `CatmullRomCurve3` bark-textured limbs starting firmly deep inside the soil bed (`y = 0.34`, visibly emerging out of the soil at `y = 0.41` with subtle root flare), splitting cleanly at exact shared branch junction nodes into 3 natural ascending branches, topped with dense, organically clustered multi-tone olive leaf crowns anchored directly onto the branch tips!

---

## 6. Full Audit of Remaining 17 3D Furniture Models (`FurnitureModel3D.tsx`)
Detailed inspection of all remaining models in `src/engine/three/FurnitureModel3D.tsx`:
1. **`sofa_3seat`**: Boxy unrounded cushions; armrests overlap plinth slightly; back cushions float slightly forward of backrest. **Upgrade**: Add chamfered/rounded cushion profiles, clean welt-like cushion spacing, solid recessed legs touching plinth cleanly, fuller angled pillows seated directly on seat cushions.
2. **`sofa_l_sectional`**: Missing individual seat/back cushion divisions & missing legs under plinth (plinth hovers at `y = 0.07` with bottom at `y = 0.04` — floating 4 cm off the floor!). **Fix**: Ground proper timber feet to `y = 0`, add tailored seat & back cushions along both wings and proper chaise backrest return.
3. **`armchair_lounge`**: Front vertical armrest supports sit offset from the 4 cylinder legs (`z = d/2 - 0.1` vs `d/2 - 0.08`) and back cushion floats slightly above seat cushion (`y = 0.58` vs seat top `0.435`). **Fix**: Build unified continuous angled timber A-frame side structures grounded cleanly to `y = 0`, continuous under-seat rail, and seated lumbar/back cushions resting flush on the frame.
4. **`bed_queen`**: Headboard panel at `y = h/2 + 0.06` has a bottom edge at `0.12` (sinking inside frame nicely) while pillows hover slightly at `0.14 + 0.24 + 0.24 + 0.03 = 0.65` above mattress top (`0.58` -> 7 cm gap! Floating pillows!). **Fix**: Seat mattress cleanly on slatted recessed frame, rest pillows directly on mattress surface (`y = mattTop + pillowH/2`), add rounded pillow bolster contour & draped duvet edge overhanging sides cleanly.
5. **`coffee_table`**: Pedestals (`pedH`) meet slab top cleanly; add subtle under-top shadow reveal rail & fluted pedestal detail for refined architectural presence.
6. **`side_table_round`**: Solid & grounded; add thin beveled lip on stone top and smooth tapered brass neck collar.
7. **`dining_table`**: Legs are vertical cylinders while description says splayed legs; add subtle splay, mitered solid tabletop bevel, and recessed apron frame meeting every leg cleanly.
8. **`desk_studio`**: Drawer box is one solid slab instead of two distinct drawer fronts with seam reveal; add crisp dual drawer fronts, recessed shadow gap, and welded sled/crossbar steel leg frames grounded at `y = 0`.
9. **`chair_dining`**: Backrest is a flat box instead of a curved steam-bent arc; add a genuine curved `CylinderGeometry` arc backrest seamlessly joining the two rear uprights + contoured seat pad.
10. **`wardrobe_double`**: Carcass bottom sits at `y = 0.06` resting on plinth (`0..0.07`); add authentic recessed Shaker frame panels on both doors so it reads immediately as a wardrobe rather than a plain tall slab!
11. **`credenza_media`**: Well grounded; add thin top & bottom frame reveal so fluted vertical battens sit framed inside the cabinet doors cleanly.
12. **`nightstand`**: Solid block with pull—missing the open book cubby described in the catalogue! **Fix**: Build true open lower shelf cubby + framed top drawer with seam reveal and pull.
13. **`bookshelf_open`**: Books at `y = h * 0.52 + 0.11` (`1.108`) did NOT match exact shelf #3 height (`0.12 + 0.5 * 1.74 = 0.99` -> books floated 1.5 cm above shelf!). **Fix**: Anchor books & ceramic decor vessels mathematically directly onto exact shelf top surfaces (`shelfY + shelfThickness/2 + objHeight/2`).
14. **`dresser_6drawer`**: Add visible recessed drawer-front frames and horizontal/vertical reveal gaps between all 6 drawers so each drawer reads crisply in studio lighting.
15. **`floor_lamp`**: Stem length `h * 0.84` centered at `h * 0.45` reaches `y = 0.03..1.43`, stopping just below the bulb (`h - 0.18 = 1.46`) — tiny 3 cm gap between stem top and bulb/spider frame! **Fix**: Connect stem cleanly into a brass bulb socket and 3-spoke shade harp frame supporting the drum shade.
16. **`area_rug`**: Border mesh (`y = 0.008`, top `0.016`) and inner rug (`y = 0.01`, top `0.0185`) are well-layered; add subtle edge fringe/binding trim and higher-resolution weave texture.
17. **`wall_art`**: Coplanar layering is fine; add recessed rabbet depth so the mat sits slightly recessed inside the solid timber gallery frame with real inner shadow!
