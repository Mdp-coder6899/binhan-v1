-- 0013: Thuyền vòng quanh chùa — khách chọn loại chuyến (BOAT.modes trong public/js/catalog.js: nhom4 · nhom2 · mot).
-- mode    : loại chuyến (NULL = chuyến cũ tính giá theo số khách, giữ BOAT.hold)
-- waiting : 1 = đang chờ đủ khách (depart_at lúc này là hạn chờ — quá hạn thì hủy, hoàn đủ); 0 = đã có giờ chạy
-- called_at: lần gần nhất có khách đăng lời mời lên kênh Cộng đồng
-- boat_riders.paid: số búp sen đã giữ của từng khách (NULL = chuyến cũ, BOAT.hold)
ALTER TABLE boat_trips ADD COLUMN mode TEXT;
ALTER TABLE boat_trips ADD COLUMN waiting INTEGER NOT NULL DEFAULT 0;
ALTER TABLE boat_trips ADD COLUMN called_at INTEGER;
ALTER TABLE boat_riders ADD COLUMN paid INTEGER;
CREATE INDEX IF NOT EXISTS boat_trips_mode ON boat_trips (mode, settled, depart_at);
