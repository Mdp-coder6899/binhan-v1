// =====================================================================
// GIỚI THIỆU PHẬT HỌC & PHÁP MÔN / THIỀN PHÁI
// Nội dung lấy từ PHAT_HOC_CO_BAN_MODULE.md và PHAP_MON_THIEN_PHAI_DATA.md,
// không tự thêm giáo lý. Ví dụ ghi "Gợi ý áp dụng" là minh họa đời thường cho
// khung trình bày trong tài liệu, không phải giáo lý mới.
// =====================================================================
import { SCHOOLS } from './catalog.js';

export const GLOSSARY = {
  'Tứ Diệu Đế': 'Bốn chân lý: Khổ, Tập, Diệt, Đạo — nhận diện vấn đề, tìm nguyên nhân, thấy khả năng thay đổi và thực hành từng bước.',
  'Bát Chánh Đạo': 'Tám yếu tố: chánh kiến, chánh tư duy, chánh ngữ, chánh nghiệp, chánh mạng, chánh tinh tấn, chánh niệm, chánh định. Các mặt hỗ trợ lẫn nhau, không phải tám bậc cứng nhắc.',
  'Giới': 'Lời nói, hành động và lối sống có trách nhiệm.',
  'Định': 'Rèn sự chú tâm và tỉnh thức.',
  'Tuệ': 'Hiểu và hướng tâm đúng.',
  'Giới–Định–Tuệ': 'Ba phương diện tu học: Giới (lời nói/hành động/lối sống có trách nhiệm), Định (rèn chú tâm và tỉnh thức), Tuệ (hiểu và hướng tâm đúng).',
  'nghiệp': 'Hành động có chủ ý cùng những điều kiện liên quan góp phần tạo kết quả. Không đồng nhất với số phận, lời tiên đoán hay sự trừng phạt.',
  'duyên khởi': 'Sự nương tựa lẫn nhau giữa các điều kiện.',
  'năm uẩn': 'Sắc (thân/vật chất), thọ (cảm giác dễ chịu/khó chịu/trung tính), tưởng (nhận diện), hành (ý hướng và phản ứng), thức (sự nhận biết).',
  'Tam Pháp Ấn': 'Ba dấu ấn thường được nêu trong sách: vô thường, khổ/bất toại nguyện và vô ngã.',
  'vô ngã': 'Một trong ba dấu ấn thường được nêu. Không nên hiểu thành “không có giá trị bản thân”.',
  'vô thường': 'Một trong ba dấu ấn thường được nêu trong sách (Tam Pháp Ấn).',
  'Tứ Niệm Xứ': 'Được giới thiệu ở mức làm quen trong Tập II của bộ Phật học cơ bản.',
  'Thất Giác Chi': 'Được giới thiệu ở mức làm quen trong Tập II của bộ Phật học cơ bản.',
  'chánh niệm': 'Một trong tám yếu tố của Bát Chánh Đạo; trong bài này là sự tỉnh thức trong sinh hoạt hằng ngày.'
};

const T = (term, label = term) => `<button type="button" class="term" data-term="${term}">${label}</button>`;
export const LESSONS = [
  { id: 'l1', icon: '🪷', title: 'Phật giáo là con đường học hiểu và thực hành', minutes: 3, screens: [
    ['Nói ngắn gọn', '<p class="big">Học Phật gồm <b>tìm hiểu, suy xét và áp dụng vào đời sống</b>; không chỉ là ghi nhớ khái niệm hay nghi lễ.</p>'],
    ['Hiểu sâu hơn', '<p>Bài mở đầu giới thiệu Đức Phật Thích Ca Mâu Ni, bối cảnh cuộc đời Ngài và thông điệp hướng đến <b>tỉnh thức</b>: hiểu nguyên nhân của khổ đau và tu tập để chuyển hóa.</p>'],
    ['Ví dụ đời thường', '<p>Khi gặp một tình huống căng thẳng: <b>dừng lại</b> nhận biết cảm xúc, <b>tìm điều kiện</b> làm nó tăng lên, rồi <b>chọn một phản ứng</b> có hiểu biết và ít gây tổn thương hơn.</p>'],
    ['Một câu suy ngẫm', '<p class="big">Hôm nay, có lúc nào mình có thể dừng lại một nhịp thở trước khi phản ứng?</p>'],
    ['Đọc thêm', '<p>Tập I của bộ <i>Phật học cơ bản</i>: phần nhận thức nhập môn, đạo Phật và cuộc đời Đức Phật.</p>']] },
  { id: 'l2', icon: '☸️', title: `Bốn Chân Lý (Tứ Diệu Đế)`, minutes: 4, screens: [
    ['Nói ngắn gọn', `<p class="big">${T('Tứ Diệu Đế')} là một cách <b>nhận diện vấn đề, tìm nguyên nhân, thấy khả năng thay đổi và thực hành từng bước</b>.</p>`],
    ['Hiểu sâu hơn', '<ol class="steps"><li><b>Khổ:</b> đời sống có bất toại nguyện, biến đổi và những điều khó tránh.</li><li><b>Tập:</b> khổ có nguyên nhân và điều kiện, trong đó có tham ái và chấp thủ.</li><li><b>Diệt:</b> khổ có thể được chuyển hóa, không phải trạng thái bất biến.</li><li><b>Đạo:</b> có con đường rèn luyện dẫn đến chuyển hóa.</li></ol><p class="note">Đây không phải cái nhìn bi quan: cả bốn ý cùng hướng tới khả năng thay đổi.</p>'],
    ['Gợi ý áp dụng', '<p>Thử đặt một nỗi lo nhỏ trong ngày vào bốn bước: <b>nó là gì</b> → <b>điều gì làm nó lớn lên</b> → <b>nó có thể dịu đi không</b> → <b>một việc nhỏ mình làm được ngay</b>.</p>'],
    ['Một câu suy ngẫm', '<p class="big">Một điều không như ý gần đây, mình đã nhìn thấy những điều kiện nào góp phần tạo ra nó?</p>'],
    ['Đọc thêm', '<p>Tập I: Tứ Diệu Đế, Bát Chánh Đạo, nhân quả/nghiệp, luân hồi và Giới–Định–Tuệ.</p>']] },
  { id: 'l3', icon: '🛞', title: 'Bát Chánh Đạo và ba phương diện tu học', minutes: 4, screens: [
    ['Nói ngắn gọn', `<p class="big">${T('Bát Chánh Đạo')} gồm tám yếu tố, có thể gom thành ba nhóm dễ nhớ: ${T('Tuệ')}, ${T('Giới')}, ${T('Định')}.</p>`],
    ['Hiểu sâu hơn', `<div class="trio"><div><b>Tuệ</b><span>chánh kiến · chánh tư duy</span><i>hiểu và hướng tâm đúng</i></div><div><b>Giới</b><span>chánh ngữ · chánh nghiệp · chánh mạng</span><i>lời nói, hành động, lối sống có trách nhiệm</i></div><div><b>Định</b><span>chánh tinh tấn · ${T('chánh niệm')} · chánh định</span><i>rèn sự chú tâm và tỉnh thức</i></div></div><p class="note">Đây là các mặt hỗ trợ lẫn nhau, không phải tám bậc cứng nhắc.</p>`],
    ['Gợi ý áp dụng', '<p>Chọn một yếu tố cho hôm nay, ví dụ <b>chánh ngữ</b>: trước khi nói, tự hỏi lời này có đúng, có cần và có ôn hòa không.</p>'],
    ['Một câu suy ngẫm', '<p class="big">Trong ba nhóm Giới, Định, Tuệ, nhóm nào mình muốn chăm sóc nhiều hơn tuần này?</p>'],
    ['Đọc thêm', '<p>Tập I: Bát Chánh Đạo và Giới–Định–Tuệ.</p>']] },
  { id: 'l4', icon: '🌱', title: 'Nhân quả, nghiệp và duyên khởi', minutes: 4, screens: [
    ['Nói ngắn gọn', `<p class="big">Hành động có chủ ý cùng những điều kiện liên quan góp phần tạo kết quả (${T('nghiệp')}); ${T('duyên khởi')} nhấn mạnh sự nương tựa lẫn nhau giữa các điều kiện.</p>`],
    ['Hiểu sâu hơn', '<p>Không nên đồng nhất nghiệp với <b>số phận, lời tiên đoán hay sự trừng phạt</b>, và không dùng giáo lý để đổ lỗi cho người đang gặp khó khăn.</p>'],
    ['Ví dụ đời thường', '<p>Một cuộc trò chuyện có thể đổi khác khi <b>người nói, người nghe, thời điểm, sức khỏe và cách diễn đạt</b> thay đổi. Nhận diện điều kiện giúp chọn một bước lành mạnh hơn.</p>'],
    ['Một câu suy ngẫm', '<p class="big">Điều kiện nhỏ nào hôm nay mình có thể thay đổi để một việc diễn ra nhẹ nhàng hơn?</p>'],
    ['Đọc thêm', '<p>Tập I (nhân quả/nghiệp) và Tập II (duyên khởi). Tập IV có phần chuyên sâu hơn về duyên khởi.</p>']] },
  { id: 'l5', icon: '🌊', title: 'Thân và tâm: năm uẩn, vô thường và vô ngã', minutes: 5, screens: [
    ['Nói ngắn gọn', `<p class="big">${T('năm uẩn')} là cách nói về thân và tâm bằng năm phần; sách cũng giới thiệu ba dấu ấn: ${T('vô thường')}, khổ/bất toại nguyện và ${T('vô ngã')}.</p>`],
    ['Hiểu sâu hơn', '<ul class="steps"><li><b>Sắc:</b> thân, vật chất.</li><li><b>Thọ:</b> cảm giác dễ chịu, khó chịu hoặc trung tính.</li><li><b>Tưởng:</b> sự nhận diện.</li><li><b>Hành:</b> ý hướng và phản ứng.</li><li><b>Thức:</b> sự nhận biết.</li></ul>'],
    ['Gợi ý áp dụng', '<p>Khi nghe một lời phê bình, thử nhận ra từng phần: <b>cảm giác</b> khó chịu (thọ), <b>nhận ra</b> câu nói (tưởng), <b>ý muốn đáp trả</b> (hành). Thấy rõ từng phần giúp mình bớt bị cuốn đi.</p>'],
    ['Một câu suy ngẫm', '<p class="big">Hiểu vô ngã không có nghĩa là “mình không có giá trị”. Mình có thể nhìn bản thân nhẹ nhàng hơn ở điểm nào?</p>'],
    ['Đọc thêm', `<p>Tập II: duyên khởi, năm uẩn, ${T('Tam Pháp Ấn')}, Tứ Niệm Xứ, Thất Giác Chi.</p>`]] },
  { id: 'l6', icon: '🧘', title: 'Thực tập căn bản và hướng tìm hiểu tiếp', minutes: 4, screens: [
    ['Nói ngắn gọn', `<p class="big">Làm quen ${T('Giới–Định–Tuệ')}, ${T('chánh niệm')} trong sinh hoạt, ${T('Tứ Niệm Xứ')} và ${T('Thất Giác Chi')} ở mức nhập môn.</p>`],
    ['Thực tập một phút', '<div class="breath"><i></i></div><p>Gợi ý: dành <b>một phút nhận biết hơi thở và thân tâm</b>. Nếu thấy không thoải mái, hãy dừng lại.</p><p class="note">Đây là gợi ý tự nguyện; không thay thế chăm sóc y tế hay tâm lý chuyên môn.</p>'],
    ['Gợi ý áp dụng', '<p>Chọn một việc quen thuộc (rửa tay, đi bộ ra sân đỗ, chờ thang máy) và <b>biết mình đang làm việc đó</b> trong vài nhịp thở.</p>'],
    ['Một câu suy ngẫm', '<p class="big">Việc thường ngày nào có thể trở thành “chuông nhắc” để mình trở về hơi thở?</p>'],
    ['Đọc thêm', '<p>Lịch sử Phật giáo Ấn Độ, Trung Hoa và Việt Nam; Tam Tạng; các trường phái và tư tưởng như Tịnh Độ, Thiền, Duy thức, Trung quán, Pháp Hoa, Hoa Nghiêm.</p><p class="note">Phần này tách khỏi lộ trình nhập môn; người mới không cần chọn một tông phái.</p>']] }
];

export const READ_MORE = `<div class="card"><b>Bộ Phật học cơ bản (4 tập)</b><ul>
<li><b>Tập I:</b> nhận thức nhập môn, đạo Phật, cuộc đời Đức Phật; Tứ Diệu Đế, Bát Chánh Đạo, nhân quả/nghiệp, luân hồi và Giới–Định–Tuệ.</li>
<li><b>Tập II:</b> duyên khởi, năm uẩn, các yếu tố cấu thành kinh nghiệm, Tam Pháp Ấn, Tứ Niệm Xứ, Thất Giác Chi; lịch sử Phật giáo Ấn Độ và Trung Hoa.</li>
<li><b>Tập III:</b> lịch sử Phật giáo Việt Nam và các hướng tư tưởng/truyền thống như Thiền, Tịnh Độ, Mật tông, Pháp Hoa, Hoa Nghiêm.</li>
<li><b>Tập IV:</b> Tam Tạng kinh điển và các chủ đề chuyên sâu như duyên khởi, triết lý, Duy thức, Nhân Minh và văn học Phật giáo Việt Nam.</li></ul>
<p class="note">Giáo trình Phật học hàm thụ do Ban Hoằng pháp Trung ương GHPGVN biên soạn từ bài giảng của nhiều tác giả: một tài liệu học tập nền tảng, không phải toàn bộ mọi truyền thống Phật giáo.</p></div>`;

export const SCHOOL_PROFILES = {
  tinhdo: { icon: '📿', title: 'Tịnh Độ', sub: 'Pháp môn trì danh niệm Phật', type: 'Niệm Phật · lần chuỗi', time: 'Thập niệm buổi sáng hoặc một vòng 108 hạt',
    summary: 'Nương nơi Tín–Nguyện–Hạnh, trì danh hiệu Phật A Di Đà, nuôi dưỡng tâm chuyên nhất và hồi hướng điều lành.',
    history: 'Pháp môn Tịnh Độ phát triển ở Trung Hoa, gắn với truyền thống tôn Đại sư Huệ Viễn làm sơ tổ và các kinh A Di Đà, Vô Lượng Thọ, Quán Vô Lượng Thọ. Đại sư Ấn Quang thường khuyên người tu “lão thật niệm Phật”. Ở Việt Nam, niệm Phật phổ biến trong đời sống Phật tử tại gia và thường cùng hiện diện với các thời khóa tụng kinh.',
    essence: 'Tín–Nguyện–Hạnh; trì danh rõ ràng, lắng nghe câu niệm và nhớ danh hiệu; hướng tâm chuyên nhất; hồi hướng cho người thân và tất cả chúng sinh.',
    practice: 'Có thể đứng, ngồi hoặc đi kinh hành. Lần chuỗi 108 hạt, mỗi hạt một câu “Nam mô A Di Đà Phật” hoặc “A Di Đà Phật”; đến hạt mẫu thì quay chuỗi lại. Người bận rộn có thể thực hành thập niệm buổi sáng. Kết thúc thời khóa bằng hồi hướng.',
    verse: '“Nam mô A Di Đà Phật.”<br>Kệ hồi hướng: “Nguyện đem công đức này / Hướng về khắp tất cả / Đệ tử và chúng sinh / Đều trọn thành Phật đạo.”',
    inApp: 'Điểm tu tập theo pháp môn này nhận hệ số 1,3 cho thao tác lần hạt (nút 📿 Niệm Phật); ghi nhận riêng khi hoàn tất một vòng 108 hạt. Thưởng là điểm trong ứng dụng, không phải công đức tôn giáo. Hãy niệm chậm, không bấm chạy lấy điểm.' },
  lamte: { icon: '🙇', title: 'Lâm Tế', sub: 'Thiền phái trực chỉ, làm chủ tâm', type: 'Lễ lạy · sám hối · ngồi yên', time: '3–5 lạy chậm, rồi ngồi yên 5–10 phút',
    summary: '“Tùy xứ tác chủ”: tập làm chủ tâm ngay trong hoàn cảnh đang sống; lễ bái và sám hối giúp nuôi dưỡng sự khiêm cung, tỉnh thức.',
    history: 'Thiền sư Lâm Tế Nghĩa Huyền khai sáng dòng thiền tại Trung Hoa thời Đường. Thiền phái truyền vào Việt Nam khoảng thế kỷ XVII qua các thiền sư Chuyết Công và Nguyên Thiều; dòng Liễu Quán phát triển sâu sắc tại Việt Nam. Câu dạy tiêu biểu: “Tùy xứ tác chủ, lập xứ giai chân.”',
    essence: 'Làm chủ tâm ở mọi nơi; trực tiếp nhận biết tâm hiện tiền; tinh tấn lễ bái/sám hối; công án và thoại đầu là pháp tu cần thầy hướng dẫn.',
    practice: 'Người mới bắt đầu với 3–5 lạy chậm rãi, kết hợp hơi thở và một câu niệm; có thể ngồi yên 5–10 phút sau đó. Lạy theo sức khỏe; người không thuận tiện có thể chắp tay cúi đầu.',
    verse: 'Kệ sám hối “Xưa kia con lỡ tạo bao nghiệp ác… Hết thảy con nay xin sám hối.”<br>Câu niệm: “Nam mô Đại Bi Hội Thượng Phật Bồ Tát.”',
    inApp: 'Điểm tu tập cho lễ lạy có hệ số 1,3, có giới hạn nhịp để tránh bấm liên tục. Động tác lạy trong cảnh chậm, tôn nghiêm. Phần thưởng chỉ là điểm trong ứng dụng.' },
  taodong: { icon: '🪨', title: 'Tào Động', sub: 'Mặc chiếu, ngồi lặng mà sáng', type: 'Thiền ngồi', time: 'Bắt đầu 10–20 phút',
    summary: 'Thực tập ngồi yên, tỉnh sáng; ý nghĩ đến thì nhận biết, không chạy theo cũng không đè nén.',
    history: 'Dòng thiền bắt nguồn từ Động Sơn Lương Giới và Tào Sơn Bản Tịch tại Trung Hoa. “Mặc chiếu” nhấn mạnh sự lặng lẽ và sáng tỏ. Ở Việt Nam, thiền Tào Động được truyền bá ở Đàng Ngoài qua Thiền sư Thủy Nguyệt và ở Đàng Trong có ảnh hưởng từ Thiền sư Thạch Liêm.',
    essence: 'Tu tập ngay trong tư thế ngồi; không nắm bắt, không xua đuổi ý nghĩ; đem sự tỉnh thức vào sinh hoạt thường ngày.',
    practice: 'Ngồi trên bồ đoàn hoặc ghế, lưng thẳng tự nhiên, vai thả lỏng, tay đặt nhẹ trước bụng, mắt mở hé nhìn xuống. Bắt đầu 10–20 phút; nếu nhận ra tâm đang nghĩ lan man, nhẹ nhàng trở về tư thế và sự tỉnh biết.',
    verse: '“Mặc mặc vong ngôn, chiêu chiêu hiện tiền” — lặng lẽ quên lời, sáng tỏ hiện tiền.<br>“Chỉ quản đả tọa” — chỉ ngồi, biết mình đang ngồi.',
    inApp: 'Điểm tu tập khi hoàn tất thời ngồi có hệ số 1,5 theo phút; hoạt động thiền (thuyền thiền) có hệ số 1,1. Mỗi phiên ghi nhận tối đa 60 phút; không thưởng cho việc để điện thoại chạy vô hạn.' },
  truclam: { icon: '🎋', title: 'Trúc Lâm', sub: 'Thiền Việt, cư trần lạc đạo', type: 'Thiền giữa đời thường', time: 'Bắt đầu 10–15 phút',
    summary: 'Tu giữa đời thường, giữ tâm sáng và sống có trách nhiệm với gia đình, cộng đồng.',
    history: 'Thiền phái Trúc Lâm Yên Tử gắn với Phật hoàng Trần Nhân Tông, người xuất gia tại Yên Tử năm 1299; Pháp Loa và Huyền Quang được tôn là Trúc Lâm Tam Tổ. Hòa thượng Thích Thanh Từ phục hưng dòng thiền trong thời hiện đại. Quần thể Yên Tử–Vĩnh Nghiêm–Côn Sơn, Kiếp Bạc được ghi danh Di sản Thế giới năm 2025 (<a href="https://whc.unesco.org/en/list/1732/" target="_blank" rel="noopener">nguồn UNESCO</a>).',
    essence: '“Cư trần lạc đạo” — sống giữa đời mà vẫn tu; “Phật tại tâm”; “biết vọng không theo”; thực tập đi cùng lòng hiếu kính và trách nhiệm xã hội.',
    practice: 'Ngồi trên bồ đoàn hoặc ghế, giữ lưng thẳng tự nhiên, thở nhẹ và tự nhiên. Người mới có thể đếm hơi thở 1–10; khi nhận ra vọng tưởng, biết rồi trở về hơi thở. Bắt đầu 10–15 phút; xoa bóp tay/chân trước khi đứng dậy.',
    verse: '“Cư trần lạc đạo thả tùy duyên / Cơ tắc xan hề khốn tắc miên / Trong nhà có báu thôi tìm kiếm / Đối cảnh vô tâm chớ hỏi thiền.”<br>Danh hiệu: “Nam mô Bổn Sư Thích Ca Mâu Ni Phật. Nam mô Trúc Lâm Tam Tổ.”',
    inApp: 'Điểm tu tập cho thiền định có hệ số 1,3; ghi nhận tối đa 60 phút mỗi phiên. Hãy thực hành vừa sức, đừng biến thời lượng thành cuộc đua.' }
};

// ---------------------------------------------------------------------
// Giao diện
// ---------------------------------------------------------------------
export function initLearn(ctx) {
  const { $, $$, showModal, toast, data, save } = ctx;
  if (!data.learn || typeof data.learn !== 'object') data.learn = {};

  function bindTerms(root) {
    root.querySelectorAll('.term').forEach(b => b.onclick = () => {
      const box = root.querySelector('.term-box'); const txt = GLOSSARY[b.dataset.term];
      if (!box || !txt) return; box.innerHTML = `<b>${b.dataset.term}</b> · ${txt}`; box.classList.add('on');
    });
  }
  function openLearn() {
    const done = LESSONS.filter(l => data.learn[l.id]?.done).length;
    const cards = LESSONS.map((l, i) => { const p = data.learn[l.id] || {}; const st = p.done ? '<span class="pill ok">Đã đọc</span>' : p.step ? `<span class="pill">Đang đọc ${p.step + 1}/5</span>` : '<span class="pill dim">Chưa đọc</span>';
      return `<button class="lesson-card" data-lesson="${i}"><span class="lesson-icon">${l.icon}</span><span class="lesson-body"><b>Bài ${i + 1}. ${l.title.replace(/<[^>]+>/g, '')}</b><small>${l.minutes} phút · 5 màn ngắn</small></span>${st}</button>`; }).join('');
    showModal('📘 Giới thiệu Phật học', `<p>Sáu bài ngắn cho người mới, mỗi màn một ý chính. Tiến độ lưu trên thiết bị này.</p>
      <div class="meter"><i style="width:${done / LESSONS.length * 100}%"></i></div><p class="note" style="margin-top:-4px">Đã đọc ${done}/${LESSONS.length} bài</p>
      <div class="lesson-list">${cards}<button class="lesson-card" id="readMore"><span class="lesson-icon">📚</span><span class="lesson-body"><b>Đọc thêm: bộ sách nguồn</b><small>Tóm tắt 4 tập · lịch sử · các truyền thống</small></span></button></div>
      <p class="note">Công cụ tự tìm hiểu, không thay thế sinh hoạt tại chùa hay sự hướng dẫn của chư Tăng Ni. Nội dung tóm lược từ bộ <i>Phật học cơ bản</i>; khi phát hành chính thức nên có người am hiểu Phật học rà soát.</p>`);
    $$('[data-lesson]').forEach(b => b.onclick = () => openLesson(Number(b.dataset.lesson)));
    $('#readMore').onclick = () => { showModal('📚 Đọc thêm', READ_MORE + '<button class="small-btn" id="backLearn">← Về danh sách bài</button>'); $('#backLearn').onclick = openLearn; };
  }
  function openLesson(i, step) {
    const l = LESSONS[i]; const prog = data.learn[l.id] || (data.learn[l.id] = { step: 0 });
    let s = step ?? (prog.done ? 0 : prog.step || 0); const opened = performance.now();
    let session = ctx.Online.begin('hoc');
    const render = () => {
      const [head, body] = l.screens[s]; prog.step = Math.max(prog.step || 0, s); save();
      const last = s === l.screens.length - 1;
      showModal(`${l.icon} Bài ${i + 1}`, `<p class="lesson-title">${l.title}</p><div class="dots">${l.screens.map((_, k) => `<i class="${k === s ? 'on' : k < s ? 'past' : ''}"></i>`).join('')}</div>
        <div class="lesson-screen"><h3>${head}</h3>${body}<div class="term-box"></div></div>
        <div class="row nav-row"><button class="small-btn" id="lPrev" ${s ? '' : 'disabled'}>← Trước</button>${last ? '<button class="small-btn primary" id="lDone">✓ Hoàn thành bài</button>' : '<button class="small-btn primary" id="lNext">Tiếp →</button>'}</div>
        <button class="small-btn ghost" id="lList">Danh sách bài</button>`);
      bindTerms($('#modal'));
      $('#lPrev').onclick = () => { if (s) { s--; render(); } };
      if ($('#lNext')) $('#lNext').onclick = () => { s++; render(); };
      $('#lList').onclick = openLearn;
      if ($('#lDone')) {
        const btn = $('#lDone');
        const tick = () => { if (!btn.isConnected) return; const left = Math.ceil(20 - (performance.now() - opened) / 1000); if (left > 0) { btn.disabled = true; btn.textContent = `Đọc chậm rãi nhé · ${left} giây`; setTimeout(tick, 500); } else { btn.disabled = false; btn.textContent = '✓ Hoàn thành bài'; } };
        if (!prog.done) tick();
        btn.onclick = async () => {
          const first = !prog.done; prog.done = true; prog.step = 0; save();
          if (first) { const r = await ctx.Online.finish(await session, 'hoc'); ctx.reward('hoc', r, 'Đã học xong một bài Phật học'); session = null; }
          else toast('Đã ôn lại bài');
          openLearn();
        };
      }
    };
    render();
  }

  function openSchools(focus) {
    const cur = data.school || '';
    const cards = Object.entries(SCHOOL_PROFILES).map(([id, p]) => `<div class="school-card ${cur === id ? 'chosen' : ''}"><div class="school-head"><span class="lesson-icon">${p.icon}</span><div><b>${p.title}</b><small>${p.sub}</small></div>${cur === id ? '<span class="pill ok">Đang theo</span>' : ''}</div>
      <p>${p.summary}</p><div class="meta"><span>⏱ ${p.time}</span><span>🏷 ${p.type}</span></div><button class="small-btn" data-school="${id}">Xem hồ sơ</button></div>`).join('');
    showModal('🪷 Pháp môn / Thiền phái', `<p>Xem trước cả bốn hồ sơ rồi chọn hướng thực tập phù hợp. Đổi lựa chọn bất cứ lúc nào, không bị trừ điểm.</p>${cards}
      <p class="note">Hệ số trong app chỉ áp dụng cho <b>điểm tu tập trong ứng dụng</b> (búp sen), không phải công đức thật. Các mô tả là thông tin giới thiệu; ứng dụng không phải thẩm quyền xác định tông phái.</p>`);
    $$('[data-school]').forEach(b => b.onclick = () => openSchool(b.dataset.school));
    if (focus) openSchool(focus);
  }
  function openSchool(id) {
    const p = SCHOOL_PROFILES[id], chosen = data.school === id;
    const sec = (t, html, open = false) => `<details ${open ? 'open' : ''}><summary>${t}</summary><div>${html}</div></details>`;
    showModal(`${p.icon} ${p.title}`, `<p class="lesson-title">${p.sub}</p><p>${p.summary}</p><div class="meta"><span>⏱ ${p.time}</span><span>🏷 ${p.type}</span></div>
      <div class="acc">${sec('Lịch sử', `<p>${p.history}</p>`)}${sec('Tinh yếu', `<p>${p.essence}</p>`)}${sec('Thực tập', `<p>${p.practice}</p>`)}${sec('Kệ / câu niệm', `<p class="verse">${p.verse}</p>`)}${sec('Trong app', `<p>${p.inApp}</p><p class="note">${SCHOOLS[id].note}.</p>`)}</div>
      <div class="row"><button class="small-btn" id="schoolBack">← Bốn hồ sơ</button><button class="small-btn primary" id="schoolPick">${chosen ? 'Bỏ chọn' : 'Chọn pháp môn này'}</button></div>`);
    $('#schoolBack').onclick = () => openSchools();
    $('#schoolPick').onclick = async () => {
      data.school = chosen ? '' : id; save();
      try { await ctx.Online.setSchool(data.school); } catch (e) { toast(e.message); }
      toast(chosen ? 'Đã bỏ chọn pháp môn' : `Đã chọn ${p.title} · hệ số áp dụng cho điểm trong app`); ctx.refresh(); openSchools();
    };
  }
  return { openLearn, openSchools };
}
