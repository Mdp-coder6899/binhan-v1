-- Vị trí người chơi đang ở trong chùa (cập nhật vài giây một lần, quá 20 giây coi như đã rời đi).
CREATE TABLE IF NOT EXISTS presence (
  user_id    TEXT PRIMARY KEY,
  x          REAL NOT NULL,
  z          REAL NOT NULL,
  yaw        REAL NOT NULL DEFAULT 0,
  zone       TEXT NOT NULL DEFAULT 'yard',
  pose       TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS presence_time ON presence (updated_at);
