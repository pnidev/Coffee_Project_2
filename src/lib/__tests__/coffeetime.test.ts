import { describe, expect, it } from 'vitest';
import { formatVND, parseVNDInput } from '@/lib/money';
import { formatDuration, getHCMDateKey, getHCMDayRangeIso } from '@/lib/time';
import { MockCoffeeTimeEngine } from '@/lib/mock/service';
import { createSeedDatabase } from '@/lib/mock/store';

function createEmptyEngine(baseNowMs: number) {
  const seed = createSeedDatabase(baseNowMs);
  seed.sessions = [];
  seed.transactions = [];
  seed.refunds = [];
  seed.receipts = [];
  seed.audit_logs = [];
  return new MockCoffeeTimeEngine(seed);
}

describe('Money & Time Helpers', () => {
  it('formats and parses VND correctly', () => {
    expect(formatVND(39000)).toBe('39.000đ');
    expect(formatVND(79000)).toBe('79.000đ');
    expect(formatVND(0)).toBe('0đ');
    expect(parseVNDInput('79.000đ')).toBe(79000);
  });

  it('formats elapsed durations into HH:MM:SS', () => {
    expect(formatDuration(0)).toBe('00:00:00');
    expect(formatDuration(90 * 1000)).toBe('00:01:30');
    expect(formatDuration((1 * 3600 + 25 * 60 + 30) * 1000)).toBe('01:25:30');
  });

  it('groups timestamps strictly in Asia/Ho_Chi_Minh timezone', () => {
    // 17:30 UTC on Dec 9 is 00:30 (+07:00) on Dec 10 in Ho Chi Minh City
    expect(getHCMDateKey('2026-12-09T17:30:00.000Z')).toBe('2026-12-10');
    // 16:59 UTC on Dec 9 is 23:59 (+07:00) on Dec 9
    expect(getHCMDateKey('2026-12-09T16:59:00.000Z')).toBe('2026-12-09');
  });
});

describe('CoffeeTime Business Rules (Mock RPC Engine)', () => {
  const TEN_AM_VN = Date.parse('2026-12-09T10:00:00.000+07:00');
  const ELEVEN_AM_VN = Date.parse('2026-12-09T11:00:00.000+07:00');
  const TWELVE_PM_VN = Date.parse('2026-12-09T12:00:00.000+07:00');
  const TWO_PM_VN = Date.parse('2026-12-09T14:00:00.000+07:00');

  it('handles start -> consecutive extend (10:00 2h + 11:00 ext 2h => 12:00..14:00) and idempotency', () => {
    const engine = createEmptyEngine(TEN_AM_VN);

    // 1. Start session at 10:00 with 2h package
    const start1 = engine.startSession(
      {
        mica_id: 5,
        package_code: '2h',
        payment_method: 'cash',
        idempotency_key: 'idem-start-001',
      },
      TEN_AM_VN
    );
    expect(start1.session.started_at).toBe(new Date(TEN_AM_VN).toISOString());
    expect(start1.session.expires_at).toBe(new Date(TWELVE_PM_VN).toISOString());
    expect(start1.transaction.amount_vnd).toBe(39000);
    expect(start1.receipt.access_token.length).toBeGreaterThanOrEqual(32);

    // Duplicate idempotency_key returns existing record without creating a 2nd transaction
    const startDup = engine.startSession(
      {
        mica_id: 5,
        package_code: '2h',
        payment_method: 'cash',
        idempotency_key: 'idem-start-001',
      },
      TEN_AM_VN + 500
    );
    expect(startDup.deduplicated).toBe(true);
    expect(startDup.transaction.id).toBe(start1.transaction.id);

    // Another staff trying to start same active mica fails
    expect(() =>
      engine.startSession(
        {
          mica_id: 5,
          package_code: '2h',
          payment_method: 'transfer',
          idempotency_key: 'idem-start-002',
        },
        TEN_AM_VN + 1000
      )
    ).toThrow();

    // 2. Extend at 11:00 (+2h) while 1h still remains
    const ext = engine.extendSession(
      {
        session_id: start1.session.id,
        package_code: '2h',
        payment_method: 'transfer',
        idempotency_key: 'idem-ext-001',
      },
      ELEVEN_AM_VN
    );

    // Original started_at unchanged (10:00), extension applies 12:00 -> 14:00
    expect(ext.session.started_at).toBe(new Date(TEN_AM_VN).toISOString());
    expect(ext.transaction.period_start).toBe(new Date(TWELVE_PM_VN).toISOString());
    expect(ext.transaction.period_end).toBe(new Date(TWO_PM_VN).toISOString());
    expect(ext.session.expires_at).toBe(new Date(TWO_PM_VN).toISOString());

    // Distinct receipt & QR token per transaction
    expect(ext.receipt.access_token).not.toBe(start1.receipt.access_token);
    expect(engine.getReceiptByToken(start1.receipt.access_token)?.id).toBe(start1.receipt.id);
    expect(engine.getReceiptByToken(ext.receipt.access_token)?.id).toBe(ext.receipt.id);
  });

  it('checkout does not create transactions and preserves history & QR receipts', () => {
    const engine = createEmptyEngine(TEN_AM_VN);
    const start = engine.startSession(
      {
        mica_id: 2,
        package_code: '4h',
        payment_method: 'transfer',
        idempotency_key: 'idem-co-001',
      },
      TEN_AM_VN
    );

    const checkedOut = engine.checkoutSession(
      { session_id: start.session.id },
      ELEVEN_AM_VN
    );
    expect(checkedOut.status).toBe('checked_out');
    expect(engine.listTransactions().length).toBe(1);
    expect(engine.getReceiptByToken(start.receipt.access_token)).not.toBeNull();
  });

  it('cancel enforces refund cap, keeps original transactions, and deducts refunds in net revenue', () => {
    const engine = createEmptyEngine(TEN_AM_VN);
    const start = engine.startSession(
      {
        mica_id: 3,
        package_code: '4h',
        payment_method: 'cash',
        idempotency_key: 'idem-cancel-001',
      },
      TEN_AM_VN
    );

    // Refund > paid (79.000đ) must be rejected
    expect(() =>
      engine.cancelSession(
        {
          session_id: start.session.id,
          reason_code: 'staff_mistake',
          has_refund: true,
          refund_amount_vnd: 80000,
        },
        TEN_AM_VN + 5 * 60 * 1000
      )
    ).toThrow();

    // Valid partial refund (39.000đ out of 79.000đ)
    const cancelled = engine.cancelSession(
      {
        session_id: start.session.id,
        reason_code: 'shop_issue',
        has_refund: true,
        refund_amount_vnd: 39000,
        refund_note: 'Hoàn một phần',
      },
      TEN_AM_VN + 10 * 60 * 1000
    );

    expect(cancelled.session.status).toBe('cancelled');
    expect(cancelled.refunds).toHaveLength(1);
    expect(engine.listTransactions()).toHaveLength(1); // Original tx preserved!

    const { from, to } = getHCMDayRangeIso('2026-12-09');
    const report = engine.getRevenueReport(from, to);
    expect(report.total_collected_vnd).toBe(79000);
    expect(report.total_refunded_vnd).toBe(39000);
    expect(report.net_revenue_vnd).toBe(40000);
  });

  it('auto-maintenance warns at <= 15m and auto-checks out at expiry', () => {
    const engine = createEmptyEngine(TEN_AM_VN);
    const start = engine.startSession(
      {
        mica_id: 1,
        package_code: '2h',
        payment_method: 'cash',
        idempotency_key: 'idem-auto-001',
      },
      TEN_AM_VN
    );

    // At 11:48 (12 mins left) -> should mark warned_at
    const warnTick = engine.runAutoMaintenanceTick(TWELVE_PM_VN - 12 * 60 * 1000);
    expect(warnTick.newlyWarnedMicas).toEqual(['01']);
    expect(warnTick.autoCheckedOutMicas).toEqual([]);

    // At 12:00 -> should auto-checkout with checked_out_at = expires_at
    const expTick = engine.runAutoMaintenanceTick(TWELVE_PM_VN);
    expect(expTick.autoCheckedOutMicas).toEqual(['01']);

    const detail = engine.getSessionDetail(start.session.id);
    expect(detail?.session.status).toBe('checked_out');
    expect(detail?.session.checked_out_at).toBe(detail?.session.expires_at);
  });
});
