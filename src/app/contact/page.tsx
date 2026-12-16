'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, MessageSquare, RefreshCw, ShieldCheck } from 'lucide-react';
import { SiteNavbar } from '@/components/layout/SiteNavbar';
import { ArqoraWordmark } from '@/components/brand/ArqoraLogo';
import { Button, Input, Select } from '@/components/ui/Primitives';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('general');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [pendingRetry, setPendingRetry] = useState<{ submissionId: string; message: string } | null>(
    null
  );
  const [result, setResult] = useState<{ submissionId: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setPendingRetry(null);
    setLoading(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, topic, subject, message, website }),
      });
      const data = await res.json();
      if (res.ok && data.delivered) {
        setResult({ submissionId: data.submissionId });
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      } else if (data.submissionId && data.delivered === false) {
        setPendingRetry({
          submissionId: data.submissionId,
          message:
            data.error ||
            'Your inquiry has been recorded, but we could not deliver it right now. Please try again shortly.',
        });
      } else {
        setError(data.error || 'We could not submit your message. Please try again.');
      }
    } catch {
      setError('A connection error occurred while sending your inquiry. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async () => {
    if (!pendingRetry || retrying) return;
    setRetrying(true);
    setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retrySubmissionId: pendingRetry.submissionId }),
      });
      const data = await res.json();
      if (res.ok && data.delivered) {
        setPendingRetry(null);
        setResult({ submissionId: data.submissionId });
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      } else {
        setPendingRetry({
          submissionId: pendingRetry.submissionId,
          message:
            data.error ||
            'Delivery is still unavailable right now. Your inquiry remains safely recorded—please try again shortly.',
        });
      }
    } catch {
      setError('A connection error occurred while retrying. Please try again.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <SiteNavbar />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-5 space-y-5">
            <h1 className="text-3xl sm:text-4xl font-medium leading-tight text-[var(--ink-primary)]">
              Get in touch with the <ArqoraWordmark inline /> team.
            </h1>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              Questions about room measurements, furniture customisation, team accounts, or
              technical troubleshooting? Send us a message and our team will reply to your email.
            </p>
            <div className="space-y-3 pt-2 sm:pt-4">
              <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <MessageSquare className="h-5 w-5 text-[var(--brand-deep-sage)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">Studio Support</p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    Every inquiry is reviewed directly by our product and design team.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <ShieldCheck className="h-5 w-5 text-[var(--brand-deep-sage)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">Direct Response</p>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    We will follow up with you directly at the email address you provide.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8 shadow-[var(--shadow-card)]">
              {result ? (
                <div className="py-8 text-center space-y-4">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--state-success)]" />
                  <h2 className="text-2xl font-medium text-[var(--ink-primary)]">
                    Thank you for reaching out!
                  </h2>
                  <p className="text-sm text-[var(--ink-secondary)] max-w-md mx-auto leading-relaxed">
                    Your message has been submitted successfully. Our team will review your inquiry
                    and get back to you using the email address you provided.
                  </p>
                  <div className="pt-2">
                    <Button variant="secondary" onClick={() => setResult(null)}>
                      Send Another Message
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h2 className="text-xl font-medium text-[var(--ink-primary)] mb-2">
                    Send a message
                  </h2>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[var(--state-error-bg)] px-4 py-3 text-sm text-[var(--state-error)]"
                    >
                      {error}
                    </div>
                  )}

                  {pendingRetry && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-[var(--state-warning)]/40 bg-[var(--state-warning-bg)]/85 p-4 space-y-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="h-4 w-4 text-[var(--state-warning)] shrink-0 mt-0.5" />
                        <div className="space-y-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                          <p className="font-semibold">Unable to complete delivery right now</p>
                          <p className="text-[var(--ink-secondary)]">{pendingRetry.message}</p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        loading={retrying}
                        onClick={handleRetry}
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Try Sending Again
                      </Button>
                    </div>
                  )}

                  {/* Hidden honeypot field */}
                  <input
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="hidden"
                    aria-hidden="true"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Your name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jordan Blake"
                    />
                    <Input
                      label="Email address"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jordan@example.com"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Select
                      label="Topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                    >
                      <option value="general">General Product Question</option>
                      <option value="technical">Technical / 3D Viewport Support</option>
                      <option value="architecture">Room Dimensions &amp; Spatial Fit</option>
                      <option value="enterprise">Studio &amp; Commercial Licensing</option>
                      <option value="privacy">Account &amp; Privacy Request</option>
                    </Select>

                    <Input
                      label="Subject"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Brief summary of your inquiry"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="contact-msg"
                      className="text-xs font-medium text-[var(--ink-secondary)]"
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-msg"
                      rows={5}
                      required
                      minLength={10}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Describe your question or project workflow..."
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-deep-sage)]"
                    />
                  </div>

                  <Button
                    type="submit"
                    loading={loading}
                    disabled={loading}
                    size="lg"
                    className="w-full"
                  >
                    <Mail className="h-4 w-4" /> Send Message
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
