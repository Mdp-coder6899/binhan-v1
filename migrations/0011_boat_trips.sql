-- 0011: Chuyến thuyền vòng quanh chùa đi chung (tối đa 4 khách). Xem BOAT trong public/js/catalog.js.
-- Đăng ký: giữ BOAT.hold búp sen (ledger kind 'boat'); khởi hành: tính giá theo số khách, hoàn phần chênh (kind 'boat_refund')
-- và mở phiên 'thuyenvong' cho từng khách (bắt đầu đúng giờ khởi hành). Rời trước giờ chạy: hoàn đủ, xóa dòng khách.
CREATE TABLE IF NOT EXISTS boat_trips (
  id         TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  depart_at  INTEGER NOT NULL,              -- giờ khởi hành (ms, giờ máy chủ)
  settled    INTEGER NOT NULL DEFAULT 0,    -- 1: đã tính giá / hoàn chênh / mở phiên
  riders     INTEGER,                       -- số khách lúc khởi hành
  price      INTEGER                        -- giá mỗi người lúc khởi hành
);
CREATE INDEX IF NOT EXISTS boat_trips_depart ON boat_trips (settled, depart_at);
CREATE TABLE IF NOT EXISTS boat_riders (
  trip_id   TEXT NOT NULL,
  user_id   TEXT NOT NULL,
  seat      INTEGER NOT NULL,               -- 0..3
  name      TEXT,
  ref       TEXT NOT NULL,                  -- dòng ledger giữ chỗ ('boat:<ref>')
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (trip_id, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS boat_riders_seat ON boat_riders (trip_id, seat);
CREATE INDEX IF NOT EXISTS boat_riders_user ON boat_riders (user_id, joined_at);
