import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/crypto';
import { createAuthToken, createSession } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { registerSchema } from '@/lib/validation';
import { getAppBaseUrl, sendTransactionalEmail } from '@/services/email/mailer';
import { buildVerificationEmail, buildWelcomeEmail } from '@/services/email/templates';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many registration attempts. Please try again in ${rate.retryAfterSec} seconds.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid registration data', issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { displayName, email, password } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email address already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        displayName,
        passwordHash,
        emailPrefs: {
          create: {
            projectShareEmails: true,
            projectActivityEmails: true,
            securityAlerts: true,
            productUpdates: false,
          },
        },
        notifications: {
          create: {
            kind: 'SYSTEM',
            title: 'Welcome to ArqoRa',
            body: 'Create your first room or open the Custom Furniture Builder from your dashboard.',
            actionUrl: '/projects/new',
          },
        },
      },
    });

    await createSession(user.id, {
      userAgent: request.headers.get('user-agent'),
      ipAddress: ip,
    });

    const { rawToken } = await createAuthToken(user.id, 'EMAIL_VERIFICATION', 24 * 60);
    const baseUrl = getAppBaseUrl(request);
    const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

    const verifyDelivery = await sendTransactionalEmail({
      to: user.email,
      userId: user.id,
      template: 'verification',
      rendered: buildVerificationEmail({
        displayName: user.displayName,
        verifyUrl,
        expiresHours: 24,
      }),
    });

    await sendTransactionalEmail({
      to: user.email,
      userId: user.id,
      template: 'welcome',
      rendered: buildWelcomeEmail({
        displayName: user.displayName,
        dashboardUrl: `${baseUrl}/dashboard`,
      }),
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          emailVerifiedAt: user.emailVerifiedAt,
        },
        emailDelivery: {
          status: verifyDelivery.status,
          mode: verifyDelivery.deliveryMode,
          // In explicit local dev outbox mode, return the verification link so local users can complete verification
          localPreviewVerifyUrl:
            verifyDelivery.deliveryMode === 'local' ? verifyUrl : undefined,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Unable to complete registration.' }, { status: 500 });
  }
}
