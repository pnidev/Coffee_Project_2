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
 * Independent Template #4: Custom Date Range Report
 * Clean 2-Page Landscape A4 Layout (10 columns A..J, zero empty/merged data columns).
 */
export function buildCustomReportWorkbook(
  workbook: ExcelJS.Workbook,
  dataset: ReportDataset
) {
  const ws = workbook.addWorksheet('Custom_Overview');
  const totalCols = 10; // A..J
  const s = dataset.summary;

  [14, 15.5, 14, 15.5, 11, 2.5, 16, 12, 14.5, 12].forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  // ==================== PAGE 1 ====================
  applyReportBanner(ws, {
    totalCols,
    reportTitle: 'CUSTOM PERIOD BUSINESS REPORT',
    periodText: `Từ ${dataset.periodLabel} (${dataset.daily_series.length} ngày)`,
    generatedText: formatExcelDateTimeHCM(dataset.generatedAtIso),
  });

  applySectionHeader(ws, 4, 1, totalCols, 'I. TỔNG QUAN DOANH THU THEO KHOẢNG THỜI GIAN');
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

  applySectionHeader(ws, 8, 1, totalCols, 'II. BIỂU ĐỒ DOANH THU THEO NGÀY');
  for (let r = 9; r <= 20; r++) {
    ws.getRow(r).height = 20;
  }
  const barChart = renderBarChartPng({
    title: `Doanh thu thực tế (${dataset.periodLabel})`,
    subtitle: 'Tổng hợp theo từng ngày trong khoảng thời gian tùy chọn',
    labels: dataset.daily_series.map((d) => d.label),
    values: dataset.daily_series.map((d) => Math.max(0, d.net_vnd)),
    width: 900,
    height: 235,
  });
  if (barChart) {
    const id = workbook.addImage({ base64: barChart, extension: 'png' });
    ws.addImage(id, { tl: { col: 0.08, row: 8.2 }, ext: { width: 900, height: 235 } });
  }

  ws.getRow(21).height = 8;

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

  applySectionHeader(ws, 22, 7, 10, 'IV. GÓI DỊCH VỤ');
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

  ws.getRow(27).height = 8;
  ws.getRow(27).addPageBreak();

  // ==================== PAGE 2: DAILY BREAKDOWN + REFUND + DONUT ====================
  applySectionHeader(ws, 28, 1, 5, 'V. BẢNG TỔNG HỢP DOANH THU THEO TỪNG NGÀY');
  styleTableHeader(
    ws,
    29,
    1,
    ['Ngày', 'Tổng tiền đã thu', 'Tiền hoàn', 'Doanh thu thực tế', 'Số GD'],
    ['center', 'right', 'right', 'right', 'right']
  );

  const startRow = 30;
  dataset.daily_series.forEach((day, idx) => {
    const r = startRow + idx;
    styleDataRow(
      ws,
      r,
      1,
      [day.key.split('-').reverse().join('/'), day.collected_vnd, day.refunded_vnd, day.net_vnd, day.tx_count],
      {
        alignments: ['center', 'right', 'right', 'right', 'right'],
        numFmts: [NUM_FMT.TEXT, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.INT],
        striped: idx % 2 === 1,
        rowHeight: 19,
      }
    );
  });

  const lastRow = startRow + dataset.daily_series.length - 1;
  const totalRow = lastRow + 1;
  styleDataRow(
    ws,
    totalRow,
    1,
    [
      'Tổng cộng',
      formulaVal(`SUM(B${startRow}:B${lastRow})`, s.total_collected_vnd),
      formulaVal(`SUM(C${startRow}:C${lastRow})`, s.total_refunded_vnd),
      formulaVal(`SUM(D${startRow}:D${lastRow})`, s.net_revenue_vnd),
      formulaVal(`SUM(E${startRow}:E${lastRow})`, s.total_transactions),
    ],
    {
      alignments: ['center', 'right', 'right', 'right', 'right'],
      numFmts: [undefined, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.VND, NUM_FMT.INT],
      isTotal: true,
      rowHeight: 22,
    }
  );

  applySectionHeader(ws, 28, 7, 10, 'VI. TỔNG HỢP HOÀN TIỀN');
  styleKeyValueRow(ws, {
    rowIdx: 29,
    labelStartCol: 7,
    labelEndCol: 8,
    valStartCol: 9,
    valEndCol: 10,
    label: 'Số lượt hoàn tiền',
    value: s.refund_count,
    numFmt: NUM_FMT.INT,
  });
  styleKeyValueRow(ws, {
    rowIdx: 30,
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
    rowIdx: 31,
    labelStartCol: 7,
    labelEndCol: 8,
    valStartCol: 9,
    valEndCol: 10,
    label: 'Tỷ lệ hoàn / Tổng thu',
    value: s.refund_rate,
    numFmt: NUM_FMT.PCT,
  });

  const donutImg = renderDonutChartPng({
    title: 'Cơ cấu phương thức thanh toán',
    cashVnd: s.cash_vnd,
    transferVnd: s.transfer_vnd,
    width: 390,
    height: 190,
  });
  if (donutImg) {
    const id = workbook.addImage({ base64: donutImg, extension: 'png' });
    ws.addImage(id, { tl: { col: 6.05, row: 32.5 }, ext: { width: 390, height: 190 } });
  }

  const footerRow = Math.max(totalRow, 42) + 2;
  applyFooterNote(
    ws,
    footerRow,
    totalCols,
    `CoffeeTime Custom Period Report (${dataset.periodLabel}) — Số liệu khớp 100% với sheet Transactions & Refunds. Tạo lúc ${formatExcelDateTimeHCM(dataset.generatedAtIso)}.`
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
