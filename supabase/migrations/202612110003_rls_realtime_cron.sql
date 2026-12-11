-- =============================================================================
-- Cà Phê Học Bài — Migration 0003: Row Level Security (RLS), Permissions,
-- Realtime & pg_cron Auto-Checkout (mỗi 1 phút)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Bật RLS trên TẤT CẢ các bảng (bảo mật mặc định từ chối truy cập trực tiếp)
-- -----------------------------------------------------------------------------
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.micas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_code_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. Phân quyền bảng & hàm RPC
--
-- Nguyên tắc bảo mật:
--   - `anon` (khách công khai / trình duyệt chưa qua server):
--       * KHÔNG được đọc/ghi trực tiếp bảng sessions, transactions, refunds, receipts, audit_logs.
--       * CHỈ được gọi `get_receipt_by_token(token)` (trả đúng 1 phiếu theo token 128-bit)
--         và `get_server_time()`.
--   - `service_role` (Next.js Server Actions / API Routes trên Vercel sau khi xác thực mã quầy):
--       * Toàn quyền gọi mọi RPC nghiệp vụ & đọc view `dashboard_micas`.
--   - `authenticated` (nếu sau này bật Supabase Auth cho từng tài khoản nhân viên):
--       * Đọc được dữ liệu vận hành, gọi RPC; KHÔNG được INSERT/UPDATE/DELETE trực tiếp bảng tiền.
-- -----------------------------------------------------------------------------

-- Policy đọc cho `authenticated` (nếu dùng Supabase Auth về sau)
DROP POLICY IF EXISTS "authenticated_read_shop_settings" ON public.shop_settings;
CREATE POLICY "authenticated_read_shop_settings" ON public.shop_settings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_micas" ON public.micas;
CREATE POLICY "authenticated_read_micas" ON public.micas
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_packages" ON public.packages;
CREATE POLICY "authenticated_read_packages" ON public.packages
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_sessions" ON public.sessions;
CREATE POLICY "authenticated_read_sessions" ON public.sessions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_transactions" ON public.transactions;
CREATE POLICY "authenticated_read_transactions" ON public.transactions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_transaction_items" ON public.transaction_items;
CREATE POLICY "authenticated_read_transaction_items" ON public.transaction_items
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_refunds" ON public.refunds;
CREATE POLICY "authenticated_read_refunds" ON public.refunds
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_receipts" ON public.receipts;
CREATE POLICY "authenticated_read_receipts" ON public.receipts
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_read_audit_logs" ON public.audit_logs;
CREATE POLICY "authenticated_read_audit_logs" ON public.audit_logs
  FOR SELECT TO authenticated USING (true);

-- Khóa quyền gọi trực tiếp các hàm RPC nhạy cảm khỏi `PUBLIC` và `anon`
REVOKE ALL ON FUNCTION public.next_business_code(TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_auto_maintenance_tick() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_session(SMALLINT, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.extend_session(UUID, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.checkout_session(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_session(UUID, TEXT, TEXT, BOOLEAN, INTEGER, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_session_detail(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revenue_report(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon;

-- Cấp quyền cho `service_role` & `authenticated`
GRANT EXECUTE ON FUNCTION public.run_auto_maintenance_tick() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_session(SMALLINT, TEXT, TEXT, UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.extend_session(UUID, TEXT, TEXT, UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.checkout_session(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_session(UUID, TEXT, TEXT, BOOLEAN, INTEGER, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_session_detail(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revenue_report(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated, service_role;

-- Riêng 2 hàm công khai an toàn: lấy 1 phiếu theo token 128-bit và lấy giờ server
GRANT EXECUTE ON FUNCTION public.get_receipt_by_token(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Bật Supabase Realtime cho bảng `sessions`
-- (Dashboard nhiều thiết bị tự đồng bộ ngay khi có mở phiên / gia hạn / checkout / cron)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'sessions'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;
    END IF;
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. Lên lịch `pg_cron` chạy tự động mỗi 1 phút (không cần mở trình duyệt)
-- Lưu ý: Trên Supabase Dashboard vào Database -> Extensions -> bật `pg_cron` trước,
-- hoặc chạy lại block này sau khi bật `pg_cron`.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'caphehocbai_auto_maintenance_every_minute';

    PERFORM cron.schedule(
      'caphehocbai_auto_maintenance_every_minute',
      '* * * * *',
      $cron$SELECT public.run_auto_maintenance_tick();$cron$
    );
  END IF;
END;
$$;
