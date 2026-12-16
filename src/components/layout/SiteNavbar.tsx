'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Compass,
  FolderKanban,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sofa,
  Sun,
  X,
} from 'lucide-react';
import { ArqoraLogo } from '@/components/brand/ArqoraLogo';
import { useTheme } from '@/components/layout/ThemeProvider';
import { Button } from '@/components/ui/Primitives';

export interface NavUser {
  id: string;
  email: string;
  displayName: string;
  emailVerifiedAt: string | null;
  unreadNotifications?: number;
}

export function SiteNavbar({ initialUser }: { initialUser?: NavUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<NavUser | null>(initialUser ?? null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    { id: string; title: string; body: string; actionUrl?: string | null; readAt: string | null; createdAt: string }[]
  >([]);

  useEffect(() => {
    if (initialUser !== undefined) {
      setUser(initialUser);
      return;
    }
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => undefined);
  }, [initialUser, pathname]);

  const loadNotifications = async () => {
    if (!user) return;
    setNotifOpen((prev) => !prev);
    const res = await fetch('/api/notifications');
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications ?? []);
    }
  };

  const markAllRead = async () => {
    await fetch('/api/notifications', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
    setUser((prev) => (prev ? { ...prev, unreadNotifications: 0 } : prev));
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/');
    router.refresh();
  };

  const navLinks = user
    ? [
        { href: '/dashboard', label: 'Studio Projects', icon: FolderKanban },
        { href: '/catalogue', label: 'Furniture Library', icon: Sofa },
        { href: '/builder', label: 'Custom Builder', icon: Compass },
        { href: '/contact', label: 'Support', icon: Compass },
      ]
    : [
        { href: '/', label: '3D Showcase', icon: Compass },
        { href: '/catalogue', label: 'Furniture Library', icon: Sofa },
        { href: '/contact', label: 'Contact', icon: Compass },
      ];

  const isNavActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 xl:px-8">
        <div className="flex items-center gap-3 xl:gap-6 min-w-0">
          <Link href={user ? '/dashboard' : '/'} className="shrink-0 text-[var(--ink-primary)] hover:opacity-90">
            <ArqoraLogo size="md" />
          </Link>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-0.5 xl:gap-1.5">
            {navLinks.map((link) => {
              const active = isNavActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap rounded-xl border px-2.5 xl:px-3.5 py-2 text-[13px] xl:text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-deep-sage)] ${
                    active
                      ? 'bg-[var(--brand-sage-50)] text-[var(--brand-sage-dark)] border-[var(--brand-sage-200)] font-semibold'
                      : 'border-transparent text-[var(--ink-secondary)] hover:bg-[var(--brand-sage-50)] hover:text-[var(--brand-sage-dark)] hover:border-[var(--brand-sage-200)]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={loadNotifications}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <Bell className="h-4 w-4" />
                  {(user.unreadNotifications ?? 0) > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brand-orange)] px-1 text-[10px] font-bold text-[#FAF8F2]">
                      {user.unreadNotifications}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 shadow-[var(--shadow-float)]">
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-[var(--brand-deep-sage)] hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
                        No notifications yet.
                      </p>
                    ) : (
                      <ul className="max-h-72 space-y-1.5 overflow-y-auto">
                        {notifications.map((n) => (
                          <li
                            key={n.id}
                            className={`rounded-xl p-2.5 text-xs ${
                              n.readAt ? 'bg-transparent' : 'bg-[var(--bg-muted)]/70'
                            }`}
                          >
                            <p className="font-semibold text-[var(--ink-primary)]">{n.title}</p>
                            <p className="mt-0.5 text-[var(--ink-secondary)]">{n.body}</p>
                            {n.actionUrl && (
                              <Link
                                href={n.actionUrl}
                                onClick={() => setNotifOpen(false)}
                                className="mt-1 inline-block font-medium text-[var(--brand-deep-sage)] hover:underline"
                              >
                                Open link &rarr;
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <Link href="/projects/new" className="hidden sm:inline-flex">
                <Button size="sm" variant="accent">
                  <Plus className="h-4 w-4" />
                  New Room
                </Button>
              </Link>

              <Link
                href="/settings"
                aria-label="Account settings"
                className="hidden sm:flex h-9 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 xl:px-3 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--brand-sage-50)] hover:border-[var(--brand-sage-200)] shrink-0"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand-deep-sage)] text-[11px] font-bold text-[#FAF8F2]">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden xl:inline max-w-[110px] truncate">{user.displayName}</span>
                <Settings className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--state-error)]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link href="/login">
                <Button size="sm" variant="ghost">
                  Log in
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm" variant="accent">
                  Start Designing
                </Button>
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 lg:hidden space-y-1.5">
          {navLinks.map((link) => {
            const active = isNavActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[var(--brand-sage-50)] text-[var(--brand-sage-dark)] border-[var(--brand-sage-200)] font-semibold'
                    : 'border-transparent text-[var(--ink-primary)] hover:bg-[var(--brand-sage-50)] hover:text-[var(--brand-sage-dark)] hover:border-[var(--brand-sage-200)]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          {user ? (
            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-2">
              <Link href="/projects/new" onClick={() => setMobileOpen(false)}>
                <Button className="w-full" size="sm">
                  <Plus className="h-4 w-4" /> New Room Project
                </Button>
              </Link>
              <Link href="/settings" onClick={() => setMobileOpen(false)}>
                <Button className="w-full" size="sm" variant="secondary">
                  Account Settings
                </Button>
              </Link>
              <Button className="w-full" size="sm" variant="ghost" onClick={handleLogout}>
                Log out
              </Button>
            </div>
          ) : (
            <div className="pt-2 border-t border-[var(--border-subtle)] flex gap-2">
              <Link href="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                <Button className="w-full" size="sm" variant="secondary">
                  Log in
                </Button>
              </Link>
              <Link href="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                <Button className="w-full" size="sm">
                  Create Account
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
