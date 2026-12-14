import {spawn} from 'node:child_process';
import {Color} from '../dist/vendor/three.module.min.js';

// Bake the same linear fabric tint as CLOTH_DYE in human-mesh.js. Darker
// creases, printed ink and bright embroidery survive a change of colour.
const linear=Array.from({length:256},(_,i)=>new Color(i*0x10101).r);
const smooth=(a,b,x)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
export function dyeTile(bytes,part,size=448,stride=size*2) {
  const {square,dye,dyeBase}=part;
  if(!dye || dye===dyeBase || square<0)return;
  const c=new Color(),tone=new Color(dye),ground=new Color(dyeBase||0);
  ground.multiplyScalar(1/Math.max(.008,ground.r+ground.g+ground.b));
  const x0=square%2*size,y0=Math.floor(square/2)*size;
  for(let y=y0;y<y0+size;y++)for(let x=x0;x<x0+size;x++){
    const k=(y*stride+x)*3;
    const r=linear[bytes[k]],g=linear[bytes[k+1]],b=linear[bytes[k+2]];
    const light=r*.2126+g*.7152+b*.0722,rel=light/Math.max(.02,part.shade??.2);
    const gain=Math.min(rel**.8,dyeBase?3.5:2.6);
    let keep=0;
    if(dyeBase){
      c.setRGB(r,g,b).multiplyScalar(1/Math.max(.008,r+g+b));
      const accent=smooth(.2,.45,Math.hypot(c.r-ground.r,c.g-ground.g,c.b-ground.b))*smooth(.025,.13,Math.max(r,g,b));
      keep=Math.max(accent,smooth(2.8,6,rel)*smooth(.32,.74,light));
    }
    const rgb=c.copy(tone).multiplyScalar(gain).lerp({r,g,b},keep).getHex();
    bytes[k]=rgb>>16;bytes[k+1]=rgb>>8;bytes[k+2]=rgb;
  }
}
export function convert(args,input){
  return new Promise((resolve,reject)=>{
    const image=spawn('magick',args,{stdio:[input?'pipe':'ignore','pipe','inherit']});
    const bytes=[];
    image.stdout.on('data',chunk=>bytes.push(chunk));
    image.on('error',reject);
    if(input)image.stdin.end(input);
    image.on('close',code=>code?reject(Error('magick exited with '+code)):resolve(Buffer.concat(bytes)));
  });
}

export function leftShoe(piece){
  const pos=piece.position,indices=[];
  // These six pairs share a separate sock reaching above the ankle. Drop
  // its connected component but keep detached lace loops and eyelets.
  let include=()=>true;
  if(piece.kind==='shoes' && /^shoes0[1-6]$/.test(piece.id)){
    const same=new Map(),parent=new Uint32Array(pos.length/3);
    const root=i=>parent[i]===i?i:parent[i]=root(parent[i]);
    let high=-1;
    for(let i=0;i<parent.length;i++){
      const key=pos.slice(i*3,i*3+3).map(v=>Math.round(v*1e4)).join(':');
      if(!same.has(key))same.set(key,i);
      parent[i]=same.get(key);
      if(pos[i*3]>0 && (high<0 || pos[i*3+1]>pos[high*3+1]))high=i;
    }
    for(let i=0;i<piece.index.length;i+=3){
      const r=root(piece.index[i]);
      parent[root(piece.index[i+1])]=r;parent[root(piece.index[i+2])]=r;
    }
    const sock=root(high);
    include=i=>root(i)!==sock;
  }
  for(let i=0;i<piece.index.length;i+=3){
    const a=piece.index[i],b=piece.index[i+1],c=piece.index[i+2];
    if(pos[a*3]+pos[b*3]+pos[c*3]>0 && include(a))indices.push(a,b,c);
  }
  return indices;
}
