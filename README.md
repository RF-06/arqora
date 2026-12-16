# ArqoRa

**Interactive 2D & 3D Room Planning, Furniture Customisation, and Interior Visualisation Studio.**

**Live Application:** [https://arqora-psi.vercel.app](https://arqora-psi.vercel.app)  
**Demo Account:** `demo@arqora.studio` / `ArqoraStudio2026!`

---

## Overview

**ArqoRa** helps homeowners, students, and interior designers plan real rooms with accurate measurements before buying or rearranging furniture. Enter your room dimensions, place true-to-scale furniture from a 62-piece catalogue, customise individual furniture parts and finishes, build custom pieces from scratch, validate spatial fit automatically, and share view-only room designs by email.

---

## Key Features

- **Synchronised 2D Floor Plan & 3D Room Studio** — Switch seamlessly between `2D Plan`, `Split`, and `3D Room` views. Every move, rotation, or finish change updates both views instantaneously in real-world units (`cm`, `m`, `ft/in`).
- **62-Piece Multi-Part Furniture Library** — Browse 15 categories including Living Room, Dining, Bedroom (Single, Double, Queen, King, Bunk & Loft Beds), Home Office, Storage, Mirrors, Lighting, Rugs, and Bathroom & Vanity.
- **Per-Part Material & Colour Customisation** — Style individual components separately (such as wardrobe bodies, front doors, handles, plinths, sofa cushions, and legs) with wood, fabric, matte, stone, glass, and metal finishes or custom HEX colours.
- **Parametric Custom Furniture Builder** — Create pieces that do not exist in the catalogue using 6 templates (Wardrobe, Desk, Credenza, Open Shelving, Bench, and Single Bed with 4 headboard styles), save them to your personal library, and place them in any room.
- **Automatic Spatial Fit Validation** — Real-time checks detect rotated furniture overlaps, wall boundary overruns, blocked door-swing arcs, and tight walkway clearances.
- **Room Styling & Design Variations** — Experiment with wall paint, per-wall accent colours, flooring, and ceiling finishes, and save named Design Variations to compare layouts in one click.
- **Cloud Persistence, Exports & Sharing** — Save projects securely in the cloud, export 2D plans (`SVG`), 3D snapshots (`PNG`), project reports (`PDF`), and backups (`JSON`), or email expiring view-only share links with instant revocation.

---

## Technology Summary

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Motion, GSAP
- **2D & 3D Spatial Engine:** Three.js, React Three Fiber, Drei, Interactive SVG, Zustand
- **Backend & Database:** Next.js API Routes, Prisma ORM, Supabase PostgreSQL (Row-Level Security enabled)
- **Authentication & Email:** Scrypt password hashing, HTTP-only sessions, Zod validation, Nodemailer (SMTP)
- **Hosting & Testing:** Vercel, Vitest

---

## Running Locally

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**  
   Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `AUTH_SECRET`, and email settings.
3. **Set up & seed the database**
   ```bash
   npx prisma db push
   npm run db:seed
   ```
4. **Start the app**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Team

- **Fasih** — Frontend & UI/UX
- **Mubeen** — Backend & Database
- **Aqib** — Core Spatial Planning & 3D
