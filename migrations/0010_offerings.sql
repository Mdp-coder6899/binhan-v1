-- 0010: 10 vị trí dâng lễ dùng chung trên hai kệ trong Chính điện (OFFERING trong public/js/catalog.js).
-- Mỗi vị trí một dòng (slot 0..9). Vị trí trống khi chưa có dòng hoặc expires_at đã qua; đặt lễ mới ghi đè dòng hết hạn.
-- Món lễ phẩm bị trừ bằng một dòng ledger (kind 'offer', qty -1) trong CÙNG giao dịch với việc giữ chỗ.
CREATE TABLE IF NOT EXISTS offerings (
  slot       INTEGER PRIMARY KEY,            -- 0..9 (0–4 kệ trái, 5–9 kệ phải)
  user_id    TEXT NOT NULL,
  name       TEXT,                           -- pháp danh lúc dâng (hiển thị cho người khác)
  item       TEXT NOT NULL,                  -- mã vật phẩm (le_sen, le_qua, ...)
  kind       TEXT NOT NULL,                  -- loại hiển thị: sen | qua | tra | den
  ref        TEXT NOT NULL,                  -- mã yêu cầu (trùng với dòng ledger 'offer:<ref>')
  placed_at  INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS offerings_user ON offerings (user_id, expires_at);
