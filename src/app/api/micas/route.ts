import { NextResponse } from 'next/server';
import { requireStaffAuthResponse } from '@/lib/auth/serverAuth';
import { getSupabaseAdmin } from '@/lib/supabase/server';
import { jsonError } from '@/lib/supabase/apiHelpers';

export async function GET() {
  const authError = await requireStaffAuthResponse();
  if (authError) return authError;

  try {
    const supabase = getSupabaseAdmin();
    await supabase.rpc('run_auto_maintenance_tick');

    const { data, error } = await supabase
      .from('dashboard_micas')
      .select('mica_id, mica_code, active_session, total_paid_vnd, latest_receipt')
      .order('mica_id', { ascending: true });

    if (error) return jsonError(error, 'Không thể tải danh sách thẻ mica.', 500);

    return NextResponse.json(
      { micas: data ?? [] },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonError(err, 'Không thể tải danh sách thẻ mica.', 500);
  }
}
