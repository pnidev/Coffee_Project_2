import { NextResponse } from 'next/server';
import { isSupabaseServerReady } from '@/lib/supabase/config';
import { getSupabaseAdmin } from '@/lib/supabase/server';

export async function GET() {
  try {
    if (isSupabaseServerReady()) {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.rpc('get_server_time');
      if (!error && typeof data === 'string') {
        return NextResponse.json(
          { server_time: data, source: 'supabase' },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }
    }
  } catch {
    // Fallback to Node server clock below
  }

  return NextResponse.json(
    { server_time: new Date().toISOString(), source: 'server' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
