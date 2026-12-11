import { MockCoffeeTimeEngine } from '@/lib/mock/service';
import { dataRepository } from '@/lib/data/repository';
import { serverClock } from '@/lib/time';
import {
  buildReportDataset,
  ReportDataset,
  ReportPeriodSpec,
  resolveReportRange,
} from './reportCalculations';

/**
 * Fetches & aggregates report data for Daily, Monthly, Yearly, or Custom periods.
 * - Accepts an explicit `engine` instance for deterministic Vitest unit tests.
 * - In app runtime, automatically routes through `dataRepository` (Supabase when configured, Mock Data otherwise).
 */
export async function fetchReportDataset(
  period: ReportPeriodSpec,
  engine?: MockCoffeeTimeEngine
): Promise<ReportDataset> {
  const { fromIso, toExclusiveIso } = resolveReportRange(period);

  if (engine) {
    const { transactions, refunds } = engine.queryReportRecords(fromIso, toExclusiveIso);
    return buildReportDataset({
      period,
      fromIso,
      toExclusiveIso,
      generatedAtIso: serverClock.nowIso(),
      transactions,
      refunds,
    });
  }

  const { transactions, refunds, serverTime } = await dataRepository.queryReportRecords(
    fromIso,
    toExclusiveIso
  );

  return buildReportDataset({
    period,
    fromIso,
    toExclusiveIso,
    generatedAtIso: serverTime ?? serverClock.nowIso(),
    transactions,
    refunds,
  });
}
