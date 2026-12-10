import { getHCMDateKey, getHCMDayRangeExclusive, serverClock } from '@/lib/time';

export const PASSCODE_LENGTH = 8;
export const DEFAULT_STAFF_PASSCODE = '12345678';
export const STAFF_AUTH_STORAGE_KEY = 'cphb_staff_session_v1';
const STAFF_AUTH_EVENT = 'cphb:staff-auth-changed';

export interface StaffSession {
  authenticated: true;
  loggedInAtMs: number;
  expiresAtMs: number;
  codeFingerprint: string;
}

export function getExpectedPasscode(): string {
  const configured = process.env.NEXT_PUBLIC_STAFF_PASSCODE?.trim();
  if (configured && configured.length === PASSCODE_LENGTH) {
    return configured;
  }
  return DEFAULT_STAFF_PASSCODE;
}

/**
 * Lightweight deterministic fingerprint so changing the staff passcode
 * immediately invalidates any previously saved sessions (blocks former staff).
 */
export function computeCodeFingerprint(code: string): string {
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Returns the exact next 00:00:00.000 timestamp in Asia/Ho_Chi_Minh (+07:00).
 * Maximum session lifetime is 24 hours; every session always expires right at 00:00 VN.
 */
export function getNextHCMMidnightMs(nowMs: number = serverClock.nowMs()): number {
  const todayKey = getHCMDateKey(new Date(nowMs));
  const { to } = getHCMDayRangeExclusive(todayKey);
  return Date.parse(to);
}

export function validateStaffPasscode(
  input: string,
  expectedCode: string = getExpectedPasscode()
): { valid: boolean; error?: string } {
  if (input.length < PASSCODE_LENGTH) {
    return {
      valid: false,
      error: `Vui lòng nhập đủ ${PASSCODE_LENGTH} ký tự mã truy cập.`,
    };
  }
  if (input !== expectedCode) {
    return {
      valid: false,
      error: 'Mã truy cập không đúng. Vui lòng kiểm tra và thử lại.',
    };
  }
  return { valid: true };
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function notifyAuthChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(STAFF_AUTH_EVENT));
  }
}

export function buildStaffSession(
  nowMs: number = serverClock.nowMs(),
  expectedCode: string = getExpectedPasscode()
): StaffSession {
  return {
    authenticated: true,
    loggedInAtMs: nowMs,
    expiresAtMs: getNextHCMMidnightMs(nowMs),
    codeFingerprint: computeCodeFingerprint(expectedCode),
  };
}

export function isStaffSessionValid(
  session: StaffSession | null | undefined,
  nowMs: number = serverClock.nowMs(),
  expectedCode: string = getExpectedPasscode()
): boolean {
  if (!session || session.authenticated !== true) return false;
  if (!Number.isFinite(session.expiresAtMs) || nowMs >= session.expiresAtMs) {
    return false;
  }
  if (session.codeFingerprint !== computeCodeFingerprint(expectedCode)) {
    return false;
  }
  return true;
}

export function getActiveStaffSession(
  nowMs: number = serverClock.nowMs()
): StaffSession | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(STAFF_AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffSession;
    if (isStaffSessionValid(parsed, nowMs)) {
      return parsed;
    }
    window.localStorage.removeItem(STAFF_AUTH_STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function loginWithStaffPasscode(
  input: string,
  nowMs: number = serverClock.nowMs()
): { ok: true; session: StaffSession } | { ok: false; error: string } {
  const check = validateStaffPasscode(input);
  if (!check.valid) {
    return { ok: false, error: check.error ?? 'Mã truy cập không hợp lệ.' };
  }
  const session = buildStaffSession(nowMs);
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STAFF_AUTH_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors
    }
    notifyAuthChange();
  }
  return { ok: true, session };
}

export function clearStaffSession(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(STAFF_AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  notifyAuthChange();
}

export function subscribeStaffAuth(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STAFF_AUTH_STORAGE_KEY || e.key === null) {
      listener();
    }
  };
  window.addEventListener(STAFF_AUTH_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(STAFF_AUTH_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}
