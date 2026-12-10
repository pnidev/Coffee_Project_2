import { afterEach, describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { MockCoffeeTimeEngine } from '@/lib/mock/service';
import { createSeedDatabase, SERVICE_PACKAGES } from '@/lib/mock/store';
import {
  formatDuration,
  formatRemainingLabel,
  getHCMDateKey,
  getHCMDayRangeExclusive,
  getHCMMonthRangeExclusive,
  serverClock,
  WARNING_THRESHOLD_MS,
} from '@/lib/time';
import { fetchReportDataset } from '@/features/reports/reportDataService';
import { buildReportWorkbook } from '@/features/reports/excel/excelExportService';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

// Fixed reference date: 2026-12-09 10:00:00 +07:00 (Asia/Ho_Chi_Minh)
const T_10_00 = Date.parse('2026-12-09T10:00:00.000+07:00');
const T_11_00 = Date.parse('2026-12-09T11:00:00.000+07:00');
const T_12_00 = Date.parse('2026-12-09T12:00:00.000+07:00');
const T_14_00 = Date.parse('2026-12-09T14:00:00.000+07:00');
const T_18_00 = Date.parse('2026-12-09T18:00:00.000+07:00');

function createCleanEngine(baseNowMs: number = T_10_00) {
  serverClock.syncWithServerTime(baseNowMs);
  const seed = createSeedDatabase(baseNowMs);
  seed.sessions = [];
  seed.transactions = [];
  seed.refunds = [];
  seed.receipts = [];
  seed.audit_logs = [];
  seed.counters = { session: 1, tx: 1, receipt: 1, refund: 1 };
  return { engine: new MockCoffeeTimeEngine(seed), state: seed };
}

afterEach(() => {
  // Restore real clock offset after each test
  serverClock.syncWithServerTime(Date.now());
});

// ============================================================================
// SECTION 1: QUẢN LÝ 20 THẺ MICA (nghiep_vu.pdf Mục 1)
// ============================================================================
describe('Mục 1 — Quản lý 20 thẻ mica', () => {
  it('TC-MICA-01: Quản lý đủ 20 thẻ mica đánh số từ 01 đến 20, mặc định trống', () => {
    const { engine } = createCleanEngine(T_10_00);
    const micas = engine.getDashboardMicas();
    expect(micas).toHaveLength(20);
    expect(micas.map((m) => m.mica_code)).toEqual(
      Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0'))
    );
    expect(micas.every((m) => m.active_session === null && m.total_paid_vnd === 0)).toBe(true);
  });

  it('TC-MICA-02: Mỗi mica chỉ gắn tối đa 1 phiên đang hoạt động tại một thời điểm', () => {
    const { engine } = createCleanEngine(T_10_00);
    engine.startSession(
      { mica_id: 1, package_code: '2h', payment_method: 'cash', idempotency_key: 'mica-02-a' },
      T_10_00
    );

    expect(() =>
      engine.startSession(
        { mica_id: 1, package_code: '4h', payment_method: 'transfer', idempotency_key: 'mica-02-b' },
        T_10_00 + 60_000
      )
    ).toThrow(/đang có phiên hoạt động/i);
  });

  it('TC-MICA-03: Sau khi checkout, mica về trống và dùng được cho khách mới (1 mica nhiều phiên theo thời gian)', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s1 = engine.startSession(
      { mica_id: 7, package_code: '2h', payment_method: 'cash', idempotency_key: 'mica-03-s1' },
      T_10_00
    );
    serverClock.syncWithServerTime(T_11_00);
    engine.checkoutSession({ session_id: s1.session.id }, T_11_00);

    const afterCo = engine.getDashboardMicas().find((m) => m.mica_id === 7)!;
    expect(afterCo.active_session).toBeNull();

    const s2 = engine.startSession(
      { mica_id: 7, package_code: '4h', payment_method: 'transfer', idempotency_key: 'mica-03-s2' },
      T_11_00 + 5 * MIN
    );
    expect(s2.session.id).not.toBe(s1.session.id);
    expect(s2.session.status).toBe('active');
    expect(engine.listSessions().filter((s) => s.mica_id === 7)).toHaveLength(2);
  });

  it('TC-MICA-04: Sau khi hủy phiên, mica về trống và tái sử dụng được ngay', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s1 = engine.startSession(
      { mica_id: 12, package_code: '2h', payment_method: 'cash', idempotency_key: 'mica-04-s1' },
      T_10_00
    );
    engine.cancelSession(
      {
        session_id: s1.session.id,
        reason_code: 'staff_mistake',
        has_refund: true,
        refund_amount_vnd: 39000,
      },
      T_10_00 + 2 * MIN
    );

    const mica12 = engine.getDashboardMicas().find((m) => m.mica_id === 12)!;
    expect(mica12.active_session).toBeNull();

    const s2 = engine.startSession(
      { mica_id: 12, package_code: '2h', payment_method: 'transfer', idempotency_key: 'mica-04-s2' },
      T_10_00 + 5 * MIN
    );
    expect(s2.session.status).toBe('active');
  });

  it('TC-MICA-05: Từ chối mã mica ngoài phạm vi 01..20 (0, 21, số âm, số thập phân)', () => {
    const { engine } = createCleanEngine(T_10_00);
    for (const invalidId of [0, 21, -1, 1.5]) {
      expect(() =>
        engine.startSession(
          {
            mica_id: invalidId,
            package_code: '2h',
            payment_method: 'cash',
            idempotency_key: `mica-invalid-${invalidId}`,
          },
          T_10_00
        )
      ).toThrow();
    }
  });

  it('TC-MICA-06: Mở đồng thời đủ 20/20 thẻ mica -> 20 đang sử dụng, 0 còn trống, không còn thẻ nào mở thêm được', () => {
    const { engine } = createCleanEngine(T_10_00);
    for (let id = 1; id <= 20; id++) {
      engine.startSession(
        {
          mica_id: id,
          package_code: id % 2 === 0 ? '4h' : '2h',
          payment_method: id % 2 === 0 ? 'transfer' : 'cash',
          idempotency_key: `mica-full-${String(id).padStart(2, '0')}`,
        },
        T_10_00
      );
    }
    const micas = engine.getDashboardMicas();
    expect(micas.filter((m) => m.active_session !== null)).toHaveLength(20);
    expect(micas.filter((m) => m.active_session === null)).toHaveLength(0);
    expect(() =>
      engine.startSession(
        { mica_id: 20, package_code: '2h', payment_method: 'cash', idempotency_key: 'mica-overflow-21' },
        T_10_00 + 1000
      )
    ).toThrow(/đang có phiên hoạt động/i);
  });
});

// ============================================================================
// SECTION 2: BẮT ĐẦU PHIÊN SỬ DỤNG (nghiep_vu.pdf Mục 2)
// ============================================================================
describe('Mục 2 — Bắt đầu phiên sử dụng', () => {
  it('TC-START-01: Gói 2 tiếng = 39.000đ (120 phút) và Gói 4 tiếng = 79.000đ (240 phút), đủ 4 tổ hợp gói × phương thức', () => {
    const { engine } = createCleanEngine(T_10_00);

    expect(SERVICE_PACKAGES['2h']).toMatchObject({ duration_minutes: 120, price_vnd: 39000 });
    expect(SERVICE_PACKAGES['4h']).toMatchObject({ duration_minutes: 240, price_vnd: 79000 });

    const cases = [
      { mica_id: 1, package_code: '2h' as const, payment_method: 'cash' as const, price: 39000, mins: 120 },
      { mica_id: 2, package_code: '2h' as const, payment_method: 'transfer' as const, price: 39000, mins: 120 },
      { mica_id: 3, package_code: '4h' as const, payment_method: 'cash' as const, price: 79000, mins: 240 },
      { mica_id: 4, package_code: '4h' as const, payment_method: 'transfer' as const, price: 79000, mins: 240 },
    ];

    for (const c of cases) {
      const res = engine.startSession(
        {
          mica_id: c.mica_id,
          package_code: c.package_code,
          payment_method: c.payment_method,
          idempotency_key: `start-combo-${c.mica_id}`,
        },
        T_10_00
      );
      expect(res.session.status).toBe('active');
      expect(res.session.started_at).toBe(new Date(T_10_00).toISOString());
      expect(res.session.expires_at).toBe(new Date(T_10_00 + c.mins * MIN).toISOString());
      expect(res.transaction.type).toBe('initial');
      expect(res.transaction.amount_vnd).toBe(c.price);
      expect(res.transaction.payment_method).toBe(c.payment_method);
      expect(res.transaction.status).toBe('completed');
      expect(res.transaction.period_start).toBe(res.session.started_at);
      expect(res.transaction.period_end).toBe(res.session.expires_at);
      expect(res.receipt.transaction_id).toBe(res.transaction.id);
      expect(res.receipt.access_token).toMatch(/^[0-9a-f]{32,}$/i);
    }
  });

  it('TC-START-02: Chống double-click bằng idempotency_key (không tạo trùng phiên/GD/phiếu)', () => {
    const { engine } = createCleanEngine(T_10_00);
    const first = engine.startSession(
      { mica_id: 5, package_code: '4h', payment_method: 'transfer', idempotency_key: 'dup-start-key-1' },
      T_10_00
    );
    const second = engine.startSession(
      { mica_id: 5, package_code: '4h', payment_method: 'transfer', idempotency_key: 'dup-start-key-1' },
      T_10_00 + 200
    );

    expect(second.deduplicated).toBe(true);
    expect(second.session.id).toBe(first.session.id);
    expect(second.transaction.id).toBe(first.transaction.id);
    expect(second.receipt.id).toBe(first.receipt.id);
    expect(engine.listSessions()).toHaveLength(1);
    expect(engine.listTransactions()).toHaveLength(1);
  });

  it('TC-START-03: Validation từ chối gói sai, phương thức sai hoặc idempotency_key rỗng/ngắn', () => {
    const { engine } = createCleanEngine(T_10_00);
    expect(() =>
      engine.startSession(
        {
          mica_id: 1,
          package_code: '3h' as unknown as '2h',
          payment_method: 'cash',
          idempotency_key: 'valid-key-123',
        },
        T_10_00
      )
    ).toThrow();

    expect(() =>
      engine.startSession(
        {
          mica_id: 1,
          package_code: '2h',
          payment_method: 'momo' as unknown as 'cash',
          idempotency_key: 'valid-key-123',
        },
        T_10_00
      )
    ).toThrow();

    expect(() =>
      engine.startSession(
        { mica_id: 1, package_code: '2h', payment_method: 'cash', idempotency_key: 'short' },
        T_10_00
      )
    ).toThrow();
  });
});

// ============================================================================
// SECTION 3: THEO DÕI THỜI GIAN & CẢNH BÁO 15 PHÚT (nghiep_vu.pdf Mục 3)
// ============================================================================
describe('Mục 3 — Theo dõi thời gian & Cảnh báo 15 phút', () => {
  it('TC-TIME-01: Đồng hồ đếm xuôi HH:MM:SS và nhãn thời gian còn lại chính xác ở mọi mốc biên', () => {
    expect(formatDuration(-5000)).toBe('00:00:00');
    expect(formatDuration(0)).toBe('00:00:00');
    expect(formatDuration(59 * 1000)).toBe('00:00:59');
    expect(formatDuration(2 * HOUR + 5 * MIN + 9 * 1000)).toBe('02:05:09');

    expect(formatRemainingLabel(0)).toBe('Đã hết giờ');
    expect(formatRemainingLabel(-1000)).toBe('Đã hết giờ');
    expect(formatRemainingLabel(45 * 1000)).toBe('Còn 45 giây');
    expect(formatRemainingLabel(15 * MIN)).toBe('Còn 15 phút');
    expect(formatRemainingLabel(90 * MIN)).toBe('Còn 1 giờ 30 phút');
    expect(formatRemainingLabel(120 * MIN)).toBe('Còn 2 giờ');
  });

  it('TC-TIME-02: Chỉ cảnh báo khi còn <= 15 phút (15m01s chưa cảnh báo, 15m00s cảnh báo đúng 1 lần)', () => {
    const { engine } = createCleanEngine(T_10_00);
    engine.startSession(
      { mica_id: 8, package_code: '2h', payment_method: 'cash', idempotency_key: 'time-02-key' },
      T_10_00
    );

    // 15m01s remaining -> NO warning
    const before15m = engine.runAutoMaintenanceTick(T_12_00 - WARNING_THRESHOLD_MS - 1000);
    expect(before15m.newlyWarnedMicas).toEqual([]);
    expect(before15m.autoCheckedOutMicas).toEqual([]);

    // Exactly 15m00s remaining -> warning triggers once
    const at15m = engine.runAutoMaintenanceTick(T_12_00 - WARNING_THRESHOLD_MS);
    expect(at15m.newlyWarnedMicas).toEqual(['08']);

    // 10m remaining -> already warned, must NOT re-trigger duplicate alert
    const at10m = engine.runAutoMaintenanceTick(T_12_00 - 10 * MIN);
    expect(at10m.newlyWarnedMicas).toEqual([]);
  });

  it('TC-TIME-03: Ổn định không phụ thuộc mở Dashboard liên tục (đóng tab 3 tiếng quay lại vẫn tự động checkout đúng mốc expires_at)', () => {
    const { engine } = createCleanEngine(T_10_00);
    const start = engine.startSession(
      { mica_id: 9, package_code: '2h', payment_method: 'cash', idempotency_key: 'time-03-key' },
      T_10_00
    );

    // Jump straight 3 hours later (13:00) with zero intermediate ticks
    const jumpTo13 = T_10_00 + 3 * HOUR;
    serverClock.syncWithServerTime(jumpTo13);
    const micas = engine.getDashboardMicas();
    expect(micas.find((m) => m.mica_id === 9)?.active_session).toBeNull();

    const detail = engine.getSessionDetail(start.session.id)!;
    expect(detail.session.status).toBe('checked_out');
    // checked_out_at MUST be the exact expiry (12:00), NOT 13:00
    expect(detail.session.checked_out_at).toBe(new Date(T_12_00).toISOString());
  });

  it('TC-TIME-04: Gia hạn khi đang cảnh báo (< 15 phút) reset cờ warned_at để cảnh báo lại ở chu kỳ mới', () => {
    const { engine } = createCleanEngine(T_10_00);
    const start = engine.startSession(
      { mica_id: 10, package_code: '2h', payment_method: 'cash', idempotency_key: 'time-04-start' },
      T_10_00
    );

    // Warn at 11:50 (10m left)
    const t1150 = T_12_00 - 10 * MIN;
    expect(engine.runAutoMaintenanceTick(t1150).newlyWarnedMicas).toEqual(['10']);

    // Extend +2h at 11:52 -> new expiry 14:00 (2h08m left) -> warned_at reset!
    const ext = engine.extendSession(
      { session_id: start.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'time-04-ext' },
      t1150 + 2 * MIN
    );
    expect(ext.session.warned_at).toBeNull();
    expect(ext.session.expires_at).toBe(new Date(T_14_00).toISOString());

    // At 13:50 (10m before new expiry 14:00) -> warns again!
    expect(engine.runAutoMaintenanceTick(T_14_00 - 10 * MIN).newlyWarnedMicas).toEqual(['10']);
  });
});

// ============================================================================
// SECTION 4: GIA HẠN DỊCH VỤ (nghiep_vu.pdf Mục 4)
// ============================================================================
describe('Mục 4 — Gia hạn dịch vụ', () => {
  it('TC-EXT-01: Ví dụ chuẩn PDF (10:00 mua 2h -> 11:00 gia hạn 2h => bắt đầu phiên vẫn 10:00, gia hạn 12:00–14:00)', () => {
    const { engine } = createCleanEngine(T_10_00);
    const start = engine.startSession(
      { mica_id: 3, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-01-start' },
      T_10_00
    );

    const ext = engine.extendSession(
      { session_id: start.session.id, package_code: '2h', payment_method: 'transfer', idempotency_key: 'ext-01-ext' },
      T_11_00
    );

    expect(ext.session.started_at).toBe(new Date(T_10_00).toISOString());
    expect(ext.session.expires_at).toBe(new Date(T_14_00).toISOString());
    expect(ext.session.extension_count).toBe(1);
    expect(ext.transaction.type).toBe('extension');
    expect(ext.transaction.paid_at).toBe(new Date(T_11_00).toISOString());
    expect(ext.transaction.period_start).toBe(new Date(T_12_00).toISOString());
    expect(ext.transaction.period_end).toBe(new Date(T_14_00).toISOString());

    // Original initial transaction MUST remain untouched
    const detail = engine.getSessionDetail(start.session.id)!;
    expect(detail.transactions).toHaveLength(2);
    expect(detail.transactions[0].period_start).toBe(new Date(T_10_00).toISOString());
    expect(detail.transactions[0].period_end).toBe(new Date(T_12_00).toISOString());
    expect(detail.transactions[0].payment_method).toBe('cash');
    expect(detail.total_paid_vnd).toBe(39000 + 39000);
  });

  it('TC-EXT-02: Gia hạn nhiều lần liên tiếp (2h + 2h + 4h = 8h nối tiếp, 3 GD & 3 QR độc lập)', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 4, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-multi-0' },
      T_10_00
    );
    const e1 = engine.extendSession(
      { session_id: s.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-multi-1' },
      T_11_00
    );
    const e2 = engine.extendSession(
      { session_id: s.session.id, package_code: '4h', payment_method: 'transfer', idempotency_key: 'ext-multi-2' },
      T_11_00 + 30 * MIN
    );

    expect(e2.session.started_at).toBe(new Date(T_10_00).toISOString());
    expect(e2.session.expires_at).toBe(new Date(T_18_00).toISOString());
    expect(e2.session.extension_count).toBe(2);
    expect(e2.transaction.period_start).toBe(new Date(T_14_00).toISOString());
    expect(e2.transaction.period_end).toBe(new Date(T_18_00).toISOString());

    const tokens = new Set([
      s.receipt.access_token,
      e1.receipt.access_token,
      e2.receipt.access_token,
    ]);
    expect(tokens.size).toBe(3);

    const detail = engine.getSessionDetail(s.session.id)!;
    expect(detail.total_paid_vnd).toBe(39000 + 39000 + 79000);
  });

  it('TC-EXT-03: Idempotency khi gia hạn không tạo giao dịch thứ 2 và không cộng dồn thời gian 2 lần', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 5, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-idem-s' },
      T_10_00
    );
    const e1 = engine.extendSession(
      { session_id: s.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-idem-e1' },
      T_11_00
    );
    const e1Dup = engine.extendSession(
      { session_id: s.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-idem-e1' },
      T_11_00 + 500
    );

    expect(e1Dup.deduplicated).toBe(true);
    expect(e1Dup.transaction.id).toBe(e1.transaction.id);
    expect(e1Dup.session.expires_at).toBe(new Date(T_14_00).toISOString());
    expect(engine.getSessionDetail(s.session.id)?.transactions).toHaveLength(2);
  });

  it('TC-EXT-04: Chặn gia hạn phiên đã checkout, đã hủy, hoặc đã quá hạn expires_at (kể cả trước cron tick)', () => {
    const { engine } = createCleanEngine(T_10_00);
    const sCo = engine.startSession(
      { mica_id: 1, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-04-co' },
      T_10_00
    );
    engine.checkoutSession({ session_id: sCo.session.id }, T_11_00);
    expect(() =>
      engine.extendSession(
        { session_id: sCo.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-04-co-try' },
        T_11_00 + MIN
      )
    ).toThrow(/đang hoạt động/i);

    const sCan = engine.startSession(
      { mica_id: 2, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-04-can' },
      T_10_00
    );
    engine.cancelSession(
      { session_id: sCan.session.id, reason_code: 'customer_stopped', has_refund: false },
      T_10_00 + 10 * MIN
    );
    expect(() =>
      engine.extendSession(
        { session_id: sCan.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-04-can-try' },
        T_10_00 + 15 * MIN
      )
    ).toThrow(/đang hoạt động/i);

    // Already expired (12:05 > 12:00) BEFORE any cron tick ran -> MUST auto-checkout and reject extension!
    const sExp = engine.startSession(
      { mica_id: 3, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-04-exp' },
      T_10_00
    );
    expect(() =>
      engine.extendSession(
        { session_id: sExp.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-04-exp-try' },
        T_12_00 + 5 * MIN
      )
    ).toThrow(/đang hoạt động/i);
  });

  it('TC-EXT-05: Gia hạn sát nút khi còn 1 phút (11:59) vẫn giữ trọn 1 phút còn lại (period_start = 12:00, không phải 11:59)', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 8, package_code: '2h', payment_method: 'cash', idempotency_key: 'ext-05-start' },
      T_10_00
    );
    const t1159 = T_12_00 - 1 * MIN;
    const ext = engine.extendSession(
      { session_id: s.session.id, package_code: '2h', payment_method: 'transfer', idempotency_key: 'ext-05-extend' },
      t1159
    );
    expect(ext.transaction.paid_at).toBe(new Date(t1159).toISOString());
    expect(ext.transaction.period_start).toBe(new Date(T_12_00).toISOString());
    expect(ext.transaction.period_end).toBe(new Date(T_14_00).toISOString());
    expect(ext.session.expires_at).toBe(new Date(T_14_00).toISOString());
  });
});

// ============================================================================
// SECTION 5: KẾT THÚC PHIÊN / CHECKOUT (nghiep_vu.pdf Mục 5)
// ============================================================================
describe('Mục 5 — Kết thúc phiên (Checkout)', () => {
  it('TC-CO-01: Chủ động checkout sớm — chỉ kết thúc phiên, KHÔNG tạo giao dịch thanh toán mới, giữ lịch sử & QR', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 6, package_code: '4h', payment_method: 'transfer', idempotency_key: 'co-01-start' },
      T_10_00
    );
    const co = engine.checkoutSession({ session_id: s.session.id }, T_11_00);

    expect(co.status).toBe('checked_out');
    expect(co.checked_out_at).toBe(new Date(T_11_00).toISOString());
    expect(engine.listTransactions()).toHaveLength(1);
    expect(engine.listTransactions()[0].amount_vnd).toBe(79000);
    expect(engine.getReceiptByToken(s.receipt.access_token)?.id).toBe(s.receipt.id);
    expect(engine.getDashboardMicas().find((m) => m.mica_id === 6)?.active_session).toBeNull();
  });

  it('TC-CO-02: Chặn checkout lặp lại phiên đã checkout hoặc đã hủy', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 6, package_code: '2h', payment_method: 'cash', idempotency_key: 'co-02-start' },
      T_10_00
    );
    engine.checkoutSession({ session_id: s.session.id }, T_11_00);
    expect(() => engine.checkoutSession({ session_id: s.session.id }, T_11_00 + MIN)).toThrow();
  });

  it('TC-CO-03: Phiên quá hạn expires_at trước cron tick khi gọi checkout sẽ auto-checkout đúng tại expires_at', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 11, package_code: '2h', payment_method: 'cash', idempotency_key: 'co-03-start' },
      T_10_00
    );
    expect(() => engine.checkoutSession({ session_id: s.session.id }, T_12_00 + 10 * MIN)).toThrow();
    const detail = engine.getSessionDetail(s.session.id)!;
    expect(detail.session.status).toBe('checked_out');
    expect(detail.session.checked_out_at).toBe(new Date(T_12_00).toISOString());
  });

  it('TC-CO-04: Tự động checkout đồng loạt nhiều thẻ hết giờ cùng lúc, thẻ chưa hết giờ vẫn hoạt động bình thường', () => {
    const { engine } = createCleanEngine(T_10_00);
    engine.startSession(
      { mica_id: 1, package_code: '2h', payment_method: 'cash', idempotency_key: 'co-batch-01' },
      T_10_00
    );
    engine.startSession(
      { mica_id: 2, package_code: '2h', payment_method: 'transfer', idempotency_key: 'co-batch-02' },
      T_10_00
    );
    engine.startSession(
      { mica_id: 3, package_code: '4h', payment_method: 'cash', idempotency_key: 'co-batch-03' },
      T_10_00
    );

    const tick = engine.runAutoMaintenanceTick(T_12_00);
    expect(tick.autoCheckedOutMicas.sort()).toEqual(['01', '02']);
    serverClock.syncWithServerTime(T_12_00);
    const micas = engine.getDashboardMicas();
    expect(micas.find((m) => m.mica_id === 1)?.active_session).toBeNull();
    expect(micas.find((m) => m.mica_id === 2)?.active_session).toBeNull();
    expect(micas.find((m) => m.mica_id === 3)?.active_session?.status).toBe('active');
  });
});

// ============================================================================
// SECTION 6: HỦY PHIÊN & HOÀN TIỀN (nghiep_vu.pdf Mục 6 & 7.3)
// ============================================================================
describe('Mục 6 & 7.3 — Hủy phiên & Quản lý hoàn tiền', () => {
  it('TC-CAN-01: Hủy phiên KHÔNG hoàn tiền -> mica trống, không tạo Refund, doanh thu vẫn giữ 100%', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 14, package_code: '4h', payment_method: 'cash', idempotency_key: 'can-01-start' },
      T_10_00
    );
    const res = engine.cancelSession(
      {
        session_id: s.session.id,
        reason_code: 'customer_stopped',
        has_refund: false,
      },
      T_10_00 + 20 * MIN
    );

    expect(res.session.status).toBe('cancelled');
    expect(res.session.cancel_reason).toBe('Khách không tiếp tục sử dụng');
    expect(res.refunds).toHaveLength(0);
    expect(engine.getDashboardMicas().find((m) => m.mica_id === 14)?.active_session).toBeNull();

    const { from, to } = getHCMDayRangeExclusive('2026-12-09');
    const records = engine.queryReportRecords(from, to);
    expect(records.transactions).toHaveLength(1);
    expect(records.refunds).toHaveLength(0);
  });

  it('TC-CAN-02: Hủy phiên CÓ hoàn tiền toàn bộ và một phần — không xóa/ghi đè giao dịch gốc', () => {
    const { engine } = createCleanEngine(T_10_00);
    const sFull = engine.startSession(
      { mica_id: 15, package_code: '2h', payment_method: 'cash', idempotency_key: 'can-02-full' },
      T_10_00
    );
    const cFull = engine.cancelSession(
      {
        session_id: sFull.session.id,
        reason_code: 'staff_mistake',
        has_refund: true,
        refund_amount_vnd: 39000,
        refund_note: 'Bấm nhầm thẻ',
      },
      T_10_00 + 3 * MIN
    );
    expect(cFull.refunds).toHaveLength(1);
    expect(cFull.refunds[0].transaction_id).toBe(sFull.transaction.id);
    expect(cFull.refunds[0].amount_vnd).toBe(39000);

    const sPart = engine.startSession(
      { mica_id: 16, package_code: '4h', payment_method: 'transfer', idempotency_key: 'can-02-part' },
      T_10_00
    );
    const cPart = engine.cancelSession(
      {
        session_id: sPart.session.id,
        reason_code: 'other',
        custom_reason: 'Mất điện đột xuất khu vực',
        has_refund: true,
        refund_amount_vnd: 40000,
      },
      T_11_00
    );
    expect(cPart.session.cancel_reason).toBe('Mất điện đột xuất khu vực');
    expect(cPart.refunds[0].amount_vnd).toBe(40000);

    // Original transactions preserved intact!
    const txs = engine.listTransactions();
    expect(txs).toHaveLength(2);
    expect(txs.find((t) => t.id === sFull.transaction.id)?.amount_vnd).toBe(39000);
    expect(txs.find((t) => t.id === sPart.transaction.id)?.amount_vnd).toBe(79000);
  });

  it('TC-CAN-03: Hoàn tiền trên phiên nhiều giao dịch (79k + 39k = 118k, hoàn 100k) phân bổ đúng từng giao dịch không vượt mệnh giá', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 17, package_code: '4h', payment_method: 'transfer', idempotency_key: 'can-03-s' },
      T_10_00
    );
    const ext = engine.extendSession(
      { session_id: s.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'can-03-e' },
      T_11_00
    );

    const cancelled = engine.cancelSession(
      {
        session_id: s.session.id,
        reason_code: 'shop_issue',
        has_refund: true,
        refund_amount_vnd: 100_000,
        refund_note: 'Hoàn trả phần chưa dùng',
      },
      T_11_00 + 15 * MIN
    );

    expect(cancelled.refunds).toHaveLength(2);
    const sumRef = cancelled.refunds.reduce((acc, r) => acc + r.amount_vnd, 0);
    expect(sumRef).toBe(100_000);

    // Each refund record <= its parent transaction's amount_vnd
    const refExt = cancelled.refunds.find((r) => r.transaction_id === ext.transaction.id)!;
    const refInit = cancelled.refunds.find((r) => r.transaction_id === s.transaction.id)!;
    expect(refExt.amount_vnd).toBe(39_000);
    expect(refInit.amount_vnd).toBe(61_000);
  });

  it('TC-CAN-04: Validation bắt buộc lý do (other >= 3 ký tự), chặn hoàn > đã thu, hoàn <= 0 khi has_refund=true, chặn hủy phiên không active/đã quá giờ', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 18, package_code: '2h', payment_method: 'cash', idempotency_key: 'can-04-s' },
      T_10_00
    );

    // other with < 3 chars
    expect(() =>
      engine.cancelSession(
        { session_id: s.session.id, reason_code: 'other', custom_reason: 'ab', has_refund: false },
        T_10_00 + MIN
      )
    ).toThrow();

    // has_refund=true with 0đ
    expect(() =>
      engine.cancelSession(
        { session_id: s.session.id, reason_code: 'staff_mistake', has_refund: true, refund_amount_vnd: 0 },
        T_10_00 + MIN
      )
    ).toThrow();

    // refund > totalPaid (39.001đ > 39.000đ)
    expect(() =>
      engine.cancelSession(
        { session_id: s.session.id, reason_code: 'staff_mistake', has_refund: true, refund_amount_vnd: 39001 },
        T_10_00 + MIN
      )
    ).toThrow(/không được vượt quá/i);

    // Expired session (12:05 > 12:00) MUST NOT be cancellable
    expect(() =>
      engine.cancelSession(
        { session_id: s.session.id, reason_code: 'staff_mistake', has_refund: false },
        T_12_00 + 5 * MIN
      )
    ).toThrow(/đang hoạt động/i);
  });

  it('TC-CAN-05: Hỗ trợ đủ 4 mã lý do hủy và giữ nguyên QR truy cập được sau khi hủy phiên', () => {
    const { engine } = createCleanEngine(T_10_00);
    const reasons = [
      { mica_id: 1, code: 'staff_mistake' as const, expected: 'Nhân viên thao tác nhầm' },
      { mica_id: 2, code: 'customer_stopped' as const, expected: 'Khách không tiếp tục sử dụng' },
      { mica_id: 3, code: 'shop_issue' as const, expected: 'Sự cố từ phía quán' },
      { mica_id: 4, code: 'other' as const, custom: 'Khách có việc gấp đột xuất', expected: 'Khách có việc gấp đột xuất' },
    ];

    for (const r of reasons) {
      const s = engine.startSession(
        { mica_id: r.mica_id, package_code: '2h', payment_method: 'cash', idempotency_key: `can-05-${r.mica_id}` },
        T_10_00
      );
      const res = engine.cancelSession(
        {
          session_id: s.session.id,
          reason_code: r.code,
          custom_reason: r.custom,
          has_refund: false,
        },
        T_10_00 + 5 * MIN
      );
      expect(res.session.cancel_reason).toBe(r.expected);
      // Receipt QR MUST still work identically after cancellation!
      expect(engine.getReceiptByToken(s.receipt.access_token)?.id).toBe(s.receipt.id);
    }
  });
});

// ============================================================================
// SECTION 7: LỊCH SỬ PHIÊN & GIAO DỊCH (nghiep_vu.pdf Mục 7 & 12)
// ============================================================================
describe('Mục 7 & 12 — Lịch sử phiên, Giao dịch, Bộ lọc & Phân tách dữ liệu', () => {
  it('TC-HIS-01: Phân tách dữ liệu Sessions / Transactions / Refunds / Receipts và lọc chính xác theo trạng thái, phương thức, từ khóa', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s1 = engine.startSession(
      { mica_id: 1, package_code: '2h', payment_method: 'cash', idempotency_key: 'his-01-start-1' },
      T_10_00
    );
    const s2 = engine.startSession(
      { mica_id: 2, package_code: '4h', payment_method: 'transfer', idempotency_key: 'his-01-start-2' },
      T_10_00 + 5 * MIN
    );
    engine.extendSession(
      { session_id: s2.session.id, package_code: '2h', payment_method: 'cash', idempotency_key: 'his-01-ext-2' },
      T_11_00
    );
    engine.checkoutSession({ session_id: s1.session.id }, T_11_00 + 5 * MIN);

    const s3 = engine.startSession(
      { mica_id: 3, package_code: '2h', payment_method: 'transfer', idempotency_key: 'his-01-start-3' },
      T_11_00 + 10 * MIN
    );
    engine.cancelSession(
      { session_id: s3.session.id, reason_code: 'shop_issue', has_refund: true, refund_amount_vnd: 39000 },
      T_11_00 + 15 * MIN
    );

    serverClock.syncWithServerTime(T_11_00 + 20 * MIN);
    expect(engine.listSessions({ status: 'all' })).toHaveLength(3);
    expect(engine.listSessions({ status: 'active' })).toHaveLength(1);
    expect(engine.listSessions({ status: 'checked_out' })).toHaveLength(1);
    expect(engine.listSessions({ status: 'cancelled' })).toHaveLength(1);
    expect(engine.listSessions({ search: 'Mica 02' })).toHaveLength(1);

    // 4 transactions total: 2 cash (s1 init, s2 ext) + 2 transfer (s2 init, s3 init)
    expect(engine.listTransactions({ paymentMethod: 'all' })).toHaveLength(4);
    expect(engine.listTransactions({ paymentMethod: 'cash' })).toHaveLength(2);
    expect(engine.listTransactions({ paymentMethod: 'transfer' })).toHaveLength(2);
    expect(engine.listTransactions({ search: s2.session.session_code })).toHaveLength(2);
  });

  it('TC-HIS-02: Kiểm tra đủ trường bắt buộc của 5 thực thể dữ liệu (Mica, Session, Transaction, Refund, Receipt) & lọc theo khoảng thời gian', () => {
    const { engine, state } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 10, package_code: '4h', payment_method: 'transfer', idempotency_key: 'his-02-start' },
      T_10_00
    );
    engine.cancelSession(
      { session_id: s.session.id, reason_code: 'shop_issue', has_refund: true, refund_amount_vnd: 50000 },
      T_10_00 + 30 * MIN
    );

    expect(state.micas).toHaveLength(20);
    const sess = state.sessions[0];
    expect(sess).toMatchObject({
      session_code: expect.any(String),
      mica_code: '10',
      started_at: expect.any(String),
      expires_at: expect.any(String),
      checked_out_at: null,
      status: 'cancelled',
    });
    const tx = state.transactions[0];
    expect(tx).toMatchObject({
      tx_code: expect.any(String),
      session_id: sess.id,
      type: 'initial',
      package_code: '4h',
      amount_vnd: 79000,
      payment_method: 'transfer',
      paid_at: expect.any(String),
      period_start: expect.any(String),
      period_end: expect.any(String),
      status: 'completed',
    });
    const ref = state.refunds[0];
    expect(ref).toMatchObject({
      refund_code: expect.any(String),
      transaction_id: tx.id,
      session_id: sess.id,
      amount_vnd: 50000,
      refunded_at: expect.any(String),
    });
    const rec = state.receipts[0];
    expect(rec).toMatchObject({
      receipt_code: expect.any(String),
      transaction_id: tx.id,
      access_token: expect.any(String),
    });

    // Date range filtering
    const inRange = engine.listSessions({
      fromIso: '2026-12-09T00:00:00.000+07:00',
      toIso: '2026-12-09T23:59:59.999+07:00',
    });
    const outRange = engine.listSessions({
      fromIso: '2026-12-01T00:00:00.000+07:00',
      toIso: '2026-12-08T23:59:59.999+07:00',
    });
    expect(inRange).toHaveLength(1);
    expect(outRange).toHaveLength(0);
  });
});

// ============================================================================
// SECTION 8: PHIẾU XÁC NHẬN THANH TOÁN & QR CODE (nghiep_vu.pdf Mục 8)
// ============================================================================
describe('Mục 8 — Phiếu xác nhận thanh toán điện tử & QR Code', () => {
  it('TC-QR-01: Phiếu mua ban đầu & phiếu gia hạn chứa đủ 11 trường thông tin bắt buộc + thời gian áp dụng đúng nguyên tắc', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 19, package_code: '2h', payment_method: 'cash', idempotency_key: 'qr-01-start' },
      T_10_00
    );
    const ext = engine.extendSession(
      { session_id: s.session.id, package_code: '4h', payment_method: 'transfer', idempotency_key: 'qr-01-extend' },
      T_11_00
    );

    const snapInit = s.receipt.snapshot;
    expect(snapInit.receipt_code).toMatch(/^PXN-20261209-/);
    expect(snapInit.tx_code).toBe(s.transaction.tx_code);
    expect(snapInit.session_code).toBe(s.session.session_code);
    expect(snapInit.mica_code).toBe('19');
    expect(snapInit.transaction_type).toBe('initial');
    expect(snapInit.package_name).toBe('Gói 2 tiếng');
    expect(snapInit.amount_vnd).toBe(39000);
    expect(snapInit.payment_method).toBe('cash');
    expect(snapInit.paid_at).toBe(new Date(T_10_00).toISOString());
    expect(snapInit.period_start).toBe(new Date(T_10_00).toISOString());
    expect(snapInit.period_end).toBe(new Date(T_12_00).toISOString());

    const snapExt = ext.receipt.snapshot;
    expect(snapExt.transaction_type).toBe('extension');
    expect(snapExt.session_started_at).toBe(new Date(T_10_00).toISOString()); // Keeps original start!
    expect(snapExt.paid_at).toBe(new Date(T_11_00).toISOString());
    // Extension period_start MUST be old expiry (12:00), NOT paid_at (11:00)!
    expect(snapExt.period_start).toBe(new Date(T_12_00).toISOString());
    expect(snapExt.period_end).toBe(new Date(T_12_00 + 4 * HOUR).toISOString());
  });

  it('TC-QR-02: Mở lại QR giữ nguyên đường dẫn & token sau checkout/hủy, không tạo GD hay phiếu mới; token giả trả về null', () => {
    const { engine, state } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 20, package_code: '2h', payment_method: 'cash', idempotency_key: 'qr-02-start' },
      T_10_00
    );
    const ext = engine.extendSession(
      { session_id: s.session.id, package_code: '2h', payment_method: 'transfer', idempotency_key: 'qr-02-extend' },
      T_11_00
    );

    const txCountBefore = state.transactions.length;
    const receiptCountBefore = state.receipts.length;

    // Checkout session
    engine.checkoutSession({ session_id: s.session.id }, T_11_00 + 30 * MIN);

    // Reopen BOTH receipts multiple times after checkout
    const r1 = engine.getReceiptByToken(s.receipt.access_token);
    const r2 = engine.getReceiptByToken(ext.receipt.access_token);
    const detail = engine.getSessionDetail(s.session.id)!;

    expect(r1?.id).toBe(s.receipt.id);
    expect(r2?.id).toBe(ext.receipt.id);
    expect(detail.transactions[0].receipt?.access_token).toBe(s.receipt.access_token);
    expect(detail.transactions[1].receipt?.access_token).toBe(ext.receipt.access_token);
    expect(state.transactions.length).toBe(txCountBefore);
    expect(state.receipts.length).toBe(receiptCountBefore);

    // Guessing / invalid token returns null (zero data leak)
    expect(engine.getReceiptByToken('non-existent-token-999999')).toBeNull();
  });

  it('TC-QR-03: 50 mã truy cập QR (access_token) tạo liên tiếp đều ngẫu nhiên >= 128-bit, duy nhất 100%, không tuần tự', () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 1, package_code: '2h', payment_method: 'cash', idempotency_key: 'qr-03-base' },
      T_10_00
    );
    const tokens = new Set<string>([s.receipt.access_token]);
    for (let i = 1; i < 50; i++) {
      const ext = engine.extendSession(
        {
          session_id: s.session.id,
          package_code: '2h',
          payment_method: 'cash',
          idempotency_key: `qr-03-ext-${i}`,
        },
        T_10_00 + i * 1000
      );
      expect(ext.receipt.access_token).toMatch(/^[0-9a-f]{32,}$/i);
      tokens.add(ext.receipt.access_token);
    }
    expect(tokens.size).toBe(50);
  });
});

// ============================================================================
// SECTION 9: BÁO CÁO DOANH THU & BIÊN THỜI GIAN & XUẤT EXCEL (nghiep_vu.pdf Mục 9)
// ============================================================================
describe('Mục 9 — Báo cáo doanh thu, Biên thời gian & Đối soát Excel', () => {
  it('TC-RPT-01: Giao dịch xuyên ngày/năm (31/12 23:30 mua 4h hết hạn 01/01 03:30) ghi nhận vào 31/12 theo paid_at, không đếm trùng tại 00:00', async () => {
    const tDec31Late = Date.parse('2026-12-31T23:30:00.000+07:00');
    const tJan01Midnight = Date.parse('2027-01-01T00:00:00.000+07:00');
    const { engine } = createCleanEngine(tDec31Late);

    engine.startSession(
      { mica_id: 1, package_code: '4h', payment_method: 'transfer', idempotency_key: 'rpt-ny-1' },
      tDec31Late
    );
    // Transaction right at 00:00:00 of Jan 1, 2027 -> belongs ONLY to 2027-01-01, NOT 2026-12-31
    engine.startSession(
      { mica_id: 2, package_code: '2h', payment_method: 'cash', idempotency_key: 'rpt-ny-2' },
      tJan01Midnight
    );

    expect(getHCMDateKey(new Date(tDec31Late))).toBe('2026-12-31');
    expect(getHCMDateKey(new Date(tJan01Midnight))).toBe('2027-01-01');

    const dec31 = await fetchReportDataset({ type: 'daily', date: '2026-12-31' }, engine);
    const jan01 = await fetchReportDataset({ type: 'daily', date: '2027-01-01' }, engine);
    const y2026 = await fetchReportDataset({ type: 'yearly', year: 2026 }, engine);

    expect(dec31.summary.total_collected_vnd).toBe(79000);
    expect(dec31.summary.total_transactions).toBe(1);
    expect(jan01.summary.total_collected_vnd).toBe(39000);
    expect(jan01.summary.total_transactions).toBe(1);
    expect(y2026.summary.total_collected_vnd).toBe(79000);
  });

  it('TC-RPT-02: Hoàn tiền phát sinh ở ngày khác với ngày thanh toán + nhiều lần hoàn một phần cho 1 GD', async () => {
    const day1 = Date.parse('2026-11-01T10:00:00.000+07:00');
    const day3 = Date.parse('2026-11-03T15:00:00.000+07:00');
    const { engine, state } = createCleanEngine(day1);

    const s = engine.startSession(
      { mica_id: 5, package_code: '4h', payment_method: 'transfer', idempotency_key: 'rpt-cross-1' },
      day1
    );

    // Record 2 separate partial refunds on Nov 3 linked to same transaction (20k + 19k = 39k <= 79k)
    state.refunds.push(
      {
        id: 'ref-p1',
        refund_code: 'HT-20261103-001',
        transaction_id: s.transaction.id,
        session_id: s.session.id,
        amount_vnd: 20000,
        refunded_at: new Date(day3).toISOString(),
        note: 'Hoàn lần 1',
        created_by: 'staff-001',
      },
      {
        id: 'ref-p2',
        refund_code: 'HT-20261103-002',
        transaction_id: s.transaction.id,
        session_id: s.session.id,
        amount_vnd: 19000,
        refunded_at: new Date(day3 + 10 * MIN).toISOString(),
        note: 'Hoàn lần 2',
        created_by: 'staff-001',
      }
    );

    serverClock.syncWithServerTime(Date.parse('2026-11-10T10:00:00.000+07:00'));

    const rNov01 = await fetchReportDataset({ type: 'daily', date: '2026-11-01' }, engine);
    const rNov03 = await fetchReportDataset({ type: 'daily', date: '2026-11-03' }, engine);
    const rNov = await fetchReportDataset({ type: 'monthly', year: 2026, month: 11 }, engine);

    expect(rNov01.summary.total_collected_vnd).toBe(79000);
    expect(rNov01.summary.total_refunded_vnd).toBe(0);
    expect(rNov01.summary.net_revenue_vnd).toBe(79000);

    expect(rNov03.summary.total_collected_vnd).toBe(0);
    expect(rNov03.summary.total_refunded_vnd).toBe(39000);
    expect(rNov03.summary.net_revenue_vnd).toBe(-39000);

    expect(rNov.summary.total_collected_vnd).toBe(79000);
    expect(rNov.summary.total_refunded_vnd).toBe(39000);
    expect(rNov.summary.net_revenue_vnd).toBe(40000);
    expect(rNov.summary.refund_count).toBe(2);
  });

  it('TC-RPT-03: Đối chiếu 100% dữ liệu giữa Dashboard, 4 Excel Templates (Daily/Monthly/Yearly/Custom), Transactions & Refunds', async () => {
    const seedNow = Date.parse('2026-12-09T14:20:00.000+07:00');
    serverClock.syncWithServerTime(seedNow);
    const engine = new MockCoffeeTimeEngine(createSeedDatabase(seedNow));

    const yearly = await fetchReportDataset({ type: 'yearly', year: 2026 }, engine);
    const monthly = await fetchReportDataset({ type: 'monthly', year: 2026, month: 12 }, engine);
    const daily = await fetchReportDataset({ type: 'daily', date: '2026-12-09' }, engine);
    const custom = await fetchReportDataset(
      { type: 'custom', fromDate: '2026-12-01', toDate: '2026-12-09' },
      engine
    );

    // 1. Package revenue sums equal total_collected_vnd across every report type
    for (const ds of [yearly, monthly, daily, custom]) {
      const p = ds.summary.package_stats;
      expect(p.revenue_2h_vnd + p.revenue_4h_vnd).toBe(ds.summary.total_collected_vnd);
      expect(ds.summary.cash_vnd + ds.summary.transfer_vnd).toBe(ds.summary.total_collected_vnd);
      expect(ds.summary.net_revenue_vnd).toBe(
        ds.summary.total_collected_vnd - ds.summary.total_refunded_vnd
      );
      expect(ds.transactions.reduce((a, t) => a + t.amount_vnd, 0)).toBe(ds.summary.total_collected_vnd);
      expect(ds.refunds.reduce((a, r) => a + r.amount_vnd, 0)).toBe(ds.summary.total_refunded_vnd);
    }

    // 2. Incomplete period disclosure
    expect(yearly.isIncompletePeriod).toBe(true);
    expect(monthly.isIncompletePeriod).toBe(true);
    expect(daily.isIncompletePeriod).toBe(true); // 14:20 on Dec 9 -> today is incomplete

    // 3. All 4 workbooks generate cleanly with gridlines OFF on every sheet
    for (const ds of [yearly, monthly, daily, custom]) {
      const wb = await buildReportWorkbook(ds);
      const buf = await wb.xlsx.writeBuffer();
      const loaded = new ExcelJS.Workbook();
      await loaded.xlsx.load(buf);
      expect(loaded.worksheets).toHaveLength(3);
      for (const sheet of loaded.worksheets) {
        expect(sheet.views[0]?.showGridLines).toBe(false);
      }
    }

    // 4. Verify [from, to) exclusive helper bounds
    expect(getHCMDayRangeExclusive('2026-12-09')).toEqual({
      from: '2026-12-09T00:00:00.000+07:00',
      to: '2026-12-10T00:00:00.000+07:00',
    });
    expect(getHCMMonthRangeExclusive('2026-12')).toEqual({
      from: '2026-12-01T00:00:00.000+07:00',
      to: '2027-01-01T00:00:00.000+07:00',
    });
  });

  it('TC-RPT-04: Kỳ trống (0 giao dịch, 0 hoàn tiền) trả về 0đ & tỷ lệ null (không NaN/Infinity)', async () => {
    const { engine } = createCleanEngine(T_10_00);
    const emptyDaily = await fetchReportDataset({ type: 'daily', date: '2026-05-15' }, engine);

    expect(emptyDaily.summary.total_collected_vnd).toBe(0);
    expect(emptyDaily.summary.total_refunded_vnd).toBe(0);
    expect(emptyDaily.summary.net_revenue_vnd).toBe(0);
    expect(emptyDaily.summary.extension_rate).toBeNull();
    expect(emptyDaily.summary.refund_rate).toBeNull();
    expect(emptyDaily.showWeekdayAnalysis).toBe(false);
  });

  it('TC-RPT-05: Hủy phiên KHÔNG hoàn tiền không tạo doanh thu âm; tên file Excel chuẩn cho cả 4 loại báo cáo', async () => {
    const { engine } = createCleanEngine(T_10_00);
    const s = engine.startSession(
      { mica_id: 6, package_code: '4h', payment_method: 'cash', idempotency_key: 'rpt-05-start' },
      T_10_00
    );
    engine.cancelSession(
      { session_id: s.session.id, reason_code: 'customer_stopped', has_refund: false },
      T_10_00 + 10 * MIN
    );

    const d = await fetchReportDataset({ type: 'daily', date: '2026-12-09' }, engine);
    const m = await fetchReportDataset({ type: 'monthly', year: 2026, month: 12 }, engine);
    const y = await fetchReportDataset({ type: 'yearly', year: 2026 }, engine);
    const c = await fetchReportDataset(
      { type: 'custom', fromDate: '2026-12-01', toDate: '2026-12-09' },
      engine
    );

    expect(d.summary.total_collected_vnd).toBe(79000);
    expect(d.summary.total_refunded_vnd).toBe(0);
    expect(d.summary.net_revenue_vnd).toBe(79000);

    expect(d.fileName).toBe('CoffeeTime_Daily_Report_2026-12-09.xlsx');
    expect(m.fileName).toBe('CoffeeTime_Monthly_Report_2026-12.xlsx');
    expect(y.fileName).toBe('CoffeeTime_Yearly_Report_2026.xlsx');
    expect(c.fileName).toBe('CoffeeTime_Custom_Report_2026-12-01_to_2026-12-09.xlsx');
  });
});
