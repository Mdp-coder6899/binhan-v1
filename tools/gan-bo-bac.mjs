// Gắn Bờ bắc (js/bobac.js) vào public/index.html của Bình An Tự. Mỗi chỗ chèn phải khớp ĐÚNG MỘT lần, không thì dừng.
// node patch-bobac.mjs <đường dẫn index.html> [--check]
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.argv[2], check = process.argv.includes('--check');
let src = readFileSync(file, 'utf8');
const CRLF = src.includes('\r\n'); if (CRLF) src = src.replace(/\r\n/g, '\n'); // xử lý theo LF, ghi lại đúng kiểu xuống dòng cũ
if (src.includes("from './js/bobac.js'")) { console.log('Đã gắn Bờ bắc từ trước — không làm gì.'); process.exit(0); }
const NB_DEFS = `
    // ---------------------------------------------------------------------
    // BỜ BẮC — qua cầu vòm phía sau Chính điện (th = −π/2): Vườn hoa An Lạc (tây) · lối dạo ven sông · Mái ấm thú cưng (đông, sau cụm cây đa).
    // Toạ độ bám theo sông: rel = góc lệch so với hướng bắc (th = −π/2 + rel), off = khoảng cách từ tim sông (m, như riverPoint).
    // Đất trống bờ ngoài phía bắc: off ≈ 6…19 (đã dò walkable + BOUND). Cây rải ngẫu nhiên trong các vùng này được lọc SAU (RESERVE) nên chuỗi srnd không đổi.
    // Phần dựng cảnh + thú cưng ở js/bobac.js.
    const NB=(rel,off)=>riverPoint(-Math.PI/2+rel,off);
    const nbPolar=(x,z)=>({rel:Math.atan2((z-RIVER.cz)/RIVER.b,x/RIVER.a)+Math.PI/2,off:riverD(x,z)});
    const NB_GARDEN={r0:-.505,r1:-.06,o0:7.2,o1:17.8},NB_WALK={r0:-.06,r1:.47,o0:12.6,o1:18.8},NB_PETS={r0:.43,r1:.765,o0:7.4,o1:19};
    const inNB=(Z,x,z,m=0)=>{const p=nbPolar(x,z),k=m/72;return p.rel>Z.r0-k&&p.rel<Z.r1+k&&p.off>Z.o0-m&&p.off<Z.o1+m};
    // Đình ngắm hoa (lục giác, nền đá cao .3) và nhà Mái ấm (sàn gỗ .18) — heightAt trả mặt sàn.
    const NB_GAZEBO=(([x,z])=>({x,z,r:2.35}))(NB(-.47,12.2)),NB_HOUSE={r0:.553,r1:.647,o0:15.2,o1:18.1};
    const nbFloor=(x,z)=>Math.hypot(x-NB_GAZEBO.x,z-NB_GAZEBO.z)<NB_GAZEBO.r?.3:inNB(NB_HOUSE,x,z)?.18:0;`;
const R = [
  ['NB defs', /(\n    const inChannel=\(x,z\)=>x>CHANNEL\.x0&&x<CHANNEL\.x1&&z>CHANNEL\.z0&&z<CHANNEL\.z1;)/, `$1${NB_DEFS}`],
  ['heightAt', 'if(libChairAt(x,z))return LIB_CHAIR_Y;return 0}', 'if(libChairAt(x,z))return LIB_CHAIR_Y;if(z<-55&&Math.abs(x)<60)return nbFloor(x,z);return 0}'],
  ['RESERVE', 'const RESERVE=[{x:BANYAN.x,z:BANYAN.z,r:4.6},{...JINGYUAN},{x:GROVE.x,z:GROVE.z,r:6.5}];', 'const RESERVE=[{x:BANYAN.x,z:BANYAN.z,r:4.6},{...JINGYUAN},{x:GROVE.x,z:GROVE.z,r:6.5},{sector:NB_GARDEN},{sector:NB_WALK},{sector:NB_PETS}];'],
  ['inReserve', 'const inReserve=(x,z,m=0)=>RESERVE.some(R=>R.r?', 'const inReserve=(x,z,m=0)=>RESERVE.some(R=>R.sector?(z<-40&&inNB(R.sector,x,z,m)):R.r?'],
  ['import', /(\n    import \{initLibrary\} from '\.\/js\/library\.js';)/, `$1\n    import {buildNorthBank,createPets} from './js/bobac.js';`],
  ['build', /(\n    \/\/ =+\n    \/\/ GỘP HÌNH HỌC TĨNH THEO VẬT LIỆU)/, `\n    // ---------------- BỜ BẮC: Vườn hoa An Lạc + lối dạo + Mái ấm thú cưng (js/bobac.js) — dựng vào statics trước khi gộp ----------------\n    const northBank=buildNorthBank({THREE,scene,statics,M,mat,box,cyl,sph,grp,beam,strip,ellipseDisc,hipRoof,stoneLantern,canvasTex,instanced,addCircle,addRect,camCircles,riverPoint,NB,nbPolar,inNB,NB_GARDEN,NB_PETS,NB_GAZEBO,NB_HOUSE,V});$1`],
  ['pets', /(\n    const fishes=\[\];for\(let i=0;i<9;i\+\+\)[^\n]*)/, `$1\n    // 15 bạn nhỏ ở Mái ấm thú cưng + bướm vườn hoa (js/bobac.js).\n    const nbPets=createPets({THREE,scene,mat,NB,world:northBank.world,getLamp:()=>lamp,getCamera:()=>camera,getPlayer:()=>player,toast,showModal,closeModal,esc,inNB,NB_PETS});`],
  ['stations', /(\{id:'xaydung',name:'🏗 Góp Sức Xây Võ Đường',x:-5\.4,z:VD\.z\+9,r:2\.2\}\n    \];)/, `$1\n    stations.push(...northBank.stations);`],
  ['teleport', "['🪷 Đường ra Bích Liên Bảo Tháp',-74,-4,Math.PI/2]];", "['🪷 Đường ra Bích Liên Bảo Tháp',-74,-4,Math.PI/2],...northBank.teleports];"],
  ['interact', /(case'readchair':goToReadSeat\(st\.chair\);break)/, "$1;case'nbpets':nbPets.open();break;case'nbflowers':nbPets.openFlowers();break"],
  ['labels', /(readchair:'Ngồi đọc sách')/, "$1,nbpets:'Thăm các bạn nhỏ',nbflowers:'Xem vườn hoa'"],
  ['update', 'updateBirds(now);updateFlights(now);', 'updateBirds(now);updateFlights(now);nbPets.update(dt,now);'],
  ['boat sector', "'🌲 Phía bắc · rừng thông, núi và cây đa cổ thụ'", "'🌸 Phía bắc · vườn hoa An Lạc, cây đa cổ thụ, mái ấm thú cưng'"],
  ['boat text', 'ngắm sân bay Long Thành, Bích Liên Bảo Tháp, rừng thông — rồi về bến', 'ngắm sân bay Long Thành, Bích Liên Bảo Tháp, vườn hoa An Lạc và mái ấm thú cưng bờ bắc — rồi về bến'],
  ['debug', 'window.__binhAn={walkable,stations,', 'window.__binhAn={walkable,stations,northBank:{pets:()=>nbPets.debug(),world:northBank.world,NB,nbPolar},'],
];
let bad = 0;
for (const [name, find, rep] of R) {
  const n = typeof find === 'string' ? src.split(find).length - 1 : (src.match(new RegExp(find.source, 'g')) || []).length;
  if (n !== 1) { console.log(`✗ ${name}: tìm thấy ${n} chỗ (cần đúng 1)`); bad++; continue; }
  src = typeof find === 'string' ? src.replace(find, () => rep) : src.replace(find, rep);
  console.log(`✓ ${name}`);
}
if (bad) { console.log('Dừng: chưa ghi file.'); process.exit(1); }
if (check) { console.log('Kiểm tra xong (không ghi).'); process.exit(0); }
writeFileSync(file, CRLF ? src.replace(/\n/g, '\r\n') : src, 'utf8'); console.log('Đã ghi', file);
