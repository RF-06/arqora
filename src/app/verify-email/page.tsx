'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { ArqoraLogo } from '@/components/brand/ArqoraLogo';
import { Button } from '@/components/ui/Primitives';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing from the link.');
      return;
    }

    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (res.ok && data.verified) {
          setStatus('success');
          setMessage('Your email address has been verified and your studio account is now active.');
        } else {
          setStatus('error');
          setMessage(data.error || 'This verification link is invalid or has expired.');
        }
      })
      .catch(() => {
        setStatus('error');
        setMessage('Could not reach the server to verify your email.');
      });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-[var(--shadow-card)] space-y-5">
        <div className="flex justify-center">
          <ArqoraLogo size="md" />
        </div>
        {status === 'loading' && (
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[var(--brand-deep-sage)]" />
        )}
        {status === 'success' && (
          <CheckCircle2 className="mx-auto h-11 w-11 text-[var(--state-success)]" />
        )}
        {status === 'error' && (
          <XCircle className="mx-auto h-11 w-11 text-[var(--state-error)]" />
        )}
        <h1 className="text-2xl font-medium text-[var(--ink-primary)]">
          {status === 'loading'
            ? 'Checking link...'
            : status === 'success'
              ? 'Email verified'
              : 'Verification failed'}
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">{message}</p>
        <div className="pt-2 flex justify-center gap-3">
          <Link href="/dashboard">
            <Button>Go to Dashboard</Button>
          </Link>
          <Link href="/login">
            <Button variant="secondary">Sign In</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
      <VerifyEmailInner />
    </Suspense>
  );
}
