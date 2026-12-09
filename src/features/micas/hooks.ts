'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mockEngine } from '@/lib/mock/service';
import {
  CancelSessionInput,
  CheckoutSessionInput,
  ExtendSessionInput,
  StartSessionInput,
} from '@/lib/schemas';
import { serverClock } from '@/lib/time';

export const QUERY_KEYS = {
  dashboardMicas: ['dashboard_micas'] as const,
  sessionDetail: (id: string) => ['session_detail', id] as const,
  sessions: (filters: Record<string, unknown>) => ['sessions', filters] as const,
  transactions: (filters: Record<string, unknown>) => ['transactions', filters] as const,
  revenueReport: (from: string, to: string) => ['revenue_report', from, to] as const,
};

/**
 * Live 1-second timestamp driven by serverClock (no drifting interval counters).
 */
export function useLiveNow(intervalMs = 1000): number {
  const [nowMs, setNowMs] = useState<number>(() => serverClock.nowMs());

  useEffect(() => {
    const update = () => setNowMs(serverClock.nowMs());
    const id = window.setInterval(update, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        update();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs]);

  return nowMs;
}

export function useDashboardMicas() {
  return useQuery({
    queryKey: QUERY_KEYS.dashboardMicas,
    queryFn: async () => mockEngine.getDashboardMicas(),
    refetchInterval: 15_000,
  });
}

export function useSessionDetail(sessionId: string | null) {
  return useQuery({
    queryKey: QUERY_KEYS.sessionDetail(sessionId ?? ''),
    queryFn: async () => (sessionId ? mockEngine.getSessionDetail(sessionId) : null),
    enabled: Boolean(sessionId),
  });
}

export function useStartSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: StartSessionInput) => mockEngine.startSession(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.dashboardMicas });
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['revenue_report'] });
    },
  });
}

export function useExtendSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ExtendSessionInput) => mockEngine.extendSession(input),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.dashboardMicas });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.sessionDetail(res.session.id) });
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['revenue_report'] });
    },
  });
}

export function useCheckoutSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CheckoutSessionInput) => mockEngine.checkoutSession(input),
    onSuccess: (session) => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.dashboardMicas });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.sessionDetail(session.id) });
      qc.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}

export function useCancelSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CancelSessionInput) => mockEngine.cancelSession(input),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.dashboardMicas });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.sessionDetail(res.session.id) });
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['revenue_report'] });
    },
  });
}
