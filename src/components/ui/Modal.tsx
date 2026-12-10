'use client';

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { lockBodyScroll } from './scrollLock';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  preventBackdropClose?: boolean;
  hideHeader?: boolean;
  mobileCentered?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'sm:max-w-lg',
  preventBackdropClose = false,
  hideHeader = false,
  mobileCentered = false,
}: ModalProps) {
  const isCenteredOnMobile = mobileCentered || hideHeader;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const unlock = lockBodyScroll();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !preventBackdropClose) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unlock();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, preventBackdropClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className={cn(
            'fixed inset-0 z-50 flex justify-center bg-[#18211C]/42',
            isCenteredOnMobile
              ? 'items-center p-4'
              : 'items-end sm:items-center p-0 sm:p-4'
          )}
          role="dialog"
          aria-modal="true"
          aria-labelledby={hideHeader ? undefined : 'modal-title'}
          aria-label={hideHeader ? title : undefined}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !preventBackdropClose) {
              onClose();
            }
          }}
        >
          <motion.div
            key="modal-panel"
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'w-full bg-white text-[#252B28] border border-[#E5E8E5] shadow-[0_20px_50px_-16px_rgba(24,33,28,0.22)] flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden',
              isCenteredOnMobile
                ? 'rounded-2xl max-w-[360px] sm:max-w-md'
                : 'rounded-t-2xl sm:rounded-2xl',
              maxWidthClass
            )}
          >
            {/* Mobile sheet handle (only for bottom-sheet modals) */}
            {!isCenteredOnMobile && (
              <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
                <div className="h-1 w-10 rounded-full bg-[#D7DDD9]" />
              </div>
            )}

            {/* Header */}
            {!hideHeader && (
              <div className="flex items-start justify-between gap-4 px-5 pt-3.5 pb-4 sm:px-6 sm:pt-5 border-b border-[#EEF0EE]">
                <div className="min-w-0">
                  <h2
                    id="modal-title"
                    className="text-lg font-semibold tracking-tight text-[#252B28] leading-snug"
                  >
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-0.5 text-sm text-[#626B66] leading-relaxed">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng hộp thoại"
                  className="h-9 w-9 -mr-1.5 -mt-1 inline-flex items-center justify-center rounded-xl text-[#626B66] hover:bg-[#F3F5F3] hover:text-[#252B28] transition-colors cursor-pointer shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            )}

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="px-5 py-4 sm:px-6 border-t border-[#EEF0EE] bg-[#FAFAF7] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
