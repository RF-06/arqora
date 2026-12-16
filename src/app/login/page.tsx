'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, Sparkles } from 'lucide-react';
import { ArqoraLogo, ArqoraWordmark } from '@/components/brand/ArqoraLogo';
import { Button, Input } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleResendVerification = async () => {
    if (!unverifiedEmail || resending) return;
    setResending(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: unverifiedEmail }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({
          title: 'Verification email sent',
          description: `Check ${unverifiedEmail} for your verification link.`,
          variant: 'success',
        });
      } else {
        setError(data.error || 'Could not resend verification email.');
      }
    } catch {
      setError('Network error while resending verification email.');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setUnverifiedEmail(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to sign in.');
        if (data.requiresVerification) {
          setUnverifiedEmail(data.email || email);
        }
        setLoading(false);
        return;
      }
      toast({
        title: data.user.isFirstTimeUser ? 'Welcome to ArqoRa' : 'Welcome back',
        description: `Signed in as ${data.user.displayName}.`,
        variant: 'success',
      });
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Network error while signing in. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-canvas)]">
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#253027] p-12 text-[#FAF8F2]">
        <Link href="/">
          <ArqoraLogo size="md" inverted />
        </Link>
        <div className="space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-[#9BB097]">Interior Design Studio</p>
          <h1 className="text-4xl font-medium leading-tight">
            Pick up right where you left off.
          </h1>
          <p className="text-sm text-[#C7D0C6] leading-relaxed max-w-sm">
            Your rooms, custom furniture pieces, material combinations, and saved styling variations
            are waiting in your workspace.
          </p>
        </div>
        <div className="text-xs text-[#9BB097]">
          <ArqoraWordmark inline tone="inverted" /> · Interior Studio
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Link href="/">
              <ArqoraLogo size="md" />
            </Link>
          </div>

          <div>
            <h2 className="text-3xl font-medium leading-tight text-[var(--ink-primary)]">
              Sign in to <ArqoraWordmark inline />
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              Open your rooms, furniture library, and custom pieces.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--state-error)]/40 bg-[var(--state-error-bg)] px-4 py-3 text-sm text-[var(--state-error)] space-y-2"
            >
              <p>{error}</p>
              {unverifiedEmail && (
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  loading={resending}
                  onClick={handleResendVerification}
                >
                  Resend Verification Email
                </Button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email address"
              type="email"
              required
              autoComplete="email"
              placeholder="name@studio.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div>
              <Input
                label="Password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div className="mt-1.5 text-right">
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[var(--brand-deep-sage)] hover:underline"
                >
                  Forgot your password?
                </Link>
              </div>
            </div>

            <Button type="submit" loading={loading} className="w-full" size="lg">
              Sign In <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* Clearly labeled development seed demo shortcut */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--brand-terracotta-strong)]" />
                  Seeded Demo Account
                </p>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)] font-mono-measure">
                  demo@arqora.studio · 2 sample rooms
                </p>
              </div>
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => {
                  setEmail('demo@arqora.studio');
                  setPassword('ArqoraStudio2026!');
                }}
              >
                <KeyRound className="h-3 w-3" /> Fill Demo
              </Button>
            </div>
          </div>

          <p className="text-center text-sm text-[var(--ink-secondary)]">
            New here?{' '}
            <Link href="/register" className="font-semibold text-[var(--brand-deep-sage)] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
