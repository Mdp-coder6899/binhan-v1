-- Bình An Tự V1 · lược đồ D1 (SQLite)
-- Sổ ghi (ledger) là nguồn sự thật duy nhất cho số dư búp sen và số lượng vật phẩm:
-- số dư = SUM(amount), số vật phẩm = SUM(qty). Mỗi dòng có ref duy nhất theo người dùng
-- để chống cộng trùng khi gửi lại yêu cầu.

CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,               -- mã đồng tu, dùng để kết bạn
  name       TEXT NOT NULL,
  unit       TEXT NOT NULL DEFAULT 'Khách',
  token_hash TEXT NOT NULL UNIQUE,           -- SHA-256 của mã phiên, không lưu mã gốc
  school     TEXT NOT NULL DEFAULT '',
  equip      TEXT NOT NULL DEFAULT '{}',
  banned     INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ledger (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT NOT NULL,
  kind       TEXT NOT NULL,                  -- earn | quest | buy | gift_out | gift_in | daily
  action     TEXT,
  amount     INTEGER NOT NULL DEFAULT 0,     -- búp sen (+ nhận, - tiêu)
  item       TEXT,
  qty        INTEGER NOT NULL DEFAULT 0,     -- số vật phẩm (+ nhận, - mất)
  peer       TEXT,                           -- người tặng / người nhận
  ref        TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, ref)
);
CREATE INDEX IF NOT EXISTS ledger_user_time ON ledger (user_id, created_at);
CREATE INDEX IF NOT EXISTS ledger_user_item ON ledger (user_id, item);
CREATE INDEX IF NOT EXISTS ledger_kind_time ON ledger (kind, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  action     TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  done       INTEGER NOT NULL DEFAULT 0,
  amount     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id, started_at);

CREATE TABLE IF NOT EXISTS friends (
  a          TEXT NOT NULL,                  -- luôn a < b
  b          TEXT NOT NULL,
  status     TEXT NOT NULL,                  -- pending | accepted
  requester  TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (a, b)
);
CREATE INDEX IF NOT EXISTS friends_b ON friends (b);

CREATE TABLE IF NOT EXISTS blocks (
  user_id    TEXT NOT NULL,
  blocked    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, blocked)
);

CREATE TABLE IF NOT EXISTS messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  channel    TEXT NOT NULL,                  -- community | dm:A:B
  sender     TEXT NOT NULL,
  text       TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  hidden     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS messages_channel ON messages (channel, id);
CREATE INDEX IF NOT EXISTS messages_sender ON messages (sender, created_at);

CREATE TABLE IF NOT EXISTS dm_reads (
  user_id TEXT NOT NULL,
  peer    TEXT NOT NULL,
  last_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, peer)
);

CREATE TABLE IF NOT EXISTS gifts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ref        TEXT NOT NULL UNIQUE,
  sender     TEXT NOT NULL,
  receiver   TEXT NOT NULL,
  item       TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  seen       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS gifts_receiver ON gifts (receiver, id);

CREATE TABLE IF NOT EXISTS reports (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter   TEXT NOT NULL,
  target     TEXT NOT NULL,
  message_id INTEGER,
  reason     TEXT NOT NULL,
  note       TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT,
  category   TEXT NOT NULL,
  text       TEXT NOT NULL,
  contact    TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rate (
  k     TEXT NOT NULL,
  win   INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (k, win)
);
