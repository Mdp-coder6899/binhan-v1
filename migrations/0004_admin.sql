-- Bình An Tự · trang quản trị: nhật ký thao tác và trạng thái xử lý báo cáo / góp ý.
-- Chỉ TẠO BẢNG MỚI, không sửa dữ liệu người dùng.

-- Nhật ký mọi thao tác quản trị (ai, làm gì, với mã nào, lúc nào).
CREATE TABLE IF NOT EXISTS admin_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  admin      TEXT NOT NULL,          -- email quản trị viên
  action     TEXT NOT NULL,          -- login | ban | unban | rename | delete | report | feedback | notices ...
  target     TEXT,                   -- mã đồng tu / mã báo cáo / khóa nội dung
  detail     TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_log_time ON admin_log (created_at);

-- Đánh dấu báo cáo / góp ý đã xử lý.
CREATE TABLE IF NOT EXISTS handled (
  kind       TEXT NOT NULL,          -- report | feedback
  ref_id     INTEGER NOT NULL,
  action     TEXT NOT NULL,
  admin      TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (kind, ref_id)
);
