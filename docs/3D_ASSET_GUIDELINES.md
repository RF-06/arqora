# ARQORA — 3D Asset & Material Guidelines

## 1. Asset Philosophy
ARQORA never presents primitive cubes as finished furniture. Every piece in the catalogue must render with recognizable architectural proportions, authentic structural components (legs, frames, cushions, aprons, hardware, lamp shades), and real-time PBR material response.

## 2. Dual-Mode 3D Asset Pipeline

### Mode A: Architectural Multi-Part Procedural Models (`PROCEDURAL_ARCHITECTURAL`)
- **License**: Original ARQORA geometry (CC0 / Project MIT).
- **Design Standard**: Built from composed Three.js geometries (rounded/beveled cushions, tapered timber/steel legs, slat headboards, mitered table aprons, glass tabletops, brass pulls, pleated lampshades, textured rugs, botanical foliage).
- **Scale & Pivot Convention**:
  - Units: `1.0` scene unit = `1 meter` (`100 cm`).
  - Origin `(0, 0, 0)`: Center of the object's horizontal footprint (`X`, `Z`), resting flush on the floor plane (`Y = 0`).
  - Forward direction: `+Z` (matching 2D `rotationDeg = 0` facing South).
- **Dynamic Material Slots**: Each model explicitly declares which slots it supports (`upholstery`, `wood`, `metal`, `surface`, `fabric`, `accent`). Only supported controls are exposed in the UI inspector.

### Mode B: External GLB/GLTF Assets (`GLB`)
- Supported via `GlbFurnitureModel` using `@react-three/drei`'s `useGLTF` with:
  - Automatic bounding-box normalization to match catalog `widthCm / depthCm / heightCm`.
  - Floor-plane grounding (`y = 0`).
  - Named material-slot recoloring (`mat_upholstery`, `mat_wood`, `mat_metal`).
  - React Error Boundary + clearly labeled `AssetFallbackPlaceholder` if a model URL fails to load or is corrupt.
- **Licensing Requirement**: External models must carry verified `license` (e.g., CC0, CC-BY-4.0), `author`, and `sourceUrl` metadata before inclusion.

## 3. Procedural PBR Surface Textures
To keep bundle size lean and load times instantaneous while maintaining high tactile realism, ARQORA generates cached offscreen `<canvas>` diffuse/roughness maps for:
- **Woods**: Natural Oak, Smoked Walnut, Ash, Bleached Birch, Ebonized Oak (directional wood-grain fibers).
- **Textiles**: Woven Bouclé, Belgian Linen, Matte Velvet, Ribbed Wool Rug (fine warp/weft bump & color variation).
- **Stone & Mineral**: Honed Travertine, Carrara Marble, Warm Terrazzo.
- **Metals**: Brushed Brass, Matte Black Steel, Brushed Chrome, Patinated Bronze.

## 4. Performance & GPU Resource Hygiene
- All procedural textures are memoized in a shared cache keyed by material type + colour hex.
- Shadows use balanced `2048x2048` directional shadow maps plus soft `ContactShadows`.
- WebGL context loss (`webglcontextlost`) is intercepted with an automatic recovery notice and graceful fallback to 2D planning mode.
