'use client';

import React, { useEffect } from 'react';
import { Loader2, X } from 'lucide-react';
import { clsx } from 'clsx';

/* ---------- Button ---------- */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none whitespace-nowrap';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[var(--brand-deep-sage)] text-[#FAF8F2] hover:bg-[var(--brand-sage-dark)] shadow-sm',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)] hover:border-[var(--brand-deep-sage)] hover:bg-[var(--brand-sage-50)]',
    accent:
      'bg-[var(--brand-orange)] text-[#FAF8F2] hover:bg-[var(--brand-orange-strong)] shadow-sm',
    ghost:
      'bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--brand-sage-50)] hover:text-[var(--brand-sage-dark)]',
    danger:
      'bg-[var(--state-error)] text-white hover:opacity-92 shadow-sm',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    xs: 'h-7 px-2.5 text-xs',
    sm: 'h-9 px-3.5 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-12 px-6 text-sm',
  };

  return (
    <button
      disabled={disabled || loading}
      className={clsx(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

/* ---------- Input ---------- */
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, className, ...props }: InputProps) {
  const inputId = id ?? (label ? `inp_${label.toLowerCase().replace(/\W+/g, '_')}` : undefined);
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-[var(--ink-secondary)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={clsx(
          'h-10 w-full rounded-xl border bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors',
          error
            ? 'border-[var(--state-error)] focus:border-[var(--state-error)]'
            : 'border-[var(--border-subtle)] focus:border-[var(--brand-deep-sage)]',
          className
        )}
        aria-invalid={Boolean(error)}
        {...props}
      />
      {error && (
        <p role="alert" className="text-xs text-[var(--state-error)] font-medium">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-[var(--ink-muted)]">{hint}</p>}
    </div>
  );
}

/* ---------- Select ---------- */
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export function Select({ label, error, id, className, children, ...props }: SelectProps) {
  const selectId = id ?? (label ? `sel_${label.toLowerCase().replace(/\W+/g, '_')}` : undefined);
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-[var(--ink-secondary)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={clsx(
          'h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)] focus:border-[var(--brand-deep-sage)]',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-[var(--state-error)]">{error}</p>}
    </div>
  );
}

/* ---------- Badge ---------- */
export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: 'neutral' | 'sage' | 'accent' | 'success' | 'warning' | 'error';
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    neutral: 'bg-[var(--bg-muted)] text-[var(--ink-secondary)] border-[var(--border-subtle)]',
    sage: 'bg-[var(--brand-sage-tint)] text-[var(--brand-deep-sage)] border-[var(--brand-sage)]/50',
    accent: 'bg-[var(--brand-orange-50)] text-[var(--brand-orange-strong)] border-[var(--brand-orange-300)]/60',
    success: 'bg-[var(--state-success-bg)] text-[var(--state-success)] border-[var(--state-success)]/30',
    warning: 'bg-[var(--state-warning-bg)] text-[var(--state-warning)] border-[var(--state-warning)]/30',
    error: 'bg-[var(--state-error-bg)] text-[var(--state-error)] border-[var(--state-error)]/30',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-tight',
        styles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/* ---------- Modal Dialog ---------- */
export function Modal({
  open,
  onClose,
  title,
  description,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className={clsx(
          'w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] overflow-hidden max-h-[92dvh] flex flex-col',
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 sm:px-6 py-3.5 sm:py-4">
          <div className="min-w-0">
            <h2 id="modal-title" className="text-base sm:text-lg font-semibold text-[var(--ink-primary)] truncate">
              {title}
            </h2>
            {description && (
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="shrink-0 rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Empty State ---------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/70 px-6 py-12">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-sage-50)] border border-[var(--brand-sage-200)] text-[var(--brand-deep-sage)]">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[var(--ink-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--ink-secondary)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={clsx('animate-pulse rounded-xl bg-[var(--bg-muted)]', className)}
      aria-hidden="true"
    />
  );
}
