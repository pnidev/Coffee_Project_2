import type ExcelJS from 'exceljs';
import { ReportDataset } from '../reportCalculations';
import { formatExcelDateTimeHCM } from '@/lib/time';
import {
  applyFooterNote,
  applyKpiBox,
  applyOverviewPrintSetup,
  applyReportBanner,
  applySectionHeader,
  formulaVal,
  NUM_FMT,
  styleDataRow,
  styleKeyValueRow,
  styleTableHeader,
} from './excelStyles';
import {
  renderBarChartPng,
  renderDonutChartPng,
  renderGroupedBarChartPng,
} from './excelChartRenderer';
import { buildRefundsSheet, buildTransactionsSheet } from './detailSheets';

/**
 * Independent Template #2: Monthly Business Report
 * Exact 2-Page Balanced Landscape A4 Layout (10 columns A..J, zero empty/merged data columns).
 * - Page 1: Header + 5 Monthly KPIs + Full-Width Daily Trend Chart + Payment & Package Tables + Charts
 * - Page 2: Full Daily Breakdown Table (Days 01..lastDay) + Refund Summary + Footer
 */
export function buildMonthlyReportWorkbook(
  workbook: ExcelJS.Workbook,
  dataset: ReportDataset
) {
  const ws = workbook.addWorksheet('Monthly_Overview');
  const totalCols = 10; // A..J
  const s = dataset.summary;

  // Clean 10-column Landscape A4 grid (~136 chars)
  [14, 15.5, 14, 15.5, 11, 2.5, 16, 12, 14.5, 12].forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  // ==================== PAGE 1: SUMMARY, TREND & ANALYSIS ====================
  applyReportBanner(ws, {
    totalCols,
    reportTitle: 'MONTHLY BUSINESS REPORT',
    periodText: dataset.periodLabel,
    generatedText: formatExcelDateTimeHCM(dataset.generatedAtIso),
  });

  // 5 Monthly KPIs cleanly placed in 1 balanced row (each spans 2 cols across A..J)
  applySectionHeader(ws, 4, 1, totalCols, 'I. TỔNG QUAN DOANH THU THÁNG (EXECUTIVE SUMMARY)');
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 1,
    endCol: 2,
    label: 'DOANH THU THỰC TẾ',
    value: s.net_revenue_vnd,
    numFmt: NUM_FMT.VND,
    emphasis: 'primary',
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 3,
    endCol: 4,
    label: 'TỔNG TIỀN ĐÃ THU',
    value: s.total_collected_vnd,
    numFmt: NUM_FMT.VND,
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 5,
    endCol: 6,
    label: 'TỔNG TIỀN HOÀN',
    value: s.total_refunded_vnd,
    numFmt: NUM_FMT.VND,
    emphasis: s.total_refunded_vnd > 0 ? 'danger' : 'neutral',
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 7,
    endCol: 8,
    label: 'TỔNG SỐ GIAO DỊCH',
    value: s.total_transactions,
    numFmt: NUM_FMT.INT,
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 9,
    endCol: 10,
    label: 'SỐ NGÀY CÓ GIAO DỊCH',
    value: s.active_days_count,
    numFmt: NUM_FMT.INT,
  });
  ws.getRow(7).height = 8;

  // Monthly Revenue Trend Chart (Rows 8..20)
  applySectionHeader(ws, 8, 1, totalCols, 'II. XU HƯỚNG DOANH THU THEO NGÀY TRONG THÁNG');
  for (let r = 9; r <= 20; r++) {
    ws.getRow(r).height = 20;
  }
  const trendChart = renderBarChartPng({
    title: `Doanh thu thực tế theo ngày — ${dataset.periodLabel}`,
    subtitle: 'Hiển thị đầy đủ tất cả các ngày trong tháng (ngày không có giao dịch = 0đ)',
    labels: dataset.daily_series.map((d) => d.label),
    values: dataset.daily_series.map((d) => Math.max(0, d.net_vnd)),
    width: 910,
    height: 235,
  });
  if (trendChart) {
    const imgId = workbook.addImage({ base64: trendChart, extension: 'png' });
    ws.addImage(imgId, { tl: { col: 0.08, row: 8.2 }, ext: { width: 910, height: 235 } });
  }

  ws.getRow(21).height = 8;

  // Payment Summary (Left A..D) & Package Performance (Right G..J) — ZERO merged data cells
  applySectionHeader(ws, 22, 1, 5, 'III. PHƯƠNG THỨC THANH TOÁN');
  styleTableHeader(
    ws,
    23,
    1,
    ['Phương thức', 'Số GD', 'Tổng tiền', 'Tỷ trọng'],
    ['left', 'right', 'right', 'right']
  );
  const cashShare = s.total_collected_vnd > 0 ? s.cash_vnd / s.total_collected_vnd : 0;
  const transferShare =
    s.total_collected_vnd > 0 ? s.transfer_vnd / s.total_collected_vnd : 0;

  styleDataRow(ws, 24, 1, ['Tiền mặt', s.cash_count, s.cash_vnd, cashShare], {
    alignments: ['left', 'right', 'right', 'right'],
    numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
  });
  styleDataRow(ws, 25, 1, ['Chuyển khoản', s.transfer_count, s.transfer_vnd, transferShare], {
    alignments: ['left', 'right', 'right', 'right'],
    numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
    striped: true,
  });
  styleDataRow(
    ws,
    26,
    1,
    [
      'Tổng cộng',
      formulaVal('SUM(B24:B25)', s.total_transactions),
      formulaVal('SUM(C24:C25)', s.total_collected_vnd),
      formulaVal('SUM(D24:D25)', s.total_collected_vnd > 0 ? 1 : 0),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
      isTotal: true,
    }
  );

  applySectionHeader(ws, 22, 7, 10, 'IV. HIỆU SUẤT GÓI DỊCH VỤ');
  styleTableHeader(
    ws,
    23,
    7,
    ['Loại gói', 'Mua ban đầu', 'Gia hạn', 'Tổng lượt'],
    ['left', 'right', 'right', 'right']
  );
  const total2h = s.package_stats.initial_2h + s.package_stats.extension_2h;
  const total4h = s.package_stats.initial_4h + s.package_stats.extension_4h;

  styleDataRow(
    ws,
    24,
    7,
    ['Gói 2 tiếng', s.package_stats.initial_2h, s.package_stats.extension_2h, formulaVal('SUM(H24:I24)', total2h)],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
    }
  );
  styleDataRow(
    ws,
    25,
    7,
    ['Gói 4 tiếng', s.package_stats.initial_4h, s.package_stats.extension_4h, formulaVal('SUM(H25:I25)', total4h)],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
      striped: true,
    }
  );
  styleDataRow(
    ws,
    26,
    7,
    [
      'Tổng cộng',
      formulaVal('SUM(H24:H25)', s.initial_count),
      formulaVal('SUM(I24:I25)', s.extension_count),
      formulaVal('SUM(J24:J25)', total2h + total4h),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
      isTotal: true,
    }
  );

  // Side-by-side Charts (Rows 28..36)
  ws.getRow(27).height = 6;
  for (let r = 28; r <= 36; r++) {
    ws.getRow(r).height = 20;
  }
  const donutImg = renderDonutChartPng({
    title: 'Cơ cấu thanh toán tháng',
    cashVnd: s.cash_vnd,
    transferVnd: s.transfer_vnd,
    width: 410,
    height: 185,
  });
  if (donutImg) {
    const id = workbook.addImage({ base64: donutImg, extension: 'png' });
    ws.addImage(id, { tl: { col: 0.08, row: 27.2 }, ext: { width: 410, height: 185 } });
  }

  const pkgChart = renderGroupedBarChartPng({
    title: 'Mua ban đầu & Gia hạn theo gói',
    initial2h: s.package_stats.initial_2h,
    extension2h: s.package_stats.extension_2h,
    initial4h: s.package_stats.initial_4h,
    extension4h: s.package_stats.extension_4h,
    width: 410,
    height: 185,
  });
  if (pkgChart) {
    const id = workbook.addImage({ base64: pkgChart, extension: 'png' });
    ws.addImage(id, { tl: { col: 5.8, row: 27.2 }, ext: { width: 410, height: 185 } });
  }

  // Explicit Page Break -> Page 2 contains full Daily Breakdown Table + Refund Summary
  ws.getRow(36).addPageBreak();

  // ==================== PAGE 2: DAILY BREAKDOWN & REFUND SUMMARY ====================
  applySectionHeader(ws, 37, 1, 5, 'V. BẢNG DOANH THU THEO NGÀY TRONG THÁNG');
  styleTableHeader(
    ws,
    38,
    1,
    ['Ngày', 'Tổng tiền đã thu', 'Tiền hoàn', 'Doanh thu thực tế', 'Số GD'],
    ['center', 'right', 'right', 'right', 'right']
  );

  const dayStartRow = 39;
  dataset.daily_series.forEach((day, idx) => {
    const r = dayStartRow + idx;
    styleDataRow(
      ws,
      r,
      1,
      [`Ngày ${day.label}`, day.collected_vnd, day.refunded_vnd, day.net_vnd, day.tx_count],
      {
        alignments: ['center', 'right', 'right', 'right', 'right'],
        numFmts: [NUM_FMT.TEXT, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.INT],
        striped: idx % 2 === 1,
        rowHeight: 18,
      }
    );
  });

  const lastDayRow = dayStartRow + dataset.daily_series.length - 1;
  const totalDayRow = lastDayRow + 1;
  styleDataRow(
    ws,
    totalDayRow,
    1,
    [
      'Tổng tháng',
      formulaVal(`SUM(B${dayStartRow}:B${lastDayRow})`, s.total_collected_vnd),
      formulaVal(`SUM(C${dayStartRow}:C${lastDayRow})`, s.total_refunded_vnd),
      formulaVal(`SUM(D${dayStartRow}:D${lastDayRow})`, s.net_revenue_vnd),
      formulaVal(`SUM(E${dayStartRow}:E${lastDayRow})`, s.total_transactions),
    ],
    {
      alignments: ['center', 'right', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.INT],
      isTotal: true,
      rowHeight: 22,
    }
  );

  // Right side of Page 2: Refund Summary (compact & balanced!)
  applySectionHeader(ws, 37, 7, 10, 'VI. TỔNG HỢP HOÀN TIỀN THÁNG');
  styleKeyValueRow(ws, {
    rowIdx: 38,
    labelStartCol: 7,
    labelEndCol: 8,
    valStartCol: 9,
    valEndCol: 10,
    label: 'Tổng số lượt hoàn',
    value: s.refund_count,
    numFmt: NUM_FMT.INT,
  });
  styleKeyValueRow(ws, {
    rowIdx: 39,
    labelStartCol: 7,
    labelEndCol: 8,
    valStartCol: 9,
    valEndCol: 10,
    label: 'Tổng tiền hoàn',
    value: s.total_refunded_vnd,
    numFmt: NUM_FMT.VND,
    striped: true,
    valueDanger: s.total_refunded_vnd > 0,
  });
  styleKeyValueRow(ws, {
    rowIdx: 40,
    labelStartCol: 7,
    labelEndCol: 8,
    valStartCol: 9,
    valEndCol: 10,
    label: 'Tỷ lệ hoàn / Tổng thu',
    value: s.refund_rate,
    numFmt: NUM_FMT.PCT,
  });
  styleKeyValueRow(ws, {
    rowIdx: 41,
    labelStartCol: 7,
    labelEndCol: 8,
    valStartCol: 9,
    valEndCol: 10,
    label: 'Doanh thu thực tế',
    value: s.net_revenue_vnd,
    numFmt: NUM_FMT.VND,
    striped: true,
  });

  const footerRow = totalDayRow + 2;
  applyFooterNote(
    ws,
    footerRow,
    totalCols,
    `CoffeeTime Monthly Business Report (${dataset.periodLabel}) — Số liệu khớp 100% với sheet Transactions & Refunds. Tạo lúc ${formatExcelDateTimeHCM(dataset.generatedAtIso)}.`
  );

  applyOverviewPrintSetup(ws, {
    lastColLetter: 'J',
    lastRow: footerRow,
    orientation: 'landscape',
    fitToHeight: 0,
  });

  buildTransactionsSheet(workbook, dataset);
  buildRefundsSheet(workbook, dataset);
}
