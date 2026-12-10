'use client';

import React from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface SuccessCheckAnimationProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const dims = {
  sm: 24,
  md: 44,
  lg: 60,
};

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * Tactile spring-animated checkmark with subtle Forest Green & Warm Gold burst ticks.
 */
export function SuccessCheckAnimation({
  size = 'md',
  className,
}: SuccessCheckAnimationProps) {
  const px = dims[size];
  const showSparks = size !== 'sm';

  return (
    <div
      className={cn('relative inline-flex items-center justify-center shrink-0', className)}
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      {/* Expanding halo ring */}
      <motion.span
        initial={{ scale: 0.65, opacity: 0.6 }}
        animate={{ scale: 1.45, opacity: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 rounded-full border-2 border-[#315C48]/40"
      />

      {/* Subtle radial gold & green sparks on md/lg */}
      {showSparks &&
        SPARK_ANGLES.map((angle, i) => {
          const rad = (angle * Math.PI) / 180;
          const dist = px * 0.64;
          const tx = Math.cos(rad) * dist;
          const ty = Math.sin(rad) * dist;
          return (
            <motion.span
              key={angle}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
              animate={{ x: tx, y: ty, scale: [0, 1.15, 0], opacity: [1, 1, 0] }}
              transition={{ duration: 0.52, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'absolute h-1.5 w-1.5 rounded-full',
                i % 2 === 0 ? 'bg-[#D99A42]' : 'bg-[#315C48]'
              )}
            />
          );
        })}

      {/* Spring circle + pathLength stroke draw */}
      <motion.svg
        width={px}
        height={px}
        viewBox="0 0 48 48"
        fill="none"
        initial={{ scale: 0.55, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      >
        <circle cx="24" cy="24" r="22" fill="#315C48" />
        <motion.path
          d="M14.5 24.5L21 31L34 17.5"
          stroke="#FFFFFF"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.36, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
        />
      </motion.svg>
    </div>
  );
}
