import {
  AuditLog,
  Mica,
  PackageCode,
  PaymentMethod,
  Receipt,
  Refund,
  ServicePackage,
  Session,
  StaffProfile,
  Transaction,
} from '@/types/database';
import { getHCMDateKey } from '@/lib/time';

export const SHOP_INFO = {
  name: 'Cà Phê Học Bài',
  address: '128 Nguyễn Thị Minh Khai, Quận 3, TP.HCM',
  hotline: '0909 123 456',
};

export const SERVICE_PACKAGES: Record<PackageCode, ServicePackage> = {
  '2h': {
    code: '2h',
    name: 'Gói 2 tiếng',
    duration_minutes: 120,
    price_vnd: 39000,
    active: true,
  },
  '4h': {
    code: '4h',
    name: 'Gói 4 tiếng',
    duration_minutes: 240,
    price_vnd: 79000,
    active: true,
  },
};

export const MOCK_STAFF: StaffProfile = {
  user_id: 'staff-001',
  full_name: 'Minh Anh',
  email: 'minhanh@coffeetime.vn',
  role: 'admin',
};

export const MICAS_LIST: Mica[] = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  code: String(i + 1).padStart(2, '0'),
}));

export interface MockDatabaseState {
  version: number;
  micas: Mica[];
  packages: ServicePackage[];
  sessions: Session[];
  transactions: Transaction[];
  refunds: Refund[];
  receipts: Receipt[];
  audit_logs: AuditLog[];
  counters: {
    session: number;
    tx: number;
    receipt: number;
    refund: number;
  };
}

export const STORAGE_KEY = 'coffeetime_mock_db_v3';

/**
 * Generate a 128-bit+ cryptographically random hex token (32 hex chars).
 */
export function generateAccessToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback for environments without Web Crypto
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(16)}-${generateAccessToken().slice(0, 16)}`;
}

function makeCode(prefix: string, dateIso: string, seq: number): string {
  const datePart = getHCMDateKey(dateIso).replace(/-/g, '');
  return `${prefix}-${datePart}-${String(seq).padStart(3, '0')}`;
}

/**
 * Build deterministic yet fresh initial seed data relative to `baseNowMs`.
 */
export function createSeedDatabase(baseNowMs: number = Date.now()): MockDatabaseState {
  const sessions: Session[] = [];
  const transactions: Transaction[] = [];
  const refunds: Refund[] = [];
  const receipts: Receipt[] = [];
  const audit_logs: AuditLog[] = [];

  let sessionSeq = 1;
  let txSeq = 1;
  let receiptSeq = 1;
  let refundSeq = 1;

  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;

  function addSeedSession(opts: {
    micaId: number;
    startedAtMs: number;
    initialPackage: PackageCode;
    initialMethod: PaymentMethod;
    extensions?: Array<{
      paidOffsetMsFromStart: number;
      pkg: PackageCode;
      method: PaymentMethod;
    }>;
    status: 'active' | 'checked_out' | 'cancelled';
    checkedOutOffsetMsFromStart?: number;
    cancelledOffsetMsFromStart?: number;
    cancelReasonCode?: Session['cancel_reason_code'];
    cancelReason?: string;
    refundAmountVnd?: number;
    refundNote?: string;
    warned?: boolean;
    fixedTokens?: string[];
  }) {
    const micaCode = String(opts.micaId).padStart(2, '0');
    const startedAtIso = new Date(opts.startedAtMs).toISOString();
    const initialPkg = SERVICE_PACKAGES[opts.initialPackage];
    let currentExpiresMs = opts.startedAtMs + initialPkg.duration_minutes * MIN;

    const sessionId = `sess-seed-${sessionSeq}`;
    const sessionCode = makeCode('PH', startedAtIso, sessionSeq++);

    const sessionTxs: Transaction[] = [];

    // 1. Initial transaction
    const tx1Id = `tx-seed-${txSeq}`;
    const tx1Code = makeCode('GD', startedAtIso, txSeq++);
    const tx1: Transaction = {
      id: tx1Id,
      tx_code: tx1Code,
      session_id: sessionId,
      session_code: sessionCode,
      mica_code: micaCode,
      type: 'initial',
      package_code: initialPkg.code,
      package_name: initialPkg.name,
      amount_vnd: initialPkg.price_vnd,
      payment_method: opts.initialMethod,
      paid_at: startedAtIso,
      period_start: startedAtIso,
      period_end: new Date(currentExpiresMs).toISOString(),
      status: 'completed',
      idempotency_key: `seed-idem-${tx1Id}`,
      created_by: MOCK_STAFF.user_id,
    };
    transactions.push(tx1);
    sessionTxs.push(tx1);

    const rec1Code = makeCode('PXN', startedAtIso, receiptSeq++);
    const token1 = opts.fixedTokens?.[0] ?? `seedtok${String(receiptSeq).padStart(4, '0')}a8f3e9b1c2d4567890ef`;
    receipts.push({
      id: `rec-seed-${receiptSeq}`,
      receipt_code: rec1Code,
      transaction_id: tx1Id,
      access_token: token1,
      created_at: startedAtIso,
      snapshot: {
        receipt_code: rec1Code,
        tx_code: tx1Code,
        session_code: sessionCode,
        mica_code: micaCode,
        transaction_type: 'initial',
        package_code: initialPkg.code,
        package_name: initialPkg.name,
        amount_vnd: initialPkg.price_vnd,
        payment_method: opts.initialMethod,
        paid_at: startedAtIso,
        session_started_at: startedAtIso,
        period_start: tx1.period_start,
        period_end: tx1.period_end,
        shop_name: SHOP_INFO.name,
        shop_address: SHOP_INFO.address,
        shop_hotline: SHOP_INFO.hotline,
      },
    });

    let lastPkgCode: PackageCode = initialPkg.code;

    // 2. Optional extensions (consecutive from previous expires_at!)
    (opts.extensions ?? []).forEach((ext, idx) => {
      const extPkg = SERVICE_PACKAGES[ext.pkg];
      const extPaidMs = opts.startedAtMs + ext.paidOffsetMsFromStart;
      const extPaidIso = new Date(extPaidMs).toISOString();
      const periodStartIso = new Date(currentExpiresMs).toISOString();
      currentExpiresMs += extPkg.duration_minutes * MIN;
      const periodEndIso = new Date(currentExpiresMs).toISOString();
      lastPkgCode = extPkg.code;

      const extTxId = `tx-seed-${txSeq}`;
      const extTxCode = makeCode('GD', extPaidIso, txSeq++);
      const extTx: Transaction = {
        id: extTxId,
        tx_code: extTxCode,
        session_id: sessionId,
        session_code: sessionCode,
        mica_code: micaCode,
        type: 'extension',
        package_code: extPkg.code,
        package_name: extPkg.name,
        amount_vnd: extPkg.price_vnd,
        payment_method: ext.method,
        paid_at: extPaidIso,
        period_start: periodStartIso,
        period_end: periodEndIso,
        status: 'completed',
        idempotency_key: `seed-idem-${extTxId}`,
        created_by: MOCK_STAFF.user_id,
      };
      transactions.push(extTx);
      sessionTxs.push(extTx);

      const extRecCode = makeCode('PXN', extPaidIso, receiptSeq++);
      const extToken =
        opts.fixedTokens?.[idx + 1] ?? `seedtok${String(receiptSeq).padStart(4, '0')}f7c2b9a4e1d0834567ab`;
      receipts.push({
        id: `rec-seed-${receiptSeq}`,
        receipt_code: extRecCode,
        transaction_id: extTxId,
        access_token: extToken,
        created_at: extPaidIso,
        snapshot: {
          receipt_code: extRecCode,
          tx_code: extTxCode,
          session_code: sessionCode,
          mica_code: micaCode,
          transaction_type: 'extension',
          package_code: extPkg.code,
          package_name: extPkg.name,
          amount_vnd: extPkg.price_vnd,
          payment_method: ext.method,
          paid_at: extPaidIso,
          session_started_at: startedAtIso,
          period_start: periodStartIso,
          period_end: periodEndIso,
          shop_name: SHOP_INFO.name,
          shop_address: SHOP_INFO.address,
          shop_hotline: SHOP_INFO.hotline,
        },
      });
    });

    const checkedOutAt =
      opts.status === 'checked_out'
        ? new Date(
            opts.checkedOutOffsetMsFromStart !== undefined
              ? opts.startedAtMs + opts.checkedOutOffsetMsFromStart
              : currentExpiresMs
          ).toISOString()
        : null;

    const cancelledAt =
      opts.status === 'cancelled'
        ? new Date(
            opts.startedAtMs + (opts.cancelledOffsetMsFromStart ?? 15 * MIN)
          ).toISOString()
        : null;

    const session: Session = {
      id: sessionId,
      session_code: sessionCode,
      mica_id: opts.micaId,
      mica_code: micaCode,
      started_at: startedAtIso,
      expires_at: new Date(currentExpiresMs).toISOString(),
      checked_out_at: checkedOutAt,
      cancelled_at: cancelledAt,
      status: opts.status,
      cancel_reason_code: opts.cancelReasonCode ?? null,
      cancel_reason: opts.cancelReason ?? null,
      warned_at: opts.warned ? new Date(currentExpiresMs - 14 * MIN).toISOString() : null,
      created_by: MOCK_STAFF.user_id,
      current_package_code: lastPkgCode,
      extension_count: opts.extensions?.length ?? 0,
    };
    sessions.push(session);

    // Optional refund
    if (opts.status === 'cancelled' && opts.refundAmountVnd && opts.refundAmountVnd > 0) {
      const refundedIso = cancelledAt ?? startedAtIso;
      const refundCode = makeCode('HT', refundedIso, refundSeq++);
      refunds.push({
        id: `ref-seed-${refundSeq}`,
        refund_code: refundCode,
        transaction_id: sessionTxs[0].id,
        session_id: sessionId,
        amount_vnd: opts.refundAmountVnd,
        refunded_at: refundedIso,
        note: opts.refundNote ?? 'Hoàn tiền khi hủy phiên',
        created_by: MOCK_STAFF.user_id,
      });
    }
  }

  // --- ACTIVE SESSIONS RIGHT NOW (7 micas active, 2 in 15-min warning) ---
  // Mica 01: 2h package, started 1h49m ago -> ~11 min left (WARNING!)
  addSeedSession({
    micaId: 1,
    startedAtMs: baseNowMs - 109 * MIN,
    initialPackage: '2h',
    initialMethod: 'cash',
    status: 'active',
    warned: true,
    fixedTokens: ['c0ffee01a1b2c3d4e5f60718293a4b5c'],
  });

  // Mica 03: 4h package, started 54m ago -> 3h06m left
  addSeedSession({
    micaId: 3,
    startedAtMs: baseNowMs - 54 * MIN,
    initialPackage: '4h',
    initialMethod: 'transfer',
    status: 'active',
    fixedTokens: ['c0ffee03a1b2c3d4e5f60718293a4b5c'],
  });

  // Mica 05: 2h initial + 2h extension (paid at 1h10m), started 2h25m ago -> 1h35m left
  addSeedSession({
    micaId: 5,
    startedAtMs: baseNowMs - 145 * MIN,
    initialPackage: '2h',
    initialMethod: 'transfer',
    extensions: [
      { paidOffsetMsFromStart: 70 * MIN, pkg: '2h', method: 'cash' },
    ],
    status: 'active',
    fixedTokens: [
      'c0ffee05a1b2c3d4e5f60718293a4b5c',
      'c0ffee05b9c8d7e6f5a4031221304958',
    ],
  });

  // Mica 08: 2h package, started 1h54m ago -> ~6 min left (WARNING!)
  addSeedSession({
    micaId: 8,
    startedAtMs: baseNowMs - 114 * MIN,
    initialPackage: '2h',
    initialMethod: 'transfer',
    status: 'active',
    warned: true,
  });

  // Mica 11: 2h package, started 22m ago -> 1h38m left
  addSeedSession({
    micaId: 11,
    startedAtMs: baseNowMs - 22 * MIN,
    initialPackage: '2h',
    initialMethod: 'cash',
    status: 'active',
  });

  // Mica 14: 4h package, started 1h18m ago -> 2h42m left
  addSeedSession({
    micaId: 14,
    startedAtMs: baseNowMs - 78 * MIN,
    initialPackage: '4h',
    initialMethod: 'transfer',
    status: 'active',
  });

  // Mica 18: 4h package, started 2h05m ago -> 1h55m left
  addSeedSession({
    micaId: 18,
    startedAtMs: baseNowMs - 125 * MIN,
    initialPackage: '4h',
    initialMethod: 'cash',
    status: 'active',
  });

  // --- TODAY'S COMPLETED & CANCELLED SESSIONS ---
  addSeedSession({
    micaId: 2,
    startedAtMs: baseNowMs - 4.5 * HOUR,
    initialPackage: '2h',
    initialMethod: 'cash',
    status: 'checked_out',
  });
  addSeedSession({
    micaId: 4,
    startedAtMs: baseNowMs - 5 * HOUR,
    initialPackage: '2h',
    initialMethod: 'transfer',
    extensions: [{ paidOffsetMsFromStart: 90 * MIN, pkg: '2h', method: 'transfer' }],
    status: 'checked_out',
    checkedOutOffsetMsFromStart: 220 * MIN,
  });
  addSeedSession({
    micaId: 6,
    startedAtMs: baseNowMs - 3.2 * HOUR,
    initialPackage: '4h',
    initialMethod: 'cash',
    status: 'cancelled',
    cancelledOffsetMsFromStart: 12 * MIN,
    cancelReasonCode: 'staff_mistake',
    cancelReason: 'Nhân viên thao tác nhầm',
    refundAmountVnd: 79000,
    refundNote: 'Chọn nhầm gói 4 tiếng thay vì 2 tiếng, đã hoàn tiền mặt cho khách',
  });
  addSeedSession({
    micaId: 9,
    startedAtMs: baseNowMs - 3.8 * HOUR,
    initialPackage: '2h',
    initialMethod: 'transfer',
    status: 'cancelled',
    cancelledOffsetMsFromStart: 40 * MIN,
    cancelReasonCode: 'customer_stopped',
    cancelReason: 'Khách không tiếp tục sử dụng',
    refundAmountVnd: 0,
  });

  // --- PAST DAYS IN DECEMBER 2026 + FULL YEAR 2026 (JAN - NOV) FOR DAILY/MONTHLY/YEARLY REPORTS ---
  const vnTimeMs = (dateKey: string, hour: number, minute: number) =>
    Date.parse(
      `${dateKey}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000+07:00`
    );

  // Additional morning/midday sessions on today (2026-12-09) across multiple hours for rich Hourly Daily Report
  const todayKey = getHCMDateKey(new Date(baseNowMs));
  const todayHourlySeeds: Array<{
    micaId: number;
    hour: number;
    minute: number;
    pkg: PackageCode;
    method: PaymentMethod;
    ext?: PackageCode;
    extMethod?: PaymentMethod;
  }> = [
    { micaId: 7, hour: 7, minute: 45, pkg: '2h', method: 'cash' },
    { micaId: 10, hour: 8, minute: 20, pkg: '4h', method: 'transfer' },
    { micaId: 12, hour: 9, minute: 15, pkg: '2h', method: 'transfer', ext: '2h', extMethod: 'cash' },
    { micaId: 15, hour: 10, minute: 30, pkg: '4h', method: 'cash' },
    { micaId: 19, hour: 11, minute: 10, pkg: '2h', method: 'transfer' },
  ];
  for (const s of todayHourlySeeds) {
    const startMs = vnTimeMs(todayKey, s.hour, s.minute);
    if (startMs < baseNowMs - 2.2 * HOUR) {
      addSeedSession({
        micaId: s.micaId,
        startedAtMs: startMs,
        initialPackage: s.pkg,
        initialMethod: s.method,
        extensions: s.ext
          ? [{ paidOffsetMsFromStart: 75 * MIN, pkg: s.ext, method: s.extMethod ?? s.method }]
          : undefined,
        status: 'checked_out',
      });
    }
  }

  // December 1..8, 2026 daily patterns (for rich Monthly & Custom reports)
  const decDays: Array<{
    day: number;
    entries: Array<{
      micaId: number;
      hour: number;
      pkg: PackageCode;
      method: PaymentMethod;
      ext?: PackageCode;
      extMethod?: PaymentMethod;
      cancelled?: boolean;
      refund?: number;
    }>;
  }> = [
    {
      day: 1,
      entries: [
        { micaId: 1, hour: 8, pkg: '2h', method: 'cash' },
        { micaId: 4, hour: 10, pkg: '4h', method: 'transfer', ext: '2h', extMethod: 'transfer' },
        { micaId: 8, hour: 14, pkg: '2h', method: 'transfer' },
        { micaId: 12, hour: 16, pkg: '4h', method: 'cash' },
      ],
    },
    {
      day: 2,
      entries: [
        { micaId: 2, hour: 9, pkg: '4h', method: 'transfer' },
        { micaId: 5, hour: 11, pkg: '2h', method: 'cash', ext: '2h', extMethod: 'cash' },
        { micaId: 9, hour: 15, pkg: '2h', method: 'transfer' },
      ],
    },
    {
      day: 3,
      entries: [
        { micaId: 3, hour: 8, pkg: '2h', method: 'cash' },
        { micaId: 6, hour: 10, pkg: '4h', method: 'transfer' },
        { micaId: 11, hour: 13, pkg: '4h', method: 'transfer', ext: '2h', extMethod: 'cash' },
        { micaId: 15, hour: 15, pkg: '2h', method: 'cash', cancelled: true, refund: 39000 },
        { micaId: 18, hour: 18, pkg: '2h', method: 'transfer' },
      ],
    },
    {
      day: 4,
      entries: [
        { micaId: 2, hour: 9, pkg: '2h', method: 'transfer' },
        { micaId: 7, hour: 11, pkg: '4h', method: 'cash', ext: '2h', extMethod: 'transfer' },
        { micaId: 14, hour: 14, pkg: '2h', method: 'cash' },
        { micaId: 20, hour: 17, pkg: '4h', method: 'transfer' },
      ],
    },
    {
      day: 5,
      entries: [
        { micaId: 1, hour: 8, pkg: '4h', method: 'transfer' },
        { micaId: 5, hour: 10, pkg: '2h', method: 'cash' },
        { micaId: 9, hour: 13, pkg: '4h', method: 'transfer', ext: '4h', extMethod: 'transfer' },
        { micaId: 13, hour: 15, pkg: '2h', method: 'cash' },
        { micaId: 16, hour: 17, pkg: '2h', method: 'transfer', ext: '2h', extMethod: 'transfer' },
        { micaId: 19, hour: 19, pkg: '4h', method: 'cash', cancelled: true, refund: 39000 },
      ],
    },
    {
      day: 6,
      entries: [
        { micaId: 3, hour: 9, pkg: '4h', method: 'transfer' },
        { micaId: 6, hour: 10, pkg: '2h', method: 'cash', ext: '2h', extMethod: 'cash' },
        { micaId: 10, hour: 14, pkg: '4h', method: 'transfer' },
        { micaId: 12, hour: 16, pkg: '2h', method: 'transfer' },
        { micaId: 17, hour: 18, pkg: '2h', method: 'cash' },
      ],
    },
    {
      day: 7,
      entries: [
        { micaId: 2, hour: 8, pkg: '2h', method: 'cash' },
        { micaId: 4, hour: 11, pkg: '4h', method: 'transfer', ext: '2h', extMethod: 'transfer' },
        { micaId: 8, hour: 14, pkg: '2h', method: 'transfer' },
        { micaId: 15, hour: 16, pkg: '4h', method: 'cash' },
      ],
    },
    {
      day: 8,
      entries: [
        { micaId: 1, hour: 8, pkg: '2h', method: 'cash' },
        { micaId: 3, hour: 9, pkg: '4h', method: 'transfer', ext: '2h', extMethod: 'transfer' },
        { micaId: 7, hour: 11, pkg: '2h', method: 'transfer' },
        { micaId: 10, hour: 13, pkg: '4h', method: 'cash' },
        { micaId: 12, hour: 15, pkg: '2h', method: 'cash', cancelled: true, refund: 39000 },
        { micaId: 15, hour: 17, pkg: '2h', method: 'transfer', ext: '4h', extMethod: 'transfer' },
      ],
    },
  ];

  for (const d of decDays) {
    const dk = `2026-12-${String(d.day).padStart(2, '0')}`;
    for (const e of d.entries) {
      addSeedSession({
        micaId: e.micaId,
        startedAtMs: vnTimeMs(dk, e.hour, 15),
        initialPackage: e.pkg,
        initialMethod: e.method,
        extensions: e.ext
          ? [{ paidOffsetMsFromStart: 85 * MIN, pkg: e.ext, method: e.extMethod ?? e.method }]
          : undefined,
        status: e.cancelled ? 'cancelled' : 'checked_out',
        cancelReasonCode: e.cancelled ? 'shop_issue' : undefined,
        cancelReason: e.cancelled ? 'Sự cố từ phía quán' : undefined,
        refundAmountVnd: e.refund,
      });
    }
  }

  // Months 01..11 of Year 2026 (for rich 12-Month Yearly Report & Monthly selector across 2026)
  const monthly2026Profiles: Array<{
    month: number;
    sessionsCount: number;
    refundsCount: number;
  }> = [
    { month: 1, sessionsCount: 10, refundsCount: 1 },
    { month: 2, sessionsCount: 9, refundsCount: 0 },
    { month: 3, sessionsCount: 12, refundsCount: 1 },
    { month: 4, sessionsCount: 11, refundsCount: 1 },
    { month: 5, sessionsCount: 14, refundsCount: 1 },
    { month: 6, sessionsCount: 13, refundsCount: 0 },
    { month: 7, sessionsCount: 15, refundsCount: 2 },
    { month: 8, sessionsCount: 14, refundsCount: 1 },
    { month: 9, sessionsCount: 16, refundsCount: 1 },
    { month: 10, sessionsCount: 18, refundsCount: 2 },
    { month: 11, sessionsCount: 19, refundsCount: 1 },
  ];

  for (const prof of monthly2026Profiles) {
    const mm = String(prof.month).padStart(2, '0');
    for (let i = 0; i < prof.sessionsCount; i++) {
      const day = Math.min(28, 2 + Math.floor((i * 25) / prof.sessionsCount));
      const dk = `2026-${mm}-${String(day).padStart(2, '0')}`;
      const micaId = ((prof.month * 3 + i) % 20) + 1;
      const hour = 8 + ((i * 2 + prof.month) % 11);
      const pkg: PackageCode = (i + prof.month) % 3 === 0 ? '4h' : '2h';
      const method: PaymentMethod = (i + prof.month) % 2 === 0 ? 'transfer' : 'cash';
      const hasExt = i % 4 === 1;
      const extPkg: PackageCode = i % 8 === 1 ? '4h' : '2h';
      const isCancelledRefund = i < prof.refundsCount;
      const refundAmt = isCancelledRefund ? (pkg === '4h' ? 39000 : 39000) : undefined;

      addSeedSession({
        micaId,
        startedAtMs: vnTimeMs(dk, hour, (i * 13) % 50),
        initialPackage: pkg,
        initialMethod: method,
        extensions:
          hasExt && !isCancelledRefund
            ? [{ paidOffsetMsFromStart: 80 * MIN, pkg: extPkg, method }]
            : undefined,
        status: isCancelledRefund ? 'cancelled' : 'checked_out',
        cancelReasonCode: isCancelledRefund ? 'customer_stopped' : undefined,
        cancelReason: isCancelledRefund ? 'Khách không tiếp tục sử dụng' : undefined,
        refundAmountVnd: refundAmt,
      });
    }
  }

  return {
    version: 1,
    micas: MICAS_LIST,
    packages: Object.values(SERVICE_PACKAGES),
    sessions,
    transactions,
    refunds,
    receipts,
    audit_logs,
    counters: {
      session: sessionSeq,
      tx: txSeq,
      receipt: receiptSeq,
      refund: refundSeq,
    },
  };
}
