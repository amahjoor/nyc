// A shelf needs the fitted shoe and its trim, without a human or a skin.
// Rebuild with the same tools as build-mannequins.mjs. Pass --check to verify.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHuman} from '../dist/human.js';
import {lookOf} from '../dist/human-looks.js';
import {DEFAULT_PERSON} from '../dist/human-designs.js';
import {FINISHES} from '../dist/shoe-finish.js';
import {ARCHIVE_PIECES,archiveItem} from '../dist/archive-stock.js';
import {fittingStock} from '../dist/shop-stock.js';
import {convert,dyeTile,leftShoe} from './display-surfaces.mjs';

const {MeshoptSimplifier}=await import(process.env.MESHOPT_SIMPLIFIER||'meshoptimizer');
await MeshoptSimplifier.ready;
const dist=new URL('../dist/',import.meta.url);
const read=name=>readFileSync(new URL(name,dist));
const binary=name=>Uint8Array.from(read(name)).buffer;
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
  binary('human/parts.bin'),JSON.parse(read('motion.json')),name=>binary('human/'+name+'.bin'));

const cells=8,step=256,edge=4,size=step-2*edge,span=cells*step;
const pixels=Buffer.alloc(span*span*3);
const patch=(i,u,v)=>[i%cells*step+edge+u*size,Math.floor(i/cells)*step+edge+v*size];
async function paint(i,upper,dye){
  const file=fileURLToPath(new URL('human/tex/'+upper.map,dist));
  const rgb=await convert([file,'-background','white','-alpha','remove','-resize',size+'x'+size+'!',
    '-colorspace','sRGB','-depth','8','rgb:-']);
  if(rgb.length!==size*size*3)throw Error('Unexpected shoe texture size');
  dyeTile(rgb,{...upper,dye,square:0},size,size);
  // Extend the edge texels through the margin for the first mip levels.
  const clamp=v=>Math.max(0,Math.min(size-1,v-edge));
  const [a,b]=patch(i,0,0);
  for(let y=0;y<step;y++)for(let x=0;x<step;x++){
    const from=3*(clamp(x)+clamp(y)*size),to=3*(a+x-edge+(b+y-edge)*span);
    pixels[to]=rgb[from];pixels[to+1]=rgb[from+1];pixels[to+2]=rgb[from+2];
  }
}

// The last cell contains the same eight solid samples as the animated
// midsole, outsole and laces. The source UVs already address their centres.
for(let y=0;y<step;y++)for(let x=0;x<step;x++){
  const tone=FINISHES[Math.floor(x*4/step)+4*(1-Math.floor(y*2/step))];
  pixels.writeUIntBE(parseInt(tone.slice(1),16),3*(span-step+x+(span-step+y)*span),3);
}

function append(part,slot,budget,model){
  let index=Uint32Array.from(leftShoe(part));
  const [order,n]=MeshoptSimplifier.compactMesh(index);
  const pos=new Float32Array(n*3),attrs=new Float32Array(n*5);
  for(let i=0;i<order.length;i++){
    const at=order[i];
    if(at>=n)continue;
    pos.set(part.position.subarray(3*i,3*i+3),at*3);
    attrs.set(part.normal.subarray(3*i,3*i+3),at*5);
    attrs.set(part.uv.subarray(2*i,2*i+2),at*5+3);
  }
  if(index.length>3*budget){
    [index]=MeshoptSimplifier.simplifyWithAttributes(index,pos,3,attrs,5,
      [.019,.019,.019,.18,.18],null,budget*3,.066,['RegularizeLight','Permissive']);
  }
  const [next,count]=MeshoptSimplifier.compactMesh(index);
  const first=model.vertices.length;
  for(let i=0;i<n;i++){
    if(next[i]>=count)continue;
    const clamp=v=>Math.max(0,Math.min(1,v));
    const [u,v]=patch(slot,clamp(attrs[5*i+3]),clamp(1-attrs[5*i+4]));
    model.vertices[first+next[i]]=[pos[3*i],pos[3*i+1],pos[3*i+2],u/span,1-v/span];
  }
  for(const k of index)model.index.push(first+k);
}

// Everything stands on y=0, with +Z towards the toe. Preserve the boot
// shaft's proportions and centre both layers in the same bounding box.
function pack(name,{vertices,index}){
  const axis=i=>vertices.map(v=>v[i]);
  const mid=i=>(Math.max(...axis(i))+Math.min(...axis(i)))/2;
  const x0=mid(0),z0=mid(2),low=Math.min(...axis(1));
  const scale=.278/(Math.max(...axis(2))-Math.min(...axis(2)));
  const body=Buffer.alloc(name.length+5+vertices.length*10);
  let p=body.writeUInt8(name.length);
  p+=body.write(name,p);
  p=body.writeUInt16LE(vertices.length,p);
  p=body.writeUInt16LE(index.length,p);
  for(const [x,y,z,u,v] of vertices){
    for(const a of [(x-x0)*scale,(y-low)*scale,(z-z0)*scale]){
      if(!Number.isFinite(a))throw Error('Bad shoe vertex for '+name);
      p=body.writeInt16LE(Math.round(a*10000),p);
    }
    for(const f of [u,v])p=body.writeUInt16LE(Math.round(f*65535),p);
  }
  const codes=[];
  let last=0;
  for(const i of index){
    const delta=i-last;
    let code=(delta<<1)^(delta>>31);
    while(code>=128){codes.push(128|(code&127));code>>>=7;}
    codes.push(code);last=i;
  }
  console.log(name,index.length/3,'triangles',vertices.length,'vertices');
  return Buffer.concat([body,Buffer.from(codes)]);
}

const library=[Buffer.from('NYF1')];
const lines=[...fittingStock('shoes'),...ARCHIVE_PIECES.filter(p=>p.slot==='shoes').map(archiveItem)];
if(lines.length>=cells*cells)throw Error('Expand the footwear sheet');
for(const [i,item] of lines.entries()){
  const design={...DEFAULT_PERSON,...item.design,bottom:'none',top:'none',hat:'none',hair:'none'};
  const {wear,look}=lookOf(design,human);
  design.wear=wear;
  await human.ready(wear);
  const {pieces}=human.build(design,{detail:'near'});
  const upper=pieces.find(p=>p.kind==='shoes'),trim=pieces.find(p=>p.kind==='trim');
  await paint(i,upper,look.colours['shoes/'+upper.id]);
  const model={vertices:[],index:[]};
  append(upper,i,trim?550:740,model);
  if(trim)append(trim,cells*cells-1,206,model);
  library.push(pack(upper.id,model));
}

const sheet=await convert(['-size',span+'x'+span,'-depth','8','rgb:-','-strip',
  '-define','webp:method=6','-quality','87','webp:-'],pixels);
for(const [name,data] of [['footwear-prints.webp',sheet],['footwear.bin',Buffer.concat(library)]]){
  const path=new URL('assets/'+name,dist);
  if(process.argv.includes('--check')){
    if(!data.equals(readFileSync(path)))throw Error('Rebuild '+name);
  }else writeFileSync(path,data);
  console.log(name,data.length,'bytes');
}
