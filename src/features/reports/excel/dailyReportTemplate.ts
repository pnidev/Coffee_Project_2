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
import { renderBarChartPng, renderDonutChartPng } from './excelChartRenderer';
import { buildRefundsSheet, buildTransactionsSheet } from './detailSheets';

/**
 * Independent Template #1: Daily Business Report
 * Exact 2-Page Balanced Portrait/Landscape A4 Layout (9 columns A..I, zero empty/merged data columns).
 * - Page 1: Header + 4 KPIs + Payment & Package Tables + Donut Chart + Transaction/Refund Summaries + Hourly Bar Chart
 * - Page 2: Complete 24-Hour Breakdown Table (00:00..23:00) + Footer
 */
export function buildDailyReportWorkbook(
  workbook: ExcelJS.Workbook,
  dataset: ReportDataset
) {
  const ws = workbook.addWorksheet('Daily_Overview');
  const totalCols = 9; // A..I
  const s = dataset.summary;

  // Left A..D (4 exact cols), Gutter E (2.5), Right F..I (4 exact cols)
  [16, 12, 15, 12, 2.5, 16, 12, 14, 12].forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  // ==================== PAGE 1 ====================
  applyReportBanner(ws, {
    totalCols,
    reportTitle: 'DAILY BUSINESS REPORT',
    periodText: `Ngày ${dataset.periodLabel}`,
    generatedText: formatExcelDateTimeHCM(dataset.generatedAtIso),
  });

  // Executive Summary (4 KPIs across A..I)
  applySectionHeader(ws, 4, 1, totalCols, 'I. TỔNG QUAN DOANH THU NGÀY (EXECUTIVE SUMMARY)');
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
    startCol: 6,
    endCol: 7,
    label: 'TỔNG TIỀN HOÀN',
    value: s.total_refunded_vnd,
    numFmt: NUM_FMT.VND,
    emphasis: s.total_refunded_vnd > 0 ? 'danger' : 'neutral',
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 8,
    endCol: 9,
    label: 'TỔNG SỐ GIAO DỊCH',
    value: s.total_transactions,
    numFmt: NUM_FMT.INT,
  });
  ws.getRow(7).height = 8;

  // Payment Summary (Left A..D) & Package Summary (Right F..I)
  applySectionHeader(ws, 8, 1, 4, 'II. PHƯƠNG THỨC THANH TOÁN');
  styleTableHeader(
    ws,
    9,
    1,
    ['Phương thức', 'Số GD', 'Tổng tiền', 'Tỷ trọng'],
    ['left', 'right', 'right', 'right']
  );
  const cashShare = s.total_collected_vnd > 0 ? s.cash_vnd / s.total_collected_vnd : 0;
  const transferShare =
    s.total_collected_vnd > 0 ? s.transfer_vnd / s.total_collected_vnd : 0;

  styleDataRow(ws, 10, 1, ['Tiền mặt', s.cash_count, s.cash_vnd, cashShare], {
    alignments: ['left', 'right', 'right', 'right'],
    numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
  });
  styleDataRow(ws, 11, 1, ['Chuyển khoản', s.transfer_count, s.transfer_vnd, transferShare], {
    alignments: ['left', 'right', 'right', 'right'],
    numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
    striped: true,
  });
  styleDataRow(
    ws,
    12,
    1,
    [
      'Tổng cộng',
      formulaVal('SUM(B10:B11)', s.total_transactions),
      formulaVal('SUM(C10:C11)', s.total_collected_vnd),
      formulaVal('SUM(D10:D11)', s.total_collected_vnd > 0 ? 1 : 0),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
      isTotal: true,
    }
  );

  applySectionHeader(ws, 8, 6, 9, 'III. GÓI DỊCH VỤ TRONG NGÀY');
  styleTableHeader(
    ws,
    9,
    6,
    ['Loại gói', 'Mua ban đầu', 'Gia hạn', 'Tổng lượt'],
    ['left', 'right', 'right', 'right']
  );
  const total2h = s.package_stats.initial_2h + s.package_stats.extension_2h;
  const total4h = s.package_stats.initial_4h + s.package_stats.extension_4h;

  styleDataRow(
    ws,
    10,
    6,
    ['Gói 2 tiếng', s.package_stats.initial_2h, s.package_stats.extension_2h, formulaVal('SUM(G10:H10)', total2h)],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
    }
  );
  styleDataRow(
    ws,
    11,
    6,
    ['Gói 4 tiếng', s.package_stats.initial_4h, s.package_stats.extension_4h, formulaVal('SUM(G11:H11)', total4h)],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
      striped: true,
    }
  );
  styleDataRow(
    ws,
    12,
    6,
    [
      'Tổng cộng',
      formulaVal('SUM(G10:G11)', s.initial_count),
      formulaVal('SUM(H10:H11)', s.extension_count),
      formulaVal('SUM(I10:I11)', total2h + total4h),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
      isTotal: true,
    }
  );

  ws.getRow(13).height = 8;

  // Transaction & Refund Summary (Left A..D) + Payment Donut Chart (Right F..I)
  applySectionHeader(ws, 14, 1, 4, 'IV. PHÂN LOẠI GIAO DỊCH & HOÀN TIỀN');
  const kvRows: Array<[string, number, string, boolean?]> = [
    ['Giao dịch mua ban đầu', s.initial_count, NUM_FMT.INT],
    ['Giao dịch gia hạn', s.extension_count, NUM_FMT.INT],
    ['Số lượt hoàn tiền', s.refund_count, NUM_FMT.INT],
    ['Tổng tiền hoàn', s.total_refunded_vnd, NUM_FMT.VND, s.total_refunded_vnd > 0],
    ['Tỷ lệ hoàn / Tổng thu', s.refund_rate, NUM_FMT.PCT],
  ];
  kvRows.forEach(([label, val, fmt, danger], idx) => {
    styleKeyValueRow(ws, {
      rowIdx: 15 + idx,
      labelStartCol: 1,
      labelEndCol: 2,
      valStartCol: 3,
      valEndCol: 4,
      label,
      value: val,
      numFmt: fmt,
      striped: idx % 2 === 1,
      valueDanger: Boolean(danger),
    });
  });

  const paymentDonut = renderDonutChartPng({
    title: 'Cơ cấu thanh toán trong ngày',
    cashVnd: s.cash_vnd,
    transferVnd: s.transfer_vnd,
    width: 380,
    height: 180,
  });
  for (let r = 14; r <= 21; r++) {
    if (!ws.getRow(r).height) ws.getRow(r).height = 20;
  }
  if (paymentDonut) {
    const imgId = workbook.addImage({ base64: paymentDonut, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 5.05, row: 13.1 },
      ext: { width: 380, height: 180 },
    });
  }

  ws.getRow(22).height = 8;

  // Hourly Activity Bar Chart (Rows 23..35)
  applySectionHeader(ws, 23, 1, totalCols, 'V. BIỂU ĐỒ DOANH THU THEO GIỜ (00:00 – 23:00)');
  for (let r = 24; r <= 35; r++) {
    ws.getRow(r).height = 20;
  }
  const hourlyChart = renderBarChartPng({
    title: `Doanh thu theo giờ — Ngày ${dataset.periodLabel}`,
    subtitle: 'Tổng tiền thanh toán thành công theo từng khung giờ (Asia/Ho_Chi_Minh)',
    labels: dataset.hourly_series.map((h) => h.key),
    values: dataset.hourly_series.map((h) => h.collected_vnd),
    width: 820,
    height: 235,
  });
  if (hourlyChart) {
    const imgId = workbook.addImage({ base64: hourlyChart, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 0.08, row: 23.2 },
      ext: { width: 820, height: 235 },
    });
  }

  // Explicit Page Break -> Page 2 has full 24-hour breakdown table
  ws.getRow(35).addPageBreak();

  // ==================== PAGE 2: 24-HOUR BREAKDOWN ====================
  applySectionHeader(ws, 36, 1, totalCols, 'VI. BẢNG PHÂN TÍCH DOANH THU THEO KHUNG GIỜ');
  styleTableHeader(
    ws,
    37,
    1,
    ['Khung giờ', 'Số GD', 'Tổng tiền đã thu', 'Tiền hoàn', 'Doanh thu thực tế', 'Lượt hoàn'],
    ['center', 'right', 'right', 'right', 'right', 'right']
  );

  const dataRowStart = 38;
  dataset.hourly_series.forEach((h, idx) => {
    const r = dataRowStart + idx;
    styleDataRow(
      ws,
      r,
      1,
      [h.label, h.tx_count, h.collected_vnd, h.refunded_vnd, h.net_vnd, h.refund_count],
      {
        alignments: ['center', 'right', 'right', 'right', 'right', 'right'],
        numFmts: [
          NUM_FMT.TEXT,
          NUM_FMT.INT,
          NUM_FMT.VND,
          NUM_FMT.VND,
          NUM_FMT.VND,
          NUM_FMT.INT,
        ],
        striped: idx % 2 === 1,
        rowHeight: 19,
      }
    );
  });

  const lastHourlyRow = dataRowStart + 23;
  const hourlyTotalRow = lastHourlyRow + 1;
  styleDataRow(
    ws,
    hourlyTotalRow,
    1,
    [
      'Tổng ngày',
      formulaVal(`SUM(B${dataRowStart}:B${lastHourlyRow})`, s.total_transactions),
      formulaVal(`SUM(C${dataRowStart}:C${lastHourlyRow})`, s.total_collected_vnd),
      formulaVal(`SUM(D${dataRowStart}:D${lastHourlyRow})`, s.total_refunded_vnd),
      formulaVal(`SUM(E${dataRowStart}:E${lastHourlyRow})`, s.net_revenue_vnd),
      formulaVal(`SUM(F${dataRowStart}:F${lastHourlyRow})`, s.refund_count),
    ],
    {
      alignments: ['center', 'right', 'right', 'right', 'right', 'right'],
      numFmts: [
        undefined,
        NUM_FMT.INT,
        NUM_FMT.VND,
        NUM_FMT.VND,
        NUM_FMT.VND,
        NUM_FMT.INT,
      ],
      isTotal: true,
      rowHeight: 22,
    }
  );

  const footerRow = hourlyTotalRow + 2;
  applyFooterNote(
    ws,
    footerRow,
    totalCols,
    `CoffeeTime Daily Business Report (${dataset.periodLabel}) — Số liệu khớp 100% với sheet Transactions & Refunds. Tạo lúc ${formatExcelDateTimeHCM(dataset.generatedAtIso)}.`
  );

  applyOverviewPrintSetup(ws, {
    lastColLetter: 'I',
    lastRow: footerRow,
    orientation: 'landscape',
    fitToHeight: 0,
  });

  buildTransactionsSheet(workbook, dataset);
  buildRefundsSheet(workbook, dataset);
}
