import {
  CancelSessionResult,
  DashboardMica,
  ExtendSessionResult,
  Receipt,
  Refund,
  Session,
  SessionDetailData,
  StartSessionResult,
  TransactionWithReceipt,
} from '@/types/database';
import {
  CancelSessionInput,
  CheckoutSessionInput,
  ExtendSessionInput,
  StartSessionInput,
} from '@/lib/schemas';
import { mockEngine } from '@/lib/mock/service';
import { isSupabaseMode } from '@/lib/supabase/config';
import { clearStaffSession } from '@/lib/auth/staffAuth';
import { serverClock } from '@/lib/time';

export type EnrichedSessionRow = Session & {
  total_paid_vnd: number;
  total_refunded_vnd: number;
  tx_count: number;
};

export type ReportRefundRecord = Refund & {
  tx_code: string;
  session_code: string;
  mica_code: string;
  cancel_reason: string | null;
};

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    clearStaffSession();
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      errBody.error ?? 'Phiên đăng nhập quầy đã hết hạn. Vui lòng đăng nhập lại.'
    );
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error ?? 'Không thể kết nối máy chủ. Vui lòng thử lại.');
  }

  return data;
}

/**
 * Unified Dual-Mode Data Repository.
 * - Uses Supabase PostgreSQL (via Next.js server API routes + RPCs) when NEXT_PUBLIC_SUPABASE_URL is set.
 * - Automatically falls back to localStorage Mock Data when no Supabase env is set or NEXT_PUBLIC_DATA_SOURCE=mock.
 */
export const dataRepository = {
  isSupabase(): boolean {
    return isSupabaseMode();
  },

  async syncServerClock(): Promise<void> {
    if (!isSupabaseMode()) return;
    try {
      const res = await fetch('/api/time', { cache: 'no-store' });
      if (!res.ok) return;
      const body = (await res.json()) as { server_time?: string };
      if (body.server_time) {
        serverClock.syncWithServerTime(body.server_time);
      }
    } catch {
      // Keep local clock offset if offline
    }
  },

  async runAutoMaintenanceTick(): Promise<{
    autoCheckedOutMicas: string[];
    newlyWarnedMicas: string[];
  }> {
    if (!isSupabaseMode()) {
      return mockEngine.runAutoMaintenanceTick();
    }
    const res = await apiFetch<{
      serverTime?: string;
      autoCheckedOutMicas: string[];
      newlyWarnedMicas: string[];
    }>('/api/maintenance', { method: 'POST' });

    if (res.serverTime) {
      serverClock.syncWithServerTime(res.serverTime);
    }
    return {
      autoCheckedOutMicas: res.autoCheckedOutMicas ?? [],
      newlyWarnedMicas: res.newlyWarnedMicas ?? [],
    };
  },

  async getDashboardMicas(): Promise<DashboardMica[]> {
    if (!isSupabaseMode()) {
      return mockEngine.getDashboardMicas();
    }
    const res = await apiFetch<{ micas: DashboardMica[] }>('/api/micas', {
      cache: 'no-store',
    });
    return res.micas ?? [];
  },

  async getSessionDetail(sessionId: string): Promise<SessionDetailData | null> {
    if (!isSupabaseMode()) {
      return mockEngine.getSessionDetail(sessionId);
    }
    const res = await apiFetch<{ detail: SessionDetailData | null }>(
      `/api/sessions/${encodeURIComponent(sessionId)}`,
      { cache: 'no-store' }
    );
    return res.detail ?? null;
  },

  async startSession(input: StartSessionInput): Promise<StartSessionResult> {
    if (!isSupabaseMode()) {
      return mockEngine.startSession(input);
    }
    return apiFetch<StartSessionResult>('/api/sessions/start', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async extendSession(input: ExtendSessionInput): Promise<ExtendSessionResult> {
    if (!isSupabaseMode()) {
      return mockEngine.extendSession(input);
    }
    return apiFetch<ExtendSessionResult>('/api/sessions/extend', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async checkoutSession(input: CheckoutSessionInput): Promise<Session> {
    if (!isSupabaseMode()) {
      return mockEngine.checkoutSession(input);
    }
    return apiFetch<Session>('/api/sessions/checkout', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async cancelSession(input: CancelSessionInput): Promise<CancelSessionResult> {
    if (!isSupabaseMode()) {
      return mockEngine.cancelSession(input);
    }
    return apiFetch<CancelSessionResult>('/api/sessions/cancel', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async listSessions(filters?: {
    status?: 'all' | 'active' | 'checked_out' | 'cancelled';
    fromIso?: string;
    toIso?: string;
    search?: string;
  }): Promise<EnrichedSessionRow[]> {
    if (!isSupabaseMode()) {
      return mockEngine.listSessions(filters);
    }
    const qs = new URLSearchParams();
    if (filters?.status) qs.set('status', filters.status);
    if (filters?.fromIso) qs.set('fromIso', filters.fromIso);
    if (filters?.toIso) qs.set('toIso', filters.toIso);
    if (filters?.search) qs.set('search', filters.search);
    const res = await apiFetch<{ sessions: EnrichedSessionRow[] }>(
      `/api/sessions?${qs.toString()}`,
      { cache: 'no-store' }
    );
    return res.sessions ?? [];
  },

  async listTransactions(filters?: {
    paymentMethod?: 'all' | 'cash' | 'transfer';
    fromIso?: string;
    toIso?: string;
    search?: string;
  }): Promise<TransactionWithReceipt[]> {
    if (!isSupabaseMode()) {
      return mockEngine.listTransactions(filters);
    }
    const qs = new URLSearchParams();
    if (filters?.paymentMethod) qs.set('paymentMethod', filters.paymentMethod);
    if (filters?.fromIso) qs.set('fromIso', filters.fromIso);
    if (filters?.toIso) qs.set('toIso', filters.toIso);
    if (filters?.search) qs.set('search', filters.search);
    const res = await apiFetch<{ transactions: TransactionWithReceipt[] }>(
      `/api/transactions?${qs.toString()}`,
      { cache: 'no-store' }
    );
    return res.transactions ?? [];
  },

  async queryReportRecords(
    fromIso: string,
    toExclusiveIso: string
  ): Promise<{
    transactions: TransactionWithReceipt[];
    refunds: ReportRefundRecord[];
    serverTime?: string;
  }> {
    if (!isSupabaseMode()) {
      return mockEngine.queryReportRecords(fromIso, toExclusiveIso);
    }
    const qs = new URLSearchParams({ fromIso, toExclusiveIso });
    const res = await apiFetch<{
      transactions: TransactionWithReceipt[];
      refunds: ReportRefundRecord[];
      serverTime?: string;
    }>(`/api/reports/records?${qs.toString()}`, { cache: 'no-store' });

    if (res.serverTime) {
      serverClock.syncWithServerTime(res.serverTime);
    }
    return res;
  },

  async getReceiptByToken(token: string): Promise<Receipt | null> {
    if (!isSupabaseMode()) {
      return mockEngine.getReceiptByToken(token);
    }
    const res = await fetch(`/api/receipts/${encodeURIComponent(token)}`, {
      cache: 'no-store',
    });
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const body = (await res.json()) as { receipt?: Receipt | null };
    return body.receipt ?? null;
  },
};
