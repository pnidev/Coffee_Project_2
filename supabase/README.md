# Database Supabase — Cà Phê Học Bài

Thư mục này chứa toàn bộ schema PostgreSQL, ràng buộc kế toán, hàm RPC nguyên tử, bảo mật RLS, Realtime và lịch tự động `pg_cron` sẵn sàng chạy trên **Supabase** (khuyến nghị chọn Region **Singapore `ap-southeast-1`** để đạt độ trễ thấp nhất tại Việt Nam).

---

## 1. Cấu trúc file SQL

| File | Mục đích |
|---|---|
| `migrations/202612110001_initial_schema.sql` | Tạo 10 bảng, index, trigger bất biến (`append-only`), trigger chặn hoàn quá số tiền đã thu, view `dashboard_micas`, seed sẵn 20 thẻ mica (`01`–`20`) và 2 gói (`2h`: 39.000đ, `4h`: 79.000đ). |
| `migrations/202612110002_rpc_functions.sql` | 9 hàm RPC nguyên tử khóa dòng `FOR UPDATE`: `start_session`, `extend_session`, `checkout_session`, `cancel_session`, `run_auto_maintenance_tick`, `get_receipt_by_token`, `get_session_detail`, `revenue_report`, `get_server_time`. |
| `migrations/202612110003_rls_realtime_cron.sql` | Bật RLS toàn bộ bảng, phân quyền hàm RPC, bật Realtime cho `sessions` và hẹn lịch `pg_cron` tự checkout mỗi 1 phút. |
| `full_setup.sql` | File gộp sẵn cả 3 migration trên — chỉ cần copy-paste **1 lần duy nhất** vào Supabase SQL Editor. |

---

## 2. Cách tạo Database trên Supabase trong 3 bước

1. Vào [supabase.com](https://supabase.com) → **New Project** → chọn Region **Southeast Asia (Singapore)**.
2. Vào **Database → Extensions** → tìm **`pg_cron`** và bật **Enable** (để DB tự động checkout các thẻ mica hết giờ kể cả khi tắt web).
3. Vào **SQL Editor → New query** → dán toàn bộ nội dung file `supabase/full_setup.sql` → bấm **Run**.
4. Vào **Project Settings → API**, lấy 3 khóa điền vào `.env.local` (và **Vercel → Settings → Environment Variables** khi chuyển sang chạy dữ liệu thật):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(chỉ đặt ở server / Vercel, tuyệt đối không gắn tiền tố `NEXT_PUBLIC_`)*

*(Nếu muốn sửa địa chỉ / hotline in trên phiếu thu, chỉ cần cập nhật bảng `shop_settings` ngay trong Supabase Table Editor.)*

---

## 3. Thiết kế sẵn mở rộng cho nhập tay Nước / Đồ ăn / Phụ thu trong tương lai

Database **không chỉ giới hạn ở gói 2h / 4h** — đã chuẩn bị sẵn 3 điểm neo để sau này khách chốt bán thêm nước/đồ ăn/nhập tay khoản thu vào hóa đơn thì **không phải sửa bảng cũ hay di trú lại dữ liệu cũ**:

1. **Bảng chi tiết dòng hóa đơn `transaction_items`:**
   - **Hiện tại:** Mỗi khi mở phiên hoặc gia hạn, hàm RPC tự động ghi 1 dòng `item_type = 'package'` (`item_code = '2h' | '4h'`).
   - **Tương lai:** Khi thêm tính năng nhập tay đồ uống, đồ ăn hoặc phụ thu vào hóa đơn, chỉ cần ghi thêm dòng vào `transaction_items` với `item_type` là `'drink'`, `'food'`, `'fee'` hoặc `'custom'` (`item_code` có thể để `NULL` nếu nhân viên nhập tên món tự do, tự tính `line_total_vnd = quantity * unit_price_vnd`).
2. **Loại giao dịch `transactions.type = 'addon'`:**
   - Cho phép tạo hóa đơn đồ ăn / thức uống riêng lẻ (không cần gói giờ, có thể gắn vào `session_id` đang ngồi hoặc bán mang về với `session_id = NULL`) mà không phá vỡ ràng buộc của giao dịch gói giờ (`initial` / `extension`).
3. **Phiếu thu `receipts.snapshot` & Báo cáo `revenue_report()`:**
   - `snapshot` JSONB đã có sẵn mảng `"items": [...]` để phiếu thu sau này tự liệt kê từng món nước/đồ ăn mà phiếu cũ vẫn giữ nguyên bất biến.
   - Hàm `revenue_report(from_ts, to_ts)` đã trả sẵn trường `revenue_by_item_type` (`package`, `drink`, `food`, `fee`, `custom`) — sau này chỉ cần thêm 1 ô hiển thị trên UI/Excel là có ngay báo cáo doanh thu tách theo từng nhóm hàng.
