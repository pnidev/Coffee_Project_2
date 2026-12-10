'use client';

import React from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface SuccessCheckAnimationProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const dims = {
  sm: 22,
  md: 40,
  lg: 52,
};

/**
 * Calm, tactile spring checkmark with stroke-draw reveal (no confetti/sparks).
 */
export function SuccessCheckAnimation({
  size = 'md',
  className,
}: SuccessCheckAnimationProps) {
  const px = dims[size];

  return (
    <div
      className={cn('relative inline-flex items-center justify-center shrink-0', className)}
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      <motion.svg
        width={px}
        height={px}
        viewBox="0 0 48 48"
        fill="none"
        initial={{ scale: 0.72, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 440, damping: 28 }}
      >
        <circle cx="24" cy="24" r="22" fill="#315C48" />
        <motion.path
          d="M15 24.5L21 30.5L33.5 18"
          stroke="#FFFFFF"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.28, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </motion.svg>
    </div>
  );
}
