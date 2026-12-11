import { NextResponse } from 'next/server';
import { isSupabaseServerReady } from '@/lib/supabase/config';
import { getSupabaseAdmin } from '@/lib/supabase/server';

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json(
      { receipt: null },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  if (!isSupabaseServerReady()) {
    return NextResponse.json(
      { error: 'Supabase chưa được cấu hình trên server.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('get_receipt_by_token', {
      p_access_token: token,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    if (!data) {
      return NextResponse.json(
        { receipt: null },
        { status: 404, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    return NextResponse.json(
      { receipt: data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tải phiếu.' },
      { status: 500, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
}
