// Bake the high-frequency part of the existing MakeHuman hand charts.
// The two hands share a layout after reflection. Work in the original
// 2048-square UV space with +Y towards the top, like the mesh itself.
// R is small-scale relief, G is warmth, B is the nail mask.
import {readFileSync,writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';

const side=1024,scale=side/416;
const data=Buffer.alloc(side*side*3);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const bell=t=>Math.exp(-t*t);
const byte=x=>Math.round(255*clamp(x));
for(let i=0;i<data.length;i+=3)data[i]=data[i+1]=128;

function paint(x,y,w,h,brush){
  const cx=(x-1152)*scale,cy=side-y*scale;
  for(let j=Math.max(0,Math.floor(cy-h*scale));j<Math.min(side,cy+h*scale);j++){
    for(let i=Math.max(0,Math.floor(cx-w*scale));i<Math.min(side,cx+w*scale);i++){
      const at=(j*side+i)*3;
      const [high,warm,nail=0]=brush((i+.5-cx)/scale,(cy-j-.5)/scale);
      data[at]=byte(data[at]/255+high);
      data[at+1]=byte(data[at+1]/255+warm);
      data[at+2]=Math.max(data[at+2],byte(nail));
    }
  }
}

// The distal phalanx narrows slightly towards the free edge. Form a
// shallow arch across it, with a raised cuticle and a pale crescent.
for(const [x,y,angle,w,h] of [
  [1203,116.9,-2.09,6.65,7.4],[1277.4,36.2,-1.86,5.4,6.48],
  [1390,31.7,-1.05,5.45,6.62],[1455.8,92.8,-.66,5.16,6.92],[1466.9,167,-.12,3.59,3.93],
]){
  const c=Math.cos(angle),s=Math.sin(angle);
  paint(x,y,19,19,(dx,dy)=>{
    const v=(dx*c+dy*s)/h,u=(dx*s-dy*c)/w*(1+.061*v);
    const edge=(Math.abs(u)**2.76+Math.abs(v)**2.89)**.354;
    const nail=smooth((1.04-edge)/.1);
    const lip=bell((edge-1.068)*11);
    const free=smooth((v-.662+.27*u*u)*13);
    const moon=smooth((-v-.68-.64*u*u)*12);
    const arch=.095*(1-u*u)+.20*free+.062*moon+.012*Math.sin(u*21);
    return [nail*arch-.133*lip-.047*bell((edge-1.15)*3.5),
      .29*bell(edge*.65)+lip*.08,nail];
  });
}

// Creases cross the fingers at the hinge, with finer parallel folds on
// the back of the hand. The different islands are foreshortened in UV.
function fold(x,y,angle,w,inside=false){
  const c=Math.cos(angle),s=Math.sin(angle);
  paint(x,y,w*1.6,w*1.6,(dx,dy)=>{
    const u=(dx*c+dy*s)/w;
    const v=dy*c-dx*s+.68*u*u+.25*Math.sin(u*4);
    const end=smooth((1-Math.abs(u))/.48);
    const arc=t=>bell(t*(inside?1.4:1.92));
    const lines=arc(v)+.72*arc(v-2.2+.58*u)+.46*arc(v+2.9-.78*u*u);
    const flush=bell(u*1.6)*bell(v/5);
    return [(inside?-.185:-.13)*lines*end+.067*flush,.14*flush];
  });
}
for(const hinge of [
  [1223,143,-.72,12],[1241,168,-.35,14],[1284,54,-.36,9],[1294,77,-.31,13],
  [1383,50,.36,9],[1371,77,.49,12],[1437,109,.97,10],[1419,123,.91,10],
  [1455,173,1.27,6],[1443,180,1.19,7],
])fold(...hinge);
for(const hinge of [
  [1432,366,-.57,12],[1499,317,1.8,13],[1524,324,1.8,10],
  [1504,266,1.33,13],[1534,256,1.34,11],[1478,227,1.07,11],
  [1504,213,.94,9],[1453,202,.8,8],[1466,191,.72,6],
])fold(...hinge,true);

// Thumb pad, thenar crease, and two transverse lines on the palm. The
// broad, cooler ridges on the reverse follow the metacarpals.
function line(x,y,tx,ty,bow,width,depth,tint){
  const dx=tx-x,dy=ty-y,length=Math.hypot(dx,dy);
  const pad=Math.abs(bow)+width*2;
  paint((x+tx)/2,(y+ty)/2,Math.abs(dx)/2+pad,Math.abs(dy)/2+pad,(u,v)=>{
    const t=(dx*u+dy*v)/(length*length),fade=smooth((.5-Math.abs(t))*6);
    const d=(dx*v-dy*u)/length-bow*(1-4*t*t)-.67*Math.sin(12*t)-.092*Math.sin(53*t);
    return [depth*bell(d/width)*fade*(.88+.12*Math.sin(19*t)),tint*bell(d/(2*width))*fade];
  });
}
line(1434,330,1375,260,12,.78,-.128,.058);
line(1451,307,1408,227,7,.65,-.138,.043);
line(1460,292,1430,220,-5,.76,-.104,.042);
line(1395,320,1409,272,-4,.47,-.078,.027);
line(1444,300,1421,271,5,.47,-.078,.027);
line(1246,213,1305,121,-6,4,.062,-.065);
line(1255,217,1344,119,13,3,.044,-.07);
line(1276,218,1385,141,-7,5,.055,-.096);
line(1280,224,1408,178,-11,3.3,.036,-.052);
for(const [x,y,r] of [
  [1410,324,27],[1393,253,25],[1304,110,18],[1344,112,18],[1390,136,16],
  [1544,327,11],[1550,256,11],[1523,199,9],[1474,184,7],[1445,386,14],
])paint(x,y,r,r,(u,v)=>[0,.2*bell(Math.hypot(u,v)*2/r)]);

// Resolve pores in the hand islands only. Feet and the mouth use
// neighbouring UVs. Keep those pixels exactly neutral through minification.
const source=file=>readFileSync(new URL('../dist/'+file,import.meta.url));
const {body}=JSON.parse(source('human/human.json'));
const {bones}=JSON.parse(source('motion.json'));
const buffer=source('human/body.bin');
const view=(Type,[at,count])=>new Type(buffer.buffer,buffer.byteOffset+at,count);
const corners=view(Uint16Array,body.skin.corners),uv=view(Float32Array,body.skin.uv);
const triangles=view(Uint16Array,body.skin.triangles),bone=view(Uint8Array,body.skinIndex);
const mask=new Uint8Array(side*side);
const points=Array.from(corners,(i,k)=>[(uv[k*2]*2048-1152)*scale,(416-uv[k*2+1]*2048)*scale,
  /^(hand|thumb|index|middle|ring|pinky).*_l$/.test(bones[bone[i*4]].name)]);
for(let i=0;i<triangles.length;i+=3){
  const a=points[triangles[i]],b=points[triangles[i+1]],c=points[triangles[i+2]];
  if(!a[2] && !b[2] && !c[2])continue;
  const edge=(a,b,x,y)=>(b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(x+.5-a[0]);
  const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(side,Math.max(a[0],b[0],c[0]));
  const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(side,Math.max(a[1],b[1],c[1]));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const ab=edge(a,b,x,y),bc=edge(b,c,x,y),ca=edge(c,a,x,y);
    if(Math.min(ab,bc,ca)>=0 || Math.max(ab,bc,ca)<=0)mask[y*side+x]=1;
  }
}
let seed=401;
const grain=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
for(let i=0;i<mask.length;i++){
  if(!mask[i])continue;
  const k=i*3;
  const pores=(grain()+grain()+grain())*(1-.81*data[k+2]/255);
  data[k]=Math.round(data[k]+pores*8);
}

// Store as linear data, without a colour profile or lossy compression.
function chunk(type,body){
  const head=Buffer.alloc(8),tail=Buffer.alloc(4);
  head.writeUInt32BE(body.length);
  head.write(type,4);
  let crc=-1;
  for(const byte of Buffer.concat([head.subarray(4),body])){
    crc^=byte;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)*0xedb88320);
  }
  tail.writeUInt32BE(~crc>>>0);
  return Buffer.concat([head,body,tail]);
}
const header=Buffer.alloc(13);
header.writeUInt32BE(side);
header.writeUInt32BE(side,4);
header[8]=8;
header[9]=2;
const stride=side*3,rows=Buffer.alloc((stride+1)*side);
for(let i=0;i<side;i++)data.copy(rows,i*(stride+1)+1,i*stride,(i+1)*stride);
writeFileSync(new URL('../dist/human/tex/hand-detail.png',import.meta.url),Buffer.concat([
  Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0)),
]));
