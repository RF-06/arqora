import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { createAuthToken } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { forgotPasswordSchema } from '@/lib/validation';
import { getAppBaseUrl, sendTransactionalEmail } from '@/services/email/mailer';
import { buildPasswordResetEmail } from '@/services/email/templates';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`forgot-password:${ip}`, 8, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many reset requests. Please try again in ${rate.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  let localPreviewResetUrl: string | undefined;

  if (user) {
    const { rawToken } = await createAuthToken(user.id, 'PASSWORD_RESET', 60);
    const resetUrl = `${getAppBaseUrl(request)}/reset-password?token=${encodeURIComponent(rawToken)}`;

    const delivery = await sendTransactionalEmail({
      to: user.email,
      userId: user.id,
      template: 'password_reset',
      rendered: buildPasswordResetEmail({
        displayName: user.displayName,
        resetUrl,
        expiresMinutes: 60,
      }),
    });

    if (delivery.deliveryMode === 'local') {
      localPreviewResetUrl = resetUrl;
    }
  }

  // Always return a generic message to avoid user enumeration
  return NextResponse.json({
    message:
      'If an account exists for that email address, password reset instructions have been processed.',
    localPreviewResetUrl,
  });
}
