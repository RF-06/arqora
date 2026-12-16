# ARQORA — Local Setup & Production Deployment Guide

## 1. Local Development Setup

### Prerequisites
- Node.js `>= 20.18` (tested on Node `24.x`)
- npm `>= 10`

### Steps
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   The default `.env` uses local SQLite (`DATABASE_URL="file:./dev.db"`) and `EMAIL_PROVIDER="local"` (zero external credentials required).
3. Initialize database schema & seed furniture catalogue + demo studio account:
   ```bash
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

### Demo Account (Seeded for Development)
- **Email**: `demo@arqora.studio`
- **Password**: `ArqoraStudio2026!`
- Includes pre-configured sample living/studio projects and full furniture catalogue.

## 2. Running Tests & Verification
```bash
npm test          # Vitest unit + integration tests
npm run typecheck # TypeScript strict check
npm run build     # Production build verification
```

## 3. Production Deployment (PostgreSQL / Supabase + Resend)
1. Update `prisma/schema.prisma` datasource `provider` to `"postgresql"` and set `DATABASE_URL` to your managed PostgreSQL/Supabase connection string.
2. Run `npx prisma migrate deploy` and `npm run db:seed` (catalogue items).
3. Generate a strong `AUTH_SECRET` (`openssl rand -hex 32`).
4. Set `NEXT_PUBLIC_APP_URL` to your production HTTPS domain.
5. Configure transactional email:
   - Set `EMAIL_PROVIDER="resend"`, `RESEND_API_KEY="re_..."`, and verify your sending domain for `EMAIL_FROM`.
   - Or configure `EMAIL_PROVIDER="smtp"` with your relay credentials.
