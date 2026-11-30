-- 0007: lời nguyện hiện trên đầu nhân vật cho mọi người trong chùa cùng thấy.
-- Khấn nguyện ở Chính điện 3 phút · lời cầu an (dải lụa) 2 phút · thả hoa đăng 1 phút.
-- Máy chủ lọc lời lẽ và tự giới hạn thời gian (say_until), trình duyệt không kéo dài được.
ALTER TABLE presence ADD COLUMN say TEXT;
ALTER TABLE presence ADD COLUMN say_kind TEXT;
ALTER TABLE presence ADD COLUMN say_until INTEGER;
