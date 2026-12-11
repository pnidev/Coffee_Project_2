'use client';

import React, { useEffect, useState } from 'react';
import {
  clearStaffSession,
  getActiveStaffSession,
  subscribeStaffAuth,
} from '@/lib/auth/staffAuth';
import { isSupabaseMode } from '@/lib/supabase/config';
import { serverClock } from '@/lib/time';
import { StaffLoginScreen } from './StaffLoginScreen';

export function StaffAuthGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'checking' | 'locked' | 'authenticated'>('checking');
  const [expiredNotice, setExpiredNotice] = useState(false);

  useEffect(() => {
    let active = true;
    const useServerCookie = isSupabaseMode();

    const checkAuth = async (notifyIfExpired: boolean) => {
      if (useServerCookie) {
        try {
          const res = await fetch('/api/auth/session', {
            credentials: 'same-origin',
            cache: 'no-store',
          });
          if (!active) return;
          const body = (await res.json().catch(() => ({}))) as {
            authenticated?: boolean;
          };
          if (body.authenticated) {
            setStatus('authenticated');
            setExpiredNotice(false);
          } else {
            setStatus((prev) => {
              if (notifyIfExpired && prev === 'authenticated') {
                setExpiredNotice(true);
              }
              return 'locked';
            });
          }
        } catch {
          // Keep current state on transient network drop when already authenticated
          if (!active) return;
          setStatus((prev) => (prev === 'checking' ? 'locked' : prev));
        }
        return;
      }

      const session = getActiveStaffSession(serverClock.nowMs());
      if (session) {
        setStatus('authenticated');
        setExpiredNotice(false);
      } else {
        setStatus((prev) => {
          if (notifyIfExpired && prev === 'authenticated') {
            setExpiredNotice(true);
          }
          return 'locked';
        });
      }
    };

    void checkAuth(false);

    const unsubscribe = subscribeStaffAuth(() => {
      if (useServerCookie) {
        // Explicit logout or 401 handler called clearStaffSession()
        void checkAuth(false);
      } else {
        const session = getActiveStaffSession(serverClock.nowMs());
        setStatus(session ? 'authenticated' : 'locked');
        if (session) setExpiredNotice(false);
      }
    });

    // Periodically check exact 00:00 VN boundary while tab stays open
    const intervalId = window.setInterval(() => {
      void checkAuth(true);
    }, useServerCookie ? 60_000 : 15_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkAuth(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-[#ECEAE2] flex items-center justify-center p-4">
        <div className="text-sm text-[#5A645E]">Đang kiểm tra phiên làm việc…</div>
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <StaffLoginScreen
        expiredNotice={expiredNotice}
        onAuthenticated={() => {
          setExpiredNotice(false);
          setStatus('authenticated');
        }}
      />
    );
  }

  return <>{children}</>;
}

export function logoutStaff(): void {
  clearStaffSession();
}
