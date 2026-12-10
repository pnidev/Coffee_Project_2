'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export type MicaTagState = 'available' | 'active' | 'warning' | 'expired';

interface MicaTagIconProps {
  code: string;
  state: MicaTagState;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const palettes: Record<
  MicaTagState,
  {
    faceFill: string;
    faceStroke: string;
    glossFill: string;
    baseFill: string;
    baseTop: string;
    textColor: string;
    topLabelColor: string;
  }
> = {
  available: {
    faceFill: '#FAF9F6',
    faceStroke: '#D8D8D0',
    glossFill: '#F1F0EA',
    baseFill: '#8B928D',
    baseTop: '#A1A8A3',
    textColor: '#525B56',
    topLabelColor: '#9AA19C',
  },
  active: {
    faceFill: '#F3F7F4',
    faceStroke: '#9EC0AC',
    glossFill: '#E5EFE8',
    baseFill: '#315C48',
    baseTop: '#41735B',
    textColor: '#1E4030',
    topLabelColor: '#5A7B6A',
  },
  warning: {
    faceFill: '#FFF9EE',
    faceStroke: '#E4B865',
    glossFill: '#FDECCF',
    baseFill: '#C26F14',
    baseTop: '#DA882A',
    textColor: '#914906',
    topLabelColor: '#B86A1B',
  },
  expired: {
    faceFill: '#FFF5F5',
    faceStroke: '#E6A3A3',
    glossFill: '#FDE2E2',
    baseFill: '#B83232',
    baseTop: '#D14848',
    textColor: '#961F1F',
    topLabelColor: '#B84A4A',
  },
};

const sizeMap = {
  sm: { width: 42, height: 46, numSize: 15 },
  md: { width: 52, height: 56, numSize: 18 },
  lg: { width: 64, height: 68, numSize: 22 },
};

/**
 * Custom physical cafe Mica standee/tent tag SVG with the mica number printed directly on its acrylic face.
 */
export function MicaTagIcon({
  code,
  state,
  size = 'md',
  className,
}: MicaTagIconProps) {
  const p = palettes[state];
  const dims = sizeMap[size];

  return (
    <svg
      width={dims.width}
      height={dims.height}
      viewBox="0 0 56 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0 select-none', className)}
      aria-hidden="true"
    >
      {/* Subtle ground shadow under wooden/acrylic stand */}
      <ellipse cx="28" cy="56" rx="22" ry="2.6" fill="#252B28" fillOpacity="0.1" />

      {/* Acrylic vertical plate */}
      <rect
        x="7"
        y="4"
        width="42"
        height="44"
        rx="7"
        fill={p.faceFill}
        stroke={p.faceStroke}
        strokeWidth="1.6"
      />

      {/* Subtle diagonal acrylic sheen */}
      <path
        d="M14 5H34L17 47H12C9.5 47 8 45.2 8 43V11C8 7.8 10.5 5 14 5Z"
        fill={p.glossFill}
        fillOpacity="0.55"
      />

      {/* Subtle top pin detail — muted on available cards, brass gold on occupied cards */}
      <circle
        cx="28"
        cy="10.5"
        r="1.6"
        fill={state === 'available' ? '#B9BEB9' : '#D99A42'}
      />

      {/* Printed Mica number directly on the acrylic card */}
      <text
        x="28"
        y="34"
        textAnchor="middle"
        fill={p.textColor}
        fontSize={dims.numSize}
        fontWeight="700"
        fontFamily="var(--font-plus-jakarta), system-ui, sans-serif"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {code}
      </text>

      {/* Standee slot base (top bevel + solid base) */}
      <path d="M5 47.5C5 46.1 6.1 45 7.5 45H48.5C49.9 45 51 46.1 51 47.5V49H5V47.5Z" fill={p.baseTop} />
      <rect x="4" y="48.5" width="48" height="6.5" rx="2.5" fill={p.baseFill} />

      {/* Subtle inlay line on stand base */}
      <rect
        x="18"
        y="51"
        width="20"
        height="1.4"
        rx="0.7"
        fill={state === 'available' ? '#C7CBC7' : '#D99A42'}
        fillOpacity={state === 'available' ? '0.6' : '0.85'}
      />
    </svg>
  );
}
