import {
  CancelSessionResult,
  DashboardMica,
  ExtendSessionResult,
  Receipt,
  Refund,
  RevenueDailyPoint,
  RevenueReport,
  Session,
  SessionDetailData,
  StartSessionResult,
  Transaction,
  TransactionWithReceipt,
} from '@/types/database';
import {
  CANCEL_REASON_LABELS,
  CancelSessionInput,
  cancelSessionSchema,
  CheckoutSessionInput,
  checkoutSessionSchema,
  ExtendSessionInput,
  extendSessionSchema,
  StartSessionInput,
  startSessionSchema,
} from '@/lib/schemas';
import {
  formatShortDateFromKey,
  getHCMDateKey,
  serverClock,
  WARNING_THRESHOLD_MS,
} from '@/lib/time';
import {
  createSeedDatabase,
  generateAccessToken,
  generateUuid,
  MOCK_STAFF,
  MockDatabaseState,
  SERVICE_PACKAGES,
  SHOP_INFO,
  STORAGE_KEY,
} from './store';

/**
 * Transactional Mock Engine mirroring Postgres RPCs from kientruc_kythuat.pdf.
 * Uses localStorage in the browser so state persists across reloads & tabs (including /r/[token]),
 * and runs purely in-memory in Node (e.g., Vitest unit tests or SSR).
 */
export class MockCoffeeTimeEngine {
  private memoryState: MockDatabaseState | null = null;

  constructor(initialState?: MockDatabaseState) {
    if (initialState) {
      this.memoryState = initialState;
    }
  }

  private isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  private loadState(): MockDatabaseState {
    if (this.isBrowser()) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as MockDatabaseState;
          if (parsed && parsed.version === 1 && Array.isArray(parsed.micas)) {
            this.memoryState = parsed;
            return parsed;
          }
        }
      } catch {
        // Fallback to fresh seed if storage is corrupted
      }
      const seeded = createSeedDatabase(serverClock.nowMs());
      this.saveState(seeded);
      return seeded;
    }

    if (!this.memoryState) {
      this.memoryState = createSeedDatabase(serverClock.nowMs());
    }
    return this.memoryState;
  }

  private saveState(state: MockDatabaseState): void {
    this.memoryState = state;
    if (this.isBrowser()) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  resetDemoData(): MockDatabaseState {
    const seeded = createSeedDatabase(serverClock.nowMs());
    this.saveState(seeded);
    return seeded;
  }

  private nextCode(prefix: string, dateIso: string, counter: number): string {
    const datePart = getHCMDateKey(dateIso).replace(/-/g, '');
    return `${prefix}-${datePart}-${String(counter).padStart(3, '0')}`;
  }

  /**
   * Simulates pg_cron 1-minute maintenance job:
   * 1. Active sessions with expires_at <= now -> checked_out (checked_out_at = expires_at)
   * 2. Active sessions with remaining <= 15m and warned_at is null -> warned_at = now
   */
  runAutoMaintenanceTick(nowMs: number = serverClock.nowMs()): {
    autoCheckedOutMicas: string[];
    newlyWarnedMicas: string[];
  } {
    const state = this.loadState();
    let changed = false;
    const autoCheckedOutMicas: string[] = [];
    const newlyWarnedMicas: string[] = [];

    for (const session of state.sessions) {
      if (session.status !== 'active') continue;
      const expiresMs = Date.parse(session.expires_at);
      if (expiresMs <= nowMs) {
        session.status = 'checked_out';
        session.checked_out_at = session.expires_at;
        autoCheckedOutMicas.push(session.mica_code);
        changed = true;
      } else if (expiresMs - nowMs <= WARNING_THRESHOLD_MS && !session.warned_at) {
        session.warned_at = new Date(nowMs).toISOString();
        newlyWarnedMicas.push(session.mica_code);
        changed = true;
      }
    }

    if (changed) {
      this.saveState(state);
    }

    return { autoCheckedOutMicas, newlyWarnedMicas };
  }

  /**
   * View: dashboard_micas (20 rows derived from micas LEFT JOIN active sessions)
   */
  getDashboardMicas(): DashboardMica[] {
    this.runAutoMaintenanceTick();
    const state = this.loadState();
    const activeByMica = new Map<number, Session>();

    for (const s of state.sessions) {
      if (s.status === 'active') {
        activeByMica.set(s.mica_id, s);
      }
    }

    return state.micas.map((mica) => {
      const active = activeByMica.get(mica.id) ?? null;
      if (!active) {
        return {
          mica_id: mica.id,
          mica_code: mica.code,
          active_session: null,
          total_paid_vnd: 0,
          latest_receipt: null,
        };
      }

      const sessionTxs = state.transactions
        .filter((t) => t.session_id === active.id)
        .sort((a, b) => Date.parse(b.paid_at) - Date.parse(a.paid_at));

      const totalPaid = sessionTxs.reduce((sum, t) => sum + t.amount_vnd, 0);
      const latestTx = sessionTxs[0];
      const latestReceipt = latestTx
        ? state.receipts.find((r) => r.transaction_id === latestTx.id) ?? null
        : null;

      return {
        mica_id: mica.id,
        mica_code: mica.code,
        active_session: { ...active },
        total_paid_vnd: totalPaid,
        latest_receipt: latestReceipt ? { ...latestReceipt } : null,
      };
    });
  }

  /**
   * RPC: start_session(mica_id, package, method, idempotency_key)
   */
  startSession(rawInput: StartSessionInput, nowMs: number = serverClock.nowMs()): StartSessionResult {
    const input = startSessionSchema.parse(rawInput);
    this.runAutoMaintenanceTick(nowMs);
    const state = this.loadState();

    // Idempotency check
    const existingTx = state.transactions.find(
      (t) => t.idempotency_key === input.idempotency_key
    );
    if (existingTx) {
      const existingSession = state.sessions.find((s) => s.id === existingTx.session_id)!;
      const existingReceipt = state.receipts.find((r) => r.transaction_id === existingTx.id)!;
      return {
        session: { ...existingSession },
        transaction: { ...existingTx },
        receipt: { ...existingReceipt },
        deduplicated: true,
      };
    }

    // Unique active session per mica constraint
    const activeOnMica = state.sessions.find(
      (s) => s.mica_id === input.mica_id && s.status === 'active'
    );
    if (activeOnMica) {
      throw new Error(`Mica ${activeOnMica.mica_code} hiện đang có phiên hoạt động.`);
    }

    const pkg = SERVICE_PACKAGES[input.package_code];
    const mica = state.micas.find((m) => m.id === input.mica_id);
    if (!mica) {
      throw new Error('Không tìm thấy thẻ mica được chọn.');
    }

    const startedAtIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + pkg.duration_minutes * 60 * 1000).toISOString();

    const sessionId = generateUuid();
    const sessionCode = this.nextCode('PH', startedAtIso, state.counters.session++);
    const txId = generateUuid();
    const txCode = this.nextCode('GD', startedAtIso, state.counters.tx++);
    const receiptId = generateUuid();
    const receiptCode = this.nextCode('PXN', startedAtIso, state.counters.receipt++);
    const accessToken = generateAccessToken();

    const session: Session = {
      id: sessionId,
      session_code: sessionCode,
      mica_id: mica.id,
      mica_code: mica.code,
      started_at: startedAtIso,
      expires_at: expiresAtIso,
      checked_out_at: null,
      cancelled_at: null,
      status: 'active',
      cancel_reason_code: null,
      cancel_reason: null,
      warned_at: null,
      created_by: MOCK_STAFF.user_id,
      current_package_code: pkg.code,
      extension_count: 0,
    };

    const transaction: Transaction = {
      id: txId,
      tx_code: txCode,
      session_id: sessionId,
      session_code: sessionCode,
      mica_code: mica.code,
      type: 'initial',
      package_code: pkg.code,
      package_name: pkg.name,
      amount_vnd: pkg.price_vnd,
      payment_method: input.payment_method,
      paid_at: startedAtIso,
      period_start: startedAtIso,
      period_end: expiresAtIso,
      status: 'completed',
      idempotency_key: input.idempotency_key,
      created_by: MOCK_STAFF.user_id,
    };

    const receipt: Receipt = {
      id: receiptId,
      receipt_code: receiptCode,
      transaction_id: txId,
      access_token: accessToken,
      created_at: startedAtIso,
      snapshot: {
        receipt_code: receiptCode,
        tx_code: txCode,
        session_code: sessionCode,
        mica_code: mica.code,
        transaction_type: 'initial',
        package_code: pkg.code,
        package_name: pkg.name,
        amount_vnd: pkg.price_vnd,
        payment_method: input.payment_method,
        paid_at: startedAtIso,
        session_started_at: startedAtIso,
        period_start: startedAtIso,
        period_end: expiresAtIso,
        shop_name: SHOP_INFO.name,
        shop_address: SHOP_INFO.address,
        shop_hotline: SHOP_INFO.hotline,
      },
    };

    state.sessions.unshift(session);
    state.transactions.unshift(transaction);
    state.receipts.unshift(receipt);
    state.audit_logs.unshift({
      id: generateUuid(),
      action: 'start_session',
      entity_id: sessionId,
      actor_id: MOCK_STAFF.user_id,
      actor_name: MOCK_STAFF.full_name,
      detail: `Bắt đầu phiên ${sessionCode} cho Mica ${mica.code} (${pkg.name})`,
      created_at: startedAtIso,
    });

    this.saveState(state);
    return { session, transaction, receipt };
  }

  /**
   * RPC: extend_session(session_id, package, method, idempotency_key)
   * Consecutive extension: period_start = old expires_at, period_end = old expires_at + duration.
   * Keeps session.started_at completely unchanged.
   */
  extendSession(rawInput: ExtendSessionInput, nowMs: number = serverClock.nowMs()): ExtendSessionResult {
    const input = extendSessionSchema.parse(rawInput);
    this.runAutoMaintenanceTick(nowMs);
    const state = this.loadState();

    // Idempotency check
    const existingTx = state.transactions.find(
      (t) => t.idempotency_key === input.idempotency_key
    );
    if (existingTx) {
      const existingSession = state.sessions.find((s) => s.id === existingTx.session_id)!;
      const existingReceipt = state.receipts.find((r) => r.transaction_id === existingTx.id)!;
      return {
        session: { ...existingSession },
        transaction: { ...existingTx },
        receipt: { ...existingReceipt },
        deduplicated: true,
      };
    }

    const session = state.sessions.find((s) => s.id === input.session_id);
    if (!session) {
      throw new Error('Không tìm thấy phiên sử dụng.');
    }
    if (session.status !== 'active') {
      throw new Error('Chỉ có thể gia hạn phiên đang hoạt động.');
    }

    const pkg = SERVICE_PACKAGES[input.package_code];
    const paidAtIso = new Date(nowMs).toISOString();

    const oldExpiresMs = Date.parse(session.expires_at);
    // Keep remaining time intact: chain directly from oldExpiresMs (or nowMs if already past by seconds)
    const periodStartMs = oldExpiresMs >= nowMs ? oldExpiresMs : nowMs;
    const periodEndMs = periodStartMs + pkg.duration_minutes * 60 * 1000;

    const periodStartIso = new Date(periodStartMs).toISOString();
    const periodEndIso = new Date(periodEndMs).toISOString();

    const txId = generateUuid();
    const txCode = this.nextCode('GD', paidAtIso, state.counters.tx++);
    const receiptId = generateUuid();
    const receiptCode = this.nextCode('PXN', paidAtIso, state.counters.receipt++);
    const accessToken = generateAccessToken();

    // Update session expiry while preserving original started_at
    session.expires_at = periodEndIso;
    session.current_package_code = pkg.code;
    session.extension_count += 1;
    if (periodEndMs - nowMs > WARNING_THRESHOLD_MS) {
      session.warned_at = null;
    }

    const transaction: Transaction = {
      id: txId,
      tx_code: txCode,
      session_id: session.id,
      session_code: session.session_code,
      mica_code: session.mica_code,
      type: 'extension',
      package_code: pkg.code,
      package_name: pkg.name,
      amount_vnd: pkg.price_vnd,
      payment_method: input.payment_method,
      paid_at: paidAtIso,
      period_start: periodStartIso,
      period_end: periodEndIso,
      status: 'completed',
      idempotency_key: input.idempotency_key,
      created_by: MOCK_STAFF.user_id,
    };

    const receipt: Receipt = {
      id: receiptId,
      receipt_code: receiptCode,
      transaction_id: txId,
      access_token: accessToken,
      created_at: paidAtIso,
      snapshot: {
        receipt_code: receiptCode,
        tx_code: txCode,
        session_code: session.session_code,
        mica_code: session.mica_code,
        transaction_type: 'extension',
        package_code: pkg.code,
        package_name: pkg.name,
        amount_vnd: pkg.price_vnd,
        payment_method: input.payment_method,
        paid_at: paidAtIso,
        session_started_at: session.started_at,
        period_start: periodStartIso,
        period_end: periodEndIso,
        shop_name: SHOP_INFO.name,
        shop_address: SHOP_INFO.address,
        shop_hotline: SHOP_INFO.hotline,
      },
    };

    state.transactions.unshift(transaction);
    state.receipts.unshift(receipt);
    state.audit_logs.unshift({
      id: generateUuid(),
      action: 'extend_session',
      entity_id: session.id,
      actor_id: MOCK_STAFF.user_id,
      actor_name: MOCK_STAFF.full_name,
      detail: `Gia hạn ${pkg.name} cho Mica ${session.mica_code} (${session.session_code})`,
      created_at: paidAtIso,
    });

    this.saveState(state);
    return { session: { ...session }, transaction, receipt };
  }

  /**
   * RPC: checkout_session(session_id)
   * Ends the session ONLY; never touches transactions or payments.
   */
  checkoutSession(rawInput: CheckoutSessionInput, nowMs: number = serverClock.nowMs()): Session {
    const input = checkoutSessionSchema.parse(rawInput);
    this.runAutoMaintenanceTick(nowMs);
    const state = this.loadState();
    const session = state.sessions.find((s) => s.id === input.session_id);

    if (!session) {
      throw new Error('Không tìm thấy phiên sử dụng.');
    }
    if (session.status !== 'active') {
      throw new Error('Phiên này đã kết thúc trước đó.');
    }

    const nowIso = new Date(nowMs).toISOString();
    session.status = 'checked_out';
    session.checked_out_at = nowIso;

    state.audit_logs.unshift({
      id: generateUuid(),
      action: 'checkout_session',
      entity_id: session.id,
      actor_id: MOCK_STAFF.user_id,
      actor_name: MOCK_STAFF.full_name,
      detail: `Checkout chủ động Mica ${session.mica_code} (${session.session_code})`,
      created_at: nowIso,
    });

    this.saveState(state);
    return { ...session };
  }

  /**
   * RPC: cancel_session(session_id, reason, refund_amount?)
   * Appends separate Refund record(s) without overwriting or deleting original transactions.
   */
  cancelSession(rawInput: CancelSessionInput, nowMs: number = serverClock.nowMs()): CancelSessionResult {
    const input = cancelSessionSchema.parse(rawInput);
    this.runAutoMaintenanceTick(nowMs);
    const state = this.loadState();
    const session = state.sessions.find((s) => s.id === input.session_id);

    if (!session) {
      throw new Error('Không tìm thấy phiên sử dụng.');
    }
    if (session.status !== 'active') {
      throw new Error('Chỉ cho phép hủy phiên đang hoạt động.');
    }

    const sessionTxs = state.transactions
      .filter((t) => t.session_id === session.id)
      .sort((a, b) => Date.parse(b.paid_at) - Date.parse(a.paid_at));

    const totalPaid = sessionTxs.reduce((sum, t) => sum + t.amount_vnd, 0);
    const existingRefunded = state.refunds
      .filter((r) => r.session_id === session.id)
      .reduce((sum, r) => sum + r.amount_vnd, 0);

    const requestedRefund = input.has_refund ? input.refund_amount_vnd ?? 0 : 0;
    if (requestedRefund < 0) {
      throw new Error('Số tiền hoàn không hợp lệ.');
    }
    if (existingRefunded + requestedRefund > totalPaid) {
      throw new Error('Tổng số tiền hoàn không được vượt quá tổng số tiền đã thanh toán.');
    }

    const nowIso = new Date(nowMs).toISOString();
    const reasonText =
      input.reason_code === 'other'
        ? input.custom_reason!.trim()
        : CANCEL_REASON_LABELS[input.reason_code];

    session.status = 'cancelled';
    session.cancelled_at = nowIso;
    session.cancel_reason_code = input.reason_code;
    session.cancel_reason = reasonText;

    const createdRefunds: Refund[] = [];
    if (requestedRefund > 0) {
      // Allocate refund across session's transactions (most recent first), respecting per-transaction cap
      let remaining = requestedRefund;
      for (const tx of sessionTxs) {
        if (remaining <= 0) break;
        const alreadyRefundedForTx = state.refunds
          .filter((r) => r.transaction_id === tx.id)
          .reduce((sum, r) => sum + r.amount_vnd, 0);
        const availableForTx = tx.amount_vnd - alreadyRefundedForTx;
        if (availableForTx <= 0) continue;

        const slice = Math.min(remaining, availableForTx);
        const refund: Refund = {
          id: generateUuid(),
          refund_code: this.nextCode('HT', nowIso, state.counters.refund++),
          transaction_id: tx.id,
          session_id: session.id,
          amount_vnd: slice,
          refunded_at: nowIso,
          note: input.refund_note?.trim() || `Hoàn tiền khi hủy phiên: ${reasonText}`,
          created_by: MOCK_STAFF.user_id,
        };
        state.refunds.unshift(refund);
        createdRefunds.push(refund);
        remaining -= slice;
      }
    }

    state.audit_logs.unshift({
      id: generateUuid(),
      action: 'cancel_session',
      entity_id: session.id,
      actor_id: MOCK_STAFF.user_id,
      actor_name: MOCK_STAFF.full_name,
      detail: `Hủy phiên ${session.session_code} (Mica ${session.mica_code}) — Lý do: ${reasonText}${
        requestedRefund > 0 ? ` — Hoàn: ${requestedRefund}đ` : ' — Không hoàn tiền'
      }`,
      created_at: nowIso,
    });

    this.saveState(state);
    return { session: { ...session }, refunds: createdRefunds };
  }

  /**
   * RPC: get_receipt_by_token(token)
   * Read-only lookup; never creates new transaction or receipt.
   */
  getReceiptByToken(token: string): Receipt | null {
    const state = this.loadState();
    const receipt = state.receipts.find((r) => r.access_token === token);
    return receipt ? { ...receipt, snapshot: { ...receipt.snapshot } } : null;
  }

  getSessionDetail(sessionId: string): SessionDetailData | null {
    this.runAutoMaintenanceTick();
    const state = this.loadState();
    const session = state.sessions.find((s) => s.id === sessionId);
    if (!session) return null;

    const refunds = state.refunds
      .filter((r) => r.session_id === sessionId)
      .sort((a, b) => Date.parse(b.refunded_at) - Date.parse(a.refunded_at));

    const transactions = state.transactions
      .filter((t) => t.session_id === sessionId)
      .sort((a, b) => Date.parse(a.paid_at) - Date.parse(b.paid_at))
      .map((tx) => {
        const receipt = state.receipts.find((r) => r.transaction_id === tx.id) ?? null;
        const refunded_vnd = refunds
          .filter((r) => r.transaction_id === tx.id)
          .reduce((sum, r) => sum + r.amount_vnd, 0);
        return { ...tx, receipt, refunded_vnd };
      });

    const total_paid_vnd = transactions.reduce((sum, t) => sum + t.amount_vnd, 0);
    const total_refunded_vnd = refunds.reduce((sum, r) => sum + r.amount_vnd, 0);

    return {
      session: { ...session },
      transactions,
      refunds,
      total_paid_vnd,
      total_refunded_vnd,
    };
  }

  listSessions(filters?: {
    status?: 'all' | 'active' | 'checked_out' | 'cancelled';
    fromIso?: string;
    toIso?: string;
    search?: string;
  }): Array<Session & { total_paid_vnd: number; total_refunded_vnd: number; tx_count: number }> {
    this.runAutoMaintenanceTick();
    const state = this.loadState();

    const fromMs = filters?.fromIso ? Date.parse(filters.fromIso) : null;
    const toMs = filters?.toIso ? Date.parse(filters.toIso) : null;
    const q = filters?.search?.trim().toLowerCase() ?? '';

    return state.sessions
      .filter((s) => {
        if (filters?.status && filters.status !== 'all' && s.status !== filters.status) {
          return false;
        }
        const startedMs = Date.parse(s.started_at);
        if (fromMs !== null && startedMs < fromMs) return false;
        if (toMs !== null && startedMs > toMs) return false;
        if (q) {
          const hay = `${s.session_code} mica ${s.mica_code} ${s.cancel_reason ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
      .map((s) => {
        const txs = state.transactions.filter((t) => t.session_id === s.id);
        const refs = state.refunds.filter((r) => r.session_id === s.id);
        return {
          ...s,
          total_paid_vnd: txs.reduce((sum, t) => sum + t.amount_vnd, 0),
          total_refunded_vnd: refs.reduce((sum, r) => sum + r.amount_vnd, 0),
          tx_count: txs.length,
        };
      });
  }

  listTransactions(filters?: {
    paymentMethod?: 'all' | 'cash' | 'transfer';
    fromIso?: string;
    toIso?: string;
    search?: string;
  }): TransactionWithReceipt[] {
    this.runAutoMaintenanceTick();
    const state = this.loadState();

    const fromMs = filters?.fromIso ? Date.parse(filters.fromIso) : null;
    const toMs = filters?.toIso ? Date.parse(filters.toIso) : null;
    const q = filters?.search?.trim().toLowerCase() ?? '';

    return state.transactions
      .filter((tx) => {
        if (
          filters?.paymentMethod &&
          filters.paymentMethod !== 'all' &&
          tx.payment_method !== filters.paymentMethod
        ) {
          return false;
        }
        const paidMs = Date.parse(tx.paid_at);
        if (fromMs !== null && paidMs < fromMs) return false;
        if (toMs !== null && paidMs > toMs) return false;
        if (q) {
          const hay = `${tx.tx_code} ${tx.session_code} mica ${tx.mica_code}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.paid_at) - Date.parse(a.paid_at))
      .map((tx) => {
        const receipt = state.receipts.find((r) => r.transaction_id === tx.id) ?? null;
        const refunded_vnd = state.refunds
          .filter((r) => r.transaction_id === tx.id)
          .reduce((sum, r) => sum + r.amount_vnd, 0);
        return { ...tx, receipt, refunded_vnd };
      });
  }

  /**
   * Raw query for reportDataService using [from, to) exclusive end boundary.
   * - Transactions filtered strictly by paid_at in [from, to)
   * - Refunds filtered strictly by refunded_at in [from, to)
   */
  queryReportRecords(fromIso: string, toExclusiveIso: string): {
    transactions: TransactionWithReceipt[];
    refunds: Array<
      Refund & {
        tx_code: string;
        session_code: string;
        mica_code: string;
        cancel_reason: string | null;
      }
    >;
  } {
    this.runAutoMaintenanceTick();
    const state = this.loadState();
    const fromMs = Date.parse(fromIso);
    const toMs = Date.parse(toExclusiveIso);

    const txById = new Map(state.transactions.map((t) => [t.id, t]));
    const sessionById = new Map(state.sessions.map((s) => [s.id, s]));

    const periodTxs = state.transactions
      .filter((tx) => {
        if (tx.status !== 'completed') return false;
        const paidMs = Date.parse(tx.paid_at);
        return paidMs >= fromMs && paidMs < toMs;
      })
      .sort((a, b) => Date.parse(a.paid_at) - Date.parse(b.paid_at));

    const periodRefunds = state.refunds
      .filter((r) => {
        const refMs = Date.parse(r.refunded_at);
        return refMs >= fromMs && refMs < toMs;
      })
      .sort((a, b) => Date.parse(a.refunded_at) - Date.parse(b.refunded_at));

    const transactions: TransactionWithReceipt[] = periodTxs.map((tx) => {
      const receipt = state.receipts.find((r) => r.transaction_id === tx.id) ?? null;
      const refunded_vnd = state.refunds
        .filter((r) => r.transaction_id === tx.id)
        .reduce((sum, r) => sum + r.amount_vnd, 0);
      return { ...tx, receipt, refunded_vnd };
    });

    const refunds = periodRefunds.map((ref) => {
      const tx = txById.get(ref.transaction_id);
      const sess = sessionById.get(ref.session_id);
      return {
        ...ref,
        tx_code: tx?.tx_code ?? '—',
        session_code: sess?.session_code ?? tx?.session_code ?? '—',
        mica_code: sess?.mica_code ?? tx?.mica_code ?? '—',
        cancel_reason: sess?.cancel_reason ?? null,
      };
    });

    return { transactions, refunds };
  }

  /**
   * RPC: revenue_report(from, to)
   * Collected calculated by paid_at; refunds calculated by refunded_at;
   * Grouped by Asia/Ho_Chi_Minh calendar day; Net = Collected - Refunded.
   */
  getRevenueReport(fromIso: string, toIso: string): RevenueReport {
    this.runAutoMaintenanceTick();
    const state = this.loadState();
    const fromMs = Date.parse(fromIso);
    const toMs = Date.parse(toIso);

    const periodTxs = state.transactions
      .filter((tx) => {
        const paidMs = Date.parse(tx.paid_at);
        return paidMs >= fromMs && paidMs <= toMs;
      })
      .sort((a, b) => Date.parse(b.paid_at) - Date.parse(a.paid_at));

    const periodRefunds = state.refunds.filter((r) => {
      const refMs = Date.parse(r.refunded_at);
      return refMs >= fromMs && refMs <= toMs;
    });

    let total_collected_vnd = 0;
    let cash_vnd = 0;
    let transfer_vnd = 0;

    const package_stats = {
      initial_2h: 0,
      initial_4h: 0,
      extension_2h: 0,
      extension_4h: 0,
    };

    const dailyMap = new Map<string, RevenueDailyPoint>();

    const ensureDay = (dateKey: string): RevenueDailyPoint => {
      let entry = dailyMap.get(dateKey);
      if (!entry) {
        entry = {
          date_key: dateKey,
          label: formatShortDateFromKey(dateKey),
          collected_vnd: 0,
          refunded_vnd: 0,
          net_vnd: 0,
          tx_count: 0,
        };
        dailyMap.set(dateKey, entry);
      }
      return entry;
    };

    for (const tx of periodTxs) {
      total_collected_vnd += tx.amount_vnd;
      if (tx.payment_method === 'cash') cash_vnd += tx.amount_vnd;
      else transfer_vnd += tx.amount_vnd;

      if (tx.type === 'initial' && tx.package_code === '2h') package_stats.initial_2h++;
      if (tx.type === 'initial' && tx.package_code === '4h') package_stats.initial_4h++;
      if (tx.type === 'extension' && tx.package_code === '2h') package_stats.extension_2h++;
      if (tx.type === 'extension' && tx.package_code === '4h') package_stats.extension_4h++;

      const dayKey = getHCMDateKey(tx.paid_at);
      const day = ensureDay(dayKey);
      day.collected_vnd += tx.amount_vnd;
      day.tx_count += 1;
    }

    let total_refunded_vnd = 0;
    for (const ref of periodRefunds) {
      total_refunded_vnd += ref.amount_vnd;
      const dayKey = getHCMDateKey(ref.refunded_at);
      const day = ensureDay(dayKey);
      day.refunded_vnd += ref.amount_vnd;
    }

    const daily_series = Array.from(dailyMap.values())
      .sort((a, b) => a.date_key.localeCompare(b.date_key))
      .map((d) => ({
        ...d,
        net_vnd: d.collected_vnd - d.refunded_vnd,
      }));

    const transactions: TransactionWithReceipt[] = periodTxs.map((tx) => {
      const receipt = state.receipts.find((r) => r.transaction_id === tx.id) ?? null;
      const refunded_vnd = state.refunds
        .filter((r) => r.transaction_id === tx.id)
        .reduce((sum, r) => sum + r.amount_vnd, 0);
      return { ...tx, receipt, refunded_vnd };
    });

    return {
      from: fromIso,
      to: toIso,
      total_collected_vnd,
      total_refunded_vnd,
      net_revenue_vnd: total_collected_vnd - total_refunded_vnd,
      cash_vnd,
      transfer_vnd,
      total_transactions: periodTxs.length,
      package_stats,
      daily_series,
      transactions,
    };
  }
}

export const mockEngine = new MockCoffeeTimeEngine();
