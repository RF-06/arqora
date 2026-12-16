'use client';

import React from 'react';

export type BrandSymbolId = 'l4' | 'l2' | 'f2a' | 'f2b';
export type BrandTone = 'default' | 'inverted' | 'mono';

/**
 * Authoritative digitised vector paths of the handwritten "ArqoRa" wordmark.
 * Strictly preserves original letter construction and intentional casing: A · r · q · o · R · a
 */
export const ARQORA_WORDMARK_PATH =
  'M12 52V14H44V52M12 37H44M60 52V14H82M94 14H126V52H94ZM114 44L125 62M142 14H174V52H142ZM190 52V14H220V34H190M200 34L222 52M238 14H270V52H238ZM270 52H294';

export const ACTIVE_BRAND_SYMBOL: BrandSymbolId = 'l4';

interface ArqoraSymbolProps {
  symbol?: BrandSymbolId;
  size?: number;
  tone?: BrandTone;
  className?: string;
}

/**
 * Standalone ArqoRa architectural spatial symbol.
 * Modular so the active symbol (l4, l2, f2a, f2b) can be switched cleanly in one line.
 */
export function ArqoraSymbol({
  symbol = ACTIVE_BRAND_SYMBOL,
  size = 32,
  tone = 'default',
  className = '',
}: ArqoraSymbolProps) {
  const ink =
    tone === 'mono'
      ? 'currentColor'
      : tone === 'inverted'
        ? '#FAF8F2'
        : '#262C27';
  const orange =
    tone === 'mono'
      ? 'currentColor'
      : tone === 'inverted'
        ? '#DF956F'
        : '#CC6B3D';
  const orangeDeep =
    tone === 'mono'
      ? 'currentColor'
      : tone === 'inverted'
        ? '#CC6B3D'
        : '#B2562B';
  const sage =
    tone === 'mono'
      ? 'currentColor'
      : tone === 'inverted'
        ? '#9AB095'
        : '#4F6A52';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {symbol === 'l4' && (
        <>
          {/* Closed lowercase geometric 'a' (□—) architectural frame */}
          <path
            d="M8 55V9H48V47H57V55H8ZM16 47H40V17H16V47Z"
            fill={ink}
            fillRule="evenodd"
            clipRule="evenodd"
          />
          {/* Swinging perspective terracotta door leaf */}
          <polygon points="16,17 31,21.5 31,43 16,47" fill={orange} />
          {/* Grounded perspective sage floor threshold */}
          <polygon points="16,47 21,43.5 35.5,43.5 40,47" fill={sage} />
        </>
      )}

      {symbol === 'l2' && (
        <>
          {/* Chamfered folded 3D lowercase 'a' */}
          <path
            d="M17 9H47L55 17V47H58V55H47L42 47H17L9 39V17L17 9ZM20 18V38H38V18H20Z"
            fill={ink}
            fillRule="evenodd"
            clipRule="evenodd"
          />
          <polygon points="9,17 20,22 20,38 9,39" fill={orangeDeep} />
          <polygon points="9,17 47,9 38,18 20,22" fill={orange} />
          <polygon points="38,18 47,9 47,47 38,38" fill={orangeDeep} />
          <polygon points="20,38 38,38 47,47 9,39" fill={orange} />
        </>
      )}

      {symbol === 'f2a' && (
        <>
          <path d="M8 54V10H47V45H56V54H38.5V18.5H16.5V54H8Z" fill={ink} />
          <polygon points="16.5,18.5 31.5,24.5 31.5,47 16.5,54" fill={orange} />
          <polygon points="23,54 31.5,50 38.5,50 38.5,54" fill={sage} />
        </>
      )}

      {symbol === 'f2b' && (
        <>
          <path d="M8 54V10H47V45H56V54H38.5V18.5H16.5V54H8Z" fill={ink} />
          <polygon points="16.5,18.5 26.5,25.5 26.5,43 16.5,50" fill={orange} />
          <polygon points="28.5,25.5 38.5,25.5 38.5,43 28.5,43" fill={sage} />
        </>
      )}
    </svg>
  );
}

interface ArqoraWordmarkProps {
  height?: number;
  /** Aligns cap-height and baseline optically to surrounding inline text (headings or paragraphs). */
  inline?: boolean;
  tone?: BrandTone;
  className?: string;
}

/**
 * Custom vector wordmark reproducing the approved handwritten "ArqoRa" design.
 * Preserves the exact original letterforms without modification.
 */
export function ArqoraWordmark({
  height = 24,
  inline = false,
  tone = 'default',
  className = '',
}: ArqoraWordmarkProps) {
  const color =
    tone === 'mono'
      ? 'currentColor'
      : tone === 'inverted'
        ? '#FAF8F2'
        : 'currentColor';
  const strokeWidth = inline ? 4.6 : height <= 18 ? 5.4 : height <= 24 ? 4.8 : 4.4;

  return (
    <svg
      viewBox="0 0 306 72"
      height={inline ? undefined : height}
      style={
        inline
          ? {
              height: '1.16em',
              width: 'auto',
              display: 'inline-block',
              verticalAlign: '-0.31em',
              marginRight: '-0.04em',
              color,
            }
          : { width: 'auto', color }
      }
      fill="none"
      role="img"
      aria-label="ArqoRa"
      className={`shrink-0 ${className}`}
    >
      <path
        d={ARQORA_WORDMARK_PATH}
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

interface ArqoraLogoProps {
  symbol?: BrandSymbolId;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  mono?: boolean;
  showSymbol?: boolean;
  showWordmark?: boolean;
  className?: string;
}

export function ArqoraLogo({
  symbol = ACTIVE_BRAND_SYMBOL,
  size = 'md',
  inverted = false,
  mono = false,
  showSymbol = true,
  showWordmark = true,
  className = '',
}: ArqoraLogoProps) {
  const tone: BrandTone = mono ? 'mono' : inverted ? 'inverted' : 'default';
  const iconDim = size === 'sm' ? 24 : size === 'lg' ? 40 : 30;
  const wordHeight = size === 'sm' ? 18 : size === 'lg' ? 30 : 23;

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {showSymbol && <ArqoraSymbol symbol={symbol} size={iconDim} tone={tone} />}
      {showWordmark && <ArqoraWordmark height={wordHeight} tone={tone} />}
    </span>
  );
}
