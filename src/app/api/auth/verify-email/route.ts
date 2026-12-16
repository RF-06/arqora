import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { consumeAuthToken, createAuthToken, getCurrentUser } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { getAppBaseUrl, sendTransactionalEmail } from '@/services/email/mailer';
import { buildVerificationEmail } from '@/services/email/templates';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  if (!token) {
    return NextResponse.json({ error: 'Verification token is missing.' }, { status: 400 });
  }

  const consumed = await consumeAuthToken(token, 'EMAIL_VERIFICATION');
  if (!consumed) {
    return NextResponse.json(
      { error: 'This verification link is invalid or has expired.' },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: consumed.userId },
    data: { emailVerifiedAt: new Date() },
  });

  return NextResponse.json({ verified: true });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (user.emailVerifiedAt) {
    return NextResponse.json({ message: 'Email is already verified.' });
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`resend-verify:${user.id}:${ip}`, 5, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rate.retryAfterSec} seconds before requesting another email.` },
      { status: 429 }
    );
  }

  const { rawToken } = await createAuthToken(user.id, 'EMAIL_VERIFICATION', 24 * 60);
  const verifyUrl = `${getAppBaseUrl(request)}/verify-email?token=${encodeURIComponent(rawToken)}`;

  const delivery = await sendTransactionalEmail({
    to: user.email,
    userId: user.id,
    template: 'verification',
    rendered: buildVerificationEmail({
      displayName: user.displayName,
      verifyUrl,
      expiresHours: 24,
    }),
  });

  return NextResponse.json({
    sent: delivery.status === 'SENT',
    status: delivery.status,
    mode: delivery.deliveryMode,
    localPreviewVerifyUrl: delivery.deliveryMode === 'local' ? verifyUrl : undefined,
  });
}
