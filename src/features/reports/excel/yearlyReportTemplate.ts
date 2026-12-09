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
 * Independent Template #3: Yearly Business Report
 * Exact 2-Page Balanced Landscape A4 Executive Layout (11 columns A..K, zero empty columns, zero 3rd blank page).
 * - Page 1 (Rows 1..26): Compact Header + 2x3 Executive KPIs + Full-Width 12-Month Combo Revenue Chart
 * - Page 2 (Rows 27..53): 12-Month Breakdown Table (A..F) | Payment + Package + Refund Analysis (H..K) + Bottom Charts + Footer
 */
export function buildYearlyReportWorkbook(
  workbook: ExcelJS.Workbook,
  dataset: ReportDataset
) {
  const ws = workbook.addWorksheet('Yearly_Overview');
  const totalCols = 11; // A..K
  const s = dataset.summary;

  // Exact 11-column Landscape A4 grid (~135 chars total)
  // Left Panel A..F (6 exact columns): Tháng | Tổng thu | Tiền hoàn | DT thực tế | Số GD | Lượt hoàn
  // Gutter G: 2.5
  // Right Panel H..K (4 exact columns): Phương thức/Gói | Số GD/Mua mới | Tổng tiền/Gia hạn | Tỷ trọng/Tổng lượt
  [12, 15.5, 14, 15.5, 10, 10, 2.5, 16, 12, 14.5, 12].forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  // ==================== PAGE 1: EXECUTIVE SUMMARY & 12-MONTH TREND ====================
  applyReportBanner(ws, {
    totalCols,
    reportTitle: 'YEARLY BUSINESS REPORT',
    periodText: dataset.periodLabel,
    generatedText: formatExcelDateTimeHCM(dataset.generatedAtIso),
  });

  // B. Executive Summary — Balanced 2 rows × 3 KPI cards (Rows 4..9)
  applySectionHeader(ws, 4, 1, totalCols, 'I. TỔNG QUAN DOANH THU NĂM (EXECUTIVE SUMMARY)');

  // Row 1 of KPIs (Rows 5..6)
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 1,
    endCol: 3,
    label: 'DOANH THU THỰC TẾ NĂM',
    value: s.net_revenue_vnd,
    numFmt: NUM_FMT.VND,
    emphasis: 'primary',
  });
  applyKpiBox(ws, {
    startRow: 5,
    startCol: 4,
    endCol: 6,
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

  ws.getRow(7).height = 6;

  // Row 2 of KPIs (Rows 8..9)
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
    endCol: 6,
    label: 'TỔNG LƯỢT MUA GÓI BAN ĐẦU',
    value: s.initial_count,
    numFmt: NUM_FMT.INT,
  });
  applyKpiBox(ws, {
    startRow: 8,
    startCol: 8,
    endCol: 11,
    label: 'TỔNG LƯỢT GIA HẠN',
    value: s.extension_count,
    numFmt: NUM_FMT.INT,
  });

  ws.getRow(10).height = 10;

  // C. Yearly 12-Month Combo Revenue Trend Chart (Rows 11..26)
  applySectionHeader(ws, 11, 1, totalCols, 'II. BIỂU ĐỒ XU HƯỚNG DOANH THU 12 THÁNG');
  for (let r = 12; r <= 26; r++) {
    ws.getRow(r).height = 20;
  }

  const yearlyChart = renderBarChartPng({
    title: `Xu hướng doanh thu 12 tháng — ${dataset.periodLabel}`,
    subtitle: 'Cột xanh: Tổng tiền đã thu · Đường vàng: Doanh thu thực tế sau hoàn tiền',
    labels: dataset.monthly_series.map((_, idx) => `T${idx + 1}`),
    values: dataset.monthly_series.map((m) => m.collected_vnd),
    lineValues: dataset.monthly_series.map((m) => Math.max(0, m.net_vnd)),
    barLabel: 'Tổng tiền đã thu',
    lineLabel: 'Doanh thu thực tế',
    width: 920,
    height: 285,
  });
  if (yearlyChart) {
    const imgId = workbook.addImage({ base64: yearlyChart, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 0.08, row: 11.3 },
      ext: { width: 920, height: 285 },
    });
  }

  // Explicit horizontal page break -> Page 2 starts cleanly at Row 27!
  ws.getRow(26).addPageBreak();

  // ==================== PAGE 2: MONTHLY BREAKDOWN, PAYMENT, PACKAGE & REFUND ====================
  // D. Left Panel (Cols A..F, Rows 27..41): Monthly Revenue Breakdown (6 exact columns, NO merged data cells)
  applySectionHeader(ws, 27, 1, 6, 'III. BẢNG TỔNG HỢP DOANH THU 12 THÁNG');
  styleTableHeader(
    ws,
    28,
    1,
    ['Tháng', 'Tổng tiền đã thu', 'Tiền hoàn', 'Doanh thu thực tế', 'Số GD', 'Lượt hoàn'],
    ['left', 'right', 'right', 'right', 'right', 'right']
  );

  const monthStartRow = 29;
  dataset.monthly_series.forEach((m, idx) => {
    const r = monthStartRow + idx;
    styleDataRow(
      ws,
      r,
      1,
      [m.label, m.collected_vnd, m.refunded_vnd, m.net_vnd, m.tx_count, m.refund_count],
      {
        alignments: ['left', 'right', 'right', 'right', 'right', 'right'],
        numFmts: [
          NUM_FMT.TEXT,
          NUM_FMT.VND,
          NUM_FMT.VND,
          NUM_FMT.VND,
          NUM_FMT.INT,
          NUM_FMT.INT,
        ],
        striped: idx % 2 === 1,
        rowHeight: 20,
      }
    );
  });

  const lastMonthRow = monthStartRow + 11; // Row 40
  const totalMonthRow = lastMonthRow + 1; // Row 41
  styleDataRow(
    ws,
    totalMonthRow,
    1,
    [
      'Tổng năm',
      formulaVal(`SUM(B${monthStartRow}:B${lastMonthRow})`, s.total_collected_vnd),
      formulaVal(`SUM(C${monthStartRow}:C${lastMonthRow})`, s.total_refunded_vnd),
      formulaVal(`SUM(D${monthStartRow}:D${lastMonthRow})`, s.net_revenue_vnd),
      formulaVal(`SUM(E${monthStartRow}:E${lastMonthRow})`, s.total_transactions),
      formulaVal(`SUM(F${monthStartRow}:F${lastMonthRow})`, s.refund_count),
    ],
    {
      alignments: ['left', 'right', 'right', 'right', 'right', 'right'],
      numFmts: [
        undefined,
        NUM_FMT.VND,
        NUM_FMT.VND,
        NUM_FMT.VND,
        NUM_FMT.INT,
        NUM_FMT.INT,
      ],
      isTotal: true,
      rowHeight: 23,
    }
  );

  // E. Right Panel Top (Cols H..K, Rows 27..31): Payment Method Analysis (4 exact unmerged columns)
  applySectionHeader(ws, 27, 8, 11, 'IV. PHƯƠNG THỨC THANH TOÁN');
  styleTableHeader(
    ws,
    28,
    8,
    ['Phương thức', 'Số GD', 'Tổng tiền', 'Tỷ trọng'],
    ['left', 'right', 'right', 'right']
  );

  const cashShare = s.total_collected_vnd > 0 ? s.cash_vnd / s.total_collected_vnd : 0;
  const transferShare =
    s.total_collected_vnd > 0 ? s.transfer_vnd / s.total_collected_vnd : 0;

  styleDataRow(
    ws,
    29,
    8,
    ['Tiền mặt', s.cash_count, s.cash_vnd, cashShare],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
    }
  );
  styleDataRow(
    ws,
    30,
    8,
    ['Chuyển khoản', s.transfer_count, s.transfer_vnd, transferShare],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
      striped: true,
    }
  );
  styleDataRow(
    ws,
    31,
    8,
    [
      'Tổng cộng',
      formulaVal('SUM(I29:I30)', s.total_transactions),
      formulaVal('SUM(J29:J30)', s.total_collected_vnd),
      formulaVal('SUM(K29:K30)', s.total_collected_vnd > 0 ? 1 : 0),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.VND, NUM_FMT.PCT],
      isTotal: true,
    }
  );

  // F. Right Panel Middle (Cols H..K, Rows 33..37): Service Package Analysis (4 exact unmerged columns)
  applySectionHeader(ws, 33, 8, 11, 'V. PHÂN TÍCH GÓI DỊCH VỤ');
  styleTableHeader(
    ws,
    34,
    8,
    ['Loại gói', 'Mua ban đầu', 'Gia hạn', 'Tổng lượt'],
    ['left', 'right', 'right', 'right']
  );

  const total2h = s.package_stats.initial_2h + s.package_stats.extension_2h;
  const total4h = s.package_stats.initial_4h + s.package_stats.extension_4h;

  styleDataRow(
    ws,
    35,
    8,
    [
      'Gói 2 tiếng',
      s.package_stats.initial_2h,
      s.package_stats.extension_2h,
      formulaVal('SUM(I35:J35)', total2h),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
    }
  );
  styleDataRow(
    ws,
    36,
    8,
    [
      'Gói 4 tiếng',
      s.package_stats.initial_4h,
      s.package_stats.extension_4h,
      formulaVal('SUM(I36:J36)', total4h),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
      striped: true,
    }
  );
  styleDataRow(
    ws,
    37,
    8,
    [
      'Tổng cộng',
      formulaVal('SUM(I35:I36)', s.initial_count),
      formulaVal('SUM(J35:J36)', s.extension_count),
      formulaVal('SUM(K35:K36)', total2h + total4h),
    ],
    {
      alignments: ['left', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.INT, NUM_FMT.INT, NUM_FMT.INT],
      isTotal: true,
    }
  );

  // G. Right Panel Bottom (Cols H..K, Rows 39..43): Refund Analysis (compact 4-row summary, zero empty wide space)
  applySectionHeader(ws, 39, 8, 11, 'VI. PHÂN TÍCH HOÀN TIỀN NĂM');

  const peakRefundMonth = [...dataset.monthly_series].sort(
    (a, b) => b.refunded_vnd - a.refunded_vnd
  )[0];
  const peakRefundText =
    peakRefundMonth && peakRefundMonth.refunded_vnd > 0
      ? `${peakRefundMonth.label} (${new Intl.NumberFormat('vi-VN').format(peakRefundMonth.refunded_vnd)}đ)`
      : 'Không có dữ liệu';

  styleKeyValueRow(ws, {
    rowIdx: 40,
    labelStartCol: 8,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Tổng số lượt hoàn',
    value: s.refund_count,
    numFmt: NUM_FMT.INT,
  });
  styleKeyValueRow(ws, {
    rowIdx: 41,
    labelStartCol: 8,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Tổng tiền hoàn',
    value: s.total_refunded_vnd,
    numFmt: NUM_FMT.VND,
    striped: true,
    valueDanger: s.total_refunded_vnd > 0,
  });
  styleKeyValueRow(ws, {
    rowIdx: 42,
    labelStartCol: 8,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Tỷ lệ hoàn / Tổng thu',
    value: s.refund_rate,
    numFmt: NUM_FMT.PCT,
  });
  styleKeyValueRow(ws, {
    rowIdx: 43,
    labelStartCol: 8,
    labelEndCol: 9,
    valStartCol: 10,
    valEndCol: 11,
    label: 'Tháng hoàn cao nhất',
    value: peakRefundText,
    striped: true,
    valueBold: peakRefundMonth && peakRefundMonth.refunded_vnd > 0,
  });

  // Compact Visual Charts Row at bottom of Page 2 (Rows 45..52 -> fits 100% on Page 2 with Footer!)
  ws.getRow(44).height = 6;
  for (let r = 45; r <= 52; r++) {
    ws.getRow(r).height = 18;
  }

  const donutImg = renderDonutChartPng({
    title: `Cơ cấu thanh toán ${dataset.periodLabel}`,
    cashVnd: s.cash_vnd,
    transferVnd: s.transfer_vnd,
    width: 440,
    height: 170,
  });
  if (donutImg) {
    const id = workbook.addImage({ base64: donutImg, extension: 'png' });
    ws.addImage(id, { tl: { col: 0.08, row: 44.2 }, ext: { width: 440, height: 170 } });
  }

  const pkgChart = renderGroupedBarChartPng({
    title: `Mua ban đầu & Gia hạn ${dataset.periodLabel}`,
    initial2h: s.package_stats.initial_2h,
    extension2h: s.package_stats.extension_2h,
    initial4h: s.package_stats.initial_4h,
    extension4h: s.package_stats.extension_4h,
    width: 390,
    height: 170,
  });
  if (pkgChart) {
    const id = workbook.addImage({ base64: pkgChart, extension: 'png' });
    ws.addImage(id, { tl: { col: 7.05, row: 44.2 }, ext: { width: 390, height: 170 } });
  }

  const footerRow = 53;
  applyFooterNote(
    ws,
    footerRow,
    totalCols,
    `CoffeeTime Yearly Business Report (${dataset.periodLabel}) — Số liệu khớp 100% với sheet Transactions & Refunds. Tạo lúc ${formatExcelDateTimeHCM(dataset.generatedAtIso)}.`
  );

  // Exact 2-page Landscape A4 print setup (fitToHeight: 0 strictly honors our manual page break at row 26!)
  applyOverviewPrintSetup(ws, {
    lastColLetter: 'K',
    lastRow: footerRow,
    orientation: 'landscape',
    fitToHeight: 0,
  });

  buildTransactionsSheet(workbook, dataset);
  buildRefundsSheet(workbook, dataset);
}
