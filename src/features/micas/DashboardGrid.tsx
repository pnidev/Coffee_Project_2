'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { DashboardMica, Receipt } from '@/types/database';
import { WARNING_THRESHOLD_MS } from '@/lib/time';
import { mockEngine } from '@/lib/mock/service';
import { QUERY_KEYS, useDashboardMicas, useLiveNow } from './hooks';
import { MicaStats } from './MicaStats';
import { MicaCard } from './MicaCard';
import { StartSessionDialog } from '@/features/sessions/StartSessionDialog';
import { ExtendDialog } from '@/features/sessions/ExtendDialog';
import { CheckoutDialog } from '@/features/sessions/CheckoutDialog';
import { CancelDialog } from '@/features/sessions/CancelDialog';
import { SessionDetailDrawer } from '@/features/sessions/SessionDetailDrawer';
import { ReceiptQRModal } from '@/features/payments/ReceiptQRModal';
import { useToast } from '@/components/ui/ToastProvider';
import { cn } from '@/lib/utils';

type FilterTab = 'all' | 'active' | 'warning' | 'available';

export function DashboardGrid() {
  const { data: micas = [], isLoading } = useDashboardMicas();
  const nowMs = useLiveNow(1000);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  const [startTarget, setStartTarget] = useState<DashboardMica | null>(null);
  const [extendTarget, setExtendTarget] = useState<DashboardMica | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<DashboardMica | null>(null);
  const [cancelTarget, setCancelTarget] = useState<DashboardMica | null>(null);
  const [detailSessionId, setDetailSessionId] = useState<string | null>(null);
  const [qrState, setQrState] = useState<{
    receipt: Receipt;
    isJustPaid: boolean;
  } | null>(null);

  // Background check simulating server pg_cron auto-checkout & 15-min warning
  useEffect(() => {
    const tick = () => {
      const { autoCheckedOutMicas, newlyWarnedMicas } =
        mockEngine.runAutoMaintenanceTick();

      if (autoCheckedOutMicas.length > 0) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboardMicas });
        queryClient.invalidateQueries({ queryKey: ['sessions'] });
        showToast({
          kind: 'info',
          title: `Tự động checkout: Mica ${autoCheckedOutMicas.join(', ')}`,
          description: 'Phiên đã hết giờ và thẻ mica đã trở về trạng thái trống.',
        });
      }

      if (newlyWarnedMicas.length > 0) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboardMicas });
        showToast({
          kind: 'warning',
          title: `Sắp hết giờ: Mica ${newlyWarnedMicas.join(', ')}`,
          description: 'Còn dưới 15 phút, vui lòng thông báo cho khách.',
        });
      }
    };

    const id = window.setInterval(tick, 5_000);
    return () => window.clearInterval(id);
  }, [queryClient, showToast]);

  const counts = useMemo(() => {
    let active = 0;
    let warning = 0;
    let available = 0;
    for (const m of micas) {
      if (!m.active_session) {
        available++;
      } else {
        active++;
        const rem = Date.parse(m.active_session.expires_at) - nowMs;
        if (rem <= WARNING_THRESHOLD_MS) warning++;
      }
    }
    return { total: micas.length || 20, active, warning, available };
  }, [micas, nowMs]);

  const filteredMicas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return micas.filter((m) => {
      if (q) {
        const label = `mica ${m.mica_code} ${m.mica_code}`.toLowerCase();
        if (!label.includes(q)) return false;
      }
      if (filter === 'available') return !m.active_session;
      if (filter === 'active') return Boolean(m.active_session);
      if (filter === 'warning') {
        if (!m.active_session) return false;
        return Date.parse(m.active_session.expires_at) - nowMs <= WARNING_THRESHOLD_MS;
      }
      return true;
    });
  }, [micas, filter, search, nowMs]);

  const findMicaById = (micaId: number) =>
    micas.find((m) => m.mica_id === micaId) ?? null;

  return (
    <div className="space-y-6">
      {/* Clean Page Header (uxui.pdf 4.1) */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#252B28]">Tổng quan</h1>
        <p className="mt-1 text-sm text-[#626B66]">
          Theo dõi trạng thái và thời gian sử dụng của 20 mica.
        </p>
      </div>

      {/* Unified Stat Strip */}
      <MicaStats
        total={counts.total}
        active={counts.active}
        available={counts.available}
        warningCount={counts.warning}
      />

      {/* Clean Filter & Search Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Lọc trạng thái mica"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-white border border-[#E6E9E6] p-1 self-start"
        >
          {(
            [
              { id: 'all', label: `Tất cả (${counts.total})` },
              { id: 'active', label: `Đang sử dụng (${counts.active})` },
              { id: 'warning', label: `Sắp hết giờ (${counts.warning})` },
              { id: 'available', label: `Còn trống (${counts.available})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-[#315C48] text-white'
                    : 'text-[#5A635E] hover:bg-[#F4F5F2] hover:text-[#252B28]'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="h-4 w-4 text-[#7A847E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã mica..."
            aria-label="Tìm mã mica"
            className="w-full h-9 rounded-xl bg-white border border-[#E6E9E6] pl-9 pr-3 text-sm text-[#252B28] placeholder:text-[#8E9691] focus:border-[#315C48] focus:outline-none"
          />
        </div>
      </div>

      {/* 20-Mica Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1680px]:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[172px] rounded-2xl bg-white border border-[#E6E9E6] animate-pulse"
            />
          ))}
        </div>
      ) : filteredMicas.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E6E9E6] py-12 px-4 text-center">
          <p className="text-sm text-[#626B66]">
            Không có thẻ mica nào phù hợp với bộ lọc.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSearch('');
            }}
            className="mt-2 text-xs font-medium text-[#315C48] hover:underline cursor-pointer"
          >
            Hiển thị tất cả
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1680px]:grid-cols-5 gap-4">
          {filteredMicas.map((mica) => (
            <MicaCard
              key={mica.mica_id}
              mica={mica}
              nowMs={nowMs}
              onStart={(m) => setStartTarget(m)}
              onExtend={(m) => setExtendTarget(m)}
              onCheckout={(m) => setCheckoutTarget(m)}
              onCancel={(m) => setCancelTarget(m)}
              onOpenDetail={(sid) => setDetailSessionId(sid)}
            />
          ))}
        </div>
      )}

      {/* Modals & Drawer */}
      <StartSessionDialog
        mica={startTarget}
        onClose={() => setStartTarget(null)}
        onSuccess={(receipt) => setQrState({ receipt, isJustPaid: true })}
      />

      <ExtendDialog
        mica={extendTarget}
        onClose={() => setExtendTarget(null)}
        onSuccess={(receipt) => setQrState({ receipt, isJustPaid: true })}
      />

      <CheckoutDialog
        mica={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
      />

      <CancelDialog mica={cancelTarget} onClose={() => setCancelTarget(null)} />

      <SessionDetailDrawer
        sessionId={detailSessionId}
        onClose={() => setDetailSessionId(null)}
        onOpenReceiptQR={(receipt) => setQrState({ receipt, isJustPaid: false })}
        onQuickExtend={(micaId) => setExtendTarget(findMicaById(micaId))}
        onQuickCheckout={(micaId) => setCheckoutTarget(findMicaById(micaId))}
        onQuickCancel={(micaId) => setCancelTarget(findMicaById(micaId))}
      />

      <ReceiptQRModal
        receipt={qrState?.receipt ?? null}
        isJustPaid={qrState?.isJustPaid ?? false}
        onClose={() => setQrState(null)}
      />
    </div>
  );
}
