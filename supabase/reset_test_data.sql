-- =============================================================================
-- Cà Phê Học Bài — Xóa sạch dữ liệu test trên Supabase trước ngày khai trương
-- GIỮ NGUYÊN: 20 thẻ mica (01..20), bảng giá gói (2h/4h), cấu hình quán,
--             tất cả hàm RPC, bảo mật RLS và lịch pg_cron 1 phút.
-- CHỈ XÓA:    Phiên test, giao dịch test, hoàn tiền test, phiếu QR test,
--             nhật ký audit test và reset bộ đếm mã chứng từ về 001.
-- =============================================================================

TRUNCATE TABLE
  public.audit_logs,
  public.receipts,
  public.refunds,
  public.transaction_items,
  public.transactions,
  public.sessions,
  public.daily_code_counters
RESTART IDENTITY CASCADE;
