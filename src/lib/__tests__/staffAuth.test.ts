import { describe, expect, it } from 'vitest';
import {
  buildStaffSession,
  DEFAULT_STAFF_PASSCODE,
  getNextHCMMidnightMs,
  isStaffSessionValid,
  validateStaffPasscode,
} from '@/lib/auth/staffAuth';

describe('Staff Passcode & Midnight (00:00 VN) Session Auth', () => {
  it('accepts default 8-char passcode 12345678 and alphanumeric 8-char passcodes, rejects short or wrong codes', () => {
    expect(DEFAULT_STAFF_PASSCODE).toBe('12345678');
    expect(validateStaffPasscode('12345678', '12345678').valid).toBe(true);
    expect(validateStaffPasscode('Cafe2026', 'Cafe2026').valid).toBe(true);
    expect(validateStaffPasscode('1234567', '12345678').valid).toBe(false);
    expect(validateStaffPasscode('87654321', '12345678').valid).toBe(false);
  });

  it('expires every session strictly at 00:00:00 Asia/Ho_Chi_Minh (max 24h)', () => {
    const midnightStart = Date.parse('2026-12-10T00:00:00.000+07:00');
    const afternoon = Date.parse('2026-12-10T15:20:00.000+07:00');
    const lateNight = Date.parse('2026-12-10T23:59:59.000+07:00');
    const nextMidnight = Date.parse('2026-12-11T00:00:00.000+07:00');

    // Full 24h when logging in right at 00:00
    expect(getNextHCMMidnightMs(midnightStart)).toBe(nextMidnight);
    expect(nextMidnight - midnightStart).toBe(24 * 60 * 60 * 1000);

    // Mid-day and 23:59:59 both expire at exact 00:00 next day
    expect(getNextHCMMidnightMs(afternoon)).toBe(nextMidnight);
    expect(getNextHCMMidnightMs(lateNight)).toBe(nextMidnight);

    const session = buildStaffSession(afternoon, '12345678');
    expect(isStaffSessionValid(session, lateNight, '12345678')).toBe(true);
    expect(isStaffSessionValid(session, nextMidnight, '12345678')).toBe(false);
    expect(isStaffSessionValid(session, nextMidnight + 1000, '12345678')).toBe(false);
  });

  it('handles New Year Eve midnight rollover cleanly in Asia/Ho_Chi_Minh', () => {
    const dec31Night = Date.parse('2026-12-31T22:15:00.000+07:00');
    const jan01Midnight = Date.parse('2027-01-01T00:00:00.000+07:00');
    expect(getNextHCMMidnightMs(dec31Night)).toBe(jan01Midnight);
  });

  it('immediately invalidates existing sessions if owner rotates the passcode (blocks former staff)', () => {
    const afternoon = Date.parse('2026-12-10T15:20:00.000+07:00');
    const oldSession = buildStaffSession(afternoon, '12345678');

    expect(isStaffSessionValid(oldSession, afternoon + 60_000, '12345678')).toBe(true);
    // Owner changes passcode -> former staff session is rejected immediately
    expect(isStaffSessionValid(oldSession, afternoon + 60_000, 'Cafe9999')).toBe(false);
  });
});
