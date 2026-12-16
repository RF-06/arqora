# ARQORA — Edge-Case Register

This living register documents edge cases across geometry, 3D assets, persistence, email, and UI, along with how ARQORA mitigates each case.

## 1. Room & Geometry Edge Cases
| Case | Mitigation |
|---|---|
| Zero, negative, or NaN dimensions | Clamped and rejected by Zod schemas (`width/depth`: 120–2500 cm, `ceiling`: 180–800 cm) and geometry guards. |
| Extremely small or very large rooms | Dynamic viewport auto-fit and adaptive grid spacing (5cm–50cm) prevent illegible zoom or SVG overflow. |
| Non-integer / floating-point drift | Internal calculations use `EPSILON = 0.05 cm` tolerance and round displayed/saved values cleanly to `0.1 cm`. |
| Furniture larger than room | Explicitly permitted on canvas so user can inspect the problem, immediately flagged by spatial validation as `OUT_OF_BOUNDS` with exact overrun measurement. |
| Rotated furniture crossing boundaries | Oriented Bounding Box (OBB) computes all 4 rotated corners and checks exact polygon containment (including L-shape cutouts). |
| Overlapping objects & rugs | Separating Axis Theorem (SAT) detects true rotated OBB overlap while respecting `layer` rules (`FLOOR_RUG` can sit beneath `SOLID` furniture; two `SOLID` objects trigger `OVERLAP`). |
| Furniture flush on wall boundary | Tolerance `EPSILON = 0.1 cm` ensures furniture aligned flush (`x = 0`) does NOT trigger false out-of-bounds warnings. |
| Door swing conflicts | Door swing sector polygon/arc tested against furniture OBBs; flags `DOOR_SWING_BLOCKED` with corrective suggestion. |
| Window obstruction | Tall furniture (`elevation + height > window.sillHeightCm`) positioned within window clearance strip flags `WINDOW_OBSTRUCTED`. |
| L-shaped irregular rooms | Point-in-polygon + segment intersection checks evaluate all 6 exterior walls of an L-shape room, not just its bounding box. |

## 2. Furniture & 3D Asset Edge Cases
| Case | Mitigation |
|---|---|
| Missing or corrupt GLB model | React Error Boundary around `GlbFurnitureModel` renders a clearly marked development fallback bounding wireframe with warning badge instead of crashing the scene. |
| Deleted catalogue item referenced in saved project | `PlacedFurniture.catalogItemId` is nullable (`onDelete: SetNull`) with `modelKey` and `fallbackName` preserved. |
| Non-resizable items | Resize handles and width/depth inputs are disabled when `resizable === false`, with clear tooltip explaining fixed manufacturer dimensions. |
| Unsupported material/colour slots | Inspector dynamically renders ONLY the customization controls supported by that furniture item's schema. |
| WebGL unavailable or context lost | WebGL capability check + `webglcontextlost` listener gracefully displays a recovery banner and allows switching seamlessly back to 2D planning mode. |

## 3. Persistence & Concurrency Edge Cases
| Case | Mitigation |
|---|---|
| Network disconnect during autosave | Autosave transitions to `error` state with dirty flag preserved, exponential retry button, and local recovery snapshot warning (`beforeunload` prompt). |
| Stale project version / concurrent tab edit | Optimistic locking via `Project.version`: server returns HTTP `409 Conflict` with latest timestamp rather than silently overwriting newer data. |
| Expired auth session during editing | API returns `401`; editor preserves unsaved state in memory, alerts the user, and prompts re-authentication without wiping the canvas. |

## 4. Email & Sharing Edge Cases
| Case | Mitigation |
|---|---|
| Invalid recipient email or CRLF injection | Strict Zod validation + control-character sanitization. |
| Rate-limit / invitation spam | Per-IP and per-user sliding-window limiter + duplicate active invite check for same project/email. |
| Expired or revoked share link | Server checks `revokedAt` and `expiresAt` on every request; renders clear "Link expired or revoked" screen without leaking project details. |
| Provider outage / missing API key | Caught gracefully; logged to `EmailLog` with `FAILED` or `LOGGED_LOCAL` status, returning honest feedback to the UI. |
| User opted out of optional emails | `EmailPreferences` checked server-side before dispatching optional notifications; mandatory security emails remain enabled. |

## 5. UI & Accessibility Edge Cases
| Case | Mitigation |
|---|---|
| Empty projects / empty search results | Dedicated, helpful empty states with direct creation/reset actions. |
| Reduced motion preference | Respects `prefers-reduced-motion` across CSS, GSAP, and Motion transitions. |
| Keyboard-only editor operation | Full arrow-key nudging, `Shift` fine nudge, `R` rotate, `Delete` remove, `Ctrl+Z/Y` undo/redo, `Ctrl+D` duplicate, Escape deselect, visible focus rings. |
| Small / mobile screens | Dedicated tabbed mobile studio layout (Canvas / Catalogue / Inspector) with touch-friendly controls instead of cramped desktop sidebars. |
