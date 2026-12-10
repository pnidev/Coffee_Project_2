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
        className="fixed top-3 left-3 right-3 sm:top-5 sm:right-5 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2 pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-[0_12px_28px_-10px_rgba(30,37,33,0.16)]',
                t.kind === 'success' && 'border-[#C4DFCC]',
                t.kind === 'error' && 'border-[#EDC2C2]',
                t.kind === 'warning' && 'border-[#EED29E]',
                t.kind === 'info' && 'border-[#E4E6E1]'
              )}
            >
              {t.kind === 'success' && (
                <SuccessCheckAnimation size="sm" className="mt-0.5" />
              )}
              {t.kind === 'error' && (
                <XCircle
                  className="h-5 w-5 text-[#B83232] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              {t.kind === 'warning' && (
                <AlertTriangle
                  className="h-5 w-5 text-[#A85A0A] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              {t.kind === 'info' && (
                <Info
                  className="h-5 w-5 text-[#315C48] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#1E2521]">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-[#5A645E] leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Đóng thông báo"
                className="text-[#6C7670] hover:text-[#1E2521] p-1 -mr-1 rounded-lg cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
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
