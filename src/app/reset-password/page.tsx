'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { ArqoraLogo } from '@/components/brand/ArqoraLogo';
import { Button, Input } from '@/components/ui/Primitives';

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not reset password.');
      } else {
        setDone(true);
      }
    } catch {
      setError('Network error while updating password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-card)] space-y-6">
        <ArqoraLogo size="md" />
        {done ? (
          <div className="space-y-4">
            <CheckCircle2 className="h-10 w-10 text-[var(--state-success)]" />
            <h1 className="text-2xl font-medium text-[var(--ink-primary)]">Password updated</h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Your password has been securely updated and prior sessions were signed out.
            </p>
            <Link href="/login">
              <Button className="w-full" size="lg">
                Sign In with New Password
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-2xl font-medium text-[var(--ink-primary)]">Choose a new password</h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Enter a strong password with at least 8 characters, letters, and numbers.
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-xl bg-[var(--state-error-bg)] px-4 py-3 text-sm text-[var(--state-error)]">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="New password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Input
                label="Confirm new password"
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <Button type="submit" loading={loading} className="w-full" size="lg">
                Update Password
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
