/**
 * Dual-mode data source detection (Mock Data <-> Real Supabase).
 *
 * - Default when `NEXT_PUBLIC_SUPABASE_URL` is configured (and `NEXT_PUBLIC_DATA_SOURCE !== 'mock'`):
 *   Uses real Supabase PostgreSQL via Next.js server API routes.
 * - Otherwise (no Supabase env vars OR `NEXT_PUBLIC_DATA_SOURCE=mock`):
 *   Runs 100% locally on localStorage Mock Data without breaking anything.
 */
export type DataSourceMode = 'supabase' | 'mock';

export function getDataSourceMode(): DataSourceMode {
  const forced = process.env.NEXT_PUBLIC_DATA_SOURCE?.trim().toLowerCase();
  if (forced === 'mock') return 'mock';

  const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  if (forced === 'supabase' && hasUrl) return 'supabase';
  if (hasUrl) return 'supabase';

  return 'mock';
}

export function isSupabaseMode(): boolean {
  return getDataSourceMode() === 'supabase';
}

export function isSupabaseServerReady(): boolean {
  if (getDataSourceMode() !== 'supabase') return false;
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}
