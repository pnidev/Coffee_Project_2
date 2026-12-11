import { NextResponse } from 'next/server';
import { requireStaffAuthResponse } from '@/lib/auth/serverAuth';
import { startSessionSchema } from '@/lib/schemas';
import { getSupabaseAdmin } from '@/lib/supabase/server';
import { jsonError } from '@/lib/supabase/apiHelpers';

export async function POST(request: Request) {
  const authError = await requireStaffAuthResponse();
  if (authError) return authError;

  try {
    const raw = await request.json();
    const input = startSessionSchema.parse(raw);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('start_session', {
      p_mica_id: input.mica_id,
      p_package_code: input.package_code,
      p_payment_method: input.payment_method,
      p_idempotency_key: input.idempotency_key,
    });

    if (error) return jsonError(error, 'Không thể bắt đầu phiên.', 400);

    return NextResponse.json(data);
  } catch (err) {
    return jsonError(err, 'Không thể bắt đầu phiên.', 400);
  }
}
