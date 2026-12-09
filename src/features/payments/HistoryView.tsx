'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, QrCode, Search } from 'lucide-react';
import { Receipt } from '@/types/database';
import { mockEngine } from '@/lib/mock/service';
import { QUERY_KEYS } from '@/features/micas/hooks';
import { formatVND } from '@/lib/money';
import {
  formatDateTimeHCM,
  formatTimeHCM,
  getHCMDateKey,
  getHCMDayRangeIso,
  serverClock,
} from '@/lib/time';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { SessionDetailDrawer } from '@/features/sessions/SessionDetailDrawer';
import { ReceiptQRModal } from '@/features/payments/ReceiptQRModal';
import { cn } from '@/lib/utils';

type HistoryTab = 'sessions' | 'transactions';
type RangePreset = 'today' | '7d' | '30d' | 'all';

function getPresetBounds(preset: RangePreset): { fromIso?: string; toIso?: string } {
  if (preset === 'all') return {};
  const nowMs = serverClock.nowMs();
  const todayKey = getHCMDateKey(new Date(nowMs));
  const todayBounds = getHCMDayRangeIso(todayKey);

  if (preset === 'today') {
    return { fromIso: todayBounds.from, toIso: todayBounds.to };
  }
  const days = preset === '7d' ? 6 : 29;
  const startKey = getHCMDateKey(new Date(nowMs - days * 24 * 60 * 60 * 1000));
  const startBounds = getHCMDayRangeIso(startKey);
  return { fromIso: startBounds.from, toIso: todayBounds.to };
}

export function HistoryView() {
  const [tab, setTab] = useState<HistoryTab>('sessions');
  const [rangePreset, setRangePreset] = useState<RangePreset>('7d');
  const [sessionStatus, setSessionStatus] = useState<
    'all' | 'active' | 'checked_out' | 'cancelled'
  >('all');
  const [paymentMethod, setPaymentMethod] = useState<'all' | 'cash' | 'transfer'>('all');
  const [search, setSearch] = useState('');

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  const bounds = useMemo(() => getPresetBounds(rangePreset), [rangePreset]);

  const sessionsQuery = useQuery({
    queryKey: QUERY_KEYS.sessions({
      status: sessionStatus,
      rangePreset,
      search,
    }),
    queryFn: async () =>
      mockEngine.listSessions({
        status: sessionStatus,
        fromIso: bounds.fromIso,
        toIso: bounds.toIso,
        search,
      }),
  });

  const transactionsQuery = useQuery({
    queryKey: QUERY_KEYS.transactions({
      paymentMethod,
      rangePreset,
      search,
    }),
    queryFn: async () =>
      mockEngine.listTransactions({
        paymentMethod,
        fromIso: bounds.fromIso,
        toIso: bounds.toIso,
        search,
      }),
  });

  const sessions = sessionsQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#252B28]">Lịch sử</h1>
        <p className="mt-1 text-sm text-[#626B66]">
          Tra cứu phiên sử dụng, giao dịch thanh toán, hoàn tiền và mở lại phiếu QR.
        </p>
      </div>

      {/* Top Tabs + Filters */}
      <div className="rounded-2xl bg-white border border-[#E5E8E5] p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Chế độ xem lịch sử"
            className="inline-flex rounded-xl bg-[#F4F6F4] p-1 self-start"
          >
            <button
              role="tab"
              aria-selected={tab === 'sessions'}
              type="button"
              onClick={() => setTab('sessions')}
              className={cn(
                'rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer',
                tab === 'sessions'
                  ? 'bg-[#315C48] text-white shadow-xs'
                  : 'text-[#555E59] hover:text-[#252B28]'
              )}
            >
              Danh sách phiên ({sessions.length})
            </button>
            <button
              role="tab"
              aria-selected={tab === 'transactions'}
              type="button"
              onClick={() => setTab('transactions')}
              className={cn(
                'rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer',
                tab === 'transactions'
                  ? 'bg-[#315C48] text-white shadow-xs'
                  : 'text-[#555E59] hover:text-[#252B28]'
              )}
            >
              Lịch sử giao dịch ({transactions.length})
            </button>
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-[#737B76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã phiên, mã GD, mica..."
              className="w-full h-10 rounded-xl bg-[#F7F7F4] border border-[#E5E8E5] pl-9 pr-3.5 text-sm text-[#252B28] placeholder:text-[#8A928E] focus:bg-white focus:border-[#315C48] focus:outline-none"
            />
          </div>
        </div>

        {/* Sub-filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EEF0EE]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-[#626B66] mr-1">Thời gian:</span>
            {(
              [
                { id: 'today', label: 'Hôm nay' },
                { id: '7d', label: '7 ngày qua' },
                { id: '30d', label: '30 ngày qua' },
                { id: 'all', label: 'Tất cả' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRangePreset(r.id)}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer',
                  rangePreset === r.id
                    ? 'bg-[#E9F0EA] border-[#B8D1BE] text-[#254737] font-semibold'
                    : 'bg-white border-[#E5E8E5] text-[#555E59] hover:bg-[#F7F7F4]'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>

          {tab === 'sessions' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-[#626B66] mr-1">Trạng thái:</span>
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'active', label: 'Đang sử dụng' },
                  { id: 'checked_out', label: 'Đã checkout' },
                  { id: 'cancelled', label: 'Đã hủy' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSessionStatus(s.id)}
                  className={cn(
                    'rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer',
                    sessionStatus === s.id
                      ? 'bg-[#E9F0EA] border-[#B8D1BE] text-[#254737] font-semibold'
                      : 'bg-white border-[#E5E8E5] text-[#555E59] hover:bg-[#F7F7F4]'
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-[#626B66] mr-1">Phương thức:</span>
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'cash', label: 'Tiền mặt' },
                  { id: 'transfer', label: 'Chuyển khoản' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={cn(
                    'rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer',
                    paymentMethod === m.id
                      ? 'bg-[#E9F0EA] border-[#B8D1BE] text-[#254737] font-semibold'
                      : 'bg-white border-[#E5E8E5] text-[#555E59] hover:bg-[#F7F7F4]'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: SESSIONS LIST */}
      {tab === 'sessions' && (
        <div className="rounded-2xl bg-white border border-[#E5E8E5] overflow-hidden shadow-[0_1px_2px_rgba(37,43,40,0.03)]">
          {sessions.length === 0 ? (
            <div className="py-14 px-4 text-center text-sm text-[#626B66]">
              Không có phiên sử dụng nào trong khoảng thời gian đã chọn.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEF0EE] bg-[#FAFBFA] text-[11px] font-semibold uppercase tracking-wider text-[#626B66]">
                      <th className="py-3.5 px-4">Mã phiên</th>
                      <th className="py-3.5 px-4">Mica</th>
                      <th className="py-3.5 px-4">Bắt đầu</th>
                      <th className="py-3.5 px-4">Checkout / Hủy</th>
                      <th className="py-3.5 px-4">Hết hạn cuối</th>
                      <th className="py-3.5 px-4 text-right">Đã thu / Hoàn</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 text-right">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F0] text-sm">
                    {sessions.map((s) => (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedSessionId(s.id)}
                        className="hover:bg-[#F7F9F7] transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#252B28]">
                          {s.session_code}
                          <span className="block font-sans font-normal text-[11px] text-[#626B66] mt-0.5">
                            {s.tx_count} giao dịch
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#252B28] tabular-nums">
                          Mica {s.mica_code}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#3C4540] tabular-nums">
                          {formatDateTimeHCM(s.started_at)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#3C4540] tabular-nums">
                          {s.checked_out_at
                            ? formatDateTimeHCM(s.checked_out_at)
                            : s.cancelled_at
                              ? formatDateTimeHCM(s.cancelled_at)
                              : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-[#252B28] tabular-nums">
                          {formatDateTimeHCM(s.expires_at)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          <span className="font-semibold text-[#315C48]">
                            {formatVND(s.total_paid_vnd)}
                          </span>
                          {s.total_refunded_vnd > 0 && (
                            <span className="block text-xs font-medium text-[#C93B3B]">
                              -{formatVND(s.total_refunded_vnd)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge kind={s.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#315C48]">
                            Xem
                            <ChevronRight className="h-4 w-4" />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List (no horizontal overflow) */}
              <div className="md:hidden divide-y divide-[#EEF0EE]">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSessionId(s.id)}
                    className="w-full p-4 text-left hover:bg-[#F7F9F7] transition-colors space-y-2.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-[#252B28] tabular-nums">
                          Mica {s.mica_code}
                        </span>
                        <span className="font-mono text-xs text-[#626B66]">
                          {s.session_code}
                        </span>
                      </div>
                      <StatusBadge kind={s.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-[#626B66]">
                      <div>
                        Bắt đầu:{' '}
                        <span className="font-medium text-[#252B28] tabular-nums">
                          {formatDateTimeHCM(s.started_at)}
                        </span>
                      </div>
                      <div>
                        Hết hạn:{' '}
                        <span className="font-medium text-[#252B28] tabular-nums">
                          {formatTimeHCM(s.expires_at)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-[#626B66]">{s.tx_count} giao dịch</span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="font-bold text-[#315C48]">
                          {formatVND(s.total_paid_vnd)}
                        </span>
                        {s.total_refunded_vnd > 0 && (
                          <span className="text-[#C93B3B] font-semibold">
                            (Hoàn {formatVND(s.total_refunded_vnd)})
                          </span>
                        )}
                        <ChevronRight className="h-4 w-4 text-[#737B76]" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: TRANSACTIONS LIST */}
      {tab === 'transactions' && (
        <div className="rounded-2xl bg-white border border-[#E5E8E5] overflow-hidden shadow-[0_1px_2px_rgba(37,43,40,0.03)]">
          {transactions.length === 0 ? (
            <div className="py-14 px-4 text-center text-sm text-[#626B66]">
              Không có giao dịch thanh toán nào phù hợp với bộ lọc.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEF0EE] bg-[#FAFBFA] text-[11px] font-semibold uppercase tracking-wider text-[#626B66]">
                      <th className="py-3.5 px-4">Mã GD / Phiên</th>
                      <th className="py-3.5 px-4">Mica</th>
                      <th className="py-3.5 px-4">Loại & Gói</th>
                      <th className="py-3.5 px-4">Phương thức</th>
                      <th className="py-3.5 px-4">Thanh toán lúc</th>
                      <th className="py-3.5 px-4">Khoảng áp dụng</th>
                      <th className="py-3.5 px-4 text-right">Số tiền</th>
                      <th className="py-3.5 px-4 text-right">Phiếu QR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F0] text-sm">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#FAFBFA] transition-colors">
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-xs font-semibold text-[#252B28]">
                            {tx.tx_code}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedSessionId(tx.session_id)}
                            className="block font-mono text-[11px] text-[#315C48] hover:underline mt-0.5 cursor-pointer"
                          >
                            {tx.session_code}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#252B28] tabular-nums">
                          Mica {tx.mica_code}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge kind={tx.type} />
                          <span className="block text-xs text-[#4D5651] mt-1 font-medium">
                            {tx.package_name}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge kind={tx.payment_method} />
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#3C4540] tabular-nums">
                          {formatDateTimeHCM(tx.paid_at)}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-[#252B28] tabular-nums">
                          {formatTimeHCM(tx.period_start)} – {formatTimeHCM(tx.period_end)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          <span className="font-bold text-[#315C48]">
                            {formatVND(tx.amount_vnd)}
                          </span>
                          {tx.refunded_vnd > 0 && (
                            <span className="block text-xs font-semibold text-[#C93B3B]">
                              Hoàn -{formatVND(tx.refunded_vnd)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {tx.receipt && (
                            <Button
                              variant="subtle"
                              size="sm"
                              leftIcon={<QrCode className="h-3.5 w-3.5" />}
                              onClick={() => setSelectedReceipt(tx.receipt!)}
                            >
                              Hiển thị QR
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Card List */}
              <div className="lg:hidden divide-y divide-[#EEF0EE]">
                {transactions.map((tx) => (
                  <div key={tx.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#252B28] tabular-nums">
                            Mica {tx.mica_code}
                          </span>
                          <StatusBadge kind={tx.type} />
                        </div>
                        <p className="mt-1 font-mono text-xs text-[#626B66]">
                          {tx.tx_code} ·{' '}
                          <button
                            type="button"
                            onClick={() => setSelectedSessionId(tx.session_id)}
                            className="text-[#315C48] underline cursor-pointer"
                          >
                            {tx.session_code}
                          </button>
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="text-base font-bold text-[#315C48]">
                          {formatVND(tx.amount_vnd)}
                        </span>
                        {tx.refunded_vnd > 0 && (
                          <span className="block text-xs font-semibold text-[#C93B3B]">
                            Hoàn -{formatVND(tx.refunded_vnd)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#626B66]">
                      <StatusBadge kind={tx.payment_method} />
                      <span className="font-medium text-[#252B28]">{tx.package_name}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {formatTimeHCM(tx.period_start)} – {formatTimeHCM(tx.period_end)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F3F1]">
                      <span className="text-xs text-[#626B66] tabular-nums">
                        {formatDateTimeHCM(tx.paid_at)}
                      </span>
                      {tx.receipt && (
                        <Button
                          variant="subtle"
                          size="sm"
                          leftIcon={<QrCode className="h-3.5 w-3.5" />}
                          onClick={() => setSelectedReceipt(tx.receipt!)}
                        >
                          Xem phiếu / QR
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Session Detail Drawer & Reopen QR Modal */}
      <SessionDetailDrawer
        sessionId={selectedSessionId}
        onClose={() => setSelectedSessionId(null)}
        onOpenReceiptQR={(receipt) => setSelectedReceipt(receipt)}
      />

      <ReceiptQRModal
        receipt={selectedReceipt}
        isJustPaid={false}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
}
