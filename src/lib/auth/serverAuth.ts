import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  computeCodeFingerprint,
  DEFAULT_STAFF_PASSCODE,
  getNextHCMMidnightMs,
  PASSCODE_LENGTH,
} from './staffAuth';

export const STAFF_COOKIE_NAME = 'cphb_staff_token';

interface SignedPayload {
  exp: number;
  fp: string;
}

export function getServerExpectedPasscode(): string {
  const serverOnly = process.env.STAFF_PASSCODE?.trim();
  if (serverOnly && serverOnly.length === PASSCODE_LENGTH) {
    return serverOnly;
  }
  const publicCode = process.env.NEXT_PUBLIC_STAFF_PASSCODE?.trim();
  if (publicCode && publicCode.length === PASSCODE_LENGTH) {
    return publicCode;
  }
  return DEFAULT_STAFF_PASSCODE;
}

function getSigningSecret(): string {
  return (
    process.env.STAFF_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    `cphb-local-secret-${getServerExpectedPasscode()}`
  );
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createStaffSessionToken(nowMs: number = Date.now()): {
  token: string;
  expiresAtMs: number;
} {
  const expiresAtMs = getNextHCMMidnightMs(nowMs);
  const payload: SignedPayload = {
    exp: expiresAtMs,
    fp: computeCodeFingerprint(getServerExpectedPasscode()),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encoded);
  return {
    token: `${encoded}.${signature}`,
    expiresAtMs,
  };
}

export function verifyStaffSessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now()
): boolean {
  if (!token || !token.includes('.')) return false;
  const [encoded, providedSig] = token.split('.');
  if (!encoded || !providedSig) return false;

  const expectedSig = signPayload(encoded);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SignedPayload;
    if (!Number.isFinite(parsed.exp) || nowMs >= parsed.exp) {
      return false;
    }
    const expectedFp = computeCodeFingerprint(getServerExpectedPasscode());
    return parsed.fp === expectedFp;
  } catch {
    return false;
  }
}

export async function isServerStaffAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  return verifyStaffSessionToken(token);
}

export async function requireStaffAuthResponse(): Promise<NextResponse | null> {
  const ok = await isServerStaffAuthenticated();
  if (!ok) {
    return NextResponse.json(
      { error: 'Phiên đăng nhập quầy đã hết hạn. Vui lòng đăng nhập lại.' },
      { status: 401 }
    );
  }
  return null;
}
