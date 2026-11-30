-- 0012: Vé tham quan xe điện (TICKETS trong public/js/catalog.js): Sân bay Long Thành · Bích Liên Bảo Tháp.
-- Mỗi vé: 1 người, 1 lượt, 1 điểm đến. Mua = 1 dòng ledger (kind 'ticket', amount âm) + 1 dòng vé, ghi trong CÙNG giao dịch,
-- chống gửi lặp bằng mã yêu cầu. Trạng thái: 'chua_dung' (mới) · 'da_dung' (khi có luồng lên xe) · 'da_huy' (chưa dùng tới).
CREATE TABLE IF NOT EXISTS tickets (
  id         TEXT PRIMARY KEY,               -- mã vé hiển thị cho người dùng (VE-XXXXXXXX)
  user_id    TEXT NOT NULL,
  dest       TEXT NOT NULL,                  -- 'sanbay' | 'baothap'
  kind       TEXT NOT NULL,                  -- 'dattruoc' (trước ngày mở bán) | 'chinhthuc'
  price      INTEGER NOT NULL,               -- số búp sen đã trả (giữ nguyên sau ngày mở bán)
  status     TEXT NOT NULL DEFAULT 'chua_dung',
  ref        TEXT NOT NULL,                  -- trùng dòng ledger 'ticket:<ref>'
  created_at INTEGER NOT NULL,
  used_at    INTEGER,
  UNIQUE (user_id, ref)
);
CREATE INDEX IF NOT EXISTS tickets_user ON tickets (user_id, created_at);
