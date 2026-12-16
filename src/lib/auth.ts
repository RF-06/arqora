import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { generateSecureToken, hashToken } from '@/lib/crypto';

export const SESSION_COOKIE_NAME = 'arqora_session';
const SESSION_TTL_DAYS = 14;

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  loginCount: number;
  onboardingCompletedAt: Date | null;
  isFirstTimeUser: boolean;
  savedColors: string[];
  unitPreference: 'cm' | 'm' | 'ft';
  themePreference: 'light' | 'dark';
  clearanceGuidelinesEnabled: boolean;
  minWalkwayCm: number;
  createdAt: Date;
}

export async function createSession(
  userId: string,
  meta?: { userAgent?: string | null; ipAddress?: string | null }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      userAgent: meta?.userAgent?.slice(0, 255) ?? null,
      ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  const u = session.user;
  let savedColors: string[] = [];
  try {
    const parsed = JSON.parse(u.savedColorsJson || '[]');
    if (Array.isArray(parsed)) savedColors = parsed.filter((c) => typeof c === 'string');
  } catch {
    savedColors = [];
  }

  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    emailVerifiedAt: u.emailVerifiedAt,
    loginCount: u.loginCount,
    onboardingCompletedAt: u.onboardingCompletedAt,
    isFirstTimeUser: u.loginCount === 0 && !u.onboardingCompletedAt,
    savedColors,
    unitPreference: (u.unitPreference as 'cm' | 'm' | 'ft') || 'cm',
    themePreference: (u.themePreference as 'light' | 'dark') || 'light',
    clearanceGuidelinesEnabled: u.clearanceGuidelinesEnabled,
    minWalkwayCm: u.minWalkwayCm,
    createdAt: u.createdAt,
  };
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthRequiredError();
  }
  return user;
}

export class AuthRequiredError extends Error {
  constructor() {
    super('Authentication required');
    this.name = 'AuthRequiredError';
  }
}

export async function createAuthToken(
  userId: string,
  kind: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET',
  ttlMinutes: number
): Promise<{ rawToken: string; expiresAt: Date }> {
  // Invalidate prior unused tokens of the same kind for cleanliness
  await prisma.authToken.deleteMany({
    where: { userId, kind, usedAt: null },
  });

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await prisma.authToken.create({
    data: {
      userId,
      kind,
      tokenHash,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function consumeAuthToken(
  rawToken: string,
  kind: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET'
): Promise<{ userId: string } | null> {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.authToken.findUnique({ where: { tokenHash } });
  if (!record || record.kind !== kind || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return null;
  }

  // Atomic single-use consumption
  const updated = await prisma.authToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (updated.count === 0) return null;

  return { userId: record.userId };
}
