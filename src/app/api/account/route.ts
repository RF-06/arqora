import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { destroyCurrentSession, getCurrentUser } from '@/lib/auth';
import { hashPassword, verifyPassword } from '@/lib/crypto';
import { changePasswordSchema, updateAccountSchema } from '@/lib/validation';
import { getAppBaseUrl, sendTransactionalEmail } from '@/services/email/mailer';
import { buildSecurityAlertEmail } from '@/services/email/templates';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const [emailPrefs, recentEmails, projectCount] = await Promise.all([
    prisma.emailPreference.findUnique({ where: { userId: user.id } }),
    prisma.emailLog.findMany({
      where: { OR: [{ userId: user.id }, { recipientEmail: user.email }] },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: {
        id: true,
        recipientEmail: true,
        template: true,
        subject: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.project.count({ where: { ownerId: user.id } }),
  ]);

  return NextResponse.json({
    user,
    emailPreferences: emailPrefs ?? {
      projectShareEmails: true,
      projectActivityEmails: true,
      securityAlerts: true,
      productUpdates: false,
    },
    recentEmails,
    projectCount,
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = await request.json().catch(() => null);

  // Branch: Password update
  if (body?.action === 'change_password') {
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid password input' },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const matches = await verifyPassword(parsed.data.currentPassword, dbUser.passwordHash);
    if (!matches) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    await sendTransactionalEmail({
      to: user.email,
      userId: user.id,
      template: 'security_alert',
      optionalPreferenceKey: 'securityAlerts',
      rendered: buildSecurityAlertEmail({
        displayName: user.displayName,
        eventTitle: 'Your ARQORA password was updated',
        eventDetail: 'Your password was changed from your Account Settings page.',
        settingsUrl: `${getAppBaseUrl(request)}/settings`,
      }),
    });

    return NextResponse.json({ passwordUpdated: true });
  }

  // Branch: Profile & preferences update
  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid profile data' },
      { status: 400 }
    );
  }

  const { emailPreferences, savedColors, ...profileFields } = parsed.data;

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      ...profileFields,
      ...(savedColors !== undefined ? { savedColorsJson: JSON.stringify(savedColors) } : {}),
    },
  });

  let updatedEmailPrefs = null;
  if (emailPreferences) {
    updatedEmailPrefs = await prisma.emailPreference.upsert({
      where: { userId: user.id },
      update: emailPreferences,
      create: {
        userId: user.id,
        projectShareEmails: emailPreferences.projectShareEmails ?? true,
        projectActivityEmails: emailPreferences.projectActivityEmails ?? true,
        securityAlerts: emailPreferences.securityAlerts ?? true,
        productUpdates: emailPreferences.productUpdates ?? false,
      },
    });
  }

  return NextResponse.json({
    user: {
      id: updatedUser.id,
      email: updatedUser.email,
      displayName: updatedUser.displayName,
      unitPreference: updatedUser.unitPreference,
      themePreference: updatedUser.themePreference,
      clearanceGuidelinesEnabled: updatedUser.clearanceGuidelinesEnabled,
      minWalkwayCm: updatedUser.minWalkwayCm,
      savedColors: (() => {
        try {
          return JSON.parse(updatedUser.savedColorsJson || '[]') as string[];
        } catch {
          return [];
        }
      })(),
    },
    emailPreferences: updatedEmailPrefs,
  });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (body?.confirmEmail?.toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json(
      { error: 'Please type your exact email address to confirm permanent account deletion.' },
      { status: 400 }
    );
  }

  // Cascading delete removes sessions, tokens, email prefs, notifications, projects, rooms, placed furniture, shares, and invitations
  await prisma.user.delete({ where: { id: user.id } });
  await destroyCurrentSession();

  return NextResponse.json({ deleted: true });
}
