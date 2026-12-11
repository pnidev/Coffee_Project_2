import { NextResponse } from 'next/server';
import { requireStaffAuthResponse } from '@/lib/auth/serverAuth';
import { checkoutSessionSchema } from '@/lib/schemas';
import { getSupabaseAdmin } from '@/lib/supabase/server';
import { jsonError } from '@/lib/supabase/apiHelpers';

export async function POST(request: Request) {
  const authError = await requireStaffAuthResponse();
  if (authError) return authError;

  try {
    const raw = await request.json();
    const input = checkoutSessionSchema.parse(raw);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc('checkout_session', {
      p_session_id: input.session_id,
    });

    if (error) return jsonError(error, 'Không thể checkout phiên.', 400);

    return NextResponse.json(data);
  } catch (err) {
    return jsonError(err, 'Không thể checkout phiên.', 400);
  }
}
