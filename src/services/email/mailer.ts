import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import prisma from '@/lib/prisma';
import type { RenderedEmail } from './templates';

export type EmailTemplateKey =
  | 'verification'
  | 'welcome'
  | 'password_reset'
  | 'project_invitation'
  | 'project_shared_notice'
  | 'security_alert'
  | 'contact_support'
  | 'contact_team_alert';

export interface SendEmailInput {
  to: string | string[];
  replyTo?: string | null;
  template: EmailTemplateKey;
  rendered: RenderedEmail;
  userId?: string | null;
  optionalPreferenceKey?:
    | 'projectShareEmails'
    | 'projectActivityEmails'
    | 'securityAlerts'
    | 'productUpdates';
}

export interface SendEmailResult {
  deliveryMode: 'resend' | 'smtp' | 'local';
  status: 'SENT' | 'LOGGED_LOCAL' | 'FAILED' | 'SKIPPED_PREFERENCE';
  logId: string;
  recipients: string[];
  providerMessageId?: string | null;
  errorMessage?: string | null;
}

const DEFAULT_SUPPORT_TEAM_EMAILS = [
  'aqibjaved.pl@gmail.com',
  'muhammadmubeenasghar381@gmail.com',
  'ranafasih500@gmail.com',
];

function sanitizeHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function normalizeRecipients(to: string | string[]): string[] {
  const list = Array.isArray(to) ? to : [to];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const clean = sanitizeHeader(raw).toLowerCase();
    if (clean && clean.includes('@') && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

/**
 * Returns the configured support team recipients (all three ARQORA team members by default,
 * overridable via comma-separated `SUPPORT_TEAM_EMAILS` environment variable).
 */
export function getSupportTeamEmails(): string[] {
  const fromEnv = process.env.SUPPORT_TEAM_EMAILS?.trim();
  if (!fromEnv) return [...DEFAULT_SUPPORT_TEAM_EMAILS];
  const parsed = normalizeRecipients(fromEnv.split(','));
  return parsed.length > 0 ? parsed : [...DEFAULT_SUPPORT_TEAM_EMAILS];
}

/**
 * Resolves the public application base URL without hardcoding localhost in production.
 * Priority:
 *  1. Explicit `NEXT_PUBLIC_APP_URL`
 *  2. Incoming request `x-forwarded-proto` + `x-forwarded-host` / `host` headers
 *  3. `VERCEL_URL` (auto-injected on Vercel deployments)
 *  4. Local development fallback `http://localhost:3000`
 */
export function getAppBaseUrl(request?: Request): string {
  const isLocalUrl = (url: string) =>
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && !isLocalUrl(configured)) {
    return configured.replace(/\/+$/, '');
  }

  if (request) {
    const host =
      request.headers.get('x-forwarded-host') ||
      request.headers.get('host');
    const proto =
      request.headers.get('x-forwarded-proto') ||
      (host && (host.startsWith('localhost') || host.startsWith('127.0.0.1')) ? 'http' : 'https');
    if (host) {
      return `${proto}://${host}`.replace(/\/+$/, '');
    }
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    const withProto = vercelUrl.startsWith('http') ? vercelUrl : `https://${vercelUrl}`;
    return withProto.replace(/\/+$/, '');
  }

  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  return 'http://localhost:3000';
}

export function getActiveEmailProvider(): 'resend' | 'smtp' | 'local' {
  const configured = (process.env.EMAIL_PROVIDER || 'local').toLowerCase();
  if (configured === 'resend' && process.env.RESEND_API_KEY) return 'resend';
  if (configured === 'smtp' && process.env.SMTP_HOST) return 'smtp';
  return 'local';
}

/**
 * Server-side transactional email dispatcher.
 * - Supports single or multi-recipient delivery (`to: string | string[]`) and `replyTo`.
 * - Uses Resend when EMAIL_PROVIDER=resend & RESEND_API_KEY is set.
 * - Uses SMTP via Nodemailer when EMAIL_PROVIDER=smtp & SMTP_HOST is set.
 * - Falls back cleanly to explicit `local` development outbox (recording full rendered email to EmailLog
 *   with status=LOGGED_LOCAL and never claiming external delivery succeeded).
 * - If EMAIL_PROVIDER is set to `resend` or `smtp` without required credentials, returns status=FAILED
 *   rather than silently pretending delivery succeeded.
 */
export async function sendTransactionalEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const recipients = normalizeRecipients(input.to);
  if (recipients.length === 0) {
    return {
      deliveryMode: 'local',
      status: 'FAILED',
      logId: '',
      recipients: [],
      errorMessage: 'No valid recipient email addresses provided.',
    };
  }

  const recipientSummary = recipients.join(', ');
  const replyTo = input.replyTo ? sanitizeHeader(input.replyTo).toLowerCase() : undefined;
  const subject = sanitizeHeader(input.rendered.subject);
  const fromAddress = sanitizeHeader(
    process.env.EMAIL_FROM || 'Arqora Studio <noreply@arqora.local>'
  );

  // Respect user notification preferences for optional emails
  if (input.userId && input.optionalPreferenceKey) {
    const prefs = await prisma.emailPreference.findUnique({
      where: { userId: input.userId },
    });
    if (prefs && prefs[input.optionalPreferenceKey] === false) {
      const log = await prisma.emailLog.create({
        data: {
          userId: input.userId,
          recipientEmail: recipientSummary,
          template: input.template,
          subject,
          provider: 'local',
          status: 'SKIPPED_PREFERENCE',
          textPreview: input.rendered.text.slice(0, 1200),
        },
      });
      return {
        deliveryMode: 'local',
        status: 'SKIPPED_PREFERENCE',
        logId: log.id,
        recipients,
      };
    }
  }

  const configuredProvider = (process.env.EMAIL_PROVIDER || 'local').toLowerCase();

  // Mode 1: Resend API
  if (configuredProvider === 'resend') {
    if (!process.env.RESEND_API_KEY) {
      const msg = 'EMAIL_PROVIDER is set to "resend" but RESEND_API_KEY is missing.';
      const log = await prisma.emailLog.create({
        data: {
          userId: input.userId ?? null,
          recipientEmail: recipientSummary,
          template: input.template,
          subject,
          provider: 'resend',
          status: 'FAILED',
          errorMessage: msg,
          textPreview: input.rendered.text.slice(0, 1200),
        },
      });
      return { deliveryMode: 'resend', status: 'FAILED', logId: log.id, recipients, errorMessage: msg };
    }

    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { data, error } = await resend.emails.send({
        from: fromAddress,
        to: recipients,
        ...(replyTo ? { replyTo } : {}),
        subject,
        html: input.rendered.html,
        text: input.rendered.text,
      });

      if (error) {
        const log = await prisma.emailLog.create({
          data: {
            userId: input.userId ?? null,
            recipientEmail: recipientSummary,
            template: input.template,
            subject,
            provider: 'resend',
            status: 'FAILED',
            errorMessage: error.message,
            textPreview: input.rendered.text.slice(0, 1200),
          },
        });
        return {
          deliveryMode: 'resend',
          status: 'FAILED',
          logId: log.id,
          recipients,
          errorMessage: error.message,
        };
      }

      const log = await prisma.emailLog.create({
        data: {
          userId: input.userId ?? null,
          recipientEmail: recipientSummary,
          template: input.template,
          subject,
          provider: 'resend',
          status: 'SENT',
          providerMessageId: data?.id ?? null,
          textPreview: input.rendered.text.slice(0, 1200),
        },
      });
      return {
        deliveryMode: 'resend',
        status: 'SENT',
        logId: log.id,
        recipients,
        providerMessageId: data?.id ?? null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Resend provider request failed';
      const log = await prisma.emailLog.create({
        data: {
          userId: input.userId ?? null,
          recipientEmail: recipientSummary,
          template: input.template,
          subject,
          provider: 'resend',
          status: 'FAILED',
          errorMessage: msg,
          textPreview: input.rendered.text.slice(0, 1200),
        },
      });
      return { deliveryMode: 'resend', status: 'FAILED', logId: log.id, recipients, errorMessage: msg };
    }
  }

  // Mode 2: SMTP via Nodemailer
  if (configuredProvider === 'smtp') {
    if (!process.env.SMTP_HOST) {
      const msg = 'EMAIL_PROVIDER is set to "smtp" but SMTP_HOST is missing.';
      const log = await prisma.emailLog.create({
        data: {
          userId: input.userId ?? null,
          recipientEmail: recipientSummary,
          template: input.template,
          subject,
          provider: 'smtp',
          status: 'FAILED',
          errorMessage: msg,
          textPreview: input.rendered.text.slice(0, 1200),
        },
      });
      return { deliveryMode: 'smtp', status: 'FAILED', logId: log.id, recipients, errorMessage: msg };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 12000,
        auth:
          process.env.SMTP_USER && process.env.SMTP_PASS
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
            : undefined,
      });

      const info = await transporter.sendMail({
        from: fromAddress,
        to: recipients.join(', '),
        ...(replyTo ? { replyTo } : {}),
        subject,
        html: input.rendered.html,
        text: input.rendered.text,
      });

      const log = await prisma.emailLog.create({
        data: {
          userId: input.userId ?? null,
          recipientEmail: recipientSummary,
          template: input.template,
          subject,
          provider: 'smtp',
          status: 'SENT',
          providerMessageId: info.messageId,
          textPreview: input.rendered.text.slice(0, 1200),
        },
      });

      return {
        deliveryMode: 'smtp',
        status: 'SENT',
        logId: log.id,
        recipients,
        providerMessageId: info.messageId,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP delivery failed';
      const log = await prisma.emailLog.create({
        data: {
          userId: input.userId ?? null,
          recipientEmail: recipientSummary,
          template: input.template,
          subject,
          provider: 'smtp',
          status: 'FAILED',
          errorMessage: msg,
          textPreview: input.rendered.text.slice(0, 1200),
        },
      });
      return { deliveryMode: 'smtp', status: 'FAILED', logId: log.id, recipients, errorMessage: msg };
    }
  }

  // Mode 3: Explicit Local Development Outbox (transparently logged, never faked as externally sent)
  const log = await prisma.emailLog.create({
    data: {
      userId: input.userId ?? null,
      recipientEmail: recipientSummary,
      template: input.template,
      subject,
      provider: 'local',
      status: 'LOGGED_LOCAL',
      htmlPreview: input.rendered.html,
      textPreview: input.rendered.text,
    },
  });

  if (process.env.NODE_ENV !== 'test') {
    console.info(
      `[Arqora Local Email Outbox] template=${input.template} to="${recipientSummary}"${replyTo ? ` replyTo="${replyTo}"` : ''} subject="${subject}" logId=${log.id}`
    );
  }

  return {
    deliveryMode: 'local',
    status: 'LOGGED_LOCAL',
    logId: log.id,
    recipients,
  };
}
