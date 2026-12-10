'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface SlidingNumberProps {
  value: number;
  className?: string;
}

/**
 * Tactile vertical digit transition (inspired by Motion Primitives).
 * Keeps strict tabular-nums width so neighboring layout never shifts.
 */
export function SlidingNumber({ value, className }: SlidingNumberProps) {
  return (
    <span
      className={cn(
        'relative inline-flex overflow-hidden align-baseline tabular-nums',
        className
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: '45%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-45%', opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
