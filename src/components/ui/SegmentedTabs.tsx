'use client';

import React from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  layoutId: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  surface?: 'white' | 'muted';
  className?: string;
}

export function SegmentedTabs<T extends string>({
  layoutId,
  options,
  value,
  onChange,
  ariaLabel,
  surface = 'white',
  className,
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex max-w-full overflow-x-auto no-scrollbar flex-nowrap items-center gap-0.5 rounded-lg p-1 self-start',
        surface === 'white'
          ? 'bg-white border border-[#E4E6E1]'
          : 'bg-[#EFEFE9] border border-transparent',
        className
      )}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              'relative shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs sm:text-[13px] font-medium transition-colors cursor-pointer select-none',
              active ? 'text-white' : 'text-[#5A645E] hover:text-[#1E2521]'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-md bg-[#315C48]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
