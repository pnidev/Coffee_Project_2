import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function jsonError(err: unknown, fallbackMessage = 'Đã có lỗi xảy ra.', status = 400) {
  if (err instanceof ZodError) {
    const first = err.issues[0]?.message ?? fallbackMessage;
    return NextResponse.json({ error: first }, { status: 400 });
  }
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return NextResponse.json({ error: err.message }, { status });
  }
  return NextResponse.json({ error: fallbackMessage }, { status });
}
