'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'warning' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => undefined,
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((item: Omit<ToastItem, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...item, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4600);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((t) => {
          const Icon =
            t.variant === 'success'
              ? CheckCircle2
              : t.variant === 'warning'
                ? AlertTriangle
                : t.variant === 'error'
                  ? XCircle
                  : Info;

          const toneStyle =
            t.variant === 'success'
              ? 'border-[var(--state-success)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]'
              : t.variant === 'warning'
                ? 'border-[var(--state-warning)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]'
                : t.variant === 'error'
                  ? 'border-[var(--state-error)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]'
                  : 'border-[var(--brand-deep-sage)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]';

          const iconColor =
            t.variant === 'success'
              ? 'text-[var(--state-success)]'
              : t.variant === 'warning'
                ? 'text-[var(--state-warning)]'
                : t.variant === 'error'
                  ? 'text-[var(--state-error)]'
                  : 'text-[var(--state-info)]';

          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border-l-4 border border-[var(--border-subtle)] p-3.5 shadow-[var(--shadow-float)] transition-all ${toneStyle}`}
            >
              <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-snug">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
