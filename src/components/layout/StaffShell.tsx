'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  History,
  LayoutGrid,
  LogOut,
  Menu,
  RotateCcw,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { mockEngine } from '@/lib/mock/service';
import { useToast } from '@/components/ui/ToastProvider';
import { lockBodyScroll } from '@/components/ui/scrollLock';
import { clearStaffSession } from '@/lib/auth/staffAuth';
import { isSupabaseMode } from '@/lib/supabase/config';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Quản lý mica', icon: LayoutGrid },
  { href: '/history', label: 'Lịch sử', icon: History },
  { href: '/reports', label: 'Báo cáo', icon: BarChart3 },
];

const NAV_ITEM_HEIGHT = 48; // h-12
const NAV_ITEM_GAP = 8; // gap-2
const NAV_SLOT_STEP = NAV_ITEM_HEIGHT + NAV_ITEM_GAP;

export function StaffShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const effectiveHref = pendingHref ?? pathname ?? '/dashboard';
  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => effectiveHref.startsWith(item.href))
  );
  const currentNav = NAV_ITEMS[activeIndex] ?? NAV_ITEMS[0];

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const unlock = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unlock();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleResetDemo = () => {
    mockEngine.resetDemoData();
    queryClient.invalidateQueries();
    showToast({
      kind: 'info',
      title: 'Đã đặt lại dữ liệu mẫu',
    });
    setMobileMenuOpen(false);
  };

  const handleLockCounter = async () => {
    setMobileMenuOpen(false);
    if (isSupabaseMode()) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
        });
      } catch {
        // Proceed with client lock even if offline
      }
    }
    clearStaffSession();
  };

  const renderSidebarContent = (isMobile: boolean, onNavigate?: () => void) => (
    <div className="flex flex-col h-full bg-[#244736] text-white">
      {/* Brand Wordmark — clean typography without icon */}
      <div className="px-6 pt-7 pb-5 border-b border-white/10">
        <Link
          href="/dashboard"
          onClick={() => {
            setPendingHref('/dashboard');
            onNavigate?.();
          }}
          className="block rounded-lg"
        >
          <span className="block font-display text-[21px] font-semibold tracking-[-0.01em] text-white leading-tight truncate">
            Cà Phê Học Bài
          </span>
          <span className="block text-[11px] font-medium text-[#B3C8BC] mt-1">
            Vận hành quầy
          </span>
        </Link>
      </div>

      {/* Primary Navigation: Smooth GPU translateY concave active tab on Desktop */}
      <nav
        aria-label="Điều hướng chính"
        className={cn('flex-1 py-6', isMobile ? 'px-3' : 'pl-4 pr-0')}
      >
        <div className="relative flex flex-col gap-2">
          {/* Persistent sliding active indicator — glides smoothly via transform without remounting */}
          {isMobile ? (
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ y: activeIndex * NAV_SLOT_STEP }}
              transition={{
                type: 'spring',
                stiffness: 380,
                damping: 32,
                mass: 0.85,
              }}
              className="pointer-events-none absolute top-0 inset-x-0 h-12 rounded-xl bg-[#ECEAE2] will-change-transform"
            />
          ) : (
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ y: activeIndex * NAV_SLOT_STEP }}
              transition={{
                type: 'spring',
                stiffness: 380,
                damping: 32,
                mass: 0.85,
              }}
              className="pointer-events-none absolute top-0 left-0 -right-px h-12 rounded-l-full bg-[#ECEAE2] will-change-transform"
            >
              {/* Top-right concave fillet seamlessly joining the #ECEAE2 canvas */}
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                className="absolute -top-[19px] right-0 h-5 w-5"
              >
                <path
                  d="M20 0 L20 20 L0 20 A20 20 0 0 0 20 0 Z"
                  fill="#ECEAE2"
                />
              </svg>
              {/* Bottom-right concave fillet */}
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                className="absolute -bottom-[19px] right-0 h-5 w-5"
              >
                <path
                  d="M20 20 L20 0 L0 0 A20 20 0 0 1 20 20 Z"
                  fill="#ECEAE2"
                />
              </svg>
            </motion.div>
          )}

          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = idx === activeIndex;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setPendingHref(item.href);
                  onNavigate?.();
                }}
                className={cn(
                  'group relative z-10 flex h-12 items-center gap-3.5 text-[14px] transition-colors duration-200',
                  isMobile ? 'rounded-xl px-4' : 'rounded-l-full pl-5 pr-6',
                  isActive
                    ? 'text-[#111312] font-semibold'
                    : 'text-white/90 font-medium hover:text-white'
                )}
              >
                {!isActive && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute inset-y-0.5 bg-white/0 group-hover:bg-white/[0.08] transition-colors duration-200',
                      isMobile ? 'inset-x-0 rounded-xl' : 'left-0 right-3 rounded-full'
                    )}
                  />
                )}
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'relative z-10 h-[18px] w-[18px] shrink-0 transition-colors duration-200',
                    isActive
                      ? 'text-[#244736]'
                      : 'text-[#E5B863] group-hover:text-[#F4D28A]'
                  )}
                />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Bottom Utility Actions */}
      <div className="px-3.5 py-4 border-t border-white/10 space-y-1">
        {!isSupabaseMode() && (
          <button
            type="button"
            onClick={handleResetDemo}
            className="group w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-white/80 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw
              className="h-3.5 w-3.5 shrink-0 text-[#E5B863] group-hover:text-[#F4D28A] transition-colors"
              aria-hidden="true"
            />
            <span>Đặt lại dữ liệu mẫu</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleLockCounter}
          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#F4B8B8] hover:bg-[#B83232]/25 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Khóa quầy / Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#ECEAE2] lg:bg-[#244736] flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-[#244736] focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Chuyển đến nội dung chính
      </a>

      {/* Flush Full-Height Deep Forest Green Desktop Sidebar */}
      <aside className="hidden lg:block w-[244px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 lg:hidden flex bg-[#111B16]/50"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <motion.div
              key="mobile-drawer-panel"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-64 max-w-[80vw] h-full shadow-xl relative overscroll-contain"
            >
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="absolute top-4 right-3 z-10 h-9 w-9 rounded-lg inline-flex items-center justify-center text-[#E5B863] hover:bg-white/10 hover:text-[#F4D28A] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              {renderSidebarContent(true, () => setMobileMenuOpen(false))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Framed Inside Rounded Canvas */}
      <div className="flex-1 min-w-0 flex flex-col lg:py-3 lg:pr-3">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#244736] text-white px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              className="h-9 w-9 -ml-1.5 inline-flex items-center justify-center rounded-lg text-[#E5B863] hover:bg-white/10 cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="font-semibold text-[15px] text-white truncate">
              {currentNav.label}
            </span>
          </div>
          <span className="font-display text-sm font-semibold text-white shrink-0">
            Cà Phê Học Bài
          </span>
        </header>

        <div className="flex-1 bg-[#ECEAE2] lg:rounded-[26px] flex flex-col">
          <main
            id="main-content"
            className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-7"
          >
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </main>
        </div>
      </div>
    </div>
  );
}
