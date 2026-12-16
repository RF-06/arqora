# ARQORA — Product Requirements Document

## 1. Product Identity & Vision
**ARQORA** is an interactive full-stack spatial planning, furniture configuration, and 3D room design platform. The name is a coined brand name without an official etymology.

### Core Principles
1. **Spatial Accuracy**: Room dimensions, walls, openings, and furniture footprints operate on a unified metric coordinate system (canonical internal unit: centimeters `cm`, displayable in `cm`, `m`, and `ft/in`).
2. **Creative Freedom**: Furniture supports rich, realistic materials, finishes, fabrics, woods, metals, and independent colour palettes unrelated to the application's UI brand colours.
3. **Visual Excellence**: Organic modernism meets contemporary architectural software—warm cream (`#F5F0E6`), soft ivory (`#FAF8F2`), sage (`#A3B39A`), deep sage (`#687D68`), pastel terracotta (`#EBA477`), and charcoal (`#333B35`), plus a dark studio theme.
4. **Simplicity**: Powerful architectural controls remain clear and approachable for non-professionals.
5. **Reliability**: Real relational database persistence, optimistic concurrency control (`version`), autosave with retry, and clear error states.

## 2. Core User Flows & Acceptance Criteria

| Domain | Requirement | Acceptance Criteria |
|---|---|---|
| **Public Experience** | Branded landing page, contact/support form, interactive previews | Scroll-choreographed sections, live 2D/3D capability showcase, brand exploration, functional rate-limited contact form |
| **Authentication** | Registration, Login, Logout, Email Verification, Password Reset, Session Management | Scrypt salted password hashing, HTTP-only DB sessions, expiring single-use tokens, protected route gating |
| **Dashboard & Projects** | Create, Rename, Duplicate, Archive, Delete, Search, Sort, Filter | Empty states, thumbnails/previews, room spec wizard with rectangular & L-shaped rooms, dimension validation |
| **2D Floor Plan Engine** | Accurate walls, openings, grid, snapping, placement, drag/rotate/resize, undo/redo | Canonical coordinate mapping, keyboard nudging, alignment guides, numerical inspectors, door swing arcs |
| **Furniture Catalogue & Preview** | Searchable multi-category catalogue, dedicated 2D/3D inspector | Real multi-part 3D models + GLB loader pipeline, per-item supported material/colour slots, obvious 2D/3D toggle |
| **3D Room Visualization** | Synchronized WebGL2 room & furniture scene | Floor, walls, openings, dynamic materials, shadows, preset cameras, 3D selection & movement synced to single store |
| **Spatial Validation** | Automated geometric fit & clearance checks | SAT rotated OBB collision, room containment, door swing & window conflict checks, clearly labeled usability guidelines |
| **Persistence & Export** | Autosave, manual save, conflict detection, SVG/PNG/PDF/JSON exports | Restores accurately after reload/logout; genuine blueprint SVG, 3D snapshot PNG, PDF architectural summary |
| **Sharing & Access Control** | Private-by-default projects, expiring links, email invitations, revocation | Unguessable crypto tokens, server-side authorization checks, view-only shared viewer |
| **Email & Notifications** | Server-side transactional emails & user preferences | Resend / SMTP / Local Outbox adapters, HTML+text templates, rate limits, `EmailLog` audit trail |
