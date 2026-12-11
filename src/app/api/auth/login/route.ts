import { NextResponse } from 'next/server';
import {
  createStaffSessionToken,
  getServerExpectedPasscode,
  STAFF_COOKIE_NAME,
} from '@/lib/auth/serverAuth';
import { PASSCODE_LENGTH } from '@/lib/auth/staffAuth';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { passcode?: string };
    const input = typeof body?.passcode === 'string' ? body.passcode.trim() : '';

    if (input.length < PASSCODE_LENGTH) {
      return NextResponse.json(
        { error: `Vui lòng nhập đủ ${PASSCODE_LENGTH} ký tự mã truy cập.` },
        { status: 400 }
      );
    }

    if (input !== getServerExpectedPasscode()) {
      return NextResponse.json(
        { error: 'Mã truy cập không đúng. Vui lòng kiểm tra và thử lại.' },
        { status: 401 }
      );
    }

    const { token, expiresAtMs } = createStaffSessionToken();
    const response = NextResponse.json({ ok: true, expiresAtMs });

    response.cookies.set(STAFF_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: new Date(expiresAtMs),
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: 'Không thể xử lý đăng nhập. Vui lòng thử lại.' },
      { status: 400 }
    );
  }
}
