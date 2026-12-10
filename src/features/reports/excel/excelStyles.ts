import type ExcelJS from 'exceljs';

export const EXCEL_COLORS = {
  PRIMARY: 'FF315C48',
  PRIMARY_DARK: 'FF274A39',
  SAGE: 'FFA9C1B0',
  GREEN_LIGHT: 'FFEDF2EE',
  BG_CREAM: 'FFFAFAF7',
  STRIPE_GRAY: 'FFF7F8F7',
  WHITE: 'FFFFFFFF',
  TEXT_PRIMARY: 'FF252B28',
  TEXT_SECONDARY: 'FF737B76',
  ACCENT_GOLD: 'FFD9B66F',
  BORDER: 'FFE5E8E5',
  DANGER: 'FFB83232',
  DANGER_LIGHT: 'FFFDF2F2',
} as const;

export const FONT_FAMILY = 'Calibri';

export const NUM_FMT = {
  VND: '#,##0"đ"',
  INT: '#,##0',
  PCT: '0.0%',
  TEXT: '@',
} as const;

export const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
  left: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
  bottom: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
  right: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
};

export function fillSolid(argb: string): ExcelJS.Fill {
  return {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb },
  };
}

/**
 * Always include cached numeric `result` on every Excel formula so Excel/LibreOffice/PDF
 * viewers display exact calculated numbers immediately without blank cells.
 */
export function formulaVal(formula: string, result: number): ExcelJS.CellFormulaValue {
  return { formula, result };
}

/**
 * Compact 2-row CoffeeTime brand banner across columns 1..totalCols.
 */
export function applyReportBanner(
  ws: ExcelJS.Worksheet,
  opts: {
    totalCols: number;
    reportTitle: string;
    periodText: string;
    generatedText: string;
    isIncompletePeriod?: boolean;
  }
) {
  const { totalCols, reportTitle, periodText, generatedText, isIncompletePeriod } = opts;

  ws.mergeCells(1, 1, 1, totalCols);
  ws.getRow(1).height = 28;
  const c1 = ws.getCell(1, 1);
  c1.value = `CÀ PHÊ HỌC BÀI  |  ${reportTitle}`;
  c1.font = {
    name: FONT_FAMILY,
    size: 14,
    bold: true,
    color: { argb: EXCEL_COLORS.WHITE },
  };
  c1.fill = fillSolid(EXCEL_COLORS.PRIMARY);
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const splitCol = Math.max(2, Math.ceil((totalCols * 3) / 5));
  ws.mergeCells(2, 1, 2, splitCol);
  ws.mergeCells(2, splitCol + 1, 2, totalCols);
  ws.getRow(2).height = 21;

  const leftMeta = ws.getCell(2, 1);
  leftMeta.value = `Kỳ báo cáo: ${periodText}`;
  leftMeta.font = {
    name: FONT_FAMILY,
    size: 10,
    bold: true,
    color: { argb: isIncompletePeriod ? 'FF9A4D05' : EXCEL_COLORS.PRIMARY_DARK },
  };
  leftMeta.fill = fillSolid(isIncompletePeriod ? 'FFFEF6E7' : EXCEL_COLORS.GREEN_LIGHT);
  leftMeta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const rightMeta = ws.getCell(2, splitCol + 1);
  rightMeta.value = `Tạo lúc: ${generatedText} (Asia/Ho_Chi_Minh)`;
  rightMeta.font = {
    name: FONT_FAMILY,
    size: 9.5,
    italic: true,
    color: { argb: EXCEL_COLORS.TEXT_SECONDARY },
  };
  rightMeta.fill = fillSolid(isIncompletePeriod ? 'FFFEF6E7' : EXCEL_COLORS.GREEN_LIGHT);
  rightMeta.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };

  // Clean bottom border under banner
  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(2, c).border = {
      bottom: {
        style: 'thin',
        color: { argb: isIncompletePeriod ? EXCEL_COLORS.ACCENT_GOLD : EXCEL_COLORS.SAGE },
      },
    };
  }

  ws.getRow(3).height = 8;
}

/**
 * Clean section header strip with Forest Green left bar.
 */
export function applySectionHeader(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  startCol: number,
  endCol: number,
  title: string
) {
  if (endCol > startCol) {
    ws.mergeCells(rowIdx, startCol, rowIdx, endCol);
  }
  ws.getRow(rowIdx).height = 22;
  const cell = ws.getCell(rowIdx, startCol);
  cell.value = title;
  cell.font = {
    name: FONT_FAMILY,
    size: 10.5,
    bold: true,
    color: { argb: EXCEL_COLORS.PRIMARY_DARK },
  };
  cell.fill = fillSolid(EXCEL_COLORS.GREEN_LIGHT);
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  for (let c = startCol; c <= endCol; c++) {
    const mc = ws.getCell(rowIdx, c);
    mc.fill = fillSolid(EXCEL_COLORS.GREEN_LIGHT);
    mc.border = {
      left:
        c === startCol
          ? { style: 'thick', color: { argb: EXCEL_COLORS.PRIMARY } }
          : undefined,
      bottom: { style: 'thin', color: { argb: EXCEL_COLORS.SAGE } },
    };
  }
}

/**
 * Renders a crisp 2-row KPI box across [startCol..endCol] at (startRow, startRow+1).
 */
export function applyKpiBox(
  ws: ExcelJS.Worksheet,
  opts: {
    startRow: number;
    startCol: number;
    endCol: number;
    label: string;
    value: number | string;
    numFmt?: string;
    emphasis?: 'primary' | 'danger' | 'neutral';
  }
) {
  const { startRow, startCol, endCol, label, value, numFmt, emphasis = 'neutral' } = opts;

  if (endCol > startCol) {
    ws.mergeCells(startRow, startCol, startRow, endCol);
    ws.mergeCells(startRow + 1, startCol, startRow + 1, endCol);
  }

  ws.getRow(startRow).height = 18;
  ws.getRow(startRow + 1).height = 26;

  const isPrimary = emphasis === 'primary';
  const isDanger = emphasis === 'danger';
  const bg = isPrimary
    ? EXCEL_COLORS.PRIMARY
    : isDanger
      ? EXCEL_COLORS.DANGER_LIGHT
      : EXCEL_COLORS.BG_CREAM;

  const labelCell = ws.getCell(startRow, startCol);
  labelCell.value = label;
  labelCell.font = {
    name: FONT_FAMILY,
    size: 9,
    bold: true,
    color: { argb: isPrimary ? EXCEL_COLORS.WHITE : EXCEL_COLORS.TEXT_SECONDARY },
  };
  labelCell.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

  const valCell = ws.getCell(startRow + 1, startCol);
  valCell.value = value;
  if (numFmt) valCell.numFmt = numFmt;
  valCell.font = {
    name: FONT_FAMILY,
    size: 14,
    bold: true,
    color: {
      argb: isPrimary
        ? EXCEL_COLORS.WHITE
        : isDanger
          ? EXCEL_COLORS.DANGER
          : EXCEL_COLORS.TEXT_PRIMARY,
    },
  };
  valCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const borderColor = isPrimary ? EXCEL_COLORS.PRIMARY_DARK : EXCEL_COLORS.BORDER;
  for (let r = startRow; r <= startRow + 1; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = fillSolid(bg);
      cell.border = {
        top: r === startRow ? { style: 'thin', color: { argb: borderColor } } : undefined,
        bottom:
          r === startRow + 1 ? { style: 'thin', color: { argb: borderColor } } : undefined,
        left: c === startCol ? { style: 'thin', color: { argb: borderColor } } : undefined,
        right: c === endCol ? { style: 'thin', color: { argb: borderColor } } : undefined,
      };
    }
  }
}

export function styleTableHeader(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  startCol: number,
  headers: string[],
  alignments?: Array<'left' | 'right' | 'center'>
) {
  ws.getRow(rowIdx).height = 23;
  headers.forEach((h, i) => {
    const cell = ws.getCell(rowIdx, startCol + i);
    cell.value = h;
    cell.font = {
      name: FONT_FAMILY,
      size: 10,
      bold: true,
      color: { argb: EXCEL_COLORS.TEXT_PRIMARY },
    };
    cell.fill = fillSolid(EXCEL_COLORS.SAGE);
    cell.alignment = {
      vertical: 'middle',
      horizontal: alignments?.[i] ?? 'left',
      wrapText: true,
    };
    cell.border = THIN_BORDER;
  });
}

/**
 * Styles a contiguous unmerged data row starting at `startCol`.
 * Never overwrite merged slave cells with empty strings.
 */
export function styleDataRow(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  startCol: number,
  values: Array<string | number | ExcelJS.CellFormulaValue>,
  opts?: {
    alignments?: Array<'left' | 'right' | 'center'>;
    numFmts?: Array<string | undefined>;
    striped?: boolean;
    bold?: boolean;
    isTotal?: boolean;
    wrapCols?: number[];
    rowHeight?: number;
    fontSize?: number;
  }
) {
  const row = ws.getRow(rowIdx);
  if (opts?.rowHeight !== undefined) {
    row.height = opts.rowHeight;
  } else if (!row.height || row.height < (opts?.isTotal ? 22 : 19)) {
    row.height = opts?.isTotal ? 22 : 19;
  }

  const bg = opts?.isTotal
    ? EXCEL_COLORS.GREEN_LIGHT
    : opts?.striped
      ? EXCEL_COLORS.STRIPE_GRAY
      : EXCEL_COLORS.WHITE;

  values.forEach((val, i) => {
    const cell = ws.getCell(rowIdx, startCol + i);
    cell.value = val;
    cell.font = {
      name: FONT_FAMILY,
      size: opts?.fontSize ?? 10,
      bold: Boolean(opts?.bold || opts?.isTotal),
      color: { argb: EXCEL_COLORS.TEXT_PRIMARY },
    };
    cell.fill = fillSolid(bg);
    cell.alignment = {
      vertical: 'middle',
      horizontal: opts?.alignments?.[i] ?? 'left',
      wrapText: Boolean(opts?.wrapCols?.includes(i)),
    };
    if (opts?.numFmts?.[i]) {
      cell.numFmt = opts.numFmts[i]!;
    }
    cell.border = opts?.isTotal
      ? {
          top: { style: 'thin', color: { argb: EXCEL_COLORS.PRIMARY } },
          bottom: { style: 'double', color: { argb: EXCEL_COLORS.PRIMARY } },
          left: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
          right: { style: 'thin', color: { argb: EXCEL_COLORS.BORDER } },
        }
      : THIN_BORDER;
  });
}

/**
 * Key-value metric row spanning [labelStart..labelEnd] and [valStart..valEnd] cleanly
 * without overwriting merged slave cells.
 */
export function styleKeyValueRow(
  ws: ExcelJS.Worksheet,
  opts: {
    rowIdx: number;
    labelStartCol: number;
    labelEndCol: number;
    valStartCol: number;
    valEndCol: number;
    label: string;
    value: string | number | ExcelJS.CellFormulaValue;
    numFmt?: string;
    valAlign?: 'left' | 'right' | 'center';
    striped?: boolean;
    valueBold?: boolean;
    valueDanger?: boolean;
    rowHeight?: number;
    fontSize?: number;
  }
) {
  const {
    rowIdx,
    labelStartCol,
    labelEndCol,
    valStartCol,
    valEndCol,
    label,
    value,
    numFmt,
    valAlign = 'right',
    striped = false,
    valueBold = true,
    valueDanger = false,
    rowHeight,
    fontSize,
  } = opts;

  if (labelEndCol > labelStartCol) {
    ws.mergeCells(rowIdx, labelStartCol, rowIdx, labelEndCol);
  }
  if (valEndCol > valStartCol) {
    ws.mergeCells(rowIdx, valStartCol, rowIdx, valEndCol);
  }

  const row = ws.getRow(rowIdx);
  if (rowHeight !== undefined) {
    row.height = rowHeight;
  } else if (!row.height || row.height < 20) {
    row.height = 20;
  }

  const bg = striped ? EXCEL_COLORS.STRIPE_GRAY : EXCEL_COLORS.WHITE;

  const lCell = ws.getCell(rowIdx, labelStartCol);
  lCell.value = label;
  lCell.font = {
    name: FONT_FAMILY,
    size: fontSize ? Math.max(8.5, fontSize - 0.5) : 9.5,
    bold: false,
    color: { argb: EXCEL_COLORS.TEXT_SECONDARY },
  };
  lCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const vCell = ws.getCell(rowIdx, valStartCol);
  vCell.value = value;
  if (numFmt) vCell.numFmt = numFmt;
  vCell.font = {
    name: FONT_FAMILY,
    size: fontSize ?? 10,
    bold: valueBold,
    color: {
      argb: valueDanger ? EXCEL_COLORS.DANGER : EXCEL_COLORS.TEXT_PRIMARY,
    },
  };
  vCell.alignment = { vertical: 'middle', horizontal: valAlign, wrapText: true };

  for (let c = labelStartCol; c <= valEndCol; c++) {
    const cell = ws.getCell(rowIdx, c);
    cell.fill = fillSolid(bg);
    cell.border = THIN_BORDER;
  }
}

export function applyFooterNote(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  totalCols: number,
  note: string
) {
  ws.mergeCells(rowIdx, 1, rowIdx, totalCols);
  ws.getRow(rowIdx).height = 18;
  const cell = ws.getCell(rowIdx, 1);
  cell.value = note;
  cell.font = {
    name: FONT_FAMILY,
    size: 8.5,
    italic: true,
    color: { argb: EXCEL_COLORS.TEXT_SECONDARY },
  };
  cell.alignment = { vertical: 'middle', horizontal: 'left' };
}

export function applyOverviewPrintSetup(
  ws: ExcelJS.Worksheet,
  opts: {
    lastColLetter: string;
    lastRow: number;
    orientation: 'portrait' | 'landscape';
    fitToHeight: number;
  }
) {
  // Always hide spreadsheet gridlines so every sheet reads like a finished Business Report
  ws.views = [{ showGridLines: false }];
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: opts.orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: opts.fitToHeight,
    horizontalCentered: true,
    margins: {
      left: 0.35,
      right: 0.35,
      top: 0.38,
      bottom: 0.38,
      header: 0.18,
      footer: 0.18,
    },
    printArea: `A1:${opts.lastColLetter}${opts.lastRow}`,
  };
}
