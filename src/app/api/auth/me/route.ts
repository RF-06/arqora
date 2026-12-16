import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  const [unreadNotifications, emailPrefs] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.emailPreference.findUnique({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({
    user: {
      ...user,
      unreadNotifications,
      emailPreferences: emailPrefs ?? {
        projectShareEmails: true,
        projectActivityEmails: true,
        securityAlerts: true,
        productUpdates: false,
      },
    },
  });
}
