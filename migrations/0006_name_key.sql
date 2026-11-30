-- 0006: pháp danh không trùng nhau (không phân biệt hoa / thường, kể cả chữ có dấu: "Thích ăn cơm" = "THÍCH ĂN CƠM").
-- name_key = tên chuẩn hóa (NFC, chữ thường, gộp khoảng trắng) do máy chủ tính bằng JavaScript,
-- vì lower() của SQLite chỉ đổi chữ ASCII (không đổi được Ă, Đ, Ơ...).
-- Không đặt UNIQUE vì dữ liệu cũ đã có tên trùng: tài khoản cũ giữ nguyên, chỉ chặn tạo / đổi sang tên đã có người dùng.
ALTER TABLE users ADD COLUMN name_key TEXT;
CREATE INDEX IF NOT EXISTS users_name_key ON users (name_key);
