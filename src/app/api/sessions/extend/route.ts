import { NextResponse } from 'next/server';
import { requireStaffAuthResponse } from '@/lib/auth/serverAuth';
import { extendSessionSchema } from '@/lib/schemas';
import { getSupabaseAdmin } from '@/lib/supabase/server';
import { jsonError } from '@/lib/supabase/apiHelpers';

export async function POST(request: Request) {
  const authError = await requireStaffAuthResponse();
  if (authError) return authError;

  try {
    const raw = await request.json();
    const input = extendSessionSchema.parse(raw);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('extend_session', {
      p_session_id: input.session_id,
      p_package_code: input.package_code,
      p_payment_method: input.payment_method,
      p_idempotency_key: input.idempotency_key,
    });

    if (error) return jsonError(error, 'Không thể gia hạn phiên.', 400);

    return NextResponse.json(data);
  } catch (err) {
    return jsonError(err, 'Không thể gia hạn phiên.', 400);
  }
}
