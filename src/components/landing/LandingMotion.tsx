'use client';

import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/**
 * React Bits-inspired architectural word-reveal headline adapted to ArqoRa.
 * Avoids overflow-hidden clipping so descenders (g, y, p) and italic letterforms
 * never clip against line boxes or section boundaries at any viewport width.
 */
export function SplitHeadline({
  text,
  highlight,
  className = '',
}: {
  text: string;
  highlight?: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const words = text.split(' ');

  if (reduced) {
    return (
      <h1 className={`overflow-visible ${className}`}>
        {text}{' '}
        {highlight && <span className="italic text-[var(--brand-orange)]">{highlight}</span>}
      </h1>
    );
  }

  return (
    <h1 className={`overflow-visible ${className}`}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          className="inline-block mr-[0.26em]"
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{
            duration: 0.5,
            delay: idx * 0.04,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {word}
        </motion.span>
      ))}
      {highlight && (
        <motion.span
          className="inline-block italic text-[var(--brand-orange)] pr-[0.06em]"
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{
            duration: 0.55,
            delay: words.length * 0.04 + 0.04,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {highlight}
        </motion.span>
      )}
    </h1>
  );
}

/**
 * Subtle pointer-tracking spotlight card adapted to Sage & Warm Cream.
 */
export function SpotlightPanel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 50, y: 50, active: false });

  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        setPos({
          x: ((e.clientX - rect.left) / rect.width) * 100,
          y: ((e.clientY - rect.top) / rect.height) * 100,
          active: true,
        });
      }}
      onPointerLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${pos.x}% ${pos.y}%, rgba(143, 166, 139, 0.16), transparent 65%)`,
        }}
      />
      <div className="relative z-10 flex h-full flex-col justify-between gap-8">{children}</div>
    </div>
  );
}
