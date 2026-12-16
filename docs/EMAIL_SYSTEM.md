# ARQORA — Email & Notification System

## 1. Provider Strategy
ARQORA routes all transactional emails through a server-only service (`src/services/email/mailer.ts`) with three explicitly configured delivery modes:

1. **`resend` (Recommended Production)**: Uses the official Resend API (`RESEND_API_KEY`). Requires verified sender domain in `EMAIL_FROM`.
2. **`smtp` (Self-hosted / Relay)**: Uses Nodemailer over TLS (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`).
3. **`local` (Zero-config Development Outbox)**: Validates recipients, enforces rate limits and user notification preferences, renders branded HTML + plain-text emails, and writes audit records to `EmailLog` with status `LOGGED_LOCAL`. It **never** falsely reports external delivery.

## 2. Transactional Email Workflows

| Template | Trigger | Optional? | Expiry |
|---|---|---|---|
| `verification` | Registration & resend verification | Mandatory (security) | 24 hours |
| `password_reset` | Forgot password request | Mandatory (security) | 1 hour |
| `welcome` | Account registration / verification | Respects preferences | N/A |
| `project_invitation` | Owner shares project by email | Transactional invite | Configurable (default 7 days) |
| `project_shared_notice` | Recipient already has ARQORA account | Respects `projectShareEmails` | Link expiry |
| `security_alert` | Password change / account security event | Respects `securityAlerts` (on by default) | N/A |
| `contact_support` | Public Contact / Help form submission | Transactional confirmation | N/A |

## 3. Security & Abuse Controls
- **No frontend secrets**: All API keys and SMTP credentials live strictly in server environment variables.
- **Recipient validation**: Strict Zod email validation and header-injection stripping (`\r`, `\n`).
- **Rate limiting**: Sliding-window per-IP and per-user rate limits on verification resends, password resets, invitations, and contact submissions.
- **Duplicate invitation guard**: Prevents spamming the same email for the same project within a cooldown window.
- **Expiring scoped tokens**: Share invitations use 32-byte `crypto.randomBytes` tokens stored in `ProjectShare` with explicit `expiresAt` and `revokedAt`.
- **Honest delivery reporting**: Responses clearly distinguish `sent` (confirmed by provider), `logged_local` (local dev outbox), and `failed` (provider error).
