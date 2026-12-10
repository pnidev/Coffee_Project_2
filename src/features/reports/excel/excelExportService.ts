import ExcelJS from 'exceljs';
import { ReportDataset, ReportPeriodSpec } from '../reportCalculations';
import { fetchReportDataset } from '../reportDataService';
import { buildDailyReportWorkbook } from './dailyReportTemplate';
import { buildMonthlyReportWorkbook } from './monthlyReportTemplate';
import { buildYearlyReportWorkbook } from './yearlyReportTemplate';
import { buildCustomReportWorkbook } from './customReportTemplate';

/**
 * Builds an ExcelJS Workbook using the dedicated template matching dataset.period.type.
 */
export async function buildReportWorkbook(
  dataset: ReportDataset
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Cà Phê Học Bài';
  workbook.created = new Date(dataset.generatedAtIso);
  workbook.modified = new Date(dataset.generatedAtIso);

  switch (dataset.period.type) {
    case 'daily':
      buildDailyReportWorkbook(workbook, dataset);
      break;
    case 'monthly':
      buildMonthlyReportWorkbook(workbook, dataset);
      break;
    case 'yearly':
      buildYearlyReportWorkbook(workbook, dataset);
      break;
    case 'custom':
      buildCustomReportWorkbook(workbook, dataset);
      break;
  }

  return workbook;
}

/**
 * End-to-end export orchestrator:
 * Fetches accurate period data -> builds template workbook -> writes .xlsx buffer -> triggers download.
 */
export async function exportReportToExcel(
  period: ReportPeriodSpec
): Promise<{ fileName: string; dataset: ReportDataset }> {
  const dataset = await fetchReportDataset(period);
  const workbook = await buildReportWorkbook(dataset);
  const buffer = await workbook.xlsx.writeBuffer();

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = dataset.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }

  return { fileName: dataset.fileName, dataset };
}
