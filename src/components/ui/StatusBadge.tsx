'use client';

import React from 'react';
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

const badgeStyles: Record<
  BadgeKind,
  { label: string; className: string; dotClass: string }
> = {
  available: {
    label: 'Còn trống',
    className: 'bg-[#EEF6F0] text-[#256442]',
    dotClass: 'bg-[#2E8557]',
  },
  active: {
    label: 'Đang sử dụng',
    className: 'bg-[#EEF5FC] text-[#1E5C91]',
    dotClass: 'bg-[#2D7BC0]',
  },
  warning: {
    label: 'Sắp hết giờ',
    className: 'bg-[#FEF3E2] text-[#A85507]',
    dotClass: 'bg-[#D97706]',
  },
  expired: {
    label: 'Hết giờ',
    className: 'bg-[#FDECEC] text-[#B42828]',
    dotClass: 'bg-[#DC2626]',
  },
  checked_out: {
    label: 'Đã checkout',
    className: 'bg-[#F1F2F0] text-[#525B56]',
    dotClass: 'bg-[#7A847E]',
  },
  cancelled: {
    label: 'Đã hủy',
    className: 'bg-[#FDECEC] text-[#B42828]',
    dotClass: 'bg-[#DC2626]',
  },
  initial: {
    label: 'Mua gói mới',
    className: 'bg-[#EDF3EE] text-[#2B5340]',
    dotClass: 'bg-[#315C48]',
  },
  extension: {
    label: 'Gia hạn',
    className: 'bg-[#EEF5FC] text-[#1E5C91]',
    dotClass: 'bg-[#2D7BC0]',
  },
  cash: {
    label: 'Tiền mặt',
    className: 'bg-[#F3F4F2] text-[#3E4742]',
    dotClass: 'bg-[#6A736E]',
  },
  transfer: {
    label: 'Chuyển khoản',
    className: 'bg-[#F0F4F8] text-[#2B4E73]',
    dotClass: 'bg-[#3B6E9C]',
  },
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
  const cfg = badgeStyles[kind];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap',
        cfg.className,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', cfg.dotClass)} aria-hidden="true" />
      <span>{customLabel ?? cfg.label}</span>
    </span>
  );
}
