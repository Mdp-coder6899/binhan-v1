// Bình An Tự • Nhân vật 3D
// Hình học tham số, dùng chung bộ đệm theo trang phục và vai trò.
// Dựng trong hệ mặt hướng +Z. Đổi sang -Z của trò chơi khi đóng gói hình học.
import * as THREE from 'three';
import { ITEMS, DEFAULT_EQUIP } from './catalog.js';
import { CASUAL_HATS, BUN_COVER } from './wardrobe.js';

const {abs,cos,sin,sqrt,pow,min,max,exp,PI}=Math, tau=2*PI;
const vec=(...p)=>new THREE.Vector3(...p), clamp=x=>max(0,min(x,1)), lerp=(a,b,t)=>a+(b-a)*t;
const side=[-1,1], gauss=x=>exp(-x*x), curve=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),clamp(t));
const shade=(c,s)=>new THREE.Color(c).multiplyScalar(s);
const golden='#edb451', light='#ffe7a1', pearl='#fff1d4', skin='#ffca9c', rosy='#f29a77', rose='#ef819b', leaf='#5b9156', brown='#65382a';
const std=(roughness,opts={})=>new THREE.MeshStandardMaterial({vertexColors:true,roughness,side:THREE.DoubleSide,...opts});
const solid=(color,roughness)=>new THREE.MeshStandardMaterial({color,roughness});
const SKIN=solid(skin,.69),HAIR=solid('#302021',.54),DARK=solid('#37201d',.49);
const MAT={
  cloth:std(.83),silk:std(.57),gold:std(.34,{metalness:.38,emissive:'#4a2607',emissiveIntensity:.2}),
  sheer:std(.5,{transparent:true,opacity:.42,depthWrite:false}),
  glow:std(.48,{emissive:'#ffa054',emissiveIntensity:.76}),
  glowPink:std(.48,{emissive:'#ff8696',emissiveIntensity:.44}),
  halo:new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide})
};
// ---------------------------------------------------------------------
// BƯỚC CHÂN, NGỒI (22/12/2026): đỉnh dưới hông mang thuộc tính `low` (0…1, mờ dần lên tới hông) và ống quần / giày mang
// thêm `leg` (−1…1: bên × trọng số). Shader gập gối (quanh y = KNEE, phần dưới gối) rồi xoay quanh trục hông (y = LEG_H):
//   góc hông = leg·vung + low·gập hông, góc gối = low·gập gối. Đi: chỉ vung. Ngồi quỳ / ngồi ghế: LEG_POSE.
// Tà áo dưới hông cũng gập theo (vạt áo phủ lên đùi) và đung đưa theo chân khi bước, nên chỉ đánh dấu `low` cho thân áo,
// pháp y (Form.lower).
// Mỗi nhân vật có bộ vật liệu riêng (u.mats.set, cả vật liệu bóng đổ) giữ uLeg của mình — setLegSwing / setLegPose.
// Đám đông InstancedMesh đọc (vung, hông, gối) từng người ở thuộc tính aLeg.
// ---------------------------------------------------------------------
const LEG_H=.52,LEG_TOP=.6,LEG_FADE=.12,KNEE=.29,KNEE_Z=.055,ANKLE=.1,LEGGED=['cloth','silk','gold','sheer','glow','glowPink'];
const lowW=y=>curve((LEG_TOP-y)/LEG_FADE),f3=x=>x.toFixed(3);
const GLSL_LEG=`attribute float leg;
attribute float low;
uniform vec3 uLeg;
#ifdef USE_INSTANCING
attribute vec3 aLeg;
#endif
vec3 baAng(){
#ifdef USE_INSTANCING
vec3 L=aLeg;
#else
vec3 L=uLeg;
#endif
float isLeg=step(.001,abs(leg)),back=smoothstep(1.8,2.6,L.z);
float f=mix(mix(1.,1.-smoothstep(-.06,.06,position.z),back),1.,isLeg);
float kw=low*(1.-smoothstep(${f3(KNEE-.05)},${f3(KNEE+.05)},position.y));
float aw=isLeg*low*(1.-smoothstep(${f3(ANKLE-.03)},${f3(ANKLE+.05)},position.y));
float robe=(1.-isLeg)*low*sign(position.x)*smoothstep(0.,.07,abs(position.x))*.75; // tà áo đung đưa theo chân cùng bên: chân không đâm xuyên gấu áo
return vec3((leg+robe)*L.x+low*L.y*f,kw*mix(min(L.z,L.y),L.z,isLeg)*f,aw*max(0.,L.z-1.6)*.9);}
vec3 baRot(vec3 p,float a,vec2 c){float cs=cos(a),sn=sin(a);vec2 d=p.yz-c;return vec3(p.x,c.x+d.x*cs-d.y*sn,c.y+d.x*sn+d.y*cs);}
vec3 baPose(vec3 p,vec3 a){p=baRot(p,-a.z,vec2(${f3(ANKLE)},0.));p=baRot(p,-a.y,vec2(${f3(KNEE)},${f3(KNEE_Z)}*abs(a.y)/3.1416));return baRot(p,a.x,vec2(${f3(LEG_H)},0.));}`;
function legify(m,uni){
  m.onBeforeCompile=sh=>{sh.uniforms.uLeg=uni;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+GLSL_LEG)
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n{vec3 a=baAng();objectNormal=baRot(baRot(baRot(objectNormal,-a.z,vec2(0.)),-a.y,vec2(0.)),a.x,vec2(0.));}')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=baPose(transformed,baAng());')
      // Không tự đổ bóng lên chính mình (22/12/2026): tay vung đổ bóng răng cưa lên lưng/vai, "bò" theo từng khung → áo nháy, rõ trên điện thoại.
      // Dời điểm tra bóng ~60 cm về phía mặt trời (bóng trực giao, gần 5 – xa 240 m → 1 m ≈ .0043): bỏ qua bóng đầu/tay/tóc của chính nhân vật, vẫn nhận bóng mái hiên, cây.
      .replace('#include <shadowmap_vertex>','#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\nvDirectionalShadowCoord[0].z-=.0026;\n#endif')};
  m.customProgramCacheKey=()=>'ba-leg3';return m}
const legUni=()=>({value:new THREE.Vector3()});
for(const k of LEGGED)legify(MAT[k],legUni());
const depthMat=uni=>legify(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),uni);
/** Vật liệu bóng đổ cho đám đông InstancedMesh (đọc aLeg). */
export const LEG_DEPTH=depthMat(legUni());
let ACTIVE=null; // bộ vật liệu của nhân vật đang dựng (meshes() dùng thay MAT)
const matSet=uni=>({...Object.fromEntries(Object.keys(MAT).map(k=>[k,LEGGED.includes(k)?legify(MAT[k].clone(),uni):MAT[k]])),depth:depthMat(uni)});
/** Dáng ngồi: [gập hông, gập gối] (radian). kneel = ngồi quỳ trên bồ đoàn / mặt đất, chair = ngồi ghế / thuyền. */
export const LEG_POSE={kneel:[1.5,2.95],chair:[1.42,1.5]};
/** Góc bước chân (radian, + = chân phải ra trước). 0 khi đứng / ngồi. */
export function setLegSwing(ch,a){const u=ch.userData;if(u.legU)u.legU.value.x=a}
/** Gập hông / gối (0, 0 = đứng). */
export function setLegPose(ch,hip,knee){const u=ch.userData;if(u.legU){u.legU.value.y=hip;u.legU.value.z=knee}}
// Bản CPU của baPose (chỉ toạ độ y) để biết nhân vật hạ thấp bao nhiêu khi ngồi.
const sstep=(a,b,x)=>curve((x-a)/(b-a)),rotYZ=(y,z,a,cy,cz)=>{const dy=y-cy,dz=z-cz;return [cy+dy*cos(a)-dz*sin(a),cz+dy*sin(a)+dz*cos(a)]};
function posedY(y,z,lg,lo,hip,knee){
  const isLeg=abs(lg)>.001?1:0,back=sstep(1.8,2.6,knee),f=isLeg?1:lerp(1,1-sstep(-.06,.06,z),back);
  const kA=lo*(1-sstep(KNEE-.05,KNEE+.05,y))*(isLeg?knee:min(knee,hip))*f,hA=lo*hip*f,aA=isLeg*lo*(1-sstep(ANKLE-.03,ANKLE+.05,y))*max(0,knee-1.6)*.9;
  let p=rotYZ(y,z,-aA,ANKLE,0);p=rotYZ(p[0],p[1],-kA,KNEE,KNEE_Z*abs(kA)/PI);return rotYZ(p[0],p[1],hA,LEG_H,0)[0];
}
function extentsOf(geoms,hip,knee){
  let floor=Infinity,seat=Infinity;
  for(const g of geoms){const P=g.attributes.position,Lo=g.attributes.low,Lg=g.attributes.leg;if(!Lo)continue;
    for(let i=0;i<P.count;i++){const lo=Lo.getX(i),lg=Lg?Lg.getX(i):0;if(lo<=0||abs(lg)<=.001)continue;const y=P.getY(i),yy=posedY(y,P.getZ(i),lg,lo,hip,knee); // chỉ tính ống quần / giày: tà áo được phép lọt xuống sàn
      if(yy<floor)floor=yy;if(lo>.5&&y>KNEE+.06&&yy<seat)seat=yy}}
  return {floor:isFinite(floor)?floor:0,seat:isFinite(seat)?seat:LEG_H-.08};
}
const extCache=new Map();
/** Ở dáng (hip, knee): floor = điểm thấp nhất của thân dưới (chạm bồ đoàn / đất), seat = mặt dưới đùi (chạm mặt ghế). */
export function legPoseExtents(ch,hip,knee){
  const u=ch.userData,k=(u.look.npc||u.look.dress)+'|'+(u.look.kh||'')+'|'+hip+'|'+knee;
  if(!extCache.has(k)){const gs=[];for(const grp of [u.dress,u.khoacG])grp.traverse(o=>{if(o.isMesh)gs.push(o.geometry)});extCache.set(k,extentsOf(gs,hip,knee))}
  return extCache.get(k);
}
export const AVATAR_MATERIALS={...MAT,SKIN,HAIR,DARK};
// Độ mịn lưới (22/12/2026): chỉ giảm số đoạn VÒNG QUANH của các khối tròn / dải cong / áo (tham số liên tục, không đổi dáng),
// để nhiều người chơi cùng cảnh vẫn mượt trên điện thoại. 1 = độ mịn gốc của bản thiết kế.
let DETAIL=.6;const lod=(n,lo=6)=>n<=lo?n:max(lo,Math.round(n*DETAIL));
const cache=new Map();
function cached(key,fn){key+='@'+DETAIL;if(!cache.has(key))cache.set(key,fn());return cache.get(key)}
function clear(g){g.clear()}
const group=parent=>{const g=new THREE.Group();parent?.add(g);return g};
const tr=(x=0,y=0,z=0,rx=0,ry=0,rz=0)=>new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);
const tf=(m,p)=>vec(...p).applyMatrix4(m).toArray();
// Các bề mặt dùng chung đỉnh ở đường nối. Giữ pháp tuyến mượt khi nhìn sát.
// Mỗi nhóm vật liệu chỉ tạo một lệnh vẽ ở mỗi khớp.
class Form {
  constructor(){this.parts=new Map();this.matrix=tr();this.leg=null;this.lower=false} // lower: thân áo — tà dưới hông gập theo khi ngồi
  // Trong fn, mọi đỉnh mang trọng số chân (dấu = bên chân trong hệ trò chơi, x<0 là trái), mờ dần lên tới hông.
  legs(side,fn){const old=this.leg;this.leg=(x,y)=>side*curve((LEG_TOP-y)/LEG_FADE);fn();this.leg=old}
  local(m,fn){const old=this.matrix;this.matrix=old.clone().multiply(m);fn();this.matrix=old}
  patch(n,h,point,color,wrap=false,mat='cloth',reverse=false){
    if(!this.parts.has(mat))this.parts.set(mat,{pos:[],rgb:[],idx:[],leg:[],low:[]});
    const {pos,rgb,idx,leg,low}=this.parts.get(mat),base=pos.length/3,span=wrap?n:n+1;
    const fixed=typeof color!=='function'?new THREE.Color(color):null, v=vec();
    for(let j=0;j<=h;j++)for(let i=0;i<span;i++){
      const u=i/n,t=j/h,p=point(u,t),c=fixed||new THREE.Color(color(u,t,p));
      v.fromArray(p).applyMatrix4(this.matrix);
      pos.push(-v.x,v.y,-v.z); rgb.push(clamp(c.r),clamp(c.g),clamp(c.b)); leg.push(this.leg?this.leg(-v.x,v.y,-v.z):0); low.push(this.leg||this.lower?lowW(v.y):0);
      if(j<h&&i<n){
        const a=base+j*span+i,b=base+j*span+(i+1)%span,d=a+span,e=b+span;
        if(reverse)idx.push(a,d,b,d,e,b);else idx.push(a,b,d,d,b,e);
      }
    }
  }
  build(){
    const out=[];
    for(const [cls,{pos,rgb,idx,leg,low}] of this.parts){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      const lw=new Float32Array(pos.length/3);lw.set(leg.slice(0,lw.length));geo.setAttribute('leg',new THREE.BufferAttribute(lw,1));
      const lo=new Float32Array(pos.length/3);lo.set(low.slice(0,lo.length));geo.setAttribute('low',new THREE.BufferAttribute(lo,1));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      geo.setIndex(idx);geo.computeVertexNormals();
      const normals=geo.attributes.normal;
      for(let i=0;i<normals.count;i++)if(!normals.getX(i)&&!normals.getY(i)&&!normals.getZ(i))normals.setXYZ(i,0,1,0);
      geo.computeBoundingSphere();out.push({cls,geo});
    }
    this.parts.clear();
    return out;
  }
}
function meshes(list,p,cast=true){
  return list.map(({cls,geo})=>{
    const m=new THREE.Mesh(geo,(ACTIVE&&ACTIVE[cls])||MAT[cls]);m.name=cls;if(ACTIVE)m.customDepthMaterial=ACTIVE.depth;m.castShadow=cast&&cls!=='halo';m.receiveShadow=cls!=='halo';p.add(m);return m;
  });
}
function oval(F,p,r,c,mat='cloth',rot=null,n=14,h=9){
  const [x,y,z]=p,[a,b,d]=typeof r==='number'?[r,r,r]:r;n=lod(n);h=lod(h,4);
  const create=()=>F.patch(n,h,(u,t)=>{
    const v=(t-.5)*(PI-.002),q=cos(v);
    return [x+a*q*sin(tau*u),y+b*sin(v),z+d*q*cos(tau*u)];
  },c,true,mat);
  if(rot)F.local(tr(x,y,z,...rot).multiply(tr(-x,-y,-z)),create);else create();
}
const bead=(F,p,r,c=golden,mat='gold')=>oval(F,p,r,c,mat,null,10,7);
// Nội suy bậc ba cho đường may và các mặt cắt.
function spline(rows,t){
  const n=rows.length-1,u=clamp(t)*n,i=min(n-1,Math.floor(u)),f=u-i;
  const a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(n,i+2)];
  if(!i&&f===0)return b.slice();
  return b.map((v,k)=>v+.5*f*((c[k]-a[k])+f*((2*a[k]-5*v+4*c[k]-d[k])+f*(3*(v-c[k])+d[k]-a[k]))));
}
function profile(rows,y){
  let i=0;
  while(i<rows.length-2 && y>rows[i+1][0])i++;
  const a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(rows.length-1,i+2)];
  const dy=c[0]-b[0],u=clamp((y-b[0])/dy);
  return b.slice(1).map((x,j)=>{
    const k=j+1,m=dy*(c[k]-a[k])/(c[0]-a[0]),n=dy*(d[k]-b[k])/(d[0]-b[0]);
    return lerp(x,c[k],curve(u))+u*(1-u)*((1-u)*m-u*n);
  });
}
// Mặt cắt gồm cao độ, hai bán trục, độ dời trước và độ dời ngang.
function lathe(F,rows,color,mat='cloth',n=28,h=0,warp=null){
  const a=rows[0][0],b=rows[rows.length-1][0];h=lod(h,4);
  const path=Array.from({length:(h||rows.length-1)+1},(_,i)=>h?[lerp(a,b,i/h),...profile(rows,lerp(a,b,i/h))]:rows[i]);
  F.patch(lod(n),path.length-1,(u,v)=>{
    const [y,w,d=w,z=0,x=0]=path[Math.round(v*(path.length-1))],angle=u*tau;
    const p=[x+w*sin(angle),y,z+d*cos(angle)];return warp?warp(p,angle,v):p;
  },color,true,mat);
}
// Dải ôm theo đường cong với hai bán trục điều khiển độ rộng và chiều dày.
function sweep(F,pts,r,c,mat='cloth',n=8,h=0,ref=[0,0,1]){
  const count=lod(h||max(3,3*(pts.length-1)),3), path=Array.from({length:count+1},(_,i)=>spline(pts,i/count));
  let last=null;
  const frame=path.map(([x,y,z,w=r,d=w],i)=>{
    const Y=vec(...path[min(i+1,count)].slice(0,3)).sub(vec(...path[max(i-1,0)].slice(0,3))).normalize();
    const X=Y.clone().cross(vec(...ref));if(X.lengthSq()<.00001)X.copy(last||vec(1,0,0));
    if(last&&X.dot(last)<0)X.negate();
    X.normalize();last=X;const Z=X.clone().cross(Y).normalize();
    return [vec(x,y,z),X.multiplyScalar(max(.00005,w)),Z.multiplyScalar(max(.00005,d))];
  });
  F.patch(lod(n,5),count,(u,v)=>{
    const [P,A,B]=frame[Math.round(v*count)];
    return P.clone().addScaledVector(A,sin(tau*u)).addScaledVector(B,cos(tau*u)).toArray();
  },c,true,mat);
}
const line=(F,p,q,r,c,mat='cloth',n=8)=>sweep(F,[p,q],r,c,mat,n,1,abs(p[2]-q[2])>abs(p[1]-q[1])+abs(p[0]-q[0])?[0,1,0]:[0,0,1]);
function ring(F,p,rx,ry,t,c,mat='gold',hor=false,n=32){
  F.patch(lod(n),6,(u,v)=>{const a=u*tau,b=v*tau,x=(rx+t*cos(b))*sin(a),y=(ry+t*cos(b))*cos(a),z=t*sin(b);
    return [p[0]+x,p[1]+(hor?z:y),p[2]+(hor?y:z)]
  },c,true,mat,!hor);
}
function panel(F,vs,c,mat='cloth'){
  const mid=vs[0].map((_,k)=>vs.reduce((s,p)=>s+p[k],0)/vs.length);
  F.patch(vs.length,1,(u,v)=>v?mid:vs[Math.round(u*vs.length)],c,true,mat);
}
function petal(F,p,w,h,angle,c,edge=null,mat='silk'){
  const [x,y,z]=p,ca=cos(angle),sa=sin(angle);
  const point=(u,v)=>{
    const a=(2*u-1)*w*pow(max(0,sin(PI*v)),.77),b=h*v;
    return [x+ca*a+sa*b,y+ca*b-sa*a,z+h*.11*sin(PI*v)*(1-.55*(2*u-1)**2)];
  };
  F.patch(4,7,point,typeof c==='string'?c:(u,v)=>mix(c[0],c[1],v),false,mat);
  if(edge)for(const s of [0,1])sweep(F,Array.from({length:7},(_,i)=>point(s,i/6)),h*.019,edge,mat,5,7);
}
function lotus(F,p,s,outer=rose,inner=pearl,metal=golden){
  const [x,y,z]=p;
  for(const a of [-1.22,1.22,-.64,.64,0])petal(F,[x,y,z+s*(1.23-abs(a))*.075],s*.23,s*(1-abs(a)*.21),a,[inner,outer],metal);
  petal(F,[x,y,z+.12*s],s*.21,.69*s,0,[outer,inner]);
  bead(F,[x,y+.06*s,z+s*.135],.077*s,metal);
}
function flower(F,p,r,c,n=5,mid=golden){
  const [x,y,z]=p;
  for(let j=0;j<n;j++){
    const a=tau*j/n;
    oval(F,[x+sin(a)*r*.53,y+cos(a)*r*.53,z],[r*1.53/n,r*.486,.208*r],c,'silk',[.22,0,-a],10,6);
  }
  bead(F,[x,y,z+r*.15],r*.219,mid);
}
function tassel(F,p,h,c){
  const [x,y,z]=p;
  F.local(tr(x,y,z),()=>{
    line(F,[0,-h*.32,0],[0,0,0],h*.031,c);
    bead(F,[0,-h*.23,0],h*.103);bead(F,[0,-h*.365,0],h*.077,light);
    lathe(F,[[-h,.001],[-.985*h,.181*h],[-h*.86,.176*h],[-.49*h,.105*h],[-.405*h,.056*h]],
      c,'silk',20,0,([x,y,z],a)=>[x*(1+.085*cos(10*a)),y,z*(1+.085*cos(10*a))]);
  });
}
// Má, chóp mũi và cằm liền trên cùng bề mặt. Các nét mắt ôm theo độ cong mặt.
const headRows=[
  [1.211,.002,.002,.051],[1.22,.094,.103,.052],[1.242,.161,.163,.05],[1.285,.224,.217,.044],
  [1.34,.259,.248,.031],[1.405,.268,.265,.016],[1.49,.277,.273,.004],[1.57,.281,.272,0],
  [1.65,.255,.253,0],[1.72,.204,.21,0],[1.775,.121,.129,0],[1.8,.001,.001,0]
];
const bump=(x,y)=>.016*gauss(x/.017)*gauss((y-1.375)/.013)+.004*gauss(x/.015)*gauss((y-1.394)/.037)
  +.005*gauss((abs(x)-.147)/.065)*gauss((y-1.358)/.049);
function faceZ(x,y){
  const [w,d,z]=profile(headRows,y);return z+d*sqrt(max(.001,1-(x/w)**2))+bump(x,y);
}
const fp=(x,y,l=0)=>[x,y,faceZ(x,y)+l];
function portrait(F,kind,female){
  const old=kind==='baHen', happy=['khachAoDaiDo','anhAn','baHen','nvAoDaiDo'].includes(kind);
  const eyebrow=old?'#81716d':female?'#422521':'#37201e';
  lathe(F,headRows,(u,v,[x,y,z])=>{
    const a=abs(x),f=curve(z/.15);
    const b=gauss((a-.172)/.056)*gauss((y-1.37)/.034)*f;
    const nose=gauss(x/.021)*gauss((y-1.369)/.012)*f;
    return shade(mix(skin,'#fa765d',b*(female?.58:.46)+nose*.32),1-.15*curve((1.293-y)/.08)-.09*curve((y-1.505)/.076));
  },'cloth',64,56,([x,y,z])=>[x,y,z+curve(z/.1)*bump(x,y)]);
  for(const s of side){
    oval(F,[s*.263,1.348,.025],[.057,.065,.046],skin,'cloth',[0,.22*s,-.35*s],18,12);
    oval(F,[s*.277,1.348,.055],[.028,.037,.016],'#efaa80','cloth',[0,.32*s,-.44*s]);
    const cx=s*.107,cy=1.427+(old?.015:0),rw=female?.055:.046,rh=female?.044:.046;
    const eye=(x,y,l)=>fp(x,y,l+.009*max(0,1-((x-cx)/rw)**2-((y-cy)/rh)**2));
    function ellipse(x0,y0,w,h,l,c,k){
      F.patch(32,6,(u,v)=>eye(x0+w*v*sin(tau*u),y0+h*v*cos(tau*u),l+.002*(1-v*v)),c,true,k||'silk');
    }
    const irisX=cx-s*.004;
    ellipse(cx,cy,rw,rh,.0026,'#fff4dc','cloth');
    ellipse(irisX,cy+.0006,.034,.043,.005,(u,t,p)=>mix('#291514','#a95c2d',curve((cy+.012-p[1])/.051)*(1-.65*t**5)));
    ellipse(irisX,cy+.007,.023,.030,.007,'#241315');
    const a=eye(irisX+.010,cy+.021,.0125);
    oval(F,a,[.010,.0108,.0055],'#fffcf3','silk',null,12,8);
    oval(F,eye(irisX-.013,cy-.021,.0106),.0038,'#ffdfa4','silk',null,9,6);
    const lid=[];
    for(let j=0;j<=11;j++){
      const u=j/11,x=cx+s*rw*sin(PI*(u-.5)),y=cy+rh*sin(PI*u)+.002;
      lid.push([...eye(x,y,.008),.001+.006*(sin(PI*u)**.62)*(female?1.21:.75),.0036]);
    }
    sweep(F,lid,0,'#281413','cloth',7,22);
    if(female)for(let j=0;j<2;j++){
      const y=cy+.016+j*.010;
      sweep(F,[[...fp(cx+s*.041,y,.007),.006],[...fp(cx+s*.055,y,.008),.006],
        [...fp(cx+s*(.065+.006*j),y+.012,.009),.0004]],0,'#30171a','cloth',7,6);
    }
    const by=cy+.085;
    sweep(F,[[...fp(.063*s,by-.001,.004),.002],[...fp(.08*s,by+.006,.005),female&&!old?.006:.009],
      [...fp(.111*s,by+.009,.005),female&&!old?.008:.011],[...fp(.14*s,by+.003,.005),.0056],
      [...fp(.163*s,by-.009,.003),.0005]],0,eyebrow,'cloth',8,14);
    if(['coSen','khachAoDaiDo','nvAoDaiDo'].includes(kind))for(let j=0;j<3;j++){
      const x=(.151+j*.014)*s;
      sweep(F,[fp(x-.003,1.356,.002),fp(x+.003,1.369,.002)],.0025,'#ef9276','cloth',6,2);
    }
  }
  if(old) for(let j=0;j<2;j++){
    const y=1.57+.018*j;sweep(F,[[...fp(-.052,y,.002),.0001],[...fp(0,y+.004,.002),.002],[...fp(.055,y,.002),.0001]],0,'#e9a476');
  }
  const w=old?.063:happy?.048:.046, y0=old?1.334:1.33;
  function smile(t,v){
    const x=(t*2-1)*w,k=1-(2*t-1)**2,y=y0+.011*(1-k)-(happy?.037:.009)*v*k**.67;
    return fp(x,y,.003);
  }
  if(happy||kind==='khachKhmer'){
    F.patch(26,6,smile,'#842f27',false,'cloth',true);
    F.patch(20,4,(u,v)=>{const t=.14+.72*u,p=smile(t,1-.49*sin(PI*u)**.8*v);p[2]+=.002;return p},'#ec7062');
  }
  sweep(F,Array.from({length:11},(_,i)=>[...smile(i/10,0),.002+(happy?.0016:.0019)*sin(PI*i/10)]),0,female?'#a33f32':'#793222','cloth',7,18);
  if(!happy)for(const s of side)bead(F,smile((s+1)/2,0),.0031,'#9f4434','cloth');
}
function knot(F,H,low=false){
  const r=low?.146:.126,y=low?1.343:1.788,z=low?-.249:-.138;
  oval(F,[0,y,z],[r*1.2,r,r*.93],H,'silk',null,24,14);
  for(let i=-2;i<=2;i++){
    const a=i*.531;
    oval(F,[r*.73*sin(a),y+.26*r,z-.29*r*cos(a)],[.51*r,.80*r,.78*r],shade(H,1+.07*i),'silk',[.24,-a,-a*.53],16,12);
  }
}
function hair(F,H,female,kind){
  // Vòm tóc theo đường trán, thu nhỏ lọn tóc ở hai bên thái dương.
  const old=kind==='baHen',long=kind==='khachAoDaiDo'||kind==='nvAoDaiDo',kh=kind==='khachKhmer';
  F.patch(52,28,(u,v)=>{
    const a=tau*u,f=cos(a),b=clamp((1-v)/.84)*(2.45-1.431*curve((f+.236)/1.14)+.069*sin(a+.2))+.001;
    const m=.55+.45*curve(v/.16);
    return [.312*m*sin(b)*sin(a),1.505+.338*m*cos(b),-.031+.32*m*sin(b)*f];
  },(u,t)=>shade(H,.88+.13*t+.044*cos(12*u*tau)),true,'silk');
  if(long){
    lathe(F,[[.78,.014,.03,-.222],[.811,.177,.107,-.228],[.899,.263,.127,-.219],
      [1.14,.244,.121,-.194],[1.337,.256,.159,-.137],[1.51,.272,.138,-.125],[1.64,.231,.132,-.124]],
      H,'silk',36,24,([x,y,z],a)=>[x+.016*sin(y*15),y,z+.018*cos(9*a)]);
    for(const s of side){
      sweep(F,[[.18*s,1.483,-.191,.08,.086],[.214*s,1.258,-.145,.074,.079],
        [.227*s,1.035,-.162,.075,.077],[.245*s,.884,-.203,.058,.064],[.159*s,.807,-.231,.004,.009]],0,shade(H,1.1),'silk',12,20);
      oval(F,[s*.244,1.506,-.207],[.061,.087,.036],'#9a2137','silk',[0,.56*s,-.37*s]);
    }
    sweep(F,[[-.248,1.506,-.195],[-.173,1.521,-.304],[0,1.512,-.349],[.173,1.521,-.304],[.248,1.506,-.195]],.021,'#902032','silk',10,26,[0,1,0]);
    for(const s of side)oval(F,[s*.068,1.508,-.355],[.082,.059,.034],'#ac2136','silk',[0,.18*s,.33*s]);
    oval(F,[0,1.505,-.38],[.033,.042,.029],'#d53743','silk');
  }
  for(const s of side){
    const left=s===-1,b=left?1:0,off=female?.061:.026;
    const locks=[
      [[off,1.737,.085,.02,.026],[.111*s,1.748,.114,.079,.072],[.231*s,1.638,.095,.08,.088],[.275*s,1.50,.01,.053,.073],[.256*s,1.365,-.103,.009,.012]],
      [[off,1.697,.208,.026,.043],[(left?-.086:.144),1.715,.203,.078,.066],[.221*s,1.621,.153,.079,.066],[.284*s,1.512,.048,.045,.039],[.287*s,1.471,-.047,.003,.006]],
      [[off,1.678,.184,.025,.031],[off+s*.051,1.694,.231,.065,.063],[s*(left?.123:.177),1.631+.023*(1-b),.231-.036*(1-b),.062,.059],[s*.229,1.548+.032*(1-b),.154,.043,.039],[s*.3,1.538,.046,.005,.013]]
    ];
    for(let i=0;i<locks.length;i++){
      const L=locks[i];if(!female)for(const p of L){p[3]*=.79;p[4]*=.77}
      sweep(F,L,0,shade(H,1+.083*i),'silk',14,21);
    }
    if(kh) sweep(F,[[s*.241,1.531,.111,.027],[s*.224,1.408,.143,.026],[s*.254,1.317,.133,.019],[s*.234,1.232,.116,.012],[s*.251,1.18,.113,.001]],0,H,'silk',10,18);
    else sweep(F,[[s*.246,1.552,.092,.049],[s*.246,1.456,.109,.033],[s*.229,1.397,.124,.018],[s*.214,1.365,.126,.001]],0,H,'silk',10,14);
  }
  if(!female||kh)for(let i=0;i<2;i++){
    sweep(F,[[i*.082+.021,1.7,.175,.029,.024],[i*.083+.012,1.649,.246,.05,.05],[i*.089-.019,1.591,.267,.041,.031],
    [i*.084-(kh?.068:.083),1.569,.257,.002,.006]],0,shade(H,1.14),'silk',12,16);
  }
  if(female&&!long&&kind!=='player')knot(F,H,!kh&&kind!=='player');
  if(old||kind==='coSen'||kind==='nvAoTrangNau'||kind==='nvAoDaiDo'){
    F.local(tr(-.3,1.505,.101,.016,-.71,.29),()=>{
      if(old){
        line(F,[-.099,.077,0],[.107,-.026,0],.009,brown);
        flower(F,[0,0,.026],.067,'#fff0c0');
      }else lotus(F,[0,-.039,.018],.115,'#e05a86','#ffd68e');
    });
    if(old||kind==='nvAoDaiDo')tassel(F,[-.329,1.474,.12],.167,old?'#ae2936':golden);
  }
  if(old||kh)for(const s of side)bead(F,[s*.273,1.3,.067],old?.023:.018,old?pearl:golden,old?'silk':'gold');
  if(kh)F.local(tr(-.262,1.672,.047,0,-.88,.14),()=>{
    for(const [x,y,r] of [[.022,.074,.037],[-.016,.026,.044],[-.019,-.035,.04],[.028,-.003,.036]])flower(F,[x,y,.048],r,pearl);
  });
  if(old){
    for(const s of side){
      F.local(tr(.112*s,1.384,.28,0,s*.25,0),()=>{
        ring(F,[0,0,0],.077,.056,.0047,'#d89a45','gold',false,38);
        bead(F,[s*.083,0,0],.009);
      });
      sweep(F,[[s*.19,1.384,.262],[s*.243,1.378,.199],[s*.268,1.393,.05],[s*.276,1.38,-.028]],.0055,golden,'gold');
    }
    sweep(F,[[-.032,1.392,.301],[0,1.405,.306],[.032,1.392,.301]],.006,golden,'gold');
  }
}
function turban(F,c,tail=false,formal=false){
  F.local(tr(0,1.681,-.027,-.105,0,.019),()=>{
    lathe(F,[[-.092,.287,.271],[-.077,.337,.329],[-.02,.344,.337],[.069,.321,.314],[.127,.26,.25],[.176,.145,.143],[.186,.003,.003]],c,'cloth',42,24);
    for(const i of [0,1]){
      const y=i*.071-.039;
      lathe(F,[[y-.061,.303,.296],[y-.049,.342,.334],[y-.035,.351,.343],[y+.026,.35,.343],[y+.047,.338,.326],[y+.051,.3,.291]],shade(c,1+i*.146),'cloth',44,0,([x,b,z],a)=>[x*(1.018+i*.027),b+(tail?.029:.011)*sin(a+.55)*(i?-1:1),z*(1.032+i*.037)]);
    }
    if(formal)ring(F,[0,.009,0],.363,.362,.004,golden,'gold',true,48);
  });
  if(tail)for(let i=0;i<2;i++)sweep(F,[[-.224,1.622,-.165,.048,.024],[-.253,1.446,-.18,.046,.025],[-.294+i*.091,1.178-i*.049,-.184,.044,.013],[-.29+i*.093,1.148-i*.051,-.184,.005,.004]],0,shade(c,1+i*.19),'cloth',10,15);
}
// Quần âu cho áo sơ mi, áo phụng sự và vest nữ. Toàn bộ quần dùng một lưới liên tục.
// Các vòng trên dùng chung đường đáy quần với cả hai ống, không có khối hông chồng thêm.
function dressTrousers(F, female, color, underJacket=false) {
  let vertices=[], quads=[];
  const add=(x,y,z)=>vertices.push(vec(x,y,z))-1;
  function join(lower,upper,flip=false) {
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length;
      const face=[lower[i],lower[j],upper[j],upper[i]];
      quads.push(flip?face.reverse():face);
    }
  }
  const frontHalf=12,count=2*frontHalf,legCount=frontHalf+4;
  // Mỗi hàng cho biết cao độ, nửa bề ngang, độ sâu trước và sau.
  const waist=female?[
    [.701,.152,.114,.115],[.686,.164,.125,.128],[.665,.170,.128,.132],
    [.638,.186,.132,.148],[.595,.209,.134,.168],[.544,.223,.133,.179],
    [.502,.221,.124,.168]
  ]:[
    [.701,.169,.12,.123],[.686,.18,.131,.133],[.665,.184,.134,.137],
    [.634,.191,.136,.143],[.591,.199,.136,.148],[.545,.202,.134,.149],
    [.501,.2,.126,.141]
  ];
  let hips;
  for(const [y,rx,frontDepth,backDepth] of waist) {
    const ring=Array.from({length:count},(_,i)=>{
      const a=tau*i/count,si=sin(a),co=cos(a);
      const w=curve((.655-y)/.162);
      // Tăng nhẹ độ tròn ở đường sườn.
      const x=rx*si*(1+.076*w*co*co);
      const z=(co>0?frontDepth:backDepth)*co*(1+.12*w*si*si);
      const easing=curve((.589-y)/.095);
      const ease=underJacket?1-.019*curve((y-.512)/.081):1;
      return add(x*ease,y,z*ease*(1+easing*(co>0?.275:.234)*si*si));
    });
    if(hips)join(ring,hips);
    hips=ring;
  }
  const crotch=[add(0,.461,-.084),add(0,.445,-.006),add(0,.459,.078)];
  const legs=female?[
    [.456,.105,.104,.106,.14],[.403,.1,.096,.101,.115],
    [.314,.094,.083,.091,.095],[.252,.092,.079,.088,.09],
    [.178,.092,.079,.087,.088],[.132,.092,.081,.089,.089],
    [.122,.092,.081,.09,.089],[.119,.092,.078,.087,.086],[.121,.092,.058,.066,.065]
  ]:[
    [.456,.099,.098,.108,.122],[.404,.096,.092,.103,.111],
    [.314,.094,.086,.098,.1],[.252,.093,.085,.098,.098],
    [.178,.092,.085,.095,.095],[.132,.092,.086,.095,.095],
    [.122,.092,.086,.095,.095],[.119,.092,.083,.092,.092],[.121,.092,.059,.067,.066]
  ];
  for(const sign of side){
    let prev=Array.from({length:frontHalf+1},(_,i)=>hips[(count+sign*i)%count]).concat(crotch);
    for(const [y,dx,rx,fd,bd] of legs){
      const row=Array.from({length:legCount},(_,i)=>{
        const a=(i-2)*tau/legCount,si=sin(a),co=cos(a);
        const x=sign*(dx+rx*si*(1+.057*co*co));
        return add(x,y,(co>0?fd:bd)*co*(1+.067*si*si));
      });
      join(row,prev,sign<0);
      prev=row;
    }
  }
  // Chia nhỏ Catmull–Clark để tiếp tuyến và hướng phản chiếu liền mạch qua hông.
  function refine(){
    const avg=list=>list.reduce((s,v)=>s.add(v),vec()).multiplyScalar(1/list.length);
    const next=Array(vertices.length);
    const around=vertices.map(()=>({faces:[],near:[],boundary:[]}));
    const midpoints=quads.map(q=>avg(q.map(i=>vertices[i])));
    const edges=new Map(), code=(i,j)=>min(i,j)*vertices.length+max(i,j);
    quads.forEach((q,fi)=>{
      q.forEach((a,i)=>{
        const b=q[(i+1)%4],id=code(a,b);
        if(!edges.has(id)){
          around[a].near.push(vertices[b]);around[b].near.push(vertices[a]);
          edges.set(id,{a,b,faces:[]});
        }
        edges.get(id).faces.push(midpoints[fi]);around[a].faces.push(midpoints[fi]);
      });
    });
    for(const edge of edges.values()){
      const {a,b,faces}=edge;
      if(faces.length===1){
        around[a].boundary.push(vertices[b]);around[b].boundary.push(vertices[a]);
      }
      edge.index=next.push(avg([vertices[a],vertices[b],...(faces.length===2?faces:[])]))-1;
    }
    around.forEach(({faces,near,boundary},i)=>{
      const v=vertices[i],n=near.length;
      next[i]=boundary.length
        ?v.clone().lerp(avg(boundary),.25)
        :v.clone().multiplyScalar(n-2).add(avg(faces)).add(avg(near)).divideScalar(n);
    });
    const newFaces=[];
    quads.forEach((q,i)=>{
      const center=next.push(midpoints[i])-1;
      const ids=q.map((a,j)=>edges.get(code(a,q[(j+1)%4])).index);
      q.forEach((a,j)=>newFaces.push([a,ids[j],center,ids[(j+3)%4]]));
    });
    vertices=next;quads=newFaces;
  }
  refine();refine();
  if(!F.parts.has('cloth'))F.parts.set('cloth',{pos:[],idx:[],rgb:[],leg:[],low:[]});
  const {pos,idx,rgb,leg,low}=F.parts.get('cloth'),base=pos.length/3;
  const fabric=new THREE.Color(color);
  for(const p of vertices){
    const {x,y,z}=p;
    const t=curve((.551-y)/.119)*curve((y-.118)/.062);
    const iron=gauss((abs(x)-.092)/.022)*t;
    p.z+=.0027*iron*curve((z-.052)/.03);
    const ambient=1-.105*curve((y-.63)/.038)-.22*gauss(x/.029)*curve((.502-y)/.064)+.017*iron;
    p.applyMatrix4(F.matrix);pos.push(-p.x,p.y,-p.z);leg.push(Math.sign(-p.x)*curve(abs(p.x)/.045)*curve((.5-p.y)/.1));low.push(lowW(p.y));
    rgb.push(fabric.r*ambient,fabric.g*ambient,fabric.b*ambient);
  }
  for(const [a,b,c,d] of quads)idx.push(base+a,base+b,base+d,base+d,base+b,base+c);
}
// Rập trang phục nữ. Mỗi hàng là cao độ, nửa bề ngang, chiều sâu trước, sau.
// Đường sườn và hai thân cùng lấy mẫu một mặt, kể cả khi có lớp viền nổi.
function womenCut(style,hem) {
  const service=style==='shirt', robe=style==='robe', elderly=style==='tailor';
  let rows;
  switch(style){
    case 'office':
      rows=[[hem,.162,.124,.124],[.711,.164,.126,.126],[.776,.155,.121,.119]];
      break;
    case 'shirt': case 'vest':
      rows=[[hem,.226,.145,.187],[.608,.218,.144,.18],[.669,.19,.138,.148],
        [.723,.17,.129,.129],[.782,service?.165:.158,.125,.12]];
      break;
    case 'aodai':
      rows=[[hem,.266,.188,.191],[.326,.254,.177,.189],[.49,.236,.154,.19],
        [.55,.23,.146,.187],[.601,.219,.143,.178],[.683,.18,.132,.141],
        [.754,.159,.123,.12],[.792,.157,.124,.119]];
      break;
    case 'sampot':
      rows=[[hem,.231,.166,.178],[.701,.21,.155,.16],[.754,.176,.136,.134],[.795,.165,.129,.124]];
      break;
    case 'robe':
      rows=[[hem,.263,.182,.194],[hem+.039,.255,.176,.192],[.563,.239,.16,.186],
        [.636,.222,.152,.169],[.735,.191,.135,.137],[.792,.185,.134,.133]];
      break;
    case 'tailor':
      rows=[[hem,.253,.181,.192],[.615,.246,.175,.185],[.727,.207,.159,.153],[.805,.191,.15,.14]];
      break;
    default: return null;
  }
  // Độ rộng và độ rủ thay đổi theo kết cấu từng loại áo.
  const ease=elderly?.014:robe?.009:service?.005:0;
  const lift=elderly?.002:robe?-.011:service?-.005:style==='vest'?.003:0;
  rows.push([.849,.169+ease,.142+ease,.125+ease*.7],
    [.911,.191+ease*.7,.178+lift,.138+ease*.5],
    [.966,.204+ease*.47,.193+lift,.144+ease*.4],
    [1.011,.204+ease*.35,.182+lift,.141+ease*.2],
    [1.069,.195,.147+lift*.44,.131],
    [1.113,.182,.121,.121],[1.157,.142,.101,.101],[1.186,.068,.062,.062]);
  return rows;
}
// Thân áo theo mặt cắt elip. Dùng chung phương trình cho mép áo và chi tiết thêu.
function suit(F,d){
  const {hem=.452,main,edge,slit=false,pants,shoe,style='',female,wide=false,short=false}=d;
  const office=style==='office';
  const long=hem<.35,tail=style==='sampot',fits=style==='vest'||style==='aodai'||tail;
  const a=short?.202:tail?.229:long?.266:.25,b=a*(tail?.765:.706);
  const prof=[[hem,a,b],[hem+(tail?.009:.045),a-.004,b-.004]];
  if(hem<.497)prof.push([.605,short?.192:.221,.156]);
  prof.push([tail?.727:.704,tail?.208:fits?.18:.195,.142],[.814,fits?.157:.18,.129],[.942,.19,.154],[1.049,.203,.14],[1.109,.188,.122],[1.157,.142,.101],[1.186,.068,.062]);
  const cut=female?womenCut(style,hem):null;
  if(cut)prof.splice(0,prof.length,...cut);
  else if(office)prof.splice(0,4,[hem,.178,.131],[.711,.18,.131],[.771,.176,.13],[.84,.183,.138]);
  function at(y,ang,dz=0){
    const [w,b,back]=profile(prof,y);
    const dr=office?0:curve((.8-y)/.5)*(.0052*sin(9*ang+y*1.63)+.0035*cos(13*ang-y));
    if(cut){
      const c=cos(ang),s=sin(ang);
      // Rải độ cong ngang vải ở ngực áo và sau hông. Tại sườn dốc hai phía bằng nhau.
      const depth=(b+back)*.5+(b-back)*.5*curve(abs(c)*2.8)*Math.sign(c);
      const broad=.117*gauss((y-.956)/.107)*max(c,0)+.114*gauss((y-.55)/.16)*max(-c,0);
      return [(w+dr+dz)*s,y,((depth+dr)*(1+broad*s*s)+dz)*c];
    }
    return [(w+dr+dz)*sin(ang),y,(b+dr+dz)*cos(ang)];
  }
  function front(x,y,l=.006){
    const [w]=profile(prof,y),ang=Math.asin(max(-.998,min(.998,x/w)));
    return [x,y,at(y,ang)[2]+l];
  }
  function stripe(y,t,col,m='silk',lift=.002){
    F.patch(56,3,(u,v)=>at(y+t*v,u*tau,lift+.0015*sin(v*PI)),col,true,m);
  }
  function ribbon(points,w,c,m='silk',l=.007){
    const path=Array.from({length:25},(_,i)=>spline(points,i/24));
    F.patch(4,24,(u,v)=>{
      const i=Math.round(v*24),[x,y]=path[i],[p,q]=path[max(0,i-1)],[r,s]=path[min(24,i+1)],h=w*(u-.5)/(Math.hypot(r-p,s-q)||1);
      return front(x+h*(s-q),y-h*(r-p),(typeof l==='function'?l(v):l)+.0015*sin(u*PI));
    },c,false,m,true);
  }
  function bodyPatch(vs,c,l=.006,mat='silk'){
    const m=vs.length,k=cut?9:4;
    const mid=vs.reduce(([x,y],[a,b])=>[x+a/m,y+b/m],[0,0]);
    F.patch(m*k,cut?10:6,(u,v)=>{
      const j=u*m,i=Math.floor(j),[p,q]=vs[i],[r,s]=vs[(i+1)%m];
      return front(lerp(lerp(p,r,j-i),mid[0],v),lerp(lerp(q,s,j-i),mid[1],v),l+.002*sin(v*PI));
    },c,true,mat);
  }
  if(office||(short&&cut)){
    dressTrousers(F,female,pants,!office);
  }else{
    if(short)lathe(F,[[.47,.022,.032],[.485,.101,.068],[.521,.148,.089],[.556,.168,.106],[.609,.173,.124],[.655,.176,.132],[.69,.174,.132],[.719,.15,.116]],pants,'cloth',36,24);
    if(short)lathe(F,[[hem-.004,.178,.129],[hem+.009,a-.005,b-.005],[hem+.041,.169,.122]],pants,'cloth',32);
    if(!tail)for(const s of side)F.legs(-s,()=>{
      const w=short?.091:wide?.116:.105,dx=w-.0055;
      const rows=[[.119,.052,.068],[.131,w*.975,.089],[.153,w,.098],[.247,w*.97,.099],[.365,w,.101],[.498,w*.943,.106],[.619,w*.94,.112],[.694,w*.872,.112],[.724,.04,.067]];
      F.local(tr(s*dx,0,0),()=>{
        lathe(F,rows,(u,v,p)=>shade(pants,1-.18*curve((hem+.019-p[1])<0?.0:1-(hem-p[1])/.067)), 'cloth',24,22,
          ([x,y,z],a)=>[x*(1+.01*sin(a*5+y*4.6))*(1-(short?.074:.227)*curve((y-.419)/.206))-s*(short?.018:.034)*curve((y-.423)/.211),y,z*.889-.002]);
      });
    });
  }
  for(const s of side)F.legs(-s,()=>{
    const x=(tail?.084:short?.091:wide?.111:.102)*s;
    F.local(tr(x,0,0,0,.127*s),()=>{
      lathe(F,[[.049,.066,.074,.016],[.104,.061,.068,.011],[.193,.054,.06,0],[.237,.06,.066,0]],skin,'cloth',18);
      lathe(F,[[.0002,.053,.095,.041],[.005,.084,.124,.041],[.017,.088,.127,.041],[.023,.087,.125,.041],[.027,.079,.119,.041]],female?'#aa7148':'#d6b688','cloth',28);
      lathe(F,[[.018,.078,.119,.041],[.022,.089,.128,.041],[.037,.093,.13,.042],[.059,.091,.125,.04],[.074,.083,.106,.029],[.088,.074,.081,.005],[.097,.069,.072,-.003],[.092,.058,.064,-.004]],shoe,'silk',32);
      if(style==='tailor')F.local(tr(0,.085,.119,-.7,0,0),()=>lotus(F,[0,-.014,.007],.034,'#f2937d',light));
    });
  });
  lathe(F,[[1.09,.09,.089],[1.197,.077,.078],[1.269,.086,.087]],(u,v)=>shade(skin,.95-.23*v),'cloth',24);
  const delta=y=>slit?.198*curve((.67-y)/(.68-hem)):0;
  // Với áo liền sườn, nối vòng quanh thân để ánh sáng không bị gãy ở hai bên.
  const whole=cut&&!slit;
  for(const k of whole?[0]:[0,PI]){
    const mat=style==='robe'?'cloth':'silk';
    function point(u,v,off=0){
      const y=lerp(hem,1.186,v),g=delta(y);
      return at(y,whole?u*tau-PI/2:k+(u-.5)*(PI-g*2),off);
    }
    const n=lod(whole?80:cut?40:32,16);
    F.patch(n,lod(cut?Math.ceil(71*(1.186-hem))+12:37,12),point,(u,v)=>shade(main,.98+.03*cos((whole?16:8)*u*PI)-.17*curve((v-.95)/.05)),whole,mat);
    if(slit)for(const s of side)F.patch(3,21,(u,v)=>{
      const y=lerp(hem,.649,v);
      return at(y,k+s*(PI/2-delta(y)-u*.053),.0025);
    },edge,false,'silk');
    F.patch(n,2,(u,v)=>point(u,.012*v,.0025),edge,whole,'silk');
    F.patch(n,2,(u,v)=>point(u,0,-.009*v),edge,whole,'silk');
  }
  function collar(c=main,rim=edge){
    const atC=(u,v)=>{
      const a=tau*u,drop=.032*gauss(min(u,1-u)/.046),r=lerp(.103,.091,v);
      return [sin(a)*r,1.16+(.063-drop)*v-.012*cos(a),cos(a)*r];
    };
    F.patch(48,7,atC,c,true,'silk');
    F.patch(48,2,(u,v)=>{let [x,y,z]=atC(u,.811+.19*v);return [x*1.018,y,z*1.018]},rim,true,'silk');
    F.patch(48,2,(u,v)=>{let [x,y,z]=atC(u,1);return [x*(1-.16*v),y-.004*v,z*(1-.16*v)]},rim,true,'silk');
  }
  return {at,front,stripe,ribbon,bodyPatch,collar,prof,cut};
}
function button(F,D,x,y,r=.012,col=golden){
  oval(F,D.front(x,y,.014),[r,r,r*.65],col,'gold');
}
function braided(F,D,x,y,tilt,c){
  F.local(tr(...D.front(x,y,.012),0,x*4,tilt),()=>{
    sweep(F,[[-.028,0,0],[-.018,0,.001],[.026,0,0]],.0065,c,'silk');
    bead(F,[0,0,.004],.011,c);
  });
}
function brooch(F,D,x,y,w,c,inner){
  F.local(tr(...D.front(x,y,.018),-.19,x*3.9,.05),()=>lotus(F,[0,0,0],w,c,inner));
}
function robeTrim(F,D,edge,gold){
  D.ribbon([[.1,1.159],[.048,1.119],[-.106,.965],[D.cut?-.155:-.164,.838],[-.171,.662],[-.199,.46]],.021,edge);
  D.ribbon([[-.104,1.155],[-.051,1.115],[.006,1.067]],.022,edge);
  if(gold){
    for(const s of side)D.ribbon([[s*.097,1.16],[s*.08,1.118],[s*.031,.987],[0,.885]],.019,golden,'silk',.013);
    bead(F,D.front(0,.887,.017),.02,golden);
  }
}
function belt(F,D,y,w,c,style){
  F.patch(48,8,(u,t)=>D.at(y+t*w,u*tau,.003+.009*sin(t*PI)**.4),c,true,'silk');
  if(style==='tay'||style==='an'||style==='robe'){
    const s=style==='an'?1:-1,x=s*.087;
    for(let i=0;i<2;i++){
      const d=(1-i)*.019;
      const p=(u,t,l=0)=>D.front(x+(u-.5)*.074+s*((i?.009:.066)*t+.01),y+.044-t*(.25+d),.016+i*.008+.005*sin(PI*u)+l);
      F.patch(5,14,p,shade(c,.85+i*.23),false,'silk',true);
      for(const t of style==='tay'?[.69,.79,.85,.95]:[.955])F.patch(5,1,(u,v)=>p(u,t+v*.024,.0015),style==='tay'?(t<.75||t>.9?'#b26970':'#d8be97'):light,false,'silk',true);
      if(style==='an'&&i)F.local(tr(...p(.5,.845,.003),0,.3),()=>lotus(F,[0,0,0],.027,'#f3c679',light));
    }
    if(style==='an')tassel(F,D.front(x+s*.017,y-.194,.029),.129,golden);
    else oval(F,D.front(x,y+w*.49,.025),[.044,.031,.025],c,'silk');
  }
  if(style==='tay')for(const q of [.21,.69])D.stripe(y+w*q,.003,'#ab7380','silk',.0125);
}
function diamondBand(F,D,count,r,y,c,l=.004){
  for(let i=0;i<count;i++){
    const a=tau*i/count;
    F.patch(4,1,(u,v)=>D.at(y+cos(tau*u)*r*(1-.55*v),a+sin(tau*u)*(2.76/count)*(1-.55*v),l),c,true);
    F.patch(4,1,(u,v)=>D.at(y+cos(tau*u)*r*.23*v,a+sin(tau*u)*(.63/count)*v,l+.001),c,true);
  }
}
function folkTrim(F,D){
  const ink='#b96969',ivory='#ded1b5';
  for(const y of [.441,.497]){D.stripe(y,.006,ink);D.stripe(y+.006,.004,ivory)}
  diamondBand(F,D,37,.018,.474,ivory);
  D.ribbon([[.065,1.151],[.019,1.124],[-.075,1.086],[-.148,1.021],[-.18,.932]],.016,ivory);
  D.ribbon([[.065,1.151],[.019,1.124],[-.075,1.086],[-.148,1.021],[-.18,.932]],.006,ink,'silk',.009);
  braided(F,D,-.044,1.1,-1.12,ivory);braided(F,D,-.123,1.049,-.86,ivory);
  belt(F,D,.76,.057,'#454769','tay');
}
// Ống tay liên tục qua khuỷu, có mặt trong cùng nẹp cổ tay.
function sleeve(F,s,E,W,main,r,trim,kind=''){
  const S=vec(.147*s,1.089,0),Y=vec(...W).sub(vec(...E)).normalize(),A=vec(...E),B=vec(...W);
  const f=kind==='puff',width=f?.081:.073;
  const t=(p,w)=>[...p.toArray(),w,w*.99];
  const pts=[t(S.clone().add(vec(-s*.029,.034,0)),.025),t(S,.064),t(S.clone().lerp(A,.26),width),t(S.clone().lerp(A,.69),.069),t(A.clone().lerp(S,.13),.07),t(A.clone().lerp(S,.047).lerp(B,.072),.071),t(A.clone().lerp(B,.24),.072),
    t(A.clone().lerp(B,.58),lerp(.071,r,.53)),t(B.clone().addScaledVector(Y,-.023),r*.97),t(B,r)];
  const ref=abs(Y.x)>.81?[0,0,1]:[1,0,0];
  sweep(F,pts,0,main,kind==='robe'?'cloth':'silk',20,28,ref);
  const pt=(d,w)=>t(B.clone().addScaledVector(Y,d),w);
  sweep(F,[pt(-.07,r*.55),pt(-.028,r*.87),pt(.003,r*.87),pt(.002,r*.99)],0,shade(main,.45),'cloth',20,6,ref);
  sweep(F,[pt(-.019,r*.972),pt(-.017,r*1.01),pt(-.001,r*1.019),pt(.003,r*.98),pt(.003,r*.862)],0,trim,'silk',22,9,ref);
  if(kind==='folk'||kind==='puff'||kind==='gold'){
    const c=kind==='folk'?'#d5c4a2':golden;
    for(const d of kind==='folk'?[-.053,-.024]:[-.022]){
      sweep(F,[pt(d-.004,r*(d<-.05?.943:1.001)),pt(d,r*(d<-.05?.946:1.008))],0,c,'silk',22,2,ref);
    }
    if(kind==='folk'){
      const Z=vec(...ref),X=Y.clone().cross(Z).normalize();Z.copy(X.clone().cross(Y));
      for(let i=0;i<17;i++)F.patch(4,1,(u,v)=>{
        const a=tau*i/17+.16*sin(u*tau)*v,d=-.038+.01*cos(u*tau)*v,R=r*(1.003+(d+.024)*1.44);
        return B.clone().addScaledVector(Y,d).addScaledVector(X,sin(a)*R).addScaledVector(Z,cos(a)*R).toArray();
      },c,true,'silk');
    }
  }
  const len=kind==='puff'?.092:kind==='soft'?.039:.066;
  sweep(F,[pt(-.057,.041),pt(.009,.04),pt(len,.037),pt(len+.016,.02),pt(len+.018,.001)],0,skin,'cloth',14,10,ref);
  if(f)sweep(F,[pt(.017,.042),pt(.026,.049),pt(.034,.046),pt(.038,.038)],0,golden,'gold',18,8,ref);
}
function fist(F,p,s,tilt=0){
  F.local(tr(...p,0,0,tilt),()=>{
    oval(F,[s*.013,.001,0],[.057,.061,.048],skin);
    for(let i=0;i<4;i++){
      const y=.031-.022*i;
      sweep(F,[[s*.041,y,.008,.018],[s*.034,y,.033,.018],[-s*.007,y,.051,.014],[-s*(.027-i*.002),y,.044,.011],[-s*.029,y,.033,.002]],0,skin,'cloth',9,11);
    }
    oval(F,[-.026*s,.043,.012],[.028,.023,.031],skin,'cloth',[0,0,-s*.68]);
  });
}
function fingers(F,p,s,ang=0){
  F.local(tr(...p,0,0,ang),()=>{
    oval(F,[0,0,0],[.048,.061,.038],skin);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.02*s,y=.087-(i===1?-.006:i===3?.011:0);
      sweep(F,[[x,-.009,.015,.016],[x,-.044,.012,.015],[x,-y+.01,.017,.012],[x,-y,.017,.001]],0,skin,'cloth',9,9);
    }
    oval(F,[-.041*s,-.015,.014],[.015,.036,.019],skin,'cloth',[0,.1,-s*.34]);
  });
}
function offer(F){
  F.local(tr(-.413,.938,.23,.036,0,-.365),()=>{
    sweep(F,[[.077,-.003,-.077,.041],[.051,.001,-.026,.04],[0,0,0,.036]],0,skin,'cloth',12,8,[0,1,0]);oval(F,[0,0,0],[.074,.034,.056],skin);
    for(let i=0;i<4;i++){
      const z=-.035+.022*i,x=-.124+.012*abs(1-i);
      sweep(F,[[-.012,0,z,.019],[-.066,.005,z,.017],[x+.014,.019,z,.014],[x,.024,z,.001]],0,skin,'cloth',9,11);
    }
    sweep(F,[[.024,0,-.016,.024],[.002,.028,-.026,.022],[-.023,.063,-.038,.017],[-.032,.07,-.041,.002]],0,skin);
  });
}
function namaste(F,s){
  F.local(tr(.027*s,.982,.267,-.098,0,.182*s),()=>{
    oval(F,[0,0,0],[.035,.067,.051],skin);
    for(let i=0;i<4;i++){
      const h=.132-.011*abs(i-1)-.006*i,z=.032-i*.021;
      sweep(F,[[.003*s,.006,z,.018],[.002*s,.057,z,.016],[-.001*s,h-.014,z,.013],[-.008*s,h,z,.001]],0,skin,'cloth',9,11);
    }
    oval(F,[-.01*s,.007,.041],[.015,.044,.019],skin);
  });
}
function basket(F,r,h,c='#cf8c4a',woven=false){
  lathe(F,[[0,.001],[.002,.77*r],[.013,.86*r],[.044,.95*r],[h-.004,r],[h,.96*r],[h-.026,.86*r]],(u,v)=>shade(c,1+.097*cos(tau*u*24)),'cloth',48);
  for(const [b,w] of [[.018,.899*r],[h-.012,r],[h,r]])ring(F,[0,b,0],w,w,.009,'#dfab66','silk',true,36);
  if(woven)for(let i=0;i<18;i++)F.patch(4,1,(u,v)=>{
    const a=tau*i/18+sin(tau*u)*v*.168,t=.48+cos(tau*u)*v*.265,R=r*(.939+.059*t)+.003;
    return [R*sin(a),t*h,R*cos(a)];
  },i%2?'#9a452c':'#93402d',true);
  for(let i=0;i<24;i++){
    const a=tau*i/24;
    line(F,[sin(a)*(r+.001),h-.017,cos(a)*(r+.001)],[sin(a)*(r+.001),h+.004,cos(a)*(r+.001)],.005,'#efbc6a','cloth',6);
  }
}
function bud(F,x,y,z,h){
  const r=h*.392;
  F.local(tr(x,y,z),()=>{
    const grad=(u,v)=>mix('#fff09e','#ef6994',curve(.06+v*.98));
    lathe(F,[[0,.003],[.14*h,r*.72],[.37*h,.94*r],[.64*h,.69*r],[.996*h,.001]],grad,'silk',16,11);
    for(let i=0;i<6;i++){
      F.patch(6,9,(u,t)=>{
        const a=i*tau/6+(u-.5)*1.35*pow(sin(t*PI),.64)+t*.16,R=(.15+.9*sin(PI*pow(t,.819)))*r*(i%2?.978:1.025);
        return [R*sin(a),t*h*(i%2?.945:.807),R*cos(a)];
      },(u,v)=>mix('#fff5af',i%2?'#ff7395':'#f894ad',curve(v*.83+.32*abs(2*u-1))));
    }
  });
}
function tray(F,kind){
  const sen=kind==='coSen',y=.744,z=.316;
  F.local(tr(0,y,z),()=>{
    if(kind==='nvAoDaiDo')lathe(F,[[.001,.002,.002],[.005,.192,.115],[.016,.211,.132],[.062,.222,.14],[.062,.21,.128],[.038,.194,.116]],'#8b4931','silk',36);
    else basket(F,.2,.062);
    for(let i=0;i<9;i++){
      const a=i*tau/9;
      oval(F,[.128*sin(a),.067,.113*cos(a)],[.076,.015,.093],i%2?'#799146':'#5d833d','cloth',[-.32,a,.03],12,6);
    }
    if(sen){
      bud(F,0,.063,-.043,.209);
      for(const s of side)bud(F,s*.092,.061,.055,.15);
    }else{
      for(const x of [-.119,-.036]){
        const h=x<-.11?.243:.201;
        F.local(tr(x,.05,-.005,0,0, .045),()=>{
          lathe(F,[[0,.03],[h,.032],[h,.001]],'#c89447','cloth',16);
          for(let i=0;i<9;i++){
            const a=tau*i/9;line(F,[.028*sin(a),.049,.028*cos(a)],[.028*sin(a),h+.008*cos(3*a),.028*cos(a)],.006,'#dfad62','cloth',6);
          }
          lathe(F,[[.074,.036],[.11,.036]],'#a92232','silk',16);
          ring(F,[0,.091,0],.037,.037,.004,golden,'gold',true,16);
        });
      }
      bud(F,.085,.069,-.033,.173);bud(F,.113,.072,.059,.132);
    }
  });
}
function carrying(F,s,d,id){
  sleeve(F,s,[.269*s,.824,.085],[.218*s,.782,.251],d.main,id==='coSen'?.101:.085,d.edge,id==='nvAoDaiDo'?'gold':'robe');
  oval(F,[s*.174,.752,.311],[.067,.041,.066],skin,'cloth',[.11,0,.41*s]);
  for(let i=0;i<3;i++){
    const z=.36-i*.027;
    sweep(F,[[.219*s,.755,z,.016],[.178*s,.727,z+.01,.018],[.126*s,.724,z+.021,.013],[.109*s,.73,z+.022,.001]],0,skin);
  }
  sweep(F,[[.211*s,.748,.327,.024],[.206*s,.786,.36,.02],[.173*s,.792,.406,.016],[.159*s,.794,.416,.002]],0,skin);
}
function sewing(F){
  F.local(tr(-.365,.412,.122,0,.1,0),()=>{
    basket(F,.165,.137,'#c98441',true);
    sweep(F,Array.from({length:13},(_,i)=>[.146*cos(i*PI/12),.132+.169*sin(i*PI/12),0]),.014,'#da984d','silk',12,28);
    for(const [x,z,c] of [[-.091,.029,'#c72a3a'],[-.04,-.045,'#283e64'],[-.028,.071,'#e4a131']]){
      F.local(tr(x,.115,z),()=>{
        lathe(F,[[0,.03],[.081,.03]],c,'silk',16);
        for(const h of [.005,.08])ring(F,[0,h,0],.026,.026,.0055,pearl,'cloth',true,15);
        for(let i=0;i<5;i++)ring(F,[0,.014+i*.012,0],.03,.03,.0013,shade(c,1.35),'cloth',true,16);
      });
    }
    oval(F,[.069,.136,.041],[.054,.033,.055],'#c83942');
    for(const [x,h] of [[.044,.185],[.077,.194],[.094,.181]]){
      line(F,[.069,.128,.041],[x,h,.048],.002,light);
      bead(F,[x,h,.048],.0065,pearl);
    }
    for(const s of side){
      line(F,[.084-s*.018,.114,-.035],[.081+s*.019,.201,-.032],.005,light,'gold');
      ring(F,[.081+s*.022,.217,-.032],.017,.023,.005,golden,'gold',false,16);
    }
    const tape=(u,v)=>[(u-.5)*.042-.037-.008*v,.14+.015*sin(PI*min(v*3,1))-.128*max(0,(v-.31)/.69),.12+min(.05,.14*v)];
    F.patch(3,17,tape,'#ffddb0',false,'cloth',true);
    for(let j=1;j<14;j++)F.patch(1,1,(u,v)=>{const p=tape(u*(j%3?.22:.67),j/14+v*.016);p[2]+=.002;return p},'#9b4633');
  });
}
function drape(F){
  F.local(tr(.281,.564,.234,.015,.06,.125),()=>{
    const cloth=(u,v,k=0)=>[(u-.5)*.213,.415*v+.015*cos(tau*u)+.01*sin(6*u),.073+.018*cos(u*tau*2)+k];
    F.patch(28,13,cloth,'#273f6a');
    for(const u of [.081,.12,.86,.901])F.patch(1,12,(t,v)=>cloth(u+t*.021,v,.002),pearl);
    for(const y of [.052,.095,.89,.929])F.patch(27,1,(u,v)=>cloth(u,y+v*.017,.002),pearl);
    for(let i=0;i<2;i++){
      F.local(tr(.019,i*.088+.085,.089,-.03,0,-.24),()=>lotus(F,[0,0,0],.052,'#d4b68f',pearl,pearl));
    }
    for(const z of [-.019,.037])sweep(F,[[-.098,.368,z,.044],[-.056,.416,z,.048],[.031,.437,z,.047],[.099,.41,z,.046],[.11,.353,z,.019]],0,'#253b62','silk',16,16);
    sweep(F,[[-.098,.396,.076],[-.033,.46,.074],[.084,.464,.067],[.122,.417,.068]],.006,pearl,'silk');
  });
}
function fan(F,a=.36,r=.286,c='#fff1d3'){
  const n=a>.5?16:9;
  const sheet=(u,v,l=0)=>{
    const b=a*(2*u-1),w=lerp(r*.283,r,v);
    return [sin(b)*w,cos(b)*w,.009*(1-cos(tau*u*n))*w/r+l];
  };
  F.patch(n*2,6,sheet,(u,v)=>mix(c,'#d5a873',(1-cos(u*n*tau))*.16),false,'silk');
  for(let i=0;i<=n;i++)line(F,[0,-.036,0],sheet(i/n,.994,.002),i===0||i===n?.0038:.0022,'#ce9b61','silk');
  F.patch(n*2,1,(u,v)=>sheet(u,.978+v*.022,.002),golden);
  line(F,[0,-.058,0],[0,.086,0],.012,'#ad7146');
  bead(F,[0,-.035,.015],.009,light);
  sweep(F,[[.002,r*.35,.015],[-.014,r*.537,.017],[0,r*.648,.019]],.003,leaf);
  petal(F,[-.011,r*.519,.019],.011,r*.135,-.9,leaf);
  lotus(F,[0,r*.612,.021],r*.22,'#e48298','#ffe1b4');
}
function mapFold(F){
  F.local(tr(.252,.94,.325,-.197,-.13,-.121),()=>{
    const at=(x,y,l=.002)=>[x,y,.32*abs(x)+l];
    for(const s of side){
      F.patch(2,2,(u,v)=>at(.145*u*s,.218*v-.04,0),'#f9de96',false,'cloth',s<0);
      F.patch(1,1,(u,v)=>at((.007+.125*u)*s,.19*v-.026),'#fff0bb',false,'cloth',s<0);
      for(const [x,y] of [[.094,.10],[.073,.063],[.112,.077]])oval(F,at(x*s,y,.004),[.02,.031,.0025],x>.1?'#748b49':'#98a54d','cloth',[0,-.316*s,0]);
      const block=(x0,y0,x1,y1,col,l)=>panel(F,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>at(x*s,y,l)),col);
      block(.032,.016,.119,.036,'#97a852',.004);
      block(.028,.056,.037,.096,'#783c2d',.007);
      for(const [y,n] of [[.091,.061],[.12,.046]])panel(F,[[0,y],[n*.84,y],[n,y+.019],[n*.67,y+.013],[0,y+.029]].map(([x,h])=>at(x*s,h,.01)),'#b5352b');
      block(.001,.045,.067,.053,'#b08547',.009);
    }
  });
}
function lute(F){
  F.local(tr(.145,.592,.286,0,-.094,-.277),()=>{
    oval(F,[0,0,-.027],[.129,.129,.063],'#9b5733','silk',null,28,18);
    ring(F,[0,0,.037],.115,.115,.01,'#bf7838','silk');
    oval(F,[0,0,.045],[.114,.114,.009],'#edb96e','cloth',null,32,12);
    ring(F,[0,0,.047],.109,.109,.003,'#ebaa50','silk');
    sweep(F,[[0,.111,.023,.024,.019],[0,.456,.023,.019,.016],[0,.82,.023,.017,.016],[0,.879,.023,.024,.016],[0,.889,.023,.003,.003]],0,'#bc763f','silk',12,22);
    line(F,[-.035,-.041,.061],[.035,-.041,.061],.006,'#77411e');
    for(const s of side){
      const y=s>0?.807:.749;
      line(F,[-.044*s,y,.024],[.066*s,y,.024],.008,'#834523');
      oval(F,[.067*s,y,.024],[.021,.013,.012],'#98552c');
      line(F,[.009*s,-.106,.064],[.006*s,y,.05],.0015,'#fff1bd','silk',5);
    }
    tassel(F,[.054,.806,.028],.172,'#b33636');bead(F,[0,-.104,.06],.009);
  });
}
function sampot(F,D){
  const color='#9c2e3a',thread='#e9a34d',dark='#722438';
  const sk=(y,a,l=0)=>{
    const b=curve((y-.22)/.44),dr=.0033*sin(a*15+1.9*y)-.043*curve((y-.665)/.036);
    const fall=gauss((y-.536)/.185);
    return [(.207+.008*b+.017*fall+dr+l)*sin(a),y,(.14+.013*b+.029*fall*max(0,-cos(a))+dr+l)*cos(a)];
  };
  F.patch(64,21,(u,v)=>sk(.196+.512*v,tau*u),color);
  for(const [y,h] of [[.211,.008],[.229,.004],[.248,.003],[.31,.005],[.321,.008],[.35,.004]])F.patch(64,1,(u,v)=>sk(y+v*h,tau*u,.003),thread,true);
  const row=(y,r,n,o)=>{for(let i=0;i<n;i++)F.patch(8,3,(u,v)=>{
    const a=tau*u,k=.68+.32*cos(2*a)**2,t=(v<.5?v*1.42:.54+.45*v)*k;
    return sk(y+cos(a)*t*r,(i+o)*tau/n+sin(a)*t*2.19/n,.004);
  },(u,v)=>v>.5?thread:dark,true)};
  for(let j=0;j<6;j++)row(.382+j*.055,.023,19,j%2*.5);
  row(.279,.027,22,0);row(.339,.009,37,0);
  F.patch(12,14,(u,v)=>sk(.185+.514*v,.209+u*.509,.012+.006*sin(u*PI)),shade(color,1.12));
  for(let i=0;i<10;i++)for(const s of side)F.patch(2,1,(u,v)=>sk(.194+.048*i+.044*abs(u*2-1)+.004*v,.463+s*u*.214,.019),thread);
  belt(F,D,.754,.027,'#ebb158','');flower(F,D.front(0,.767,.03),.033,golden,8,light);
  for(const y of [1.125,1.011,.897,.811])button(F,D,0,y,.012,'#c94f5d');
  brooch(F,D,.104,1.067,.034,golden,light);
  // Một quai liền qua vai, hai đầu gắn vào miệng túi.
  sweep(F,[[-.294,.641,.086],[-.26,.68,.014],[-.204,.748,-.05],[-.177,.872,-.072],
    [-.164,.969,-.109],[-.16,1.069,-.104],[-.146,1.135,-.069],[-.133,1.157,.024],
    [-.139,1.109,.119],[-.148,.957,.159],[-.162,.763,.127],[-.179,.665,.148]],
    .009,'#d69442','silk',9,47);
  F.local(tr(-.235,.585,.109,0,-.42,-.168),()=>{
    lathe(F,[[-.084,.047,.029],[-.077,.073,.046],[-.052,.081,.049],[.059,.082,.049],[.083,.078,.044],[.084,.001,.001]],'#c8863f','cloth',22);
    for(const y of [-.059,-.047,.054,.069])ring(F,[0,y,0],.08,.049,.005,'#f3bf68','silk',true,24);
    for(let i=-1;i<=1;i++){
      const a=.694*i;
      F.local(tr(.08*sin(a),.005,.049*cos(a),0,a*.52),()=>{
        panel(F,[[0,-.033,.002],[.027,0,.002],[0,.033,.002],[-.027,0,.002]],'#993643');flower(F,[0,0,.004],.013,'#f5c35c',5);
      });
    }
  });
}
const cast={
  coSen:['#80869e','#b0b4c7','#73778c','#503225',.45,'robe'],
  baHen:['#90274d','#ba5364','#39272a','#ad2b30',.58,'tailor'],
  anhAn:['#f8e6c1','#e2ac46','#37292a','#472f27',.272,'guide'],
  khachAoDaiDo:['#b21a2d','#9c1727','#fff6e9','#a71725',.184,'aodai'],
  khachTayNung:['#33365b','#373d60','#29283f','#28263e',.432,'tay'],
  khachKhmer:['#c1445a','#ae344d',null,'#613b28',.68,'sampot'],
  nvAoDaiDo:['#971730','#dba759','#fff4de','#9a2236',.198,'aodai'],
  nvAoTrangNau:['#764934','#d3b086','#55332a','#4e2e24',.438,'robe']
};
function costume(F,L,R,id,female){
  const [main,edge,pants,shoe,hem,style]=cast[id],d={main,edge,pants,shoe,hem,style,female,slit:style==='aodai'||style==='guide',wide:!female||style==='tailor'};
  const D=suit(F,d),hs=[L,R];
  if(style==='robe'){
    robeTrim(F,D,edge,id==='coSen');
    if(id!=='coSen')brooch(F,D,.102,1.02,.058,golden,light);
  }else D.collar(main,id==='khachAoDaiDo'?'#ffe9c9':edge);
  if(style==='tailor'){
    D.ribbon([[0,1.151],[.011,1.011],[.012,.849],[.006,.588]],.019,edge);
    for(let i=0;i<5;i++)button(F,D,.009,1.124-.108*i,.012,'#ffda9c');
    for(const i of [-1,1]){
      const x=i*.105;
      D.bodyPatch([[x-.056,.788],[x+.061,.788],[x+.055,.644],[x,.629],[x-.055,.645]],'#9d3457');
      D.ribbon([[x-.06,.783],[x,.778],[x+.06,.783]],.009,edge,'silk',.012);
    }
    for(const [x,y,k] of [[-.083,.968,.076],[-.13,1.061,.045],[-.092,.68,.052],[.094,1.016,.052]]){
      D.ribbon([[x,y],[x+.012,y-.021],[x+.006,y-.042]],.004,'#a8a467','silk',.013);
      petal(F,D.front(x+.014,y-.022,.016),.009,.036,1.19,'#95ae69',light);
      brooch(F,D,x,y,k,'#f79090',pearl);
    }
    sleeve(L,-1,[-.293,.887,.032],[-.335,.791,.092],main,.091,edge);
    for(const [x,y,z] of [[-.244,1.016,.084],[-.29,.905,.102]])L.local(tr(x,y,z,.31,-.21,.3),()=>lotus(L,[0,0,0],.044,'#f99391',pearl));
    sewing(L);fist(L,[-.363,.72,.121],-1,.062);
    sleeve(R,1,[.285,.861,.006],[.256,.842,.186],main,.079,edge);
    sweep(R,[[.25,.842,.202],[.241,.841,.272],[.231,.845,.328]],.035,skin,'cloth',12,8,[1,0,0]);drape(R);fingers(R,[.232,.853,.343],1,-1.34);
  }
  if(style==='guide'||style==='tay'){
    if(style==='guide'){
      belt(F,D,.779,.058,'#d99a2c','an');
      D.ribbon([[0,1.151],[-.072,1.124],[-.094,.886],[-.11,.613],[-.144,.278]],.012,golden);
      for(let i=0;i<5;i++)braided(F,D,-.079-i*.009,1.104-i*.101,0,golden);
    }else folkTrim(F,D);
    const band=style==='tay'?'folk':'gold';
    sleeve(L,-1,[-.292,.866,.026],[-.342,.904,.174],main,.114,main,band);offer(L);
    sleeve(R,1,[.278,.857,.021],[.297,.876,.161],main,.1,main,band);
    if(style==='guide'){
      sweep(R,[[.3,.874,.176,.044],[.311,.887,.254,.042],[.336,.924,.345,.04]],0,skin,'cloth',12,8,[1,0,0]);mapFold(R);fist(R,[.337,.934,.357],1,-.15);
    }else{
      sweep(R,[[.299,.874,.175,.044],[.28,.873,.244,.042],[.221,.881,.311,.037]],0,skin,'cloth',12,8,[1,0,0]);lute(R);fist(R,[.22,.881,.322],1,-.14);
    }
  }
  if(style==='sampot'){
    sampot(F,D);
    for(let i=0;i<2;i++){
      const s=side[i],f=hs[i];
      sleeve(f,s,[s*.248,.798,.08],[s*.083,.907,.24],main,.058,edge,'puff');namaste(f,s);
    }
  }
  if(style==='aodai'){
    const red=id==='khachAoDaiDo';
    brooch(F,D,.092,1.014,.059,red?'#ee8790':golden,red?'#ffd4ad':light);
    D.ribbon([[0,1.144],[-.102,1.108],[-.168,1.042]],.005,shade(main,.72));
    if(red){
      sleeve(L,-1,[-.229,.797,.039],[-.196,.703,.195],main,.091,edge);
      sleeve(R,1,[.233,.832,.034],[.145,.751,.185],main,.082,edge);
      L.local(tr(-.156,.684,.243,-.008,.026,-.348),()=>fan(L));
      tassel(L,[-.176,.629,.243],.125,'#ad2432');
      fist(L,[-.166,.676,.255],-1,-.33);fingers(R,[.104,.72,.235],1,-.695);
    }
  }
  if(['coSen','nvAoDaiDo','nvAoTrangNau'].includes(id)){
    tray(F,id);carrying(L,-1,d,id);carrying(R,1,d,id);
  }
}
// Tham số màu lấy từ danh mục đang dùng. Không thay quyền sở hữu hoặc cấp mở khóa.
function apparel(F,d,c,ao,female){
  const kind=d.style,robe=kind==='coban',aoDai=kind==='aodai'||kind==='aodaiNam',formal=['airport','boss'].includes(kind),biz=kind==='congso';
  const main=robe?ao?.color||'#818a9d':c.jacket||c.coat||c.shirt||c.main||'#676b71';
  const edge=robe?ao?.trim||'#52647b':c.trim||c.gold||c.lapel||shade(main,.77);
  const isSilk=aoDai||formal,lining=c.tie||c.accent||c.gold||edge;
  const hem=aoDai?(female?max(.171,(d.hem||.1)+.072):.26):robe?.327:formal?.576:biz?.678:.567;
  const D=suit(F,{style:robe?'robe':aoDai?'aodai':formal?'vest':biz?'office':'shirt',main,edge,hem,slit:aoDai,pants:c.pants||'#434655',shoe:c.shoe||'#402924',short:!robe&&!aoDai,wide:!female&&aoDai,female});
  if(robe){
    robeTrim(F,D,edge,false);belt(F,D,.736,.054,edge,'robe');
  }else if(aoDai){
    D.collar();
    if(female){
      D.ribbon([[.02,1.141],[-.123,1.071],[-.166,1.008]],.006,edge);
      if(d.motif==='cloud'){
        for(const [x,y,w] of [[.049,1.041,.041],[-.093,.491,.042],[.071,.326,.055],[-.076,.375,.035]]){
          F.local(tr(...D.front(x,y,.013),0,x*3.2,.214),()=>{
            for(const i of [-1,0,1])sweep(F,[[i*w,-w*.2,0],[(i-.24)*w,w*.01,.001],[(i+.24)*w,.21*w,0],[(i+.55)*w,0,0]],.003,c.cloud,'silk');
            flower(F,[0,.031,.007],w*.603,c.flower,5,golden);
          });
        }
      }else{
        for(const [x,y,w] of [[.092,1.027,.061],[-.112,.524,.074],[.008,.409,.088],[.088,.31,.059]]){
          brooch(F,D,x,y,w,c.petal2,c.petal);
          D.ribbon([[x,y],[x+.021,y-.052],[x-.008,y-.109]],.004,c.leaf);
          petal(F,D.front(x+.019,y-.048,.017),.012,.041,-1.176,c.leaf);
        }
      }
    }else{
      D.ribbon([[.04,1.152],[-.082,1.106],[-.164,1.028],[-.184,.976]],.009,c.gold);
      for(const [x,y] of [[-.052,1.117],[-.133,1.061]])braided(F,D,x,y,-.78,c.gold);
      D.stripe(hem+.038,.006,c.gold);
      for(const [x,y] of [[.074,.988],[-.052,.468],[.064,.386]]){
        const p=D.front(x,y,.013);F.local(tr(...p,0,x*3.74,0),()=>{
          ring(F,[0,0,0],.04,.04,.0024,c.gold,'silk');lotus(F,[0,-.018,.005],.043,c.gold,pearl);
        });
      }
    }
  }else if(kind==='staff'){
    D.collar(main,lining);D.stripe(hem+.024,.009,lining);
    D.ribbon([[0,1.163],[0,.601]],.015,c.trim);
    for(let j=0;j<5;j++)button(F,D,0,1.11-.105*j,.0078,c.accent);
    D.bodyPatch([[.038,1.025],[.14,1.025],[.14,.96],[.038,.96]],'#fff8dd',.013);
    D.bodyPatch([[.038,1.023],[.14,1.023],[.14,1.006],[.038,1.006]],c.accent,.016);
    for(const y of [.988,.978])D.ribbon([[.055,y],[.121,y]],.0027,lining,'cloth',.017);
  }else{
    if(formal){
      D.bodyPatch([[-.084,1.153],[.084,1.153],[0,.842]],c.shirt);
      for(const s of side){
        D.bodyPatch([[s*.079,1.144],[s*.138,1.085],[s*.095,1.058],[s*.132,1.048],[0,.833]],shade(main,1.48),.011);
        D.ribbon([[s*.08,1.143],[s*.063,1.054],[0,.842]],.005,edge,'silk',.014);
        D.ribbon([[s*.069,.71],[s*.139,.728]],.018,shade(main,1.42),'silk',.01);
        if(kind==='airport')button(F,D,s*.042,.755,.009,c.trim);
      }
      for(let i=0;i<2;i++)button(F,D,0,.815-i*.107,.011,edge);
      if(kind==='airport')D.bodyPatch([[.117,1.026],[.171,1.026],[.171,.997],[.117,.997]],c.badge,.018);
      else brooch(F,D,.12,1.017,.037,c.badge,light);
    }else{
      // Thắt lưng ôm mặt cạp, bo cả hai mép.
      const h=female?.044:.049, mid=.689, x=female?.025:.029;
      F.patch(64,10,(u,v)=>{
        const a=tau*u,y=mid+h*(v-.5);
        const r=.005+.0029*sin(v*PI)**.48+.0025*(1-v);
        const p=D.at(y,a,r);
        return p;
      },c.belt,true,'silk');
      for(const sign of side){
        F.patch(64,3,(u,v)=>D.at(mid+sign*h*.5-sign*.0014*v,u*tau,.005+.0025*(sign<0?1:0)-.012*v),c.belt,true,'silk');
      }
      D.bodyPatch([[-x,mid+.014],[x,mid+.014],[x,mid-.014],[-x,mid-.014]],c.buckle,.011,'gold');
      D.ribbon([[0,1.128],[0,.728]],.005,'#c1afa0');
    }
    D.collar(c.shirt,c.shirt);
    for(const s of side)D.bodyPatch([[s*.074,1.161],[s*.094,1.087],[s*.066,1.054],[0,1.117]],'#fff9ec',.018);
    if(female){
      for(const s of side){
        oval(F,D.front(s*.039,1.107,.035),[.048,.021,.016],lining,'silk',[.086,.1*s,.267*s]);
        D.ribbon([[0,1.106],[.016*s,1.053],[s*.037,.991]],.026,lining,'silk',v=>.031-.018*curve(v));
      }
      bead(F,D.front(0,1.105,.047),.017,golden);
    }else{
      const y=formal?.881:.751;
      D.bodyPatch([[-.013,1.09],[.013,1.09],[.024,y+.028],[0,y],[-.024,y+.028]],lining,.024);
      D.bodyPatch([[-.029,1.117],[.029,1.117],[.015,1.083],[-.015,1.083]],shade(lining,.79),.027);
    }
  }
  F.surface={at:D.at,front:D.front,cut:D.cut};
  return [main,edge,robe?.103:aoDai?.084:.068,isSilk];
}
function playerSleeve(F,[main,edge,r,shiny]){
  const material=shiny?'silk':'cloth';
  lathe(F,[[-.501,.047],[-.497,r],[-.463,r*.98],[-.292,.071],[-.245,.066],[-.112,.072],[0,.071],[.036,.056],[.059,.027],[.061,.002]],main,material,22,22);
  lathe(F,[[-.506,.05],[-.502,r+.002],[-.483,r+.003],[-.481,r-.002]],edge,'silk',24);
}
function playerHand(F,s,hold){
  lathe(F,[[-.588,.028],[-.532,.038],[-.45,.044]],skin,'cloth',14);
  if(hold)fist(F,[0,-.566,.012],s);else fingers(F,[0,-.558,0],s,-.066*s);
}
function hat(F,id,d,c){
  const col=d.c||{};
  if(['non_la','nonLaF','mu_nonlabt'].includes(id)){
    const cone=c||col.hat||'#e8d5a2',strap=col.strap||'#af4751';
    lathe(F,[[1.638,.507],[1.653,.512],[1.992,.019],[2.001,.002]],(u,t)=>shade(cone,.93+.053*cos(24*tau*u)),'cloth',72);
    ring(F,[0,1.649,0],.51,.51,.009,'#c28842','silk',true,72);
    for(const s of side)sweep(F,[[s*.400,1.708,.071],[s*.348,1.521,.081],[s*.286,1.282,.117],[s*.081,1.189,.11],[0,1.184,.101]],.01,strap,'silk',9,22);
    bead(F,[0,1.182,.105],.016,strap,'silk');
  }else if(['khan_van','khanVanF','khanDong','mu_khandong'].includes(id)){
    const M=tr(0,-.004,.014).scale(vec(1.042,1,1.049));
    F.local(M,()=>turban(F,(id==='khanVanF'||id==='khanDong')?col.khan:c||'#242333',false,id==='khanVanF'));
    if(id==='khanVanF')F.local(tr(-.25,1.686,.256,0,-.717,0),()=>lotus(F,[0,-.03,0],.076,golden,light));
  }else if(id==='mu_ni'){
    F.patch(36,16,(u,t)=>[.348*cos(t*1.56)*sin(u*tau),1.528+.366*sin(t*1.56),-.018+.353*cos(t*1.56)*cos(tau*u)],c,true);
    ring(F,[0,1.553,-.018],.346,.35,.024,shade(c,.76),'cloth',true);
    oval(F,[0,1.893,-.02],.073,c);
  }else if(id==='mu_tramsen'||id==='lotus'){
    F.local(tr(-.299,1.558,.157,0,-.89,.19),()=>{lotus(F,[0,-.051,0],.106,c||rose,'#ffe9c9');tassel(F,[-.026,-.048,.009],.105,golden)});
  }else if(id==='flower')F.local(tr(-.291,1.57,.154,0,-.91,.23),()=>flower(F,[0,0,.015],.052,col.pin||col.accent||rose));
}
function heldObject(F,k,c){
  // Vị trí bàn tay phải trong hệ trục vai. Bù lại góc dang mặc định.
  F.local(tr(0,-.573,.017,0,0,.3),()=>{
    if(k==='quat')F.local(tr(0,0,.049,0,.25,.36),()=>fan(F,.835,.298,c));
    if(k==='sen'){
      sweep(F,[[-.011,-.068,0],[0,0,0],[-.054,.189,.063],[-.062,.274,.11]],.009,leaf);
      F.local(tr(-.061,.242,.114,.37,0,.23),()=>bud(F,0,0,0,.128));
      petal(F,[-.042,.173,.058],.029,.113,-.93,'#7a9c4f');
    }
    if(k==='chuong'){
      line(F,[0,-.152,0],[0,.062,0],.014,brown);
      lathe(F,[[-.208,.066],[-.193,.069],[-.162,.046],[-.122,.036],[-.112,.011]],c,'gold',28);
      bead(F,[0,-.207,0],.022,'#8b5f29');ring(F,[0,-.19,0],.065,.065,.004,light,'gold',true);
    }
    if(k==='tinhbinh'){
      lathe(F,[[-.219,.002],[-.212,.053],[-.154,.076],[-.101,.063],[-.044,.027],[.043,.019],[.062,.032]],c,'silk',26,23);
      ring(F,[0,-.101,0],.062,.062,.004,golden,'gold',true);
      for(const t of [-.63,.084,.69])F.local(tr(0,.042,0,0,0,t),()=>{
        sweep(F,[[0,0,0],[-.012,.144,0],[.032,.257,0]],.004,'#74733c');
        for(let j=0;j<4;j++)petal(F,[j*.008-.011,.106+j*.036,0],.013,.079,j%2?-.671:.567,leaf);
      });
    }
    if(k==='den'||k==='densen'){
      const x=-.156;
      line(F,[.024,-.042,-.05],[x,.276,.278],.009,brown);line(F,[x,.276,.278],[x,.163,.278],.004,brown);
      if(k==='den'){
        oval(F,[x,.07,.278],[.095,.113,.095],c,'glow',null,24,12);
        for(const h of [-.029,.169])ring(F,[x,h,.278],.048,.048,.009,golden,'gold',true);
        for(let i=0;i<8;i++)F.local(tr(x,.07,.278,0,i*PI/4),()=>sweep(F,[[0,-.095,.051],[0,0,.097],[0,.095,.051]],.002,light,'gold',5,11));
      }else{
        for(let j=0;j<8;j++)F.local(tr(x,0,.278,0,j*tau/8),()=>oval(F,[0,.049,.06],[.044,.091,.025],c,'glowPink',[.51,0,0]));
        bead(F,[x,.104,.278],.069,pearl,'glow');
      }
      tassel(F,[x,-.032,.278],.115,golden);
    }
    if(k==='o'){
      line(F,[0,-.02,0],[-.072,0,.047],.013,brown);
      F.local(tr(-.072,0,.047,.066,0,.049),()=>{
        line(F,[0,-.081,0],[0,1.733,0],.011,brown);
        lathe(F,[[1.418,.726],[1.478,.613],[1.664,.186],[1.697,.001]],(u,v)=>shade(c,1+.09*sin(20*tau*u)),'silk',60);
        for(let i=0;i<20;i++){
          const a=i*tau/20;
          sweep(F,[[0,1.685,0],[.303*sin(a),1.601,.303*cos(a)],[.725*sin(a),1.418,.725*cos(a)]],.005,light,'silk',5,10);
        }
        ring(F,[0,1.418,0],.725,.725,.006,golden,'gold',true,60);
      });
    }
  });
}
function accessory(F,id,c){
  if(id==='canhsen')for(let i=0;i<9;i++){
    const a=tau*i/9;
    F.local(tr(.512*sin(a),.08+.05*(i%3),.512*cos(a),.659,a,.513),()=>petal(F,[0,0,0],.048,.165,0,[c,'#fff6ee'],null,'glowPink'));
  }
  if(id==='tuongvan')for(let i=0;i<5;i++){
    F.local(tr(0,0,0,0,i*tau/5),()=>{
      for(const j of [-1,0,1])oval(F,[.123*j,.102,.44],[.111,.058+(j===0?.034:0),.094],c,'sheer');
    });
  }
  if(id==='hq99'){
    ring(F,[0,.025,0],.42,.42,.011,c,'glow',true);
    for(let i=0;i<16;i++)F.local(tr(0,0,0,1.207,i*tau/16,0),()=>petal(F,[0,.222,.036],.08,.182,0,['#f5a589',c],null,'glowPink'));
  }
}
function mantle(F,D,c){
  const pos=(s,t,d=0,k=1)=>{
    const y=1.09-.482*t-.069*s,a=1.035-2.11*t+s*.509;
    return D.at(y,k<0&&D.cut?PI-a:a,.014+.004*cos(PI*s)+d);
  };
  for(const k of [1,-1]){
    const face=(s,t,d=0)=>{let p=pos(s,t,d,k);if(!D.cut)p[2]*=k;return p};
    F.patch(9,27,(u,v)=>face((u-.5)*1.38,v),c,false,'silk');
    for(const j of [-1,1])F.patch(1,26,(u,v)=>face(.637*j+u*.046,v,.002),light);
    for(const j of [.23,.47,.71,.955])F.patch(13,1,(u,v)=>face((u-.5)*1.36,j+v*.009,.002),'#963e18');
  }
  oval(F,[.127,1.125,0],[.08,.044,.121],c,'silk',[0,0,-.2]);
  ring(F,D.front(.065,1.011,.03),.026,.026,.005,golden);
}
function drawBeads(F,D,l,big){
  // Tràng bồ đề gồm 108 hạt, đeo thành hai vòng.
  for(let k=0;k<(big?2:1);k++){
    const n=big?54:32,drop=k?.137:big?.092:.129;
    // (22/12/2026) Dây vắt sau gáy và qua đỉnh vai sát chân cổ (y≈1.17, áo hẹp ≈ .12) rồi mới võng xuống trước ngực,
    // góc dồn về giữa ngực — không cắt ngang khớp vai (x ≈ .18) nên không chui vào tay áo. Hạt rải đều theo chiều dài dây.
    // Vòng chữ U gọn quanh chân cổ (theo phác thảo 22/12): đáy dừng ở trên ngực; vòng ngoài của chuỗi 108 hạt thấp hơn một chút.
    const top=1.172-.004*k,low=(big?1.045:1.035)-(k?.045:0);void drop;
    const raw=t=>{
      const a=t*tau,f=max(0,cos(a))**1.3;
      return D.at(lerp(top,low,f),a-.35*sin(2*a),l+k*.007+.004*(1-f));
    };
    const S=240,acc=[0];let prev=raw(0);
    for(let i=1;i<=S;i++){const c=raw(i/S);acc.push(acc[i-1]+Math.hypot(c[0]-prev[0],c[1]-prev[1],c[2]-prev[2]));prev=c}
    const point=t=>{
      const want=(t%1)*acc[S];let j=1;while(j<S&&acc[j]<want)j++;
      return raw((j-1+(want-acc[j-1])/((acc[j]-acc[j-1])||1))/S);
    };
    for(let i=0;i<n;i++){
      const p=point(i/n),q=point((i+1)/n);
      line(F,p,q,.0026,'#ccaf92','silk',4);
      oval(F,p,big?.0104:.0157,'#fff8eb','silk',null,big?8:10,big?5:7);
    }
    if(!big||k===1){
      const p=point(0);p[1]-=.006;p[2]+=.006;tassel(F,p,.099,'#f6cb98');
    }
  }
}
function geo(key,draw){
  return cached(key,()=>{const f=new Form();draw(f);return f.build()});
}
function frame(){
  const ch=group(),pose=group(ch),head=group(pose),hw=group(head);
  head.position.y=1;hw.position.y=-1;
  const [leftArm,rightArm]=side.map(s=>{
    const a=group(pose);a.position.set(s*.176,1.087,0);a.rotation.z=s*.3;
    a.userData.sleeve=group(a);a.userData.hand=group(a);return a;
  });
  const beads=group(pose),mB=std(.55,{metalness:.07});beads.material=mB;beads.visible=false;
  const legU=legUni();
  ch.userData={legU,pose,head,hw,leftArm,rightArm,faceG:group(hw),hairG:group(hw),hatG:group(hw),halo:group(hw),
    dress:group(pose),khoacG:group(pose),held:group(rightArm),fx:group(ch),beads,mats:{beads:mB,set:matSet(legU)},look:{},bun:null,
    hatCasual:false,heldCasual:false,sitting:false,inHall:false,face:null,lips:group(hw)};
  return ch;
}
function facial(u,id,female,H){
  clear(u.faceG);clear(u.hairG);
  const key=id+':'+female;
  const list=geo('face:'+key,F=>portrait(F,id,female));
  u.face=meshes(list,u.faceG)[0];u.lips.visible=female;
  meshes(geo('hair:'+key+':'+H,F=>hair(F,H,female,id)),u.hairG);
  u.bun=null;
  if(id==='player'&&female){
    u.bun=group(u.hairG);meshes(geo('knot:'+H,F=>knot(F,H)),u.bun);
  }
}
function cut(phuc,aoId,female){
  const d=ITEMS[phuc].design||{style:'coban'},c=d.c||{},ao=ITEMS[aoId]?.slot==='ao'?ITEMS[aoId]:ITEMS.ao_lam;
  const key=phuc+'|'+(d.style==='coban'?aoId:'');
  return cached('cut:'+key,()=>{
    const body=new Form(),arm=new Form();body.lower=true;
    const pars=apparel(body,d,c,ao,female);playerSleeve(arm,pars);
    return {body:body.build(),arm:arm.build(),D:body.surface,key};
  });
}
export function createAvatar(eq=DEFAULT_EQUIP){
  const ch=frame();setLook(ch,eq);return ch;
}
/** Giữ mã trang phục, điều kiện giới tính, cờ chính điện và khớp xoay của trò chơi. */
export function setLook(ch,rawEq){
  const keepA=ACTIVE;ACTIVE=ch.userData.mats.set;try{setLookIn(ch,rawEq)}finally{ACTIVE=keepA}
}
function setLookIn(ch,rawEq){
  const eq={...DEFAULT_EQUIP,...(rawEq||{})},u=ch.userData,L=u.look,gt=eq.gt==='nu'?'nu':'nam',female=gt==='nu';
  const phuc=ITEMS[eq.phuc]?.slot==='phuc'&&ITEMS[eq.phuc].gender===gt?eq.phuc:gt+'_coban';
  const d=ITEMS[phuc].design||{},aoId=ITEMS[eq.ao]?.slot==='ao'?eq.ao:'ao_lam';
  const o=cut(phuc,aoId,female);
  if(L.npc){
    for(const a of [u.leftArm,u.rightArm]){a.rotation.set(0,0,Math.sign(a.position.x)*.3);clear(a.userData.sleeve)}
    delete L.npc;
  }
  if(L.dress!==o.key){
    L.dress=o.key;clear(u.dress);meshes(o.body,u.dress);
    for(const a of [u.leftArm,u.rightArm]){clear(a.userData.sleeve);meshes(o.arm,a.userData.sleeve)}
    facial(u,'player',female,'#342321');u.builtinHead=d.head||null;
  }
  const hatId=u.builtinHead?null:ITEMS[eq.mu]?.slot==='mu'&&(!ITEMS[eq.mu].gender||ITEMS[eq.mu].gender===gt)?eq.mu:null;
  const covered=u.builtinHead||hatId;
  const hatKey=o.key+'|'+(covered||'');
  if(L.hat!==hatKey){
    L.hat=hatKey;clear(u.hatG);const which=covered||d.pin;
    if(which)meshes(geo('hat:'+hatKey,F=>hat(F,which,d,hatId?ITEMS[hatId].color:null)),u.hatG);
  }
  u.hatCasual=covered==='nonLaF'||CASUAL_HATS.includes(hatId);
  u.bunCovered=['khanDong','khanVanF','nonLaF','khan_van'].includes(covered)||BUN_COVER.includes(hatId);
  const cam=ITEMS[eq.cam]?.slot==='cam'?eq.cam:null;
  if(L.cam!==cam){
    L.cam=cam;clear(u.held);
    if(cam)meshes(geo('held:'+cam,F=>heldObject(F,ITEMS[cam].design?.kind,ITEMS[cam].color)),u.held);
    for(const a of [u.leftArm,u.rightArm]){
      const s=-Math.sign(a.position.x),hold=a===u.rightArm&&!!cam;
      clear(a.userData.hand);meshes(geo('hand:'+s+':'+hold,F=>playerHand(F,s,hold)),a.userData.hand);
    }
  }
  u.heldCasual=cam==='cam_o';u.hasHeld=!!cam;
  const hao=ITEMS[eq.hao]?.slot==='hao'?eq.hao:null;
  if(L.hao!==hao){
    L.hao=hao;clear(u.fx);clear(u.halo);
    if(hao){
      meshes(geo('fx:'+hao,F=>accessory(F,ITEMS[hao].design?.kind,ITEMS[hao].color)),u.fx,false);
      if(hao==='hao_hq99')meshes(geo('halo',F=>{for(const [r,w] of [[.422,.01],[.451,.004]])ring(F,[0,1.486,-.364],r,r,w,'#ffde6d','halo',false,64)}),u.halo,false);
    }
  }
  const kh=ITEMS[eq.khoac]?.slot==='khoac'?eq.khoac:null;
  if(L.kh!==kh||L.coatFit!==o.key){
    L.kh=kh;L.coatFit=o.key;clear(u.khoacG);
    if(kh)meshes(geo('coat:'+kh+o.key,F=>{F.lower=true;mantle(F,o.D,ITEMS[kh].color)}),u.khoacG);
  }
  const tr=ITEMS[eq.trang],beadKey=o.key+'|'+!!kh+'|'+!!tr?.big;
  u.beads.visible=tr?.slot==='trang';
  if(u.beads.visible){
    if(L.beadKey!==beadKey){
      L.beadKey=beadKey;clear(u.beads);
      const list=geo('beads:'+beadKey,F=>drawBeads(F,o.D,kh?.031:.018,tr.big));
      for(const obj of meshes(list,u.beads))obj.material=u.mats.beads;
    }
    u.mats.beads.color.set(tr.color);
  }
  updateHall(ch,!!u.inHall);
}
/** Nhân vật phụ giữ vai trò theo id. Euler đầu vào là mốc đứng yên.
 *  Bù góc trong nhóm con để tay và đạo cụ luôn cùng chuyển động. */
export function createSideNpc(spec){
  const id=spec.id;
  if(!Object.hasOwn(cast,id))return createAvatar({gt:spec.gender});
  const ch=frame(),keepA=ACTIVE;ACTIVE=ch.userData.mats.set;try{return sideNpcIn(spec,ch)}finally{ACTIVE=keepA}
}
function sideNpcIn(spec,ch){
  const id=spec.id,female=!['anhAn','khachTayNung'].includes(id),u=ch.userData;
  const H=spec.hairColor??(id==='baHen'?'#bbaa9f':'#3a2622');
  facial(u,id,female,H);
  if(!female)meshes(geo('khan:'+id,F=>turban(F,id==='anhAn'?'#302729':'#333656',id==='khachTayNung')),u.hatG);
  const shape=cached('npc:'+id,()=>{
    const body=new Form(),l=new Form(),r=new Form();body.lower=true;costume(body,l,r,id,female);
    return {body:body.build(),L:r.build(),R:l.build()};
  });
  meshes(shape.body,u.dress);
  for(const [a,k] of [[u.leftArm,'L'],[u.rightArm,'R']]){
    const [x,z]=spec.arms?.[k]||[0,0];a.rotation.set(x,0,z);
    const bind=group(a.userData.sleeve);
    bind.quaternion.copy(a.quaternion).invert();bind.position.copy(a.position).negate().applyQuaternion(bind.quaternion);
    meshes(shape[k],bind);
  }
  u.look={npc:id};ch.name=id;return ch;
}
/** Vào chính điện: cất nón/mũ đi đường và ô; búi tóc ẩn khi mũ che. */
export function updateHall(ch, inHall) {
  const u = ch.userData; u.inHall = inHall;
  const hatOn = !(inHall && u.hatCasual); u.hatG.visible = hatOn;
  if (u.bun) u.bun.visible = !(hatOn && u.bunCovered);
  u.held.visible = !(inHall && u.heldCasual) && u.heldShown !== false;
}
/** Ẩn/hiện vật cầm tay (khi tay đang chắp, cầm dụng cụ…). */
export function setHeldVisible(ch, v) { const u = ch.userData; u.heldShown = v; u.held.visible = v && !(u.inHall && u.heldCasual); }
/** Hiệu ứng chuyển động nhẹ cho hào quang / cánh sen. */
export function animateAvatar(ch, t) { const u = ch.userData; if (u.fx.children.length) { u.fx.rotation.y = t * .35; u.fx.position.y = Math.sin(t * 1.4) * .03; } if (u.halo.children.length) u.halo.rotation.z = 0; animateLevelAura(u, t); }
export function setAuraVisible(ch, v) { const u = ch.userData; u.fx.visible = v; u.halo.visible = v; u.auraOn = v; if (u.lvAura) u.lvAura.visible = v; }

// ---------------------------------------------------------------------
// HÀO QUANG THEO CẤP (13/11/2026): tự có từ cấp 50, mạnh dần mỗi 10 cấp (50 · 60 · 70 · 80 · 90 · 99).
// Cấp 50 sáng quanh đầu; mỗi mốc sau lan xuống thêm một vùng (vai → ngực → thân → chân) và sáng hơn; cấp 99 sáng toàn thân
// + vầng sáng lớn + đốm sáng bay lên. Quầng sáng = sprite cộng sáng (luôn quay về camera), không đổ bóng, không chắn nhìn.
// Toạ độ theo khung nhân vật (chưa nhân scale): đầu ≈ 1.5, vai .95, ngực .72, thân .48, chân .22.
// ---------------------------------------------------------------------
let AURA_TEX = null;
function auraTex() {
  if (AURA_TEX) return AURA_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,240,200,.75)'); g.addColorStop(.6, 'rgba(255,214,140,.22)'); g.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); AURA_TEX = new THREE.CanvasTexture(c); AURA_TEX.colorSpace = THREE.SRGBColorSpace; return AURA_TEX;
}
export const auraTierFor = level => level >= 99 ? 6 : level >= 90 ? 5 : level >= 80 ? 4 : level >= 70 ? 3 : level >= 60 ? 2 : level >= 50 ? 1 : 0;
// [y, cỡ, độ sáng] — mỗi bậc dùng `tier` dòng đầu (đầu luôn có), cỡ/độ sáng tăng theo bậc.
// Quầng to hơn thân người (thân che phần giữa, phần tràn ra ngoài viền mới là ánh sáng nhìn thấy).
const AURA_SPOTS = [[1.5, 2.0, .6], [1.0, 2.0, .42], [.74, 2.1, .38], [.5, 2.15, .36], [.27, 2.0, .34], [.08, 1.8, .3]];
/** Đặt hào quang theo cấp cho nhân vật (người chơi, đồng tu, xem trước). Chỉ dựng lại khi đổi bậc. */
export function setLevelAura(ch, level) {
  const u = ch.userData, tier = auraTierFor(Number(level) || 0); if (u.auraTier === tier) return; u.auraTier = tier;
  if (!u.lvAura) { u.lvAura = new THREE.Group(); ch.add(u.lvAura); }
  for (const c of [...u.lvAura.children]) { u.lvAura.remove(c); c.material?.dispose(); }
  u.lvAura.visible = u.auraOn !== false; if (!tier) return;
  const k = .75 + tier * .1, col = tier >= 6 ? '#fff4d6' : tier >= 4 ? '#ffe2a0' : '#ffd27a';
  // Hai lớp mỗi vùng: lõi cộng sáng (rực khi trời tối) + lớp vàng ấm trộn thường (vẫn thấy rõ dưới nắng / nền trời sáng).
  const spr = (y, s, a, c = col, add = true) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex(), color: c, transparent: true, opacity: a, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.position.y = y; m.scale.setScalar(s); m.renderOrder = add ? 6 : 5; m.userData = { y, s, a }; u.lvAura.add(m); return m; };
  AURA_SPOTS.slice(0, tier).forEach(([y, s, a], i) => { const sc = s * (i ? .9 + tier * .03 : k); spr(y, sc * 1.15, Math.min(.55, a * k * .7), tier >= 6 ? '#ffd86a' : '#f0b440', false); spr(y, sc, Math.min(.95, a * k)); });
  if (tier >= 2) spr(1.5, 2.6 * k, .22 * k, '#ffcf5a', false); // quầng ngoài quanh đầu
  if (tier >= 6) { spr(.85, 3.6, .28, '#ffe08a', false); spr(.85, 3.2, .3, '#fff8e6'); for (let i = 0; i < 10; i++) { const m = spr(0, .18, .9, '#fff2c0'); m.userData.spark = { ph: i / 10, r: .45 + (i % 3) * .12, a: i / 10 * Math.PI * 2 }; } }
}
function animateLevelAura(u, t) {
  if (!u.lvAura || !u.lvAura.children.length || !u.lvAura.visible) return;
  for (const m of u.lvAura.children) { const d = m.userData;
    if (d.spark) { const p = (t * .35 + d.spark.ph) % 1; m.position.set(Math.cos(d.spark.a + t * .6) * d.spark.r, .1 + p * 2.0, Math.sin(d.spark.a + t * .6) * d.spark.r); m.material.opacity = Math.sin(p * Math.PI) * .85; continue; }
    const w = 1 + Math.sin(t * 1.6 + d.y * 2) * .06; m.scale.setScalar(d.s * w); m.material.opacity = d.a * (.85 + Math.sin(t * 2.1 + d.y * 3) * .15); }
}

// ---------------------------------------------------------------------
// ĐÁM ĐÔNG (22/12/2026): dựng sẵn một vai nhân vật phụ ở độ mịn `detail` rồi gộp thành MỘT hình học cho mỗi chất liệu
// (đã áp sẵn tư thế tay theo spec.arms), để cảnh vẽ cả đám đông bằng InstancedMesh: ít lệnh vẽ, ít tam giác.
// Trả về [{ geometry, material }] — chân ở y≈0, mặt hướng −Z như nhân vật trong trò chơi. Dùng lại theo (id, detail).
// ---------------------------------------------------------------------
const bakedNpc=new Map();
export function bakeSideNpc(spec,detail=.3){
  const key=spec.id+'|'+detail;if(bakedNpc.has(key))return bakedNpc.get(key);
  // spec.equip: khách dựng từ trang phục người chơi (vd. áo dài) — tay theo spec.arms, cất nón như khi vào chính điện.
  const keep=DETAIL;DETAIL=detail;let ch;try{ch=spec.equip?createAvatar({...DEFAULT_EQUIP,trang:null,...spec.equip}):createSideNpc(spec)}finally{DETAIL=keep}
  if(spec.equip){const u=ch.userData;
    if(spec.namaste){ // chắp tay trước ngực như khách Khmer: tay áo theo màu trang phục, hai bàn tay áp vào nhau (dựng sẵn trong thân)
      const c=ITEMS[spec.equip.phuc]?.design?.c||{},main=c.main||'#eee7d7',edge=c.trim||main;
      for(const a of [u.leftArm,u.rightArm])a.visible=false;
      meshes(geo('namaste:'+spec.equip.phuc,F=>{for(const s of side){sleeve(F,s,[s*.248,.798,.08],[s*.083,.907,.24],main,.058,edge);namaste(F,s)}}),u.dress);
    }else for(const [a,k] of [[u.leftArm,'L'],[u.rightArm,'R']]){const [x,z]=spec.arms?.[k]||[0,0];a.rotation.set(x,0,z)}
    updateHall(ch,true)}
  ch.updateMatrixWorld(true);const byMat=new Map();
  ch.traverseVisible(o=>{if(!o.isMesh)return;const g=o.geometry.clone().applyMatrix4(o.matrixWorld),mt=MAT[o.name]||o.material;if(!byMat.has(mt))byMat.set(mt,[]);byMat.get(mt).push(g)});
  const out=[];
  for(const [material,list] of byMat){
    let nv=0,ni=0;for(const g of list){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
    const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),col=new Float32Array(nv*3),lw=new Float32Array(nv),lo=new Float32Array(nv),idx=new Uint32Array(ni);let ov=0,oi=0;
    for(const g of list){const n=g.attributes.position.count;pos.set(g.attributes.position.array,ov*3);nor.set(g.attributes.normal.array,ov*3);
      if(g.attributes.color)col.set(g.attributes.color.array,ov*3);else col.fill(1,ov*3,(ov+n)*3);if(g.attributes.leg)lw.set(g.attributes.leg.array,ov);if(g.attributes.low)lo.set(g.attributes.low.array,ov);
      if(g.index)for(let i=0;i<g.index.count;i++)idx[oi++]=g.index.array[i]+ov;else for(let i=0;i<n;i++)idx[oi++]=ov+i;
      ov+=n;g.dispose()}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));geometry.setAttribute('normal',new THREE.BufferAttribute(nor,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(col,3));geometry.setAttribute('leg',new THREE.BufferAttribute(lw,1));geometry.setAttribute('low',new THREE.BufferAttribute(lo,1));geometry.setIndex(new THREE.BufferAttribute(idx,1));geometry.computeBoundingSphere();
    out.push({geometry,material});
  }
  out.kneel=extentsOf(out.map(o=>o.geometry),...LEG_POSE.kneel);
  bakedNpc.set(key,out);return out;
}
