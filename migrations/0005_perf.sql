-- 0005: giảm số dòng D1 phải đọc (gói miễn phí giới hạn 5 triệu dòng đọc / ngày).
-- Sự cố 2026-11-09: 7,3 triệu dòng đọc / 24 giờ → D1 từ chối truy vấn → API trả 500 "Máy chủ gặp lỗi".
-- Nguyên nhân chính: truy vấn đếm theo (user_id, action, kind, created_at) bị SQLite chọn index
-- ledger_kind_time (kind, created_at) nên mỗi lần gọi quét MỌI lượt "earn" trong ngày của TẤT CẢ người chơi.

-- Đếm số lần một hoạt động trong ngày của một người (earn, session/finish, awardCommunity, xếp hạng "của tôi").
CREATE INDEX IF NOT EXISTS ledger_user_kind_action_time ON ledger (user_id, kind, action, created_at);
-- Nhiệm vụ trong ngày, chuỗi ngày tu tập, thống kê hồ sơ (user_id + kind='earn' + khoảng thời gian).
CREATE INDEX IF NOT EXISTS ledger_user_kind_time ON ledger (user_id, kind, created_at);
-- Số dư cộng dồn theo id (xem bảng wallet_cache).
CREATE INDEX IF NOT EXISTS ledger_user_id ON ledger (user_id, id);

-- Ảnh chụp số dư: wallet = ảnh chụp + SUM các dòng sổ ghi có id > upto.
-- Không đổi nguồn sự thật (vẫn là ledger); xóa dòng nào ở đây thì lần sau tự tính lại từ đầu.
CREATE TABLE IF NOT EXISTS wallet_cache (
  user_id    TEXT PRIMARY KEY,
  upto       INTEGER NOT NULL,             -- ledger.id lớn nhất đã cộng vào ảnh chụp
  balance    INTEGER NOT NULL,
  earned     INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Tin nhắn riêng: lưu người nhận để tìm theo index thay vì quét "channel LIKE 'dm:%:ID'" trên toàn bảng.
ALTER TABLE messages ADD COLUMN recipient TEXT;
-- channel = 'dm:<A>:<B>' → người nhận là bên không phải người gửi.
UPDATE messages SET recipient = CASE
    WHEN sender = substr(channel, 4, instr(substr(channel, 4), ':') - 1) THEN substr(channel, 4 + instr(substr(channel, 4), ':'))
    ELSE substr(channel, 4, instr(substr(channel, 4), ':') - 1) END
  WHERE channel LIKE 'dm:%' AND recipient IS NULL;
CREATE INDEX IF NOT EXISTS messages_recipient ON messages (recipient, id);
CREATE INDEX IF NOT EXISTS messages_sender_recipient ON messages (sender, recipient, id);
