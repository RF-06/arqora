'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Lock, Mail, ShieldAlert, Sliders, Trash2, User } from 'lucide-react';
import { SiteNavbar } from '@/components/layout/SiteNavbar';
import { useTheme } from '@/components/layout/ThemeProvider';
import { Badge, Button, Input, Modal, Select, Skeleton } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

interface AccountData {
  user: {
    id: string;
    email: string;
    displayName: string;
    emailVerifiedAt: string | null;
    unitPreference: 'cm' | 'm' | 'ft';
    themePreference: 'light' | 'dark';
    clearanceGuidelinesEnabled: boolean;
    minWalkwayCm: number;
  };
  emailPreferences: {
    projectShareEmails: boolean;
    projectActivityEmails: boolean;
    securityAlerts: boolean;
    productUpdates: boolean;
  };
  recentEmails: {
    id: string;
    recipientEmail: string;
    template: string;
    subject: string;
    status: string;
    createdAt: string;
  }[];
  projectCount: number;
}

export default function SettingsPage() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { toast } = useToast();

  const [data, setData] = useState<AccountData | null>(null);
  const [loading, setLoading] = useState(true);

  const [displayName, setDisplayName] = useState('');
  const [unitPref, setUnitPref] = useState<'cm' | 'm' | 'ft'>('cm');
  const [themePref, setThemePref] = useState<'light' | 'dark'>('light');
  const [clearanceEnabled, setClearanceEnabled] = useState(true);
  const [minWalkwayCm, setMinWalkwayCm] = useState(75);
  const [emailPrefs, setEmailPrefs] = useState({
    projectShareEmails: true,
    projectActivityEmails: true,
    securityAlerts: true,
    productUpdates: false,
  });

  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch('/api/account')
      .then(async (res) => {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const json: AccountData = await res.json();
        setData(json);
        setDisplayName(json.user.displayName);
        setUnitPref(json.user.unitPreference);
        setThemePref(json.user.themePreference);
        setClearanceEnabled(json.user.clearanceGuidelinesEnabled);
        setMinWalkwayCm(json.user.minWalkwayCm);
        setEmailPrefs(json.emailPreferences);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName,
        unitPreference: unitPref,
        themePreference: themePref,
        clearanceGuidelinesEnabled: clearanceEnabled,
        minWalkwayCm,
        emailPreferences: emailPrefs,
      }),
    });
    setSavingProfile(false);
    if (res.ok) {
      setTheme(themePref);
      toast({ title: 'Preferences saved', variant: 'success' });
    } else {
      const err = await res.json();
      toast({ title: err.error || 'Could not save settings', variant: 'error' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    const res = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'change_password',
        currentPassword,
        newPassword,
      }),
    });
    const json = await res.json();
    setSavingPassword(false);
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      toast({ title: 'Password updated', description: 'A security notice email was recorded.', variant: 'success' });
    } else {
      toast({ title: json.error || 'Password update failed', variant: 'error' });
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    const res = await fetch('/api/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmEmail }),
    });
    const json = await res.json();
    setDeleting(false);
    if (res.ok) {
      toast({ title: 'Account permanently deleted', variant: 'info' });
      router.push('/');
      router.refresh();
    } else {
      toast({ title: json.error || 'Could not delete account', variant: 'error' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <SiteNavbar />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-deep-sage)]">
            Account &amp; Studio Settings
          </p>
          <h1 className="mt-1 text-3xl font-medium text-[var(--ink-primary)]">
            Profile, Preferences &amp; Email Controls
          </h1>
        </div>

        {loading || !data ? (
          <div className="space-y-4">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : (
          <>
            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* Profile & Workspace Defaults */}
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-medium text-[var(--ink-primary)]">
                    <User className="h-4 w-4 text-[var(--brand-deep-sage)]" /> Profile &amp; Studio Defaults
                  </h2>
                  <Badge tone={data.user.emailVerifiedAt ? 'success' : 'warning'}>
                    {data.user.emailVerifiedAt ? 'Email Verified' : 'Unverified Email'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Display name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                  <Input label="Account email" value={data.user.email} disabled />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <Select
                    label="Default Measurement Unit"
                    value={unitPref}
                    onChange={(e) => setUnitPref(e.target.value as 'cm' | 'm' | 'ft')}
                  >
                    <option value="cm">Centimeters (cm)</option>
                    <option value="m">Meters (m)</option>
                    <option value="ft">Feet &amp; Inches (ft/in)</option>
                  </Select>
                  <Select
                    label="Studio Theme"
                    value={themePref}
                    onChange={(e) => setThemePref(e.target.value as 'light' | 'dark')}
                  >
                    <option value="light">Warm Light Studio</option>
                    <option value="dark">Dark Architectural Studio</option>
                  </Select>
                  <Input
                    label="Preferred Walkway (cm)"
                    type="number"
                    min={40}
                    max={140}
                    value={minWalkwayCm}
                    onChange={(e) => setMinWalkwayCm(Number(e.target.value))}
                  />
                </div>

                <label className="flex items-center gap-2.5 text-sm text-[var(--ink-secondary)] pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearanceEnabled}
                    onChange={(e) => setClearanceEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--brand-deep-sage)]"
                  />
                  <span>Enable usability clearance &amp; walkway guidelines in spatial validation</span>
                </label>
              </section>

              {/* Email Preferences */}
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-medium text-[var(--ink-primary)]">
                    <Bell className="h-4 w-4 text-[var(--brand-deep-sage)]" /> Email &amp; Notification Preferences
                  </h2>
                  <Badge tone="sage">Active</Badge>
                </div>

                <div className="space-y-3 text-sm">
                  {(
                    [
                      ['projectShareEmails', 'Project sharing invitations & shared design notices'],
                      ['projectActivityEmails', 'Project activity and collaboration alerts'],
                      ['securityAlerts', 'Account security notices (password changes & resets)'],
                      ['productUpdates', 'Occasional furniture library & feature updates'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 cursor-pointer">
                      <span className="text-[var(--ink-primary)]">{label}</span>
                      <input
                        type="checkbox"
                        checked={emailPrefs[key]}
                        onChange={(e) =>
                          setEmailPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[var(--brand-deep-sage)]"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" loading={savingProfile}>
                    <Sliders className="h-4 w-4" /> Save Profile &amp; Preferences
                  </Button>
                </div>
              </section>
            </form>

            {/* Security / Password */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <h2 className="flex items-center gap-2 text-lg font-medium text-[var(--ink-primary)]">
                <Lock className="h-4 w-4 text-[var(--brand-deep-sage)]" /> Password &amp; Security
              </h2>
              <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <Input
                  label="Current password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <Input
                  label="New password"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Button type="submit" variant="secondary" loading={savingPassword}>
                  Change Password
                </Button>
              </form>
            </section>

            {/* Recent Transactional Email Log */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-medium text-[var(--ink-primary)]">
                  <Mail className="h-4 w-4 text-[var(--brand-deep-sage)]" /> Recent Email Delivery Log
                </h2>
                <span className="text-xs text-[var(--ink-muted)]">Server-recorded audit trail</span>
              </div>
              {data.recentEmails.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No email events recorded for this account yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                        <th className="pb-2 font-medium">Subject</th>
                        <th className="pb-2 font-medium">Template</th>
                        <th className="pb-2 font-medium">Status</th>
                        <th className="pb-2 font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {data.recentEmails.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 pr-3 font-medium text-[var(--ink-primary)]">{log.subject}</td>
                          <td className="py-2.5 pr-3 font-mono-measure text-[var(--ink-secondary)]">{log.template}</td>
                          <td className="py-2.5 pr-3">
                            <Badge
                              tone={
                                log.status === 'SENT'
                                  ? 'success'
                                  : log.status === 'FAILED'
                                    ? 'error'
                                    : 'neutral'
                              }
                            >
                              {log.status === 'SENT'
                                ? 'Sent'
                                : log.status === 'FAILED'
                                  ? 'Not Sent'
                                  : log.status === 'SKIPPED_PREFERENCE'
                                    ? 'Skipped'
                                    : 'Recorded'}
                            </Badge>
                          </td>
                          <td className="py-2.5 text-[var(--ink-muted)]">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Permanent Account Deletion */}
            <section className="rounded-2xl border border-[var(--state-error)]/40 bg-[var(--state-error-bg)]/45 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--state-error)]">
                  <ShieldAlert className="h-4 w-4" /> Delete Account Permanently
                </h2>
                <p className="text-xs text-[var(--ink-secondary)] max-w-xl">
                  Deleting your account permanently erases your profile, active sessions, all{' '}
                  <strong>{data.projectCount} projects</strong>, rooms, furniture configurations, and
                  revokes every shared project link immediately. No orphaned private records remain.
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" /> Delete Account
              </Button>
            </section>

            <Modal
              open={deleteOpen}
              onClose={() => setDeleteOpen(false)}
              title="Confirm permanent account deletion"
              description="All projects and shared links will be immediately and irreversibly erased."
            >
              <div className="space-y-4">
                <p className="text-sm text-[var(--ink-secondary)]">
                  Type <strong className="font-mono-measure text-[var(--ink-primary)]">{data.user.email}</strong>{' '}
                  below to confirm.
                </p>
                <Input
                  label="Confirm email address"
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  placeholder={data.user.email}
                />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="danger" loading={deleting} onClick={handleDeleteAccount}>
                    Permanently Delete Everything
                  </Button>
                </div>
              </div>
            </Modal>
          </>
        )}
      </main>
    </div>
  );
}
