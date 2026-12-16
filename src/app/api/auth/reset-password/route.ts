import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/crypto';
import { consumeAuthToken } from '@/lib/auth';
import { resetPasswordSchema } from '@/lib/validation';
import { getAppBaseUrl, sendTransactionalEmail } from '@/services/email/mailer';
import { buildSecurityAlertEmail } from '@/services/email/templates';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid password reset request.' },
      { status: 400 }
    );
  }

  const consumed = await consumeAuthToken(parsed.data.token, 'PASSWORD_RESET');
  if (!consumed) {
    return NextResponse.json(
      { error: 'This password reset link is invalid, already used, or expired.' },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.user.update({
    where: { id: consumed.userId },
    data: { passwordHash },
  });

  // Revoke all existing sessions for security
  await prisma.session.deleteMany({ where: { userId: user.id } });

  await sendTransactionalEmail({
    to: user.email,
    userId: user.id,
    template: 'security_alert',
    optionalPreferenceKey: 'securityAlerts',
    rendered: buildSecurityAlertEmail({
      displayName: user.displayName,
      eventTitle: 'Your ARQORA password was reset',
      eventDetail:
        'Your account password was changed using a password reset link, and all previous sessions were signed out.',
      settingsUrl: `${getAppBaseUrl()}/settings`,
    }),
  });

  return NextResponse.json({ success: true });
}
