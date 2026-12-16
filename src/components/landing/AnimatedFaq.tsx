'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Plus } from 'lucide-react';

export interface FaqEntry {
  q: string;
  a: string;
}

/**
 * Refined architectural FAQ accordion powered by Motion (`motion/react`):
 * - All items start closed and open only on user click
 * - Smooth height + opacity + vertical glide reveal with calibrated ease-out curve
 * - Shared-element spring accent rail (`layoutId`) glides cleanly between open items
 * - Rotating plus-to-close indicator with refined hover & keyboard focus states
 * - Full `prefers-reduced-motion` accessibility compliance
 */
export function AnimatedFaq({ items }: { items: FaqEntry[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const reduced = useReducedMotion();

  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20">
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.48, ease: [0.25, 1, 0.5, 1] }}
        className="text-center mb-10 space-y-2.5"
      >
        <h2 className="text-3xl sm:text-4xl font-medium tracking-tight text-[var(--ink-primary)]">
          Frequently Asked Questions
        </h2>
        <p className="text-sm text-[var(--ink-secondary)]">
          Select a question below to see how rooms, custom furniture, and saved designs work.
        </p>
      </motion.div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          const num = String(idx + 1).padStart(2, '0');
          const panelId = `faq-panel-${idx}`;

          return (
            <motion.div
              key={item.q}
              layout={!reduced ? 'position' : undefined}
              initial={reduced ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.42,
                delay: reduced ? 0 : idx * 0.055,
                ease: [0.25, 1, 0.5, 1],
              }}
              className={`relative rounded-2xl border transition-all duration-200 overflow-hidden ${
                isOpen
                  ? 'border-[var(--brand-deep-sage)] bg-[var(--bg-elevated)] shadow-[var(--shadow-card)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--brand-sage)] hover:bg-[var(--bg-elevated)]/70'
              }`}
            >
              {/* Gliding architectural accent bar for the active question */}
              {isOpen && (
                <motion.span
                  layoutId={reduced ? undefined : 'faq-active-rail'}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-[var(--brand-orange)]"
                  aria-hidden="true"
                />
              )}

              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left group focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand-deep-sage)] rounded-2xl"
              >
                <span className="flex items-baseline gap-3.5 min-w-0">
                  <span
                    className={`font-mono-measure text-xs font-semibold shrink-0 transition-colors duration-200 ${
                      isOpen
                        ? 'text-[var(--brand-orange-strong)]'
                        : 'text-[var(--brand-deep-sage)]/75 group-hover:text-[var(--brand-deep-sage)]'
                    }`}
                  >
                    {num}
                  </span>
                  <span className="text-sm sm:text-[15px] font-semibold text-[var(--ink-primary)] transition-transform duration-200 group-hover:translate-x-0.5">
                    {item.q}
                  </span>
                </span>

                <motion.span
                  animate={{ rotate: isOpen ? 45 : 0, scale: isOpen ? 1.04 : 1 }}
                  transition={{ duration: reduced ? 0 : 0.26, ease: [0.25, 1, 0.5, 1] }}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 ${
                    isOpen
                      ? 'border-[var(--brand-deep-sage)] bg-[var(--brand-deep-sage)] text-[#FAF8F2]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] group-hover:border-[var(--brand-deep-sage)] group-hover:text-[var(--brand-deep-sage)]'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </motion.span>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={panelId}
                    role="region"
                    key="answer"
                    initial={reduced ? { opacity: 1 } : { height: 0, opacity: 0 }}
                    animate={{
                      height: 'auto',
                      opacity: 1,
                      transition: {
                        height: { duration: reduced ? 0 : 0.34, ease: [0.25, 1, 0.5, 1] },
                        opacity: { duration: reduced ? 0 : 0.24, delay: reduced ? 0 : 0.08 },
                      },
                    }}
                    exit={
                      reduced
                        ? { opacity: 0 }
                        : {
                            height: 0,
                            opacity: 0,
                            transition: {
                              height: { duration: 0.26, ease: [0.25, 1, 0.5, 1] },
                              opacity: { duration: 0.16 },
                            },
                          }
                    }
                    className="overflow-hidden"
                  >
                    <motion.div
                      initial={reduced ? false : { y: -8 }}
                      animate={{ y: 0 }}
                      exit={reduced ? undefined : { y: -4 }}
                      transition={{ duration: 0.28, ease: [0.25, 1, 0.5, 1] }}
                      className="px-5 pl-[3.25rem] pb-5 pt-3 text-sm leading-relaxed text-[var(--ink-secondary)] border-t border-[var(--border-subtle)]"
                    >
                      {item.a}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
