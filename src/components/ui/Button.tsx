'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'subtle'
  | 'ghost'
  | 'danger'
  | 'danger-outline';

export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#315C48] text-white hover:bg-[#274A39] active:bg-[#1E3B2D] shadow-xs border border-transparent disabled:bg-[#315C48]/50',
  secondary:
    'bg-white text-[#252B28] border border-[#DCE1DD] hover:bg-[#F7F7F4] active:bg-[#ECEFED] disabled:text-[#9CA39F]',
  subtle:
    'bg-[#E9F0EA] text-[#315C48] border border-[#CFE0D2] hover:bg-[#DCE8DE] active:bg-[#CFE0D2] disabled:opacity-50',
  ghost:
    'bg-transparent text-[#4D5651] border border-transparent hover:bg-[#F0F2F0] active:bg-[#E5E8E5] disabled:opacity-50',
  danger:
    'bg-[#C93B3B] text-white hover:bg-[#AE2E2E] active:bg-[#932424] shadow-xs border border-transparent disabled:bg-[#C93B3B]/50',
  'danger-outline':
    'bg-white text-[#B83232] border border-[#F0C8C8] hover:bg-[#FDF2F2] active:bg-[#FCE4E4] disabled:opacity-50',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs font-medium rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm font-medium rounded-xl gap-2',
  lg: 'h-12 px-5 text-sm font-semibold rounded-xl gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leftIcon,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed select-none',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : leftIcon ? (
          <span className="shrink-0 flex items-center">{leftIcon}</span>
        ) : null}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
