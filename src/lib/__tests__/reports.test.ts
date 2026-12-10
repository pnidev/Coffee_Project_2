import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { MockCoffeeTimeEngine } from '@/lib/mock/service';
import { createSeedDatabase } from '@/lib/mock/store';
import { fetchReportDataset } from '@/features/reports/reportDataService';
import { buildReportWorkbook } from '@/features/reports/excel/excelExportService';

const DEC_9_2026_2PM_VN = Date.parse('2026-12-09T14:20:00.000+07:00');

function createFull2026Engine() {
  return new MockCoffeeTimeEngine(createSeedDatabase(DEC_9_2026_2PM_VN));
}

function createEmptyEngine() {
  const seed = createSeedDatabase(DEC_9_2026_2PM_VN);
  seed.sessions = [];
  seed.transactions = [];
  seed.refunds = [];
  seed.receipts = [];
  seed.audit_logs = [];
  return new MockCoffeeTimeEngine(seed);
}

describe('CoffeeTime Reports & 4 Excel Templates (2026 Mock Data)', () => {
  it('Daily Report: aggregates hourly (24 buckets), matches totals, and generates valid Daily_Overview xlsx', async () => {
    const engine = createFull2026Engine();
    const dataset = await fetchReportDataset(
      { type: 'daily', date: '2026-12-09' },
      engine
    );

    expect(dataset.fileName).toBe('CoffeeTime_Daily_Report_2026-12-09.xlsx');
    expect(dataset.hourly_series).toHaveLength(24);
    expect(dataset.summary.total_transactions).toBeGreaterThan(0);

    const hourlyCollected = dataset.hourly_series.reduce((s, h) => s + h.collected_vnd, 0);
    const hourlyRefunded = dataset.hourly_series.reduce((s, h) => s + h.refunded_vnd, 0);
    expect(hourlyCollected).toBe(dataset.summary.total_collected_vnd);
    expect(hourlyRefunded).toBe(dataset.summary.total_refunded_vnd);
    expect(dataset.summary.net_revenue_vnd).toBe(
      dataset.summary.total_collected_vnd - dataset.summary.total_refunded_vnd
    );

    const wb = await buildReportWorkbook(dataset);
    const buf = await wb.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(buf);

    expect(reloaded.worksheets.map((w) => w.name)).toEqual([
      'Daily_Overview',
      'Transactions',
      'Refunds',
    ]);
    // Verify zero gridlines across all sheets
    expect(reloaded.getWorksheet('Daily_Overview')?.views[0]?.showGridLines).toBe(false);
    expect(reloaded.getWorksheet('Transactions')?.views[0]?.showGridLines).toBe(false);
    expect(reloaded.getWorksheet('Refunds')?.views[0]?.showGridLines).toBe(false);
    expect(reloaded.getWorksheet('Daily_Overview')?.pageSetup.printArea).toBeTruthy();
    expect(reloaded.getWorksheet('Transactions')?.pageSetup.printTitlesRow).toBe('1:4');
  });

  it('Monthly Report: covers all 31 days of Dec 2026 and sums match Monthly totals', async () => {
    const engine = createFull2026Engine();
    const dataset = await fetchReportDataset(
      { type: 'monthly', year: 2026, month: 12 },
      engine
    );

    expect(dataset.fileName).toBe('CoffeeTime_Monthly_Report_2026-12.xlsx');
    expect(dataset.daily_series).toHaveLength(31);
    expect(dataset.summary.active_days_count).toBeGreaterThanOrEqual(9);

    const sumDailyCollected = dataset.daily_series.reduce((s, d) => s + d.collected_vnd, 0);
    const sumDailyRefunded = dataset.daily_series.reduce((s, d) => s + d.refunded_vnd, 0);
    expect(sumDailyCollected).toBe(dataset.summary.total_collected_vnd);
    expect(sumDailyRefunded).toBe(dataset.summary.total_refunded_vnd);

    const wb = await buildReportWorkbook(dataset);
    const buf = await wb.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(buf);

    expect(reloaded.worksheets.map((w) => w.name)).toEqual([
      'Monthly_Overview',
      'Transactions',
      'Refunds',
    ]);
    expect(reloaded.getWorksheet('Monthly_Overview')?.pageSetup.printArea).toBeTruthy();
  });

  it('Yearly Report: covers all 12 months of 2026 and December matches Monthly Report 100%', async () => {
    const engine = createFull2026Engine();
    const yearly = await fetchReportDataset({ type: 'yearly', year: 2026 }, engine);
    const decMonthly = await fetchReportDataset(
      { type: 'monthly', year: 2026, month: 12 },
      engine
    );

    expect(yearly.fileName).toBe('CoffeeTime_Yearly_Report_2026.xlsx');
    expect(yearly.monthly_series).toHaveLength(12);

    const sumMonthsCollected = yearly.monthly_series.reduce((s, m) => s + m.collected_vnd, 0);
    const sumMonthsRefunded = yearly.monthly_series.reduce((s, m) => s + m.refunded_vnd, 0);
    expect(sumMonthsCollected).toBe(yearly.summary.total_collected_vnd);
    expect(sumMonthsRefunded).toBe(yearly.summary.total_refunded_vnd);

    // Cross-check Dec row in Yearly vs Dec Monthly report
    const decInYearly = yearly.monthly_series[11];
    expect(decInYearly.collected_vnd).toBe(decMonthly.summary.total_collected_vnd);
    expect(decInYearly.refunded_vnd).toBe(decMonthly.summary.total_refunded_vnd);
    expect(decInYearly.net_vnd).toBe(decMonthly.summary.net_revenue_vnd);

    // Verify package revenue equals total_collected_vnd and extension rate is exact
    expect(
      yearly.summary.package_stats.revenue_2h_vnd +
        yearly.summary.package_stats.revenue_4h_vnd
    ).toBe(yearly.summary.total_collected_vnd);
    expect(yearly.summary.extension_rate).toBeCloseTo(
      yearly.summary.extension_count / yearly.summary.initial_count,
      6
    );

    // Verify weekday analysis sums match yearly total
    expect(yearly.showWeekdayAnalysis).toBe(true);
    const sumWeekdaysCollected = yearly.weekday_series.reduce((s, w) => s + w.collected_vnd, 0);
    const sumWeekdaysRefunded = yearly.weekday_series.reduce((s, w) => s + w.refunded_vnd, 0);
    expect(sumWeekdaysCollected).toBe(yearly.summary.total_collected_vnd);
    expect(sumWeekdaysRefunded).toBe(yearly.summary.total_refunded_vnd);

    // Verify incomplete period detection (Year 2026 generated on Dec 2026 is incomplete)
    expect(yearly.isIncompletePeriod).toBe(true);
    expect(yearly.incompleteNote).toContain('Dữ liệu lũy kế đến');

    const novClosed = await fetchReportDataset({ type: 'monthly', year: 2026, month: 11 }, engine);
    expect(novClosed.isIncompletePeriod).toBe(false);
    expect(novClosed.incompleteNote).toBeNull();

    const wb = await buildReportWorkbook(yearly);
    const buf = await wb.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(buf);

    expect(reloaded.worksheets.map((w) => w.name)).toEqual([
      'Yearly_Overview',
      'Transactions',
      'Refunds',
    ]);
    const yearlyWs = reloaded.getWorksheet('Yearly_Overview')!;
    expect(yearlyWs.views[0]?.showGridLines).toBe(false);
    expect(yearlyWs.pageSetup.printArea).toBe('A1:L51');
    expect(yearlyWs.pageSetup.fitToWidth).toBe(1);

    // Verify Package Revenue (L33..L35), Extension Rate (K36), and Monthly Totals (D39)
    expect(yearlyWs.getCell('L33').value).toBe(yearly.summary.package_stats.revenue_2h_vnd);
    expect(yearlyWs.getCell('L34').value).toBe(yearly.summary.package_stats.revenue_4h_vnd);
    expect((yearlyWs.getCell('L35').value as { result?: number }).result).toBe(
      yearly.summary.total_collected_vnd
    );
    expect((yearlyWs.getCell('K36').value as { result?: number }).result).toBeCloseTo(
      yearly.summary.extension_rate!,
      5
    );
    expect((yearlyWs.getCell('D39').value as { result?: number }).result).toBe(
      yearly.summary.net_revenue_vnd
    );

    // Verify AutoFilter & zero gridlines on Transactions & Refunds
    expect(reloaded.getWorksheet('Transactions')?.autoFilter).toBeTruthy();
    expect(reloaded.getWorksheet('Refunds')?.autoFilter).toBeTruthy();
    expect(reloaded.getWorksheet('Transactions')?.views[0]?.showGridLines).toBe(false);
    expect(reloaded.getWorksheet('Refunds')?.views[0]?.showGridLines).toBe(false);
  });

  it('Custom Report: covers exact date range and generates Custom_Overview xlsx', async () => {
    const engine = createFull2026Engine();
    const dataset = await fetchReportDataset(
      { type: 'custom', fromDate: '2026-12-01', toDate: '2026-12-09' },
      engine
    );

    expect(dataset.fileName).toBe(
      'CoffeeTime_Custom_Report_2026-12-01_to_2026-12-09.xlsx'
    );
    expect(dataset.daily_series).toHaveLength(9);

    const wb = await buildReportWorkbook(dataset);
    const buf = await wb.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(buf);

    expect(reloaded.worksheets.map((w) => w.name)).toEqual([
      'Custom_Overview',
      'Transactions',
      'Refunds',
    ]);
  });

  it('Edge cases: empty period, cross-year midnight boundary, and refund in different period', async () => {
    const engine = createEmptyEngine();

    // 1. Empty period generates valid workbook with 0 totals
    const emptyDaily = await fetchReportDataset(
      { type: 'daily', date: '2026-05-05' },
      engine
    );
    expect(emptyDaily.summary.total_collected_vnd).toBe(0);
    expect(emptyDaily.summary.net_revenue_vnd).toBe(0);
    const emptyWb = await buildReportWorkbook(emptyDaily);
    const emptyBuf = await emptyWb.xlsx.writeBuffer();
    expect(emptyBuf.byteLength).toBeGreaterThan(1000);

    // 2. Paid at 2026-12-31 23:55 VN (session ends 2027-01-01 01:55 VN) -> belongs strictly to 2026-12-31 & 2026
    const dec31Late = Date.parse('2026-12-31T23:55:00.000+07:00');
    engine.startSession(
      {
        mica_id: 1,
        package_code: '2h',
        payment_method: 'cash',
        idempotency_key: 'edge-dec31-001',
      },
      dec31Late
    );

    const dec31Report = await fetchReportDataset(
      { type: 'daily', date: '2026-12-31' },
      engine
    );
    const jan01Report = await fetchReportDataset(
      { type: 'daily', date: '2027-01-01' },
      engine
    );
    expect(dec31Report.summary.total_collected_vnd).toBe(39000);
    expect(jan01Report.summary.total_collected_vnd).toBe(0);

    // 3. Paid on 2026-11-30, refunded on 2026-12-01 (cross-period refund!)
    const nov30Ms = Date.parse('2026-11-30T23:40:00.000+07:00');
    const dec01Ms = Date.parse('2026-12-01T00:10:00.000+07:00');
    const novSess = engine.startSession(
      {
        mica_id: 2,
        package_code: '4h',
        payment_method: 'transfer',
        idempotency_key: 'edge-nov30-001',
      },
      nov30Ms
    );
    engine.cancelSession(
      {
        session_id: novSess.session.id,
        reason_code: 'shop_issue',
        has_refund: true,
        refund_amount_vnd: 39000,
      },
      dec01Ms
    );

    const novReport = await fetchReportDataset(
      { type: 'monthly', year: 2026, month: 11 },
      engine
    );
    const dec1Daily = await fetchReportDataset(
      { type: 'daily', date: '2026-12-01' },
      engine
    );

    // Nov collected 79k, refunded 0 -> net 79k
    expect(novReport.summary.total_collected_vnd).toBe(79000);
    expect(novReport.summary.total_refunded_vnd).toBe(0);
    expect(novReport.summary.net_revenue_vnd).toBe(79000);

    // Dec 1 collected 0, refunded 39k -> net -39k
    expect(dec1Daily.summary.total_collected_vnd).toBe(0);
    expect(dec1Daily.summary.total_refunded_vnd).toBe(39000);
    expect(dec1Daily.summary.net_revenue_vnd).toBe(-39000);
  });
});
