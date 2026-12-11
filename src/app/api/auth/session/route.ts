import { NextResponse } from 'next/server';
import { isServerStaffAuthenticated } from '@/lib/auth/serverAuth';

export async function GET() {
  const authenticated = await isServerStaffAuthenticated();
  return NextResponse.json(
    { authenticated },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
