'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { ArqoraLogo, ArqoraWordmark } from '@/components/brand/ArqoraLogo';
import { Button, Input } from '@/components/ui/Primitives';

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{
    email: string;
    deliveryMode: string;
    localVerifyUrl?: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed.');
        setLoading(false);
        return;
      }
      setCreatedInfo({
        email: data.user.email,
        deliveryMode: data.emailDelivery?.mode || 'local',
        localVerifyUrl: data.emailDelivery?.localPreviewVerifyUrl,
      });
      setLoading(false);
    } catch {
      setError('Network error while creating your account.');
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
            Shape your room, customise every piece, and step inside in 3D.
          </h1>
          <p className="text-sm text-[#C7D0C6] leading-relaxed max-w-sm">
            Create rooms to scale, tailor individual furniture parts, build your own pieces, and
            compare room styles before making a decision.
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

          {createdInfo ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-[var(--shadow-card)]">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--state-success-bg)] text-[var(--state-success)]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-medium text-[var(--ink-primary)]">Account created</h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                We generated a verification link for <strong>{createdInfo.email}</strong>.
                {createdInfo.deliveryMode === 'local'
                  ? ' Confirm your email below to complete account verification.'
                  : ' Please check your inbox and click the verification link within 24 hours.'}
              </p>

              {createdInfo.localVerifyUrl && (
                <div className="rounded-xl border border-[var(--brand-orange-300)]/60 bg-[var(--brand-orange-50)] p-3.5 text-xs space-y-2">
                  <p className="font-semibold text-[var(--brand-orange-strong)] flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> Quick Email Verification
                  </p>
                  <Link
                    href={createdInfo.localVerifyUrl.replace(/^https?:\/\/[^/]+/, '')}
                    className="block break-all font-mono-measure text-[var(--ink-primary)] underline"
                  >
                    Click here to verify {createdInfo.email}
                  </Link>
                </div>
              )}

              <Button
                className="w-full"
                size="lg"
                onClick={() => {
                  router.push('/dashboard');
                  router.refresh();
                }}
              >
                Continue to Studio Dashboard <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <>
              <div>
                <h2 className="text-3xl font-medium leading-tight text-[var(--ink-primary)]">
                  Create your <ArqoraWordmark inline /> account
                </h2>
                <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                  Start designing rooms and customising furniture in 2D and 3D.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--state-error)]/40 bg-[var(--state-error-bg)] px-4 py-3 text-sm text-[var(--state-error)]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Full name"
                  type="text"
                  required
                  placeholder="Alex Rivera"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <Input
                  label="Email address"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="alex@studio.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  label="Password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="At least 8 characters with letters & numbers"
                  hint="Minimum 8 characters, including at least one letter and one number."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Button type="submit" variant="accent" loading={loading} className="w-full" size="lg">
                  Create Account <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <p className="text-center text-sm text-[var(--ink-secondary)]">
                Already have an account?{' '}
                <Link href="/login" className="font-semibold text-[var(--ink-primary)] hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
