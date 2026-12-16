# ARQORA — Technology Stack & Research Evaluation

This document records the research and selection decisions made in Phase 0 for ARQORA.

## 1. Core Application Framework
- **Selected**: **Next.js 15 (App Router) + React 19 + TypeScript 5 + Tailwind CSS v4**
- **Rationale**: Unified full-stack React framework supporting Server Components, secure server-side Route Handlers, middleware route protection, automatic font optimization (`next/font`), and seamless production deployment.

## 2. 3D Rendering & Spatial Visualization
- **Evaluated**: Raw Three.js, Three.js + React Three Fiber (`@react-three/fiber` v9) + `@react-three/drei` v10, Babylon.js, Vanta.js.
- **Selected**: **Three.js + `@react-three/fiber` v9 + `@react-three/drei` v10**.
- **Rationale**:
  - R3F v9 and Drei v10 natively support React 19 and WebGL2 `MeshStandardMaterial` / `MeshPhysicalMaterial` PBR shading.
  - Declarative React scene graph allows direct 1:1 synchronization with ARQORA's Zustand spatial store (single source of truth between 2D and 3D).
  - **Vanta.js rejected**: Vanta is purely a decorative WebGL background effect and adds unnecessary Three.js version conflict risk without contributing to architectural room visualization.

## 3. Animation & Interaction
- **Evaluated**: GSAP (`gsap` + `@gsap/react`), Motion (`motion/react`), Lenis, React Bits.
- **Selected**: **GSAP (ScrollTrigger) for Landing Page storytelling** + **Motion (`motion/react`) for App UI transitions**.
- **Rationale**:
  - GSAP + `@gsap/react` (`useGSAP`) excels at landing-page scroll-triggered choreography with automatic React cleanup.
  - Motion provides declarative transitions for modals, drawers, tabs, and toasts while respecting `prefers-reduced-motion`.
  - **Lenis excluded from workspace**: Smooth-scroll interception interferes with 2D canvas wheel zoom, 3D OrbitControls dolly zoom, and trackpad gestures. Native browser scrolling is preserved everywhere in the editor.

## 4. State Management & Undo/Redo
- **Selected**: **Zustand v5** with a custom immutable history stack for the spatial editor.
- **Rationale**: Fine-grained selector subscriptions prevent React Three Fiber and SVG 2D canvas re-render storms during 60fps dragging and rotation.

## 5. Database & Backend Architecture
- **Evaluated**: Supabase (Managed PostgreSQL + Auth + Storage), Prisma ORM (SQLite local / PostgreSQL production), Drizzle ORM.
- **Selected**: **Prisma ORM v6** (SQLite for zero-config local persistence; PostgreSQL/Supabase-ready relational schema for production).
- **Rationale**:
  - The prompt requires real database persistence, migrations, and verifiable end-to-end execution without inventing external cloud credentials.
  - Prisma's standard relational schema (no SQLite-incompatible extensions) allows running locally with `DATABASE_URL="file:./dev.db"` and deploying directly to **Supabase PostgreSQL** or **Neon** by switching the datasource provider and `DATABASE_URL`.
  - **Authentication**: Native Node.js `crypto.scrypt` password hashing (per-user 16-byte salt, timing-safe verification) + database-backed hashed HTTP-only session tokens. Eliminates third-party credential blockers while meeting strict cryptographic standards.

## 6. Transactional Email Provider
- **Evaluated**: Resend, Postmark, Brevo, Nodemailer SMTP.
- **Selected**: **Provider-agnostic Email Service with Resend primary adapter + SMTP fallback + Local Development Outbox**.
- **Rationale**:
  - **Resend** offers the cleanest modern TypeScript SDK, predictable deliverability, and generous developer tier.
  - When `RESEND_API_KEY` is absent in local development, ARQORA runs in explicit `EMAIL_PROVIDER="local"` mode: it performs full server-side validation, rate limiting, preference checks, renders branded HTML + plain-text emails, and persists audit records (`status: "LOGGED_LOCAL"`) in the `EmailLog` table—never falsely claiming external delivery.

## 7. Export, Validation & Testing
- **Schema Validation**: **Zod** on all API endpoints.
- **PDF Export**: **jsPDF** for real downloadable architectural project summaries.
- **Testing**: **Vitest** for deterministic unit tests (geometry, SAT collision, clearances, conversions, permissions) and API/service integration tests.
