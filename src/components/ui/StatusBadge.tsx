'use client';

import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export type BadgeKind =
  | 'available'
  | 'active'
  | 'warning'
  | 'expired'
  | 'checked_out'
  | 'cancelled'
  | 'initial'
  | 'extension'
  | 'cash'
  | 'transfer';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium leading-5 whitespace-nowrap',
  {
    variants: {
      kind: {
        // Real operational states (with calm semantic dot)
        available: 'bg-[#ECF4EE] text-[#245C40]',
        active: 'bg-[#EDF5FB] text-[#1B5889]',
        warning: 'bg-[#FEF5E2] text-[#9A5008]',
        expired: 'bg-[#FDF0F0] text-[#B02A2A]',
        checked_out: 'bg-[#F0F1EE] text-[#4E5752]',
        cancelled: 'bg-[#FDF0F0] text-[#B02A2A]',
        // Quiet category tags (no status dot — calmer in dense tables)
        initial: 'bg-[#EFF4F0] text-[#2B513E]',
        extension: 'bg-[#EFF5FA] text-[#1F5582]',
        cash: 'bg-[#F3F3EF] text-[#3F4843]',
        transfer: 'bg-[#F3F5F8] text-[#2D4D6E]',
      },
    },
  }
);

const dotColors: Partial<Record<BadgeKind, string>> = {
  available: 'bg-[#2C7A52]',
  active: 'bg-[#2672B2]',
  warning: 'bg-[#D99A42]',
  expired: 'bg-[#C93636]',
  checked_out: 'bg-[#7A847E]',
  cancelled: 'bg-[#C93636]',
};

const defaultLabels: Record<BadgeKind, string> = {
  available: 'Còn trống',
  active: 'Đang sử dụng',
  warning: 'Sắp hết giờ',
  expired: 'Hết giờ',
  checked_out: 'Đã checkout',
  cancelled: 'Đã hủy',
  initial: 'Mua gói mới',
  extension: 'Gia hạn',
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản',
};

export function StatusBadge({
  kind,
  customLabel,
  className,
}: {
  kind: BadgeKind;
  customLabel?: string;
  className?: string;
}) {
  const dot = dotColors[kind];
  return (
    <span className={cn(badgeVariants({ kind }), className)}>
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', dot)}
          aria-hidden="true"
        />
      )}
      <span>{customLabel ?? defaultLabels[kind]}</span>
    </span>
  );
}
