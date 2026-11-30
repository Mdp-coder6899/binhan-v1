-- 0014: Thư Hiên Bình An — thưởng đọc sách (ACTIONS.doc trong public/js/catalog.js).
-- Mỗi tài khoản chỉ có MỘT đoạn đang đọc (library/start ghi đè): mở sách trên máy khác sẽ thay đoạn đang đo,
-- nên không thể đọc song song nhiều thiết bị để nhận thưởng nhanh hơn.
-- Thưởng ghi vào ledger với ref 'doc:<sách>:<đoạn>' — UNIQUE(user_id, ref) bảo đảm mỗi đoạn chỉ thưởng một lần / tài khoản.
CREATE TABLE IF NOT EXISTS reading_open (
  user_id    TEXT PRIMARY KEY,
  book_id    TEXT NOT NULL,
  seg_id     TEXT NOT NULL,
  started_at INTEGER NOT NULL
);
