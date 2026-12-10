import React from 'react';
import { StaffShell } from '@/components/layout/StaffShell';
import { StaffAuthGate } from '@/features/auth/StaffAuthGate';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <StaffAuthGate>
      <StaffShell>{children}</StaffShell>
    </StaffAuthGate>
  );
}
