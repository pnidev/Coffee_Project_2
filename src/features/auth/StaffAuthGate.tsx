'use client';

import React, { useEffect, useState } from 'react';
import {
  clearStaffSession,
  getActiveStaffSession,
  subscribeStaffAuth,
} from '@/lib/auth/staffAuth';
import { serverClock } from '@/lib/time';
import { StaffLoginScreen } from './StaffLoginScreen';

export function StaffAuthGate({ children }: { children: React.ReactNode }) {
  // undefined = hydrating client localStorage; false = locked; true = authenticated
  const [status, setStatus] = useState<'checking' | 'locked' | 'authenticated'>('checking');
  const [expiredNotice, setExpiredNotice] = useState(false);

  useEffect(() => {
    const syncAuth = (wasAuthenticated: boolean) => {
      const session = getActiveStaffSession(serverClock.nowMs());
      if (session) {
        setStatus('authenticated');
        setExpiredNotice(false);
      } else {
        setStatus('locked');
        if (wasAuthenticated) {
          setExpiredNotice(true);
        }
      }
    };

    syncAuth(false);

    const unsubscribe = subscribeStaffAuth(() => {
      const session = getActiveStaffSession(serverClock.nowMs());
      setStatus(session ? 'authenticated' : 'locked');
      if (session) setExpiredNotice(false);
    });

    // Periodically check exact 00:00 VN boundary while tab stays open
    const intervalId = window.setInterval(() => {
      const session = getActiveStaffSession(serverClock.nowMs());
      setStatus((prev) => {
        if (prev === 'authenticated' && !session) {
          setExpiredNotice(true);
          return 'locked';
        }
        return prev;
      });
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const session = getActiveStaffSession(serverClock.nowMs());
        setStatus((prev) => {
          if (prev === 'authenticated' && !session) {
            setExpiredNotice(true);
            return 'locked';
          }
          return session ? 'authenticated' : 'locked';
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      unsubscribe();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-[#F5F4EF] flex items-center justify-center p-4">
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
