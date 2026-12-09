'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Coffee,
  History,
  LayoutGrid,
  Menu,
  RotateCcw,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { mockEngine } from '@/lib/mock/service';
import { useToast } from '@/components/ui/ToastProvider';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Tổng quan', icon: LayoutGrid },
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

  const handleResetDemo = () => {
    mockEngine.resetDemoData();
    queryClient.invalidateQueries();
    showToast({
      kind: 'info',
      title: 'Đã đặt lại dữ liệu mẫu',
    });
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full bg-white">
      {/* Clean Brand Header */}
      <div className="px-5 pt-6 pb-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5 group"
        >
          <div className="h-9 w-9 rounded-xl bg-[#315C48] text-white flex items-center justify-center group-hover:bg-[#274A39] transition-colors shrink-0">
            <Coffee className="h-[18px] w-[18px]" />
          </div>
          <span className="text-[17px] font-bold tracking-tight text-[#252B28]">
            CoffeeTime
          </span>
        </Link>
      </div>

      {/* Navigation — strictly functional items only */}
      <nav aria-label="Điều hướng chính" className="flex-1 px-3 py-2 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-colors',
                isActive
                  ? 'bg-[#315C48] text-white'
                  : 'text-[#4F5853] hover:bg-[#F4F5F2] hover:text-[#252B28]'
              )}
            >
              <Icon
                className={cn(
                  'h-[18px] w-[18px] shrink-0',
                  isActive ? 'text-white' : 'text-[#737B76]'
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Discreet mock-data reset action only (no staff profile) */}
      <div className="px-3 py-4 border-t border-[#F0F1EE]">
        <button
          type="button"
          onClick={handleResetDemo}
          className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[#737B76] hover:bg-[#F4F5F2] hover:text-[#252B28] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Đặt lại dữ liệu mẫu</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F4] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-[#EAECE8] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#18211C]/40"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-64 max-w-[80vw] h-full shadow-xl relative">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Đóng menu"
              className="absolute top-4 right-3 z-10 h-9 w-9 rounded-xl inline-flex items-center justify-center text-[#626B66] hover:bg-[#F3F5F3]"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-[#EAECE8] px-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu điều hướng"
            className="h-9 w-9 -ml-1 inline-flex items-center justify-center rounded-xl text-[#252B28] hover:bg-[#F3F5F3] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-[15px] text-[#252B28]">
            {currentNav.label}
          </span>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 py-6 sm:px-6 lg:px-9 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
