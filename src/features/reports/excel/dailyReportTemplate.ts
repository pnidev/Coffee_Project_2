import type ExcelJS from 'exceljs';
import { ReportDataset } from '../reportCalculations';
import { formatExcelDateTimeHCM } from '@/lib/time';
import {
  applyFooterNote,
  applyKpiBox,
  applyOverviewPrintSetup,
  applyReportBanner,
  applySectionHeader,
  EXCEL_COLORS,
  fillSolid,
  FONT_FAMILY,
  formulaVal,
  NUM_FMT,
  styleDataRow,
  styleKeyValueRow,
  styleTableHeader,
  THIN_BORDER,
} from './excelStyles';
import { renderBarChartPng, renderDonutChartPng } from './excelChartRenderer';
import { buildRefundsSheet, buildTransactionsSheet } from './detailSheets';

/**
 * Independent Template #1: Daily Business Report
 * - Gridlines OFF across all sheets
 * - Incomplete period disclosure if generated mid-day
 * - Exact 2-Page Balanced Landscape A4 layout (11 columns A..K)
 * - Page 1 (Rows 1..28): 6 Executive KPIs + Payment Mix & Package Revenue + Extension Rate + Hourly Bar Chart
 * - Page 2 (Rows 29..56): 24-Hour Breakdown Table (00:00..23:00) + Refund Summary + Payment Donut
 */
export function buildDailyReportWorkbook(
  workbook: ExcelJS.Workbook,
  dataset: ReportDataset
) {
  const ws = workbook.addWorksheet('Daily_Overview');
  const totalCols = 11; // A..K
  const s = dataset.summary;
  const p = s.package_stats;

  // Left A..E (5 cols) | Gutter F (2.5) | Right G..K (5 cols)
  [11, 14.5, 13.5, 14.5, 10, 2.5, 14.5, 11, 10, 11, 15].forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  // ==================== PAGE 1 (Rows 1..28, ~498pt) ====================
  applyReportBanner(ws, {
    totalCols,
    reportTitle: 'DAILY BUSINESS REPORT',
    periodText: `Ngày ${dataset.periodDisplayWithStatus}`,
    generatedText: formatExcelDateTimeHCM(dataset.generatedAtIso),
    isIncompletePeriod: dataset.isIncompletePeriod,
  });
  ws.getRow(3).height = 6;

  // 2×3 Executive Summary KPIs
  applySectionHeader(ws, 4, 1, totalCols, 'I. TỔNG QUAN DOANH THU NGÀY (EXECUTIVE SUMMARY)');
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 1,
    endCol: 3,
    label: 'DOANH THU THỰC TẾ',
    value: s.net_revenue_vnd,
    numFmt: NUM_FMT.VND,
    emphasis: 'primary',
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 4,
    endCol: 7,
    label: 'TỔNG TIỀN ĐÃ THU',
    value: s.total_collected_vnd,
    numFmt: NUM_FMT.VND,
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 8,
    endCol: 11,
    label: 'TỔNG TIỀN HOÀN',
    value: s.total_refunded_vnd,
    numFmt: NUM_FMT.VND,
    emphasis: s.total_refunded_vnd > 0 ? 'danger' : 'neutral',
  });

  ws.getRow(7).height = 5;

  applyKpiBox(ws, {
    startRow: 8,
    startCol: 1,
    endCol: 3,
    label: 'TỔNG SỐ GIAO DỊCH',
    value: s.total_transactions,
    numFmt: NUM_FMT.INT,
  });
  applyKpiBox(ws, {
    startRow: 8,
    startCol: 4,
    endCol: 7,
    label: 'SỐ LƯỢT MUA BAN ĐẦU',
    value: s.initial_count,
    numFmt: NUM_FMT.INT,
  });
  applyKpiBox(ws, {
    startRow: 8,
    startCol: 8,
    endCol: 11,
    label: 'SỐ LƯỢT GIA HẠN',
    value: s.extension_count,
    numFmt: NUM_FMT.INT,
  });

  ws.getRow(10).height = 6;

  // Payment Mix (A..E) & Package Revenue + Extension Rate (G..K)
  applySectionHeader(ws, 11, 1, 5, 'II. CƠ CẤU TIỀN MẶT & CHUYỂN KHOẢN');
  const writePayRow = (
    rowIdx: number,
    method: string,
    count: number | ExcelJS.CellFormulaValue,
    share: number | string | ExcelJS.CellFormulaValue,
    vnd: number | ExcelJS.CellFormulaValue,
    opts?: { isHeader?: boolean; striped?: boolean; isTotal?: boolean }
  ) => {
    ws.mergeCells(rowIdx, 1, rowIdx, 2);
    ws.getRow(rowIdx).height = opts?.isHeader ? 22 : opts?.isTotal ? 21 : 19;
    const bg = opts?.isHeader
      ? EXCEL_COLORS.SAGE
      : opts?.isTotal
        ? EXCEL_COLORS.GREEN_LIGHT
        : opts?.striped
          ? EXCEL_COLORS.STRIPE_GRAY
          : EXCEL_COLORS.WHITE;

    ws.getCell(rowIdx, 1).value = method;
    ws.getCell(rowIdx, 3).value = count;
    ws.getCell(rowIdx, 4).value = share;
    ws.getCell(rowIdx, 5).value = vnd;

    ws.getCell(rowIdx, 1).alignment = { vertical: 'middle', horizontal: 'left' };
    ws.getCell(rowIdx, 3).alignment = { vertical: 'middle', horizontal: 'right' };
    ws.getCell(rowIdx, 4).alignment = { vertical: 'middle', horizontal: 'right' };
    ws.getCell(rowIdx, 5).alignment = { vertical: 'middle', horizontal: 'right' };

    if (!opts?.isHeader) {
      ws.getCell(rowIdx, 3).numFmt = NUM_FMT.INT;
      if (typeof share !== 'string') ws.getCell(rowIdx, 4).numFmt = NUM_FMT.PCT;
      ws.getCell(rowIdx, 5).numFmt = NUM_FMT.VND;
    }

    for (let c = 1; c <= 5; c++) {
      const cell = ws.getCell(rowIdx, c);
      cell.fill = fillSolid(bg);
      cell.font = {
        name: FONT_FAMILY,
        size: 10,
        bold: Boolean(opts?.isHeader || opts?.isTotal),
        color: { argb: EXCEL_COLORS.TEXT_PRIMARY },
      };
      cell.border = opts?.isTotal
        ? {
            top: { style: 'thin', color: { argb: EXCEL_COLORS.PRIMARY } },
            bottom: { style: 'double', color: { argb: EXCEL_COLORS.PRIMARY } },
            left: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
            right: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
          }
        : THIN_BORDER;
    }
  };

  writePayRow(12, 'Phương thức', 'Số GD' as unknown as number, 'Tỷ trọng', 'Tổng tiền' as unknown as number, {
    isHeader: true,
  });
  writePayRow(
    13,
    'Tiền mặt',
    s.cash_count,
    s.total_collected_vnd > 0 ? s.cash_vnd / s.total_collected_vnd : '—',
    s.cash_vnd
  );
  writePayRow(
    14,
    'Chuyển khoản',
    s.transfer_count,
    s.total_collected_vnd > 0 ? s.transfer_vnd / s.total_collected_vnd : '—',
    s.transfer_vnd,
    { striped: true }
  );
  writePayRow(
    15,
    'Tổng cộng',
    formulaVal('SUM(C13:C14)', s.total_transactions),
    s.total_collected_vnd > 0 ? formulaVal('SUM(D13:D14)', 1) : '—',
    formulaVal('SUM(E13:E14)', s.total_collected_vnd),
    { isTotal: true }
  );

  applySectionHeader(ws, 11, 7, 11, 'III. HIỆU QUẢ GÓI 2 TIẾNG & 4 TIẾNG');
  styleTableHeader(
    ws,
    12,
    7,
    ['Loại gói', 'Mua ban đầu', 'Gia hạn', 'Tổng lượt', 'Doanh thu gói'],
    ['left', 'right', 'right', 'right', 'right']
  );

  const total2h = p.initial_2h + p.extension_2h;
  const total4h = p.initial_4h + p.extension_4h;

  styleDataRow(
    ws,
    13,
    7,
    ['Gói 2 tiếng', p.initial_2h, p.extension_2h, formulaVal('SUM(H13:I13)', total2h), p.revenue_2h_vnd],
    {
      alignments: ['left', 'right', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.VND],
      rowHeight: 19,
    }
  );
  styleDataRow(
    ws,
    14,
    7,
    ['Gói 4 tiếng', p.initial_4h, p.extension_4h, formulaVal('SUM(H14:I14)', total4h), p.revenue_4h_vnd],
    {
      alignments: ['left', 'right', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.VND],
      striped: true,
      rowHeight: 19,
    }
  );
  styleDataRow(
    ws,
    15,
    7,
    [
      'Tổng cộng',
      formulaVal('SUM(H13:H14)', s.initial_count),
      formulaVal('SUM(I13:I14)', s.extension_count),
      formulaVal('SUM(J13:J14)', total2h + total4h),
      formulaVal('SUM(K13:K14)', s.total_collected_vnd),
    ],
    {
      alignments: ['left', 'right', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.VND],
      isTotal: true,
      rowHeight: 21,
    }
  );

  styleKeyValueRow(ws, {
    rowIdx: 16,
    labelStartCol: 7,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Tỷ lệ gia hạn (Gia hạn / Mua ban đầu)',
    value: s.extension_rate !== null ? formulaVal('I15/H15', s.extension_rate) : '—',
    numFmt: s.extension_rate !== null ? NUM_FMT.PCT : undefined,
    rowHeight: 19,
  });
  ws.mergeCells(17, 7, 17, 11);
  ws.getRow(17).height = 15;
  const extNote = ws.getCell(17, 7);
  extNote.value = '* Tỷ lệ tính theo giao dịch, không phải tỷ lệ khách quay lại.';
  extNote.font = {
    name: FONT_FAMILY,
    size: 8.5,
    italic: true,
    color: { argb: EXCEL_COLORS.TEXT_SECONDARY },
  };
  extNote.alignment = { vertical: 'middle', horizontal: 'left' };

  ws.getRow(18).height = 6;

  // Hourly Activity Bar Chart (Rows 19..28 -> 9 chart rows × 18pt = 162pt)
  applySectionHeader(ws, 19, 1, totalCols, 'IV. DOANH THU THEO KHUNG GIỜ (00:00 – 23:00)');
  for (let r = 20; r <= 28; r++) {
    ws.getRow(r).height = 18;
  }
  const hourlyChart = renderBarChartPng({
    title: `Doanh thu theo giờ — Ngày ${dataset.periodDisplayWithStatus}`,
    subtitle: 'Tổng tiền thanh toán thành công theo từng khung giờ (Asia/Ho_Chi_Minh)',
    labels: dataset.hourly_series.map((h) => h.key),
    values: dataset.hourly_series.map((h) => h.collected_vnd),
    width: 900,
    height: 170,
  });
  if (hourlyChart) {
    const imgId = workbook.addImage({ base64: hourlyChart, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 0.05, row: 19.15 },
      ext: { width: 900, height: 170 },
    });
  }

  // Explicit Page Break -> Page 2 starts cleanly at Row 29
  ws.getRow(28).addPageBreak();

  // ==================== PAGE 2 (Rows 29..56, ~480pt) ====================
  const p2Start = 29;
  const hourRowH = 16.5;

  applySectionHeader(ws, p2Start, 1, 5, 'V. BẢNG PHÂN TÍCH THEO KHUNG GIỜ');
  ws.getRow(p2Start).height = 21;
  styleTableHeader(
    ws,
    p2Start + 1,
    1,
    ['Khung giờ', 'Tổng tiền đã thu', 'Tiền hoàn', 'Doanh thu thực tế', 'Số GD'],
    ['center', 'right', 'right', 'right', 'right']
  );
  ws.getRow(p2Start + 1).height = 21;

  const dataRowStart = p2Start + 2; // Row 31
  dataset.hourly_series.forEach((h, idx) => {
    const r = dataRowStart + idx;
    styleDataRow(
      ws,
      r,
      1,
      [h.label, h.collected_vnd, h.refunded_vnd, h.net_vnd, h.tx_count],
      {
        alignments: ['center', 'right', 'right', 'right', 'right'],
        numFmts: [NUM_FMT.TEXT, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.INT],
        striped: idx % 2 === 1,
        rowHeight: hourRowH,
        fontSize: 9.5,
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
      formulaVal(`SUM(B${dataRowStart}:B${lastHourlyRow})`, s.total_collected_vnd),
      formulaVal(`SUM(C${dataRowStart}:C${lastHourlyRow})`, s.total_refunded_vnd),
      formulaVal(`SUM(D${dataRowStart}:D${lastHourlyRow})`, s.net_revenue_vnd),
      formulaVal(`SUM(E${dataRowStart}:E${lastHourlyRow})`, s.total_transactions),
    ],
    {
      alignments: ['center', 'right', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.INT],
      isTotal: true,
      rowHeight: 20,
      fontSize: 9.5,
    }
  );

  // Right Side Page 2: Refund Summary + Payment Donut
  applySectionHeader(ws, p2Start, 7, 11, 'VI. TÌNH HÌNH HOÀN TIỀN TRONG NGÀY');
  styleKeyValueRow(ws, {
    rowIdx: p2Start + 1,
    labelStartCol: 7,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Số lượt hoàn tiền',
    value: s.refund_count,
    numFmt: NUM_FMT.INT,
    rowHeight: 21,
    fontSize: 9.5,
  });
  styleKeyValueRow(ws, {
    rowIdx: p2Start + 2,
    labelStartCol: 7,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Tổng tiền hoàn',
    value: s.total_refunded_vnd,
    numFmt: NUM_FMT.VND,
    striped: true,
    valueDanger: s.total_refunded_vnd > 0,
    rowHeight: hourRowH,
    fontSize: 9.5,
  });
  styleKeyValueRow(ws, {
    rowIdx: p2Start + 3,
    labelStartCol: 7,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Tỷ lệ hoàn / Tổng tiền đã thu',
    value: s.refund_rate !== null ? s.refund_rate : '—',
    numFmt: s.refund_rate !== null ? NUM_FMT.PCT : undefined,
    rowHeight: hourRowH,
    fontSize: 9.5,
  });

  const paymentDonut = renderDonutChartPng({
    title: `Cơ cấu thanh toán ngày ${dataset.periodLabel}`,
    cashVnd: s.cash_vnd,
    transferVnd: s.transfer_vnd,
    width: 390,
    height: 185,
  });
  if (paymentDonut) {
    const imgId = workbook.addImage({ base64: paymentDonut, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 6.05, row: p2Start + 5.2 },
      ext: { width: 390, height: 185 },
    });
  }

  const footerRow = hourlyTotalRow + 1;
  applyFooterNote(
    ws,
    footerRow,
    totalCols,
    `Cà Phê Học Bài — Daily Business Report (${dataset.periodDisplayWithStatus}) — Đối chiếu khớp 100% với sheet Transactions & Refunds.`
  );
  ws.getRow(footerRow).height = 16;

  applyOverviewPrintSetup(ws, {
    lastColLetter: 'K',
    lastRow: footerRow,
    orientation: 'landscape',
    fitToHeight: 0,
  });

  buildTransactionsSheet(workbook, dataset);
  buildRefundsSheet(workbook, dataset);
}
