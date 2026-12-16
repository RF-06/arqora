'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { ArqoraLogo } from '@/components/brand/ArqoraLogo';
import { Button, Input } from '@/components/ui/Primitives';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [localResetUrl, setLocalResetUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not process reset request.');
      } else {
        setSubmittedMsg(data.message);
        if (data.localPreviewResetUrl) setLocalResetUrl(data.localPreviewResetUrl);
      }
    } catch {
      setError('Network error while requesting password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-card)] space-y-6">
        <Link href="/" className="inline-block">
          <ArqoraLogo size="md" />
        </Link>

        <div>
          <h1 className="text-2xl font-medium text-[var(--ink-primary)]">Reset your password</h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Enter your account email and we will generate a single-use reset link valid for 60 minutes.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-[var(--state-error-bg)] px-4 py-3 text-sm text-[var(--state-error)]">
            {error}
          </div>
        )}

        {submittedMsg ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--state-success)]/30 bg-[var(--state-success-bg)] p-4 text-sm text-[var(--state-success)]">
              {submittedMsg}
            </div>
            {localResetUrl && (
              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-xs space-y-1.5">
                <p className="font-semibold text-[var(--brand-deep-sage)] flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" /> Local Dev Outbox Reset Link
                </p>
                <Link
                  href={localResetUrl.replace(/^https?:\/\/[^/]+/, '')}
                  className="block break-all underline font-mono-measure text-[var(--ink-primary)]"
                >
                  Open password reset link
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Account email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@studio.com"
            />
            <Button type="submit" loading={loading} className="w-full" size="lg">
              Send Reset Link
            </Button>
          </form>
        )}

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
      </div>
    </div>
  );
}
