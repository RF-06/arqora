import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyPassword } from '@/lib/crypto';
import { createSession } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { loginSchema } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Please wait ${rate.retryAfterSec} seconds.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid email or password' },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: 'Invalid email address or password.' }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email address or password.' }, { status: 401 });
    }

    if (!user.emailVerifiedAt) {
      return NextResponse.json(
        {
          error:
            'Email verification is required before signing in. Please check your inbox and click the verification link we sent you.',
          requiresVerification: true,
          email: user.email,
        },
        { status: 403 }
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        loginCount: { increment: 1 },
        ...(user.loginCount >= 1 && !user.onboardingCompletedAt
          ? { onboardingCompletedAt: new Date() }
          : {}),
      },
    });

    await createSession(user.id, {
      userAgent: request.headers.get('user-agent'),
      ipAddress: ip,
    });

    const isReturning = updatedUser.loginCount > 1 || Boolean(updatedUser.onboardingCompletedAt);

    return NextResponse.json({
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        displayName: updatedUser.displayName,
        emailVerifiedAt: updatedUser.emailVerifiedAt,
        loginCount: updatedUser.loginCount,
        isFirstTimeUser: !isReturning,
        unitPreference: updatedUser.unitPreference,
        themePreference: updatedUser.themePreference,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Login failed due to a server error.' }, { status: 500 });
  }
}
