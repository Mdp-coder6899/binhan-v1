-- Bình An Tự V2 · tài khoản Google, phiên nhiều thiết bị, đồng bộ dữ liệu cá nhân, nội dung ghi đè.
-- Chỉ TẠO BẢNG MỚI (IF NOT EXISTS): không sửa, không xóa dữ liệu người dùng hiện có.

-- Phiên đăng nhập theo thiết bị (mỗi thiết bị một mã; lưu SHA-256, không lưu mã gốc).
-- Tài khoản khách cũ vẫn dùng users.token_hash như trước.
CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT 'google',
  created_at INTEGER NOT NULL,
  last_used  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_tokens_user ON auth_tokens (user_id);

-- Liên kết danh tính bên ngoài (Google: subject = "sub" trong ID token).
CREATE TABLE IF NOT EXISTS identities (
  provider   TEXT NOT NULL,
  subject    TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  email      TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX IF NOT EXISTS identities_user ON identities (user_id);

-- Dữ liệu tu tập cá nhân đồng bộ giữa thiết bị (sổ cầu an, quẻ, bộ đếm, mẫu văn khấn...).
-- Cấp, XP, búp sen, vật phẩm KHÔNG nằm ở đây: luôn tính từ sổ ghi ledger.
CREATE TABLE IF NOT EXISTS user_data (
  user_id    TEXT PRIMARY KEY,
  data       TEXT NOT NULL,
  rev        INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

-- Ghi nhận hợp nhất tài khoản khách vào tài khoản Google (tài khoản khách giữ nguyên, chỉ khóa đăng nhập).
CREATE TABLE IF NOT EXISTS merges (
  from_id    TEXT PRIMARY KEY,
  into_id    TEXT NOT NULL,
  rows_moved INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

-- Nội dung quản trị ghi đè (ví dụ khóa 'notices' = JSON bảng thông báo) không cần triển khai lại.
CREATE TABLE IF NOT EXISTS settings (
  k          TEXT PRIMARY KEY,
  v          TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
