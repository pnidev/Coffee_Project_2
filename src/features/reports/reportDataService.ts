import { mockEngine, MockCoffeeTimeEngine } from '@/lib/mock/service';
import { serverClock } from '@/lib/time';
import {
  buildReportDataset,
  ReportDataset,
  ReportPeriodSpec,
  resolveReportRange,
} from './reportCalculations';

/**
 * Fetches & aggregates report data for Daily, Monthly, Yearly, or Custom periods.
 * Accepts an optional engine instance for deterministic unit tests;
 * in app runtime uses the active repository (currently mockEngine, easily swapped to Supabase RPC).
 */
export async function fetchReportDataset(
  period: ReportPeriodSpec,
  engine: MockCoffeeTimeEngine = mockEngine
): Promise<ReportDataset> {
  const { fromIso, toExclusiveIso } = resolveReportRange(period);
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
