'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, QrCode } from 'lucide-react';
import { Receipt } from '@/types/database';
import {
  formatDateTimeHCM,
  getHCMDateKey,
  serverClock,
} from '@/lib/time';
import { formatVND } from '@/lib/money';
import {
  ReportPeriodSpec,
  TimeBucketRow,
} from './reportCalculations';
import { fetchReportDataset } from './reportDataService';
import { ExportExcelModal } from './ExportExcelModal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { ReceiptQRModal } from '@/features/payments/ReceiptQRModal';
import { cn } from '@/lib/utils';

type ReportMode = ReportPeriodSpec['type'];
type DetailTab = 'transactions' | 'refunds';

const YEAR_OPTIONS = [2025, 2026, 2027];
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);

export function ReportsView() {
  const todayKey = useMemo(() => getHCMDateKey(serverClock.nowDate()), []);
  const defaultYear = Number(todayKey.slice(0, 4)) || 2026;
  const defaultMonth = Number(todayKey.slice(5, 7)) || 12;

  // Draft controls (staff selects period -> clicks "Xem báo cáo" or switches tab)
  const [draftMode, setDraftMode] = useState<ReportMode>('monthly');
  const [draftDate, setDraftDate] = useState(todayKey);
  const [draftMonth, setDraftMonth] = useState(defaultMonth);
  const [draftYear, setDraftYear] = useState(defaultYear);
  const [draftFrom, setDraftFrom] = useState(`${defaultYear}-${String(defaultMonth).padStart(2, '0')}-01`);
  const [draftTo, setDraftTo] = useState(todayKey);

  // Active applied period
  const [activePeriod, setActivePeriod] = useState<ReportPeriodSpec>({
    type: 'monthly',
    year: defaultYear,
    month: defaultMonth,
  });

  const [detailTab, setDetailTab] = useState<DetailTab>('transactions');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  const buildSpecFromDraft = (modeOverride?: ReportMode): ReportPeriodSpec => {
    const m = modeOverride ?? draftMode;
    if (m === 'daily') return { type: 'daily', date: draftDate || todayKey };
    if (m === 'monthly') return { type: 'monthly', year: draftYear, month: draftMonth };
    if (m === 'yearly') return { type: 'yearly', year: draftYear };
    return {
      type: 'custom',
      fromDate: draftFrom || todayKey,
      toDate: draftTo || todayKey,
    };
  };

  const handleSwitchMode = (mode: ReportMode) => {
    setDraftMode(mode);
    setActivePeriod(buildSpecFromDraft(mode));
  };

  const handleApplyReport = () => {
    setActivePeriod(buildSpecFromDraft());
  };

  const { data: dataset, isLoading } = useQuery({
    queryKey: ['report_dataset', activePeriod],
    queryFn: () => fetchReportDataset(activePeriod),
  });

  const chartMeta = useMemo<{
    title: string;
    subtitle: string;
    rows: TimeBucketRow[];
  }>(() => {
    if (!dataset) return { title: '', subtitle: '', rows: [] };
    if (dataset.period.type === 'daily') {
      return {
        title: 'Doanh thu theo giờ trong ngày',
        subtitle: `Khung giờ 00:00 – 23:00 · Ngày ${dataset.periodLabel}`,
        rows: dataset.hourly_series,
      };
    }
    if (dataset.period.type === 'monthly') {
      return {
        title: 'Doanh thu theo từng ngày trong tháng',
        subtitle: `${dataset.periodLabel} · ${dataset.summary.active_days_count} ngày có phát sinh giao dịch`,
        rows: dataset.daily_series,
      };
    }
    if (dataset.period.type === 'yearly') {
      return {
        title: 'Doanh thu 12 tháng trong năm',
        subtitle: `${dataset.periodLabel} · So sánh doanh thu thực tế giữa các tháng`,
        rows: dataset.monthly_series,
      };
    }
    return {
      title: 'Doanh thu theo ngày',
      subtitle: `Khoảng ${dataset.periodLabel}`,
      rows: dataset.daily_series,
    };
  }, [dataset]);

  const maxBarValue = useMemo(() => {
    if (chartMeta.rows.length === 0) return 1;
    return Math.max(
      1,
      ...chartMeta.rows.map((r) => Math.max(r.collected_vnd, r.net_vnd))
    );
  }, [chartMeta.rows]);

  const s = dataset?.summary;
  const paymentTotal = (s?.cash_vnd ?? 0) + (s?.transfer_vnd ?? 0);
  const cashPct =
    paymentTotal > 0 ? Math.round(((s?.cash_vnd ?? 0) / paymentTotal) * 100) : 0;
  const transferPct = paymentTotal > 0 ? 100 - cashPct : 0;

  return (
    <div className="space-y-6">
      {/* Header (Spec 4.1) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#252B28]">
            Báo cáo doanh thu
          </h1>
          <p className="mt-1 text-sm text-[#626B66]">
            Theo dõi doanh thu, giao dịch và hoàn tiền.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<FileSpreadsheet className="h-4 w-4" />}
          onClick={() => setExportModalOpen(true)}
          className="self-start sm:self-auto"
        >
          Xuất Excel
        </Button>
      </div>

      {/* Period Selector Bar (Spec 4.2 & 4.3) */}
      <div className="rounded-2xl bg-white border border-[#E6E9E6] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Loại báo cáo"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F5F2] p-1 self-start"
        >
          {(
            [
              { id: 'daily', label: 'Báo cáo ngày' },
              { id: 'monthly', label: 'Báo cáo tháng' },
              { id: 'yearly', label: 'Báo cáo năm' },
              { id: 'custom', label: 'Tùy chọn' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={draftMode === item.id}
              type="button"
              onClick={() => handleSwitchMode(item.id)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer',
                draftMode === item.id
                  ? 'bg-[#315C48] text-white'
                  : 'text-[#555E59] hover:text-[#252B28]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {draftMode === 'daily' && (
            <input
              type="date"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              aria-label="Chọn ngày báo cáo"
              className="h-9 rounded-xl border border-[#DCE1DD] bg-white px-3 text-xs sm:text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none tabular-nums"
            />
          )}

          {draftMode === 'monthly' && (
            <>
              <select
                value={draftMonth}
                onChange={(e) => setDraftMonth(Number(e.target.value))}
                aria-label="Chọn tháng"
                className="h-9 rounded-xl border border-[#DCE1DD] bg-white px-3 text-xs sm:text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
              <select
                value={draftYear}
                onChange={(e) => setDraftYear(Number(e.target.value))}
                aria-label="Chọn năm"
                className="h-9 rounded-xl border border-[#DCE1DD] bg-white px-3 text-xs sm:text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>
            </>
          )}

          {draftMode === 'yearly' && (
            <select
              value={draftYear}
              onChange={(e) => setDraftYear(Number(e.target.value))}
              aria-label="Chọn năm báo cáo"
              className="h-9 rounded-xl border border-[#DCE1DD] bg-white px-3 text-xs sm:text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none"
            >
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          )}

          {draftMode === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={draftFrom}
                onChange={(e) => setDraftFrom(e.target.value)}
                aria-label="Từ ngày"
                className="h-9 rounded-xl border border-[#DCE1DD] bg-white px-2.5 text-xs sm:text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none tabular-nums"
              />
              <span className="text-xs text-[#737B76]">–</span>
              <input
                type="date"
                value={draftTo}
                onChange={(e) => setDraftTo(e.target.value)}
                aria-label="Đến ngày"
                className="h-9 rounded-xl border border-[#DCE1DD] bg-white px-2.5 text-xs sm:text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none tabular-nums"
              />
            </div>
          )}

          <Button variant="subtle" size="sm" onClick={handleApplyReport}>
            Xem báo cáo
          </Button>
        </div>
      </div>

      {isLoading || !dataset || !s ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl bg-white border border-[#E6E9E6] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {/* 6 KPI Cards */}
          <section
            aria-label="Chỉ số doanh thu"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
          >
            <div className="rounded-2xl bg-[#315C48] text-white px-5 py-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-white/80">
                Doanh thu thực tế · {dataset.periodLabel}
              </span>
              <span className="mt-2 text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums">
                {formatVND(s.net_revenue_vnd)}
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6E9E6] px-5 py-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-[#626B66]">Tổng tiền đã thu</span>
              <span className="mt-2 text-2xl font-bold text-[#252B28] tabular-nums">
                {formatVND(s.total_collected_vnd)}
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6E9E6] px-5 py-4 flex items-end justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#626B66]">Tổng tiền hoàn</span>
                <p className="mt-2 text-2xl font-bold text-[#B83232] tabular-nums">
                  {formatVND(s.total_refunded_vnd)}
                </p>
              </div>
              <span className="text-xs font-medium text-[#626B66] tabular-nums">
                {s.refund_count} lượt
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6E9E6] px-5 py-4 flex items-end justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#626B66]">Tiền mặt</span>
                <p className="mt-1.5 text-xl font-bold text-[#252B28] tabular-nums">
                  {formatVND(s.cash_vnd)}
                </p>
              </div>
              <span className="text-xs font-medium text-[#626B66] tabular-nums">
                {s.cash_count} GD · {cashPct}%
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6E9E6] px-5 py-4 flex items-end justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#626B66]">Chuyển khoản</span>
                <p className="mt-1.5 text-xl font-bold text-[#252B28] tabular-nums">
                  {formatVND(s.transfer_vnd)}
                </p>
              </div>
              <span className="text-xs font-medium text-[#626B66] tabular-nums">
                {s.transfer_count} GD · {transferPct}%
              </span>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6E9E6] px-5 py-4 flex items-end justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#626B66]">Tổng số giao dịch</span>
                <p className="mt-1.5 text-xl font-bold text-[#252B28] tabular-nums">
                  {s.total_transactions}
                </p>
              </div>
              <span className="text-xs text-[#626B66] tabular-nums">
                {s.initial_count} mua mới · {s.extension_count} gia hạn
              </span>
            </div>
          </section>

          {/* Service Package Performance */}
          <section className="rounded-2xl bg-white border border-[#E6E9E6] p-5">
            <h2 className="text-base font-semibold text-[#252B28] mb-3.5">
              Thống kê gói dịch vụ
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Mua gói 2 tiếng', sub: 'Ban đầu', value: s.package_stats.initial_2h },
                { label: 'Mua gói 4 tiếng', sub: 'Ban đầu', value: s.package_stats.initial_4h },
                { label: 'Gia hạn 2 tiếng', sub: 'Gia hạn', value: s.package_stats.extension_2h },
                { label: 'Gia hạn 4 tiếng', sub: 'Gia hạn', value: s.package_stats.extension_4h },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#FAFAF7] border border-[#ECEEEB] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#252B28] truncate">{item.label}</p>
                    <p className="text-xs text-[#737B76]">{item.sub}</p>
                  </div>
                  <span className="text-xl font-bold text-[#315C48] tabular-nums">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Period Chart + Payment Structure */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E6E9E6] p-5 flex flex-col justify-between">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#252B28]">
                  {chartMeta.title}
                </h2>
                <p className="text-xs text-[#626B66] mt-0.5">{chartMeta.subtitle}</p>
              </div>

              <div className="h-52 flex items-end gap-1 sm:gap-2 pt-6 overflow-x-auto pb-1">
                {chartMeta.rows.map((row, idx) => {
                  const val =
                    dataset.period.type === 'daily'
                      ? row.collected_vnd
                      : Math.max(0, row.net_vnd);
                  const heightPx =
                    val > 0 ? Math.max(6, Math.round((val / maxBarValue) * 145)) : 2;
                  const showXLabel =
                    chartMeta.rows.length <= 14 ||
                    idx % 2 === 0 ||
                    idx === chartMeta.rows.length - 1;
                  return (
                    <div
                      key={row.key}
                      className="flex-1 min-w-[20px] flex flex-col items-center group"
                    >
                      {chartMeta.rows.length <= 12 && val > 0 && (
                        <span className="text-[10px] font-semibold text-[#252B28] tabular-nums mb-1">
                          {val >= 1_000_000
                            ? `${(val / 1_000_000).toFixed(1)}M`
                            : `${Math.round(val / 1000)}k`}
                        </span>
                      )}
                      <div
                        style={{ height: `${heightPx}px` }}
                        className={cn(
                          'w-full max-w-[34px] rounded-t-md transition-colors',
                          val > 0
                            ? 'bg-[#315C48] group-hover:bg-[#274A39]'
                            : 'bg-[#ECEEEB]'
                        )}
                        title={`${row.label} · Thu: ${formatVND(row.collected_vnd)} · Hoàn: ${formatVND(row.refunded_vnd)} · Thực tế: ${formatVND(row.net_vnd)} (${row.tx_count} GD)`}
                      />
                      <span className="mt-2 text-[10px] font-medium text-[#626B66] tabular-nums h-4">
                        {showXLabel
                          ? dataset.period.type === 'yearly'
                            ? `T${idx + 1}`
                            : dataset.period.type === 'daily'
                              ? row.key
                              : row.label
                          : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cash vs Transfer */}
            <div className="rounded-2xl bg-white border border-[#E6E9E6] p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#252B28]">
                  Cơ cấu thanh toán
                </h2>
                <p className="text-xs text-[#626B66] mt-0.5">
                  Tỷ trọng Tiền mặt và Chuyển khoản
                </p>
              </div>

              <div className="my-6 space-y-4">
                <div className="h-3.5 w-full rounded-full bg-[#EEF0EE] overflow-hidden flex">
                  {paymentTotal > 0 && (
                    <>
                      <div
                        style={{ width: `${cashPct}%` }}
                        className="h-full bg-[#315C48]"
                      />
                      <div
                        style={{ width: `${transferPct}%` }}
                        className="h-full bg-[#D9B66F]"
                      />
                    </>
                  )}
                </div>

                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[#454E49]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#315C48]" />
                      Tiền mặt
                    </span>
                    <span className="font-semibold text-[#252B28] tabular-nums">
                      {formatVND(s.cash_vnd)}{' '}
                      <span className="text-xs font-normal text-[#626B66]">
                        ({cashPct}%)
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[#454E49]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#D9B66F]" />
                      Chuyển khoản
                    </span>
                    <span className="font-semibold text-[#252B28] tabular-nums">
                      {formatVND(s.transfer_vnd)}{' '}
                      <span className="text-xs font-normal text-[#626B66]">
                        ({transferPct}%)
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F0F1EE] flex items-center justify-between text-xs text-[#626B66]">
                <span>Tỷ lệ hoàn tiền</span>
                <span className="font-semibold text-[#252B28] tabular-nums">
                  {(s.refund_rate * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* Reconciliation Detail Tables (Transactions & Refunds) */}
          <section className="rounded-2xl bg-white border border-[#E6E9E6] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EEF0EE] flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-[#F4F5F2] p-1">
                <button
                  type="button"
                  onClick={() => setDetailTab('transactions')}
                  className={cn(
                    'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    detailTab === 'transactions'
                      ? 'bg-[#315C48] text-white'
                      : 'text-[#555E59] hover:text-[#252B28]'
                  )}
                >
                  Giao dịch ({dataset.transactions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('refunds')}
                  className={cn(
                    'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    detailTab === 'refunds'
                      ? 'bg-[#315C48] text-white'
                      : 'text-[#555E59] hover:text-[#252B28]'
                  )}
                >
                  Hoàn tiền ({dataset.refunds.length})
                </button>
              </div>
              <span className="text-xs text-[#626B66]">
                Số liệu khớp 100% với file Excel khi xuất
              </span>
            </div>

            {detailTab === 'transactions' ? (
              dataset.transactions.length === 0 ? (
                <div className="py-12 px-4 text-center text-sm text-[#626B66]">
                  Không có giao dịch nào trong kỳ báo cáo này.
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#EEF0EE] bg-[#FAFAF7] text-[11px] font-semibold uppercase tracking-wider text-[#626B66]">
                          <th className="py-3 px-4">Mã giao dịch</th>
                          <th className="py-3 px-4">Thời điểm</th>
                          <th className="py-3 px-4">Loại</th>
                          <th className="py-3 px-4">Gói</th>
                          <th className="py-3 px-4">Phương thức</th>
                          <th className="py-3 px-4 text-right">Số tiền</th>
                          <th className="py-3 px-4 text-right">Hoàn</th>
                          <th className="py-3 px-4 text-right">Phiếu</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F1EE] text-sm">
                        {dataset.transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-[#FAFAF7]">
                            <td className="py-3 px-4 font-mono text-xs font-semibold text-[#252B28]">
                              {tx.tx_code}
                              <span className="block font-sans font-normal text-[11px] text-[#626B66]">
                                Mica {tx.mica_code}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#3C4540] tabular-nums">
                              {formatDateTimeHCM(tx.paid_at)}
                            </td>
                            <td className="py-3 px-4">
                              <StatusBadge kind={tx.type} />
                            </td>
                            <td className="py-3 px-4 text-xs font-medium text-[#252B28]">
                              {tx.package_name}
                            </td>
                            <td className="py-3 px-4">
                              <StatusBadge kind={tx.payment_method} />
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#315C48] tabular-nums">
                              {formatVND(tx.amount_vnd)}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums">
                              {tx.refunded_vnd > 0 ? (
                                <span className="font-semibold text-[#B83232]">
                                  -{formatVND(tx.refunded_vnd)}
                                </span>
                              ) : (
                                <span className="text-xs text-[#8E9691]">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {tx.receipt && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  leftIcon={<QrCode className="h-3.5 w-3.5" />}
                                  onClick={() => setSelectedReceipt(tx.receipt!)}
                                >
                                  QR
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden divide-y divide-[#EEF0EE]">
                    {dataset.transactions.map((tx) => (
                      <div key={tx.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-semibold text-[#252B28]">
                              {tx.tx_code}
                            </span>
                            <span className="ml-2 text-xs text-[#626B66]">
                              Mica {tx.mica_code}
                            </span>
                          </div>
                          <span className="font-bold text-[#315C48] tabular-nums">
                            {formatVND(tx.amount_vnd)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge kind={tx.type} />
                          <StatusBadge kind={tx.payment_method} />
                          <span className="text-xs text-[#4D5651]">{tx.package_name}</span>
                        </div>
                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="text-[#626B66] tabular-nums">
                            {formatDateTimeHCM(tx.paid_at)}
                          </span>
                          {tx.receipt && (
                            <Button
                              variant="subtle"
                              size="sm"
                              leftIcon={<QrCode className="h-3.5 w-3.5" />}
                              onClick={() => setSelectedReceipt(tx.receipt!)}
                            >
                              QR
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )
            ) : dataset.refunds.length === 0 ? (
              <div className="py-12 px-4 text-center text-sm text-[#626B66]">
                Không có khoản hoàn tiền nào trong kỳ báo cáo này.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEF0EE] bg-[#FAFAF7] text-[11px] font-semibold uppercase tracking-wider text-[#626B66]">
                      <th className="py-3 px-4">Mã hoàn tiền</th>
                      <th className="py-3 px-4">Mã GD gốc</th>
                      <th className="py-3 px-4">Mica</th>
                      <th className="py-3 px-4">Thời điểm hoàn</th>
                      <th className="py-3 px-4">Lý do / Ghi chú</th>
                      <th className="py-3 px-4 text-right">Số tiền hoàn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1EE] text-sm">
                    {dataset.refunds.map((ref) => (
                      <tr key={ref.id} className="hover:bg-[#FAFAF7]">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-[#252B28]">
                          {ref.refund_code}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#4F5853]">
                          {ref.tx_code}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-[#252B28] tabular-nums">
                          Mica {ref.mica_code}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#3C4540] tabular-nums">
                          {formatDateTimeHCM(ref.refunded_at)}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#4F5853]">
                          {[ref.cancel_reason, ref.note].filter(Boolean).join(' — ') || '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#B83232] tabular-nums">
                          -{formatVND(ref.amount_vnd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <ExportExcelModal
        open={exportModalOpen}
        initialPeriod={activePeriod}
        onClose={() => setExportModalOpen(false)}
      />

      <ReceiptQRModal
        receipt={selectedReceipt}
        isJustPaid={false}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
}
