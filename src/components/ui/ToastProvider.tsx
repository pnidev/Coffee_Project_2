'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SuccessCheckAnimation } from './SuccessCheckAnimation';

type ToastKind = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-[60] flex flex-col gap-2 pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-[0_12px_28px_-8px_rgba(24,33,28,0.16)]',
                t.kind === 'success' && 'border-[#BFE0CA]',
                t.kind === 'error' && 'border-[#F2BFBF]',
                t.kind === 'warning' && 'border-[#F5D2A0]',
                t.kind === 'info' && 'border-[#DCE1DE]'
              )}
            >
              {t.kind === 'success' && <SuccessCheckAnimation size="sm" className="mt-0.5" />}
              {t.kind === 'error' && (
                <XCircle className="h-5 w-5 text-[#C93B3B] shrink-0 mt-0.5" />
              )}
              {t.kind === 'warning' && (
                <AlertTriangle className="h-5 w-5 text-[#C26A0E] shrink-0 mt-0.5" />
              )}
              {t.kind === 'info' && (
                <Info className="h-5 w-5 text-[#315C48] shrink-0 mt-0.5" />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#252B28]">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-[#626B66] leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Đóng thông báo"
                className="text-[#737B76] hover:text-[#252B28] p-0.5 rounded-lg cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
