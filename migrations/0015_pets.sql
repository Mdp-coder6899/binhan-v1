-- 0015: Vườn thú — quỹ thức ăn chung theo ngày (giờ Việt Nam), xem PET_FUND trong public/js/catalog.js.
-- total = care (chùa bù sau mỗi lượt Chăm sóc có thưởng) + donated (búp sen người chơi góp tự nguyện, ledger kind 'thucan').
-- Nhận nuôi / trang phục / thức ăn dùng sổ ghi (ledger) như mọi vật phẩm khác; bé đang theo chân lưu ở users.equip (thu, thuphuc, thuTen).
CREATE TABLE IF NOT EXISTS pet_fund (
  day        TEXT PRIMARY KEY,
  total      INTEGER NOT NULL DEFAULT 0,
  care       INTEGER NOT NULL DEFAULT 0,
  donated    INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
