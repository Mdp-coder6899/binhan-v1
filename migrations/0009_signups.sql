-- Đăng ký lớp ở khuôn viên mới (bảng thông báo "KHUÔN VIÊN MỚI"): mỗi dòng = một người đăng ký một lớp của một đợt.
-- Đếm theo lớp dùng khóa chính (campaign, choice, ...); xóa / gộp tài khoản dùng chỉ mục user_id.
CREATE TABLE IF NOT EXISTS signups (
  campaign TEXT NOT NULL,
  choice TEXT NOT NULL,
  user_id TEXT NOT NULL,
  contact TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (campaign, choice, user_id)
);
CREATE INDEX IF NOT EXISTS signups_user ON signups(user_id);
