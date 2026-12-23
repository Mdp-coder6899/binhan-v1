// Dựng public/config/xam-100.json từ ke_hoach_trien_khai_100_qu_xam.md (Phần 4) + bảng sửa câu chữ SUA bên dưới,
// đồng thời ghi bảng đối chiếu docs/XAM_100_DOI_CHIEU.md. File kế hoạch gốc không bị sửa.
// Chạy: node tools/build-xam.mjs
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SRC = join(root, 'ke_hoach_trien_khai_100_qu_xam.md');
export const DEST = join(root, 'public/config/xam-100.json');
const FIELDS = { giaDao: 'Gia đạo', congViec: 'Công việc', taiLoc: 'Tài lộc', sucKhoe: 'Sức khỏe', tinhDuyen: 'Tình duyên', xuatHanh: 'Xuất hành' };
const LABEL = { summary: 'Thánh ý', poem: 'Thơ', ...FIELDS };

// [quẻ, mục (poem.N = câu N), câu gốc, câu mới, lý do]
export const SUA = [
  [3, 'poem.4', 'Chậm rãi tìm duyên gặp đúng người.', 'Chậm rãi tìm duyên bước chẳng sai.', 'lạc vần dài / mai / người'],
  [6, 'poem.4', 'Bình dị mà nên phúc lâu dài.', 'Bình dị mà nên phúc một đời.', 'lạc vần tươi / trời / dài'],
  [21, 'poem.1', 'Giữa đồng lúa chín tảng đá yên,', 'Giữa đồng lúa chín đá nằm ngơi,', 'lạc vần yên / dời / nơi'],
  [22, 'poem.1', 'Mây lành tụ hội đỉnh non cao,', 'Mây lành tụ hội rạng ban mai,', 'lạc vần cao / dài / lai'],
  [37, 'poem.4', 'Thành công đến chậm nhưng bền lâu.', 'Thành công đến chậm, vững muôn đời.', 'lạc vần ngơi / người / lâu'],
  [39, 'poem.4', 'Giữ trọn bình an quý biết bao.', 'Giữ trọn bình an đáng quý nhiều.', 'lạc vần chiều / yêu / bao'],
  [65, 'poem.1', 'Măng non mạnh mẽ phá tầng đất,', 'Măng non phá đất vượt chông gai,', 'câu 1 kết vần trắc, lạc vần mai / dài'],
  [68, 'poem.2', 'Ánh nắng chan hòa rọi trước sau.', 'Ánh nắng chan hòa tỏa ngọt ngào.', 'lạc vần cao / sau, trùng chữ "sau" với câu 4'],
  [68, 'poem.4', 'Tài năng phát sáng đẹp mai sau.', 'Tài năng phát sáng tựa vì sao.', 'lạc vần cao / sau, trùng chữ "sau" với câu 2'],
  [81, 'poem.2', 'Chưa nhìn rõ biển chớ đi vội.', 'Biển kia chưa rõ hãy khoan rời.', 'câu 2 kết vần trắc'],
  [97, 'poem.4', 'Mọi chuyện đời thường tự ổn thôi.', 'Chuyện đời êm ả, sáng lòng son.', 'lạc vần non / tròn / thôi'],
  [5, 'sucKhoe', 'Ổn định, các triệu chứng mệt mỏi trước đó dần thuyên giảm.', 'Ổn định, tinh thần nhẹ nhõm hơn; nếu mệt kéo dài thì nên đi khám.', 'như lời hứa khỏi bệnh'],
  [19, 'sucKhoe', 'Tâm trạng vui vẻ giúp sức đề kháng tăng cao.', 'Tâm trạng vui vẻ, cơ thể nhẹ nhõm; nhớ ngủ đủ và vận động đều.', 'khẳng định về y khoa'],
  [31, 'xuatHanh', 'Rất thuận lợi, khởi hành suôn sẻ, về đích đúng giờ.', 'Rất thuận lợi, khởi hành suôn sẻ; đi sớm một chút để thêm thong thả.', 'hứa chắc đúng giờ'],
  [50, 'xuatHanh', 'Mọi chuyến đi đều thuận lợi, an toàn và đầy ắp niềm vui.', 'Thuận cho những chuyến đi sum họp; cầu chúc đường đi bình an, đầy ắp niềm vui.', 'hứa chắc an toàn'],
  [55, 'summary', 'Sự trợ giúp kịp thời hoặc một giải pháp bất ngờ sẽ xuất hiện đúng lúc bạn đang cần nhất. Mọi áp lực lập tức dịu xuống.', 'Sự trợ giúp kịp thời hoặc một giải pháp mới có thể đến đúng lúc bạn đang cần. Hãy mở lòng đón nhận để áp lực dịu dần.', 'hứa kết quả tức thì'],
  [57, 'xuatHanh', 'Đại cát — mọi chuyến bay, chuyến đi xa đều an toàn, đúng giờ và mỹ mãn.', 'Đại cát — thuận cho các chuyến bay, chuyến đi xa; chuẩn bị chu đáo để hành trình thêm trọn vẹn.', 'hứa chắc an toàn, đúng giờ bay'],
  [73, 'xuatHanh', 'Thuận lợi, bay cao bay xa đều bình an.', 'Thuận lợi; cầu chúc bay cao bay xa, đi đến nơi về đến chốn.', 'hứa chắc an toàn'],
  [84, 'taiLoc', 'Thu hoạch tốt từ các khoản đầu tư hoặc nỗ lực tích lũy lâu dài.', 'Thu hoạch tốt từ nỗ lực tích lũy bền bỉ lâu dài.', 'hứa lợi nhuận đầu tư'],
  [100, 'xuatHanh', 'Thượng lộ đại bình an — mọi hành trình, mọi chuyến bay đều thuận gió, đúng giờ và tràn ngập niềm vui.', 'Thượng lộ đại bình an — cầu chúc mọi hành trình, mọi chuyến bay thuận gió, an lành và tràn ngập niềm vui.', 'hứa chắc đúng giờ bay'],
];

/** Đọc nguyên văn 100 quẻ trong file kế hoạch. */
export function parsePlan(text) {
  const src = text.replace(/\r/g, ''), part = src.slice(src.search(/^## PHẦN 4/m));
  return part.split(/^### Quẻ số /m).slice(1).map(b => {
    const h = b.match(/^(\d{3}) — (.+)$/m);
    const g = n => { const m = b.match(new RegExp(`^- \\*\\*${n}:\\*\\* (.+)$`, 'm')); if (!m) throw new Error(`quẻ ${h?.[1]}: thiếu mục ${n}`); return m[1].trim(); };
    const rk = g('Cấp bậc').match(/^(.+?) \(`(\w+)`\)/), poem = [...b.matchAll(/^ {2}> (.+)$/gm)].map(m => m[1].trim());
    if (poem.length !== 4) throw new Error(`quẻ ${h[1]}: thơ ${poem.length} câu`);
    return { id: +h[1], rank: rk[2], rankLabel: rk[1], title: h[2].trim(), poem, summary: g('Thánh ý'), details: Object.fromEntries(Object.entries(FIELDS).map(([k, n]) => [k, g(n)])), advice: g('Lời khuyên Tu Tâm') };
  });
}

/** Áp bảng sửa; câu gốc phải khớp từng chữ, nếu không thì dừng (file kế hoạch đã đổi). */
export function applySua(cards) {
  for (const [id, f, a, b] of SUA) {
    const c = cards[id - 1], [k, n] = f.split('.'), obj = k === 'poem' ? c.poem : k in FIELDS ? c.details : c, key = n ? n - 1 : k;
    if (obj[key] !== a) throw new Error(`quẻ ${id} ${f}: câu gốc không khớp → "${obj[key]}"`);
    obj[key] = b;
  }
  return cards;
}

export const buildCards = () => applySua(parsePlan(fs.readFileSync(SRC, 'utf8')));

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const cards = buildCards(); if (cards.length !== 100) throw new Error('không đủ 100 quẻ');
  fs.writeFileSync(DEST, JSON.stringify({ dataset_name: 'Bình An Tự — 100 quẻ xăm thuần Việt', schema_version: '1.0.0', notice: 'Mang tính tham khảo & giải trí – Vạn sự tùy duyên', cards }, null, 1) + '\n');
  const name = f => { const [k, n] = f.split('.'); return LABEL[k] + (n ? ` câu ${n}` : ''); };
  const row = r => `| ${String(r[0]).padStart(3, '0')} | ${name(r[1])} | ${r[2]} | ${r[3]} | ${r[4]} |`;
  const tbl = list => ['| Quẻ | Mục | Câu gốc | Câu trong game | Lý do |', '|---|---|---|---|---|', ...list.map(row)].join('\n');
  const poems = SUA.filter(r => r[1].startsWith('poem')), rest = SUA.filter(r => !r[1].startsWith('poem'));
  fs.writeFileSync(join(root, 'docs/XAM_100_DOI_CHIEU.md'), `# Bảng đối chiếu câu chữ 100 quẻ xăm

File này do \`tools/build-xam.mjs\` sinh ra, đừng sửa tay. Muốn trả một câu về bản gốc: xóa dòng tương ứng trong bảng \`SUA\` của file đó rồi chạy lại \`node tools/build-xam.mjs\`. Mọi câu không có trong bảng giữ đúng từng chữ như file kế hoạch.

## Thơ lạc vần (${new Set(poems.map(r => r[0])).size} bài, ${poems.length} câu)

${tbl(poems)}

## Câu hứa chắc (${rest.length} câu)

${tbl(rest)}
`);
  console.log(`✓ ${cards.length} quẻ → public/config/xam-100.json · ${SUA.length} câu sửa → docs/XAM_100_DOI_CHIEU.md`);
}
