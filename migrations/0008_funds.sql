-- 0008: Hòm Công Đức (trước Chính điện) và Hòm Từ Thiện / Góp Sức Xây Dựng (cạnh Võ Đường).
-- Đóng góp ghi vào sổ ledger (kind 'congduc' / 'xaydung', amount âm) → số dư búp sen giảm đúng số đã góp;
-- XP / cấp không đổi vì XP chỉ tính từ kind 'earn' / 'quest'. Hai bảng dưới chỉ là tổng hợp để đọc nhanh,
-- được cập nhật trong CÙNG giao dịch với dòng ledger (máy chủ xử lý nguyên tử, mã yêu cầu chống gửi lặp).
CREATE TABLE IF NOT EXISTS funds (
  id         TEXT PRIMARY KEY,               -- 'congduc' | 'xaydung'
  total      INTEGER NOT NULL DEFAULT 0,     -- tổng búp sen cộng đồng đã góp
  donations  INTEGER NOT NULL DEFAULT 0,     -- số lượt góp
  updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS fund_donors (
  fund       TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  total      INTEGER NOT NULL DEFAULT 0,     -- tổng một người đã góp vào quỹ (Bảng Vàng Công Đức)
  last_at    INTEGER,
  PRIMARY KEY (fund, user_id)
);
CREATE INDEX IF NOT EXISTS fund_donors_rank ON fund_donors (fund, total DESC);
INSERT OR IGNORE INTO funds(id, total, donations, updated_at) VALUES ('congduc', 0, 0, 0), ('xaydung', 0, 0, 0);
