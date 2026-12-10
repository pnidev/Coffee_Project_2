'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, FileSpreadsheet } from 'lucide-react';
import {
  getReportFileName,
  ReportPeriodSpec,
} from './reportCalculations';
import { exportReportToExcel } from './excel/excelExportService';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SuccessCheckAnimation } from '@/components/ui/SuccessCheckAnimation';
import { useToast } from '@/components/ui/ToastProvider';
import { cn } from '@/lib/utils';

interface ExportExcelModalProps {
  open: boolean;
  initialPeriod: ReportPeriodSpec;
  onClose: () => void;
}

type ExportType = ReportPeriodSpec['type'];

const TYPE_OPTIONS: Array<{ id: ExportType; label: string; short: string }> = [
  { id: 'daily', label: 'Báo cáo ngày', short: 'Daily Report' },
  { id: 'monthly', label: 'Báo cáo tháng', short: 'Monthly Report' },
  { id: 'yearly', label: 'Báo cáo năm', short: 'Yearly Report' },
  { id: 'custom', label: 'Tùy chọn', short: 'Custom Range' },
];

const TEMPLATE_CONTENTS: Record<ExportType, string[]> = {
  daily: [
    'Sheet Daily_Overview: KPI ngày, cơ cấu thanh toán + biểu đồ, gói dịch vụ, hoàn tiền, biểu đồ & bảng doanh thu theo giờ (00:00–23:00)',
    'Sheet Transactions: Chi tiết toàn bộ giao dịch thanh toán trong ngày',
    'Sheet Refunds: Chi tiết các khoản hoàn tiền phát sinh trong ngày',
  ],
  monthly: [
    'Sheet Monthly_Overview: 5 KPI tháng (gồm số ngày có GD), biểu đồ xu hướng theo ngày, cơ cấu thanh toán, gói dịch vụ, bảng tổng hợp đủ các ngày trong tháng',
    'Sheet Transactions: Chi tiết toàn bộ giao dịch trong tháng',
    'Sheet Refunds: Chi tiết các khoản hoàn tiền phát sinh trong tháng',
  ],
  yearly: [
    'Sheet Yearly_Overview: 6 KPI năm, biểu đồ hỗn hợp cột + đường 12 tháng, bảng tổng hợp 12 tháng, phân tích thanh toán, gói dịch vụ và hoàn tiền năm',
    'Sheet Transactions: Chi tiết toàn bộ giao dịch trong năm',
    'Sheet Refunds: Chi tiết các khoản hoàn tiền phát sinh trong năm',
  ],
  custom: [
    'Sheet Custom_Overview: Tổng quan khoảng ngày chọn, biểu đồ doanh thu theo ngày, thanh toán, gói dịch vụ và bảng tổng hợp theo ngày',
    'Sheet Transactions: Chi tiết giao dịch trong khoảng thời gian',
    'Sheet Refunds: Chi tiết hoàn tiền trong khoảng thời gian',
  ],
};

const YEAR_OPTIONS = [2025, 2026, 2027];
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);

export function ExportExcelModal({
  open,
  initialPeriod,
  onClose,
}: ExportExcelModalProps) {
  const [type, setType] = useState<ExportType>(initialPeriod.type);
  const [date, setDate] = useState('2026-12-09');
  const [month, setMonth] = useState(12);
  const [year, setYear] = useState(2026);
  const [fromDate, setFromDate] = useState('2026-12-01');
  const [toDate, setToDate] = useState('2026-12-09');

  const [exporting, setExporting] = useState(false);
  const [exportedFile, setExportedFile] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setExportedFile(null);
    setType(initialPeriod.type);
    if (initialPeriod.type === 'daily') {
      setDate(initialPeriod.date);
    } else if (initialPeriod.type === 'monthly') {
      setMonth(initialPeriod.month);
      setYear(initialPeriod.year);
    } else if (initialPeriod.type === 'yearly') {
      setYear(initialPeriod.year);
    } else {
      setFromDate(initialPeriod.fromDate);
      setToDate(initialPeriod.toDate);
    }
  }, [open, initialPeriod]);

  const currentSpec = useMemo<ReportPeriodSpec>(() => {
    if (type === 'daily') return { type: 'daily', date };
    if (type === 'monthly') return { type: 'monthly', year, month };
    if (type === 'yearly') return { type: 'yearly', year };
    return { type: 'custom', fromDate, toDate };
  }, [type, date, year, month, fromDate, toDate]);

  const expectedFileName = useMemo(
    () => getReportFileName(currentSpec),
    [currentSpec]
  );

  const handleExport = async () => {
    setErrorMsg(null);
    if (type === 'daily' && !date) {
      setErrorMsg('Vui lòng chọn ngày báo cáo.');
      return;
    }
    if (type === 'custom' && (!fromDate || !toDate)) {
      setErrorMsg('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
      return;
    }

    setExporting(true);
    try {
      const { fileName } = await exportReportToExcel(currentSpec);
      setExportedFile(fileName);
      showToast({
        kind: 'success',
        title: 'Đã xuất file Excel thành công',
        description: fileName,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể tạo file Excel. Vui lòng thử lại.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Xuất báo cáo Excel (.xlsx)"
      subtitle="Mỗi loại báo cáo sử dụng template, bố cục và biểu đồ thiết kế riêng."
      maxWidthClass="sm:max-w-xl"
      preventBackdropClose={exporting}
      footer={
        exportedFile ? (
          <>
            <Button
              variant="secondary"
              onClick={() => setExportedFile(null)}
              className="w-full sm:w-auto"
            >
              Xuất kỳ khác
            </Button>
            <Button variant="primary" onClick={onClose} className="w-full sm:w-auto">
              Hoàn tất
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={exporting}
              className="w-full sm:w-auto"
            >
              Đóng
            </Button>
            <Button
              variant="primary"
              onClick={handleExport}
              loading={exporting}
              leftIcon={<FileSpreadsheet className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              {exporting ? 'Đang tạo file Excel...' : 'Xuất Excel'}
            </Button>
          </>
        )
      }
    >
      {exportedFile ? (
        <div className="py-8 px-4 flex flex-col items-center text-center">
          <SuccessCheckAnimation size="lg" />
          <h3 className="mt-4 text-lg font-bold text-[#1F2622]">
            Tạo file Excel thành công
          </h3>
          <p className="mt-1.5 text-sm text-[#5E6762]">
            Trình duyệt đã bắt đầu tải xuống báo cáo của bạn.
          </p>
          <div className="mt-4 rounded-xl bg-[#F4F3EE] border border-[#E2E4DE] px-4 py-2.5 font-mono text-xs sm:text-sm font-semibold text-[#315C48] break-all">
            {exportedFile}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
        {/* 1. Select Template Type */}
        <div>
          <label className="block text-sm font-medium text-[#252B28] mb-2">
            Loại báo cáo
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {TYPE_OPTIONS.map((opt) => {
              const selected = type === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id)}
                  className={cn(
                    'rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2',
                    selected
                      ? 'border-[#315C48] bg-[#E9F0EA]/60'
                      : 'border-[#E6E9E6] bg-white hover:border-[#C2CEC5]'
                  )}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#252B28]">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-[#626B66]">{opt.short}</div>
                  </div>
                  {selected && (
                    <span className="h-5 w-5 rounded-full bg-[#315C48] text-white inline-flex items-center justify-center shrink-0">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Period Picker */}
        <div>
          <label className="block text-sm font-medium text-[#252B28] mb-2">
            Kỳ báo cáo
          </label>
          {type === 'daily' && (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 rounded-xl border border-[#DCE1DD] bg-white px-3.5 text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none tabular-nums"
            />
          )}

          {type === 'monthly' && (
            <div className="grid grid-cols-2 gap-3">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="h-10 rounded-xl border border-[#DCE1DD] bg-white px-3 text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="h-10 rounded-xl border border-[#DCE1DD] bg-white px-3 text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {type === 'yearly' && (
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full h-10 rounded-xl border border-[#DCE1DD] bg-white px-3 text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none"
            >
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          )}

          {type === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-xs text-[#626B66] mb-1">Từ ngày</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#DCE1DD] bg-white px-3 text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none tabular-nums"
                />
              </div>
              <div>
                <span className="block text-xs text-[#626B66] mb-1">Đến ngày</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#DCE1DD] bg-white px-3 text-sm font-medium text-[#252B28] focus:border-[#315C48] focus:outline-none tabular-nums"
                />
              </div>
            </div>
          )}
        </div>

        {/* 3. Expected Filename + Template Contents Preview */}
        <div className="rounded-xl bg-[#F7F7F4] border border-[#E6E9E6] p-4 space-y-3">
          <div>
            <span className="text-xs text-[#626B66]">Tên file dự kiến</span>
            <p className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-[#315C48] break-all">
              {expectedFileName}
            </p>
          </div>

          <div className="pt-2.5 border-t border-[#E6E9E6]">
            <span className="text-xs font-medium text-[#252B28]">
              Nội dung trong file Excel:
            </span>
            <ul className="mt-1.5 space-y-1 text-xs text-[#5A635E] list-disc pl-4 leading-relaxed">
              {TEMPLATE_CONTENTS[type].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECEC] border border-[#F5C2C2] px-4 py-3 text-sm text-[#B42828]"
          >
            {errorMsg}
          </div>
        )}
      </div>
      )}
    </Modal>
  );
}
