'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Coffee,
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

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Quản lý mica', icon: LayoutGrid },
  { href: '/history', label: 'Lịch sử', icon: History },
  { href: '/reports', label: 'Báo cáo', icon: BarChart3 },
];

export function StaffShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const currentNav =
    NAV_ITEMS.find((item) => pathname?.startsWith(item.href)) ?? NAV_ITEMS[0];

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

  const handleLockCounter = () => {
    setMobileMenuOpen(false);
    clearStaffSession();
  };

  const renderSidebarContent = (isMobile: boolean, onNavigate?: () => void) => (
    <div className="flex flex-col h-full bg-white lg:rounded-xl lg:border lg:border-[#E4E6E1]">
      {/* Brand Lockup */}
      <div className="px-4 pt-5 pb-4 border-b border-[#EFEFE9]">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 group rounded-lg"
        >
          <div className="h-9 w-9 rounded-lg bg-[#315C48] text-white flex items-center justify-center group-hover:bg-[#274A39] transition-colors shrink-0">
            <Coffee className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="block font-display text-[19px] font-semibold tracking-[-0.01em] text-[#1E2521] leading-tight">
              Cà Phê Học Bài
            </span>
            <span className="block text-[11px] font-medium text-[#6C7670] mt-0.5">
              Vận hành quầy
            </span>
          </div>
        </Link>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Điều hướng chính" className="flex-1 px-2.5 py-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              onClick={onNavigate}
              className={cn(
                'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors',
                isActive
                  ? 'text-white'
                  : 'text-[#4C5550] hover:bg-[#F5F4EF] hover:text-[#1E2521]'
              )}
            >
              {isActive && (
                <motion.span
                  layoutId={isMobile ? 'mobile-nav-pill' : 'desktop-nav-pill'}
                  transition={{ type: 'spring', stiffness: 460, damping: 38 }}
                  className="absolute inset-0 rounded-lg bg-[#315C48]"
                />
              )}
              <Icon
                aria-hidden="true"
                className={cn(
                  'relative z-10 h-[17px] w-[17px] shrink-0',
                  isActive ? 'text-white' : 'text-[#747E78]'
                )}
              />
              <span className="relative z-10">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Utility Actions */}
      <div className="px-2.5 py-3 border-t border-[#EFEFE9] space-y-1">
        <button
          type="button"
          onClick={handleResetDemo}
          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#66706A] hover:bg-[#F5F4EF] hover:text-[#1E2521] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Đặt lại dữ liệu mẫu</span>
        </button>
        <button
          type="button"
          onClick={handleLockCounter}
          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#8E3535] hover:bg-[#FDF0F0] hover:text-[#B42E2E] transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Khóa quầy / Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F4EF] flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-[#315C48] focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Chuyển đến nội dung chính
      </a>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[244px] shrink-0 p-3 pr-0 sticky top-0 h-screen">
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
            className="fixed inset-0 z-50 lg:hidden flex bg-[#18211C]/40"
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
                className="absolute top-3.5 right-3 z-10 h-9 w-9 rounded-lg inline-flex items-center justify-center text-[#5A645E] hover:bg-[#F5F4EF] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              {renderSidebarContent(true, () => setMobileMenuOpen(false))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-[#E4E6E1] px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              className="h-9 w-9 -ml-1.5 inline-flex items-center justify-center rounded-lg text-[#1E2521] hover:bg-[#F5F4EF] cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="font-semibold text-[15px] text-[#1E2521] truncate">
              {currentNav.label}
            </span>
          </div>
          <span className="font-display text-sm font-semibold text-[#315C48] shrink-0">
            Cà Phê Học Bài
          </span>
        </header>

        <main
          id="main-content"
          className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-7"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
