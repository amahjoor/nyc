// Pose an actual fitted outfit, then ship just a rigid, textured display
// model. The storefront never starts an animator or requests a crowd slot.
// Run with Node, ImageMagick 7 and meshoptimizer 1.3.0. To use a temporary
// install set MESHOPT_SIMPLIFIER to its absolute meshopt_simplifier.js path.
import { writeFileSync,readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { contactForClothes } from '../dist/body-occlusion.js';
import { rails,footwear,collectionRails } from '../dist/display-stock.js';
import { fittingStock } from '../dist/shop-stock.js';
import { Color, BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute } from '../dist/vendor/three.module.min.js';
import { qinv,qmul,qrot,restWorld } from '../dist/body.js';
import { createMotion, fitPose } from '../dist/body-motion.js';
import { streetStance } from '../dist/street-stance.js';
import { createHuman } from '../dist/human.js';
import { DEFAULT_PERSON } from '../dist/human-designs.js';
import { lookOf } from '../dist/human-looks.js';

const {MeshoptSimplifier}=await import(process.env.MESHOPT_SIMPLIFIER||'meshoptimizer');
await MeshoptSimplifier.ready;
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=createMotion(meta,new Int16Array(binary('motion.bin')));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));

// Bake the same linear fabric tint as CLOTH_DYE in human-mesh.js. Darker
// creases, printed ink and bright embroidery survive a change of colour.
const linear=Array.from({length:256},(_,i)=>new Color(i*0x10101).r);
const smooth=(a,b,x)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
function dyeTile(bytes,part) {
  const {square,dye,dyeBase}=part;
  if(!dye || dye===dyeBase || square<0)return;
  const c=new Color(),tone=new Color(dye),ground=new Color(dyeBase||0);
  ground.multiplyScalar(1/Math.max(.008,ground.r+ground.g+ground.b));
  const x0=square===1?448:0,y0=square===2?448:0;
  for(let y=y0;y<y0+448;y++)for(let x=x0;x<x0+448;x++){
    const k=(y*896+x)*3;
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
function convert(args,input){
  return new Promise((resolve,reject)=>{
    const image=spawn('magick',args,{stdio:[input?'pipe':'ignore','pipe','inherit']});
    const bytes=[];
    image.stdout.on('data',chunk=>bytes.push(chunk));
    image.on('error',reject);
    if(input)image.stdin.end(input);
    image.on('close',code=>code?reject(Error('magick exited with '+code)):resolve(Buffer.concat(bytes)));
  });
}

// Four half-size squares. The untextured quadrant is also the ivory head,
// hands and eyes, which have no human skin or eye textures.
async function atlas(pieces) {
  const blank=['-size','448x448','xc:white'];
  function tile(i){
    const p=pieces.find(p=>p.square===i);
    if(!p)return blank;
    const file=fileURLToPath(new URL('../dist/human/tex/'+p.map,import.meta.url));
    return ['(',file,'-background','white','-alpha','remove','-resize','448x448!',')'];
  }
  const args=['(',...tile(0),...tile(1),'+append',')',
    '(',...tile(2),...blank,'+append',')',
    '-append','-colorspace','sRGB','-depth','8','rgb:-'];
  const pixels=await convert(args);
  if(pixels.length!==896*896*3)throw Error('Unexpected display atlas size');
  for(const part of pieces)dyeTile(pixels,part);
  return convert(['-size','896x896','-depth','8','rgb:-','-strip',
    '-sampling-factor','4:4:4','-quality','92','jpg:-'],pixels);
}

function standStill(rig,pieces,t) {
  const sample=motion.sample('idle',t);
  const pose=streetStance(rig,fitPose(motion,rig,sample),t,0);
  const world=restWorld(rig.bones.map((bone,i)=>({...bone,
    t:i===motion.pelvis?pose.pelvis:bone.t,q:pose.q[i]})));
  const turn=world.map((b,j)=>qmul(b.q,qinv(rig.bind[j].q)));
  for(const {position,normal,skinIndex,skinWeight} of pieces){
    for(let i=0;i<position.length;i+=3){
      const at=position.slice(i,i+3),n=normal.slice(i,i+3);
      position.fill(0,i,i+3);normal.fill(0,i,i+3);
      for(let k=i/3*4;k<i/3*4+4;k++){
        const w=skinWeight[k];
        if(!w)continue;
        const j=skinIndex[k],b=world[j],bind=rig.bind[j];
        const off=qrot(turn[j],at.map((v,a)=>v-bind.p[a])),rot=qrot(turn[j],n);
        for(let a=0;a<3;a++){
          position[i+a]+=w*(b.p[a]+off[a]);
          normal[i+a]+=w*rot[a];
        }
      }
      const len=Math.hypot(...normal.subarray(i,i+3))||1;
      for(let j=0;j<3;j++)normal[i+j]/=len;
    }
  }
}

// Collapse after posing and baking seam occlusion. Preserve the silhouette,
// fabric coordinates and sharp changes in normals. Compact all four streams
// in lockstep so the GPU doesn't upload discarded vertices.
function reduce(P,N,UV,C,I,budget){
  if(I.length<=3*budget)return;
  const positions=Float32Array.from(P);
  const attr=new Float32Array(5*positions.length/3);
  for(let i=0;i<positions.length/3;i++){
    attr.set([N[i*3],N[i*3+1],N[i*3+2],UV[i*2],UV[i*2+1]],5*i);
  }
  const [triangles]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(I),positions,3,
    attr,5,[.019,.019,.019,.46,.46],null,3*budget,.032,['RegularizeLight']);
  const [remap,n]=MeshoptSimplifier.compactMesh(triangles);
  for(const [array,width] of [[P,3],[N,3],[UV,2],[C,4]]){
    const src=array.slice();
    array.length=n*width;
    for(let i=0;i<remap.length;i++){
      const at=remap[i];
      if(at<n)for(let k=0;k<width;k++)array[at*width+k]=src[i*width+k];
    }
  }
  I.length=0;
  for(const i of triangles)I.push(i);
}

// One primitive keeps the window display to a single draw. Physical
// dimensions and the source bounds survive export without any axis change.
function display(id,pieces,picture,centre=true) {
  const P=[],N=[],UV=[],C=[],I=[];
  const contacts=contactForClothes(pieces);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const part of pieces){
    const start=P.length/3;
    const x=part.square===1?.5:0,y=part.square===2?.5:0;
    const ao=contacts.get(part);
    const tint=!part.map?[.79,.745,.668]:part.slot==='bottom'?[.57,.56,.56]:[1,1,1];
    for(const i of part.index)I.push(start+i);
    for(let i=0;i<part.position.length/3;i++){
      const shade=1-.76*(ao?.[i]||0)/255;
      for(let axis=0;axis<3;axis++){
        const p=part.position[i*3+axis];
        P.push(p);N.push(part.normal[i*3+axis]);
        C.push(Math.round(255*shade*tint[axis]));
      }
      C.push(255);
      if(!part.map)UV.push(.75,.75);
      else UV.push(x+part.uv[2*i]*.5,y+(1-part.uv[2*i+1])*.5);
    }
  }
  reduce(P,N,UV,C,I,centre?12100:17700);
  for(let i=0;i<P.length;i++){
    const axis=i%3,p=P[i];
    min[axis]=Math.min(min[axis],p);max[axis]=Math.max(max[axis],p);
  }
  const size=max.map((p,i)=>p-min[i]);
  if(centre)for(let n=0;n<3;n++){
    const shift=n===1?min[n]:(max[n]+min[n])*.5;
    for(let i=n;i<P.length;i+=3)P[i]-=shift;
    min[n]-=shift;max[n]-=shift;
  }
  const parts=[],bufferViews=[],accessors=[];
  let length=0;
  function append(data,target) {
    const raw=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
    const padding=(4-raw.length%4)%4;
    const index=bufferViews.push({buffer:0,byteOffset:length,byteLength:raw.length,target})-1;
    parts.push(raw,Buffer.alloc(padding));
    length+=raw.length+padding;
    return index;
  }
  function channel(data,dimension,extra={}){
    const type=dimension===1?'SCALAR':'VEC'+dimension;
    const componentType=data instanceof Float32Array?5126:data instanceof Uint16Array?5123:5121;
    const bufferView=append(data,dimension===1?34963:34962);
    return accessors.push({bufferView,type,componentType,count:data.length/dimension,...extra})-1;
  }
  if(P.length/3>65535)throw Error('Display exceeds the 16-bit index limit');
  const attributes={
    POSITION:channel(new Float32Array(P),3,{min,max}),
    NORMAL:channel(new Float32Array(N),3),TEXCOORD_0:channel(new Float32Array(UV),2),
    COLOR_0:channel(new Uint8Array(C),4,{normalized:true}),
  };
  const indices=channel(new Uint16Array(I),1);
  const bufferView=append(picture);
  const info={asset:{version:'2.0',generator:'Concrete Jungle / build-mannequins.mjs'},
    scene:0,scenes:[{nodes:[0]}],nodes:[{name:id,mesh:0}],
    meshes:[{primitives:[{attributes,indices,material:0}]}],
    materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.74}}],
    textures:[{source:0}],images:[{bufferView,mimeType:'image/jpeg'}],
    buffers:[{byteLength:length}],bufferViews,accessors};
  const json=Buffer.from(JSON.stringify(info)),n=Math.ceil(json.length/4)*4;
  const header=Buffer.alloc(20+n+8,32);
  header.write('glTF');
  [2,header.length+length,n].forEach((v,i)=>header.writeUInt32LE(v,4+4*i));
  header.write('JSON',16);json.copy(header,20);header.writeUInt32LE(length,20+n);header.write('BIN\0',24+n);
  writeFileSync(new URL('../dist/assets/shop-scenes/'+id+'.glb',import.meta.url),Buffer.concat([header,...parts]));
  console.log(id,size.map(m=>m.toFixed(3)).join(' × ')+' m, '+I.length/3+' triangles');
}

const stock=fittingStock('clothes');
const outfit=(...items)=>Object.assign({},...items.map(id=>stock.find(o=>o.sku===id).design));
for(const [id,look,t,dye] of [
  ['mercer-form',{},.27],
  ['dress-form',{sex:1,top:'male_casualsuit03-top',bottom:'broadcloth-trousers',shoes:'shoes04'},1.16],
  ['studio-form',{sex:1,...outfit('shirt-indigo','repair-cutoffs','foldover-boots')},3.41,true],
  ['showroom-form',{sex:1,...outfit('bias-halter','bias-full-skirt','piped-flats')},1.76,true],
  ['pinstripe-form',{sex:0,...outfit('chalkline-jacket','knife-stripe-trousers','welt-ankle-boots')},2.64,true],
  ['track-form',{sex:0,...outfit('hoodie-clay','switchback-cargos'),shoes:'shoes02'},.57,true],
]){
  const design={...DEFAULT_PERSON,...look,hair:'none',beard:'none',brows:'none'};
  const fitted=lookOf(design,human);
  design.wear=fitted.wear;
  await human.ready(design.wear);
  const built=human.build(design,{detail:'near'});
  const pieces=built.pieces.filter(p=>['skin','garment','shoes','eyes'].includes(p.kind));
  standStill(built.rig,pieces,t);
  for(const p of pieces){
    p.square=p.kind==='shoes'?2:p.slot==='bottom'?1:p.slot==='top'?0:-1;
    if(dye)p.dye=fitted.look.colours[p.kind+'/'+p.id];
  }
  display(id,pieces,await atlas(pieces));
}

// Fit the same clothes as on the street. Bring the arms down with an
// idle pose before relaxing the now empty front and back into the drape.
function drape(piece,slot){
  const pos=piece.position;
  const axis=i=>pos.filter((_,k)=>k%3===i);
  const high=Math.max(...axis(1)),low=Math.min(...axis(1));
  const x=axis(0),z=axis(2);
  const mid=(Math.min(...x)+Math.max(...x))/2,centre=(Math.min(...z)+Math.max(...z))/2;
  const width=Math.min(.55/(Math.max(...x)-Math.min(...x)),.93);
  const height=Math.min(.688/(high-low),1.015);
  for(let i=0;i<pos.length;i+=3){
    const down=(high-pos[i+1])*height;
    const u=(pos[i]-mid)*width;
    const folds=.008*Math.sin(u*56+down*.81+slot)+.003*Math.cos(u*103-down*3.7);
    const v=(pos[i+2]-centre)*.24+folds*(.28+down*1.58)+.012*Math.sin(down*6.);
    pos[i]=slot*.34+.929*u-.37*v;
    pos[i+1]=.635-down;
    pos[i+2]=-.055*slot+.37*u+.929*v;
  }
}

// Display just one side of each pair. A tall boot is still a tall boot.
function singleBoot(piece,slot){
  const pos=piece.position,indices=[];
  // The casual shoes are fitted over a separate sock. Keep just the shell
  // connected to the outsole on a retail shelf, including UV seam splits.
  let include=()=>true;
  if(/^shoes0[256]$/.test(piece.id)){
    const same=new Map(),parent=new Uint32Array(pos.length/3);
    const root=i=>parent[i]===i?i:parent[i]=root(parent[i]);
    let low=-1;
    for(let i=0;i<parent.length;i++){
      const key=pos.slice(i*3,i*3+3).map(v=>Math.round(v*1e4)).join(':');
      if(!same.has(key))same.set(key,i);
      parent[i]=same.get(key);
      if(pos[i*3]>0 && (low<0 || pos[i*3+1]<pos[low*3+1]))low=i;
    }
    for(let i=0;i<piece.index.length;i+=3){
      const r=root(piece.index[i]);
      parent[root(piece.index[i+1])]=r;parent[root(piece.index[i+2])]=r;
    }
    const sole=root(low);
    include=i=>root(i)===sole;
  }
  for(let i=0;i<piece.index.length;i+=3){
    const a=piece.index[i],b=piece.index[i+1],c=piece.index[i+2];
    if(pos[a*3]+pos[b*3]+pos[c*3]>0 && include(a))indices.push(a,b,c);
  }
  const vertices=Array.from(new Set(indices));
  const map=new Map(vertices.map((i,k)=>[i,k]));
  const pick=(key,count)=>Float32Array.from(vertices.flatMap(i=>Array.from(piece[key].subarray(i*count,(i+1)*count))));
  piece.index=Uint16Array.from(indices,i=>map.get(i));
  piece.uv=pick('uv',2);
  const p=piece.position=pick('position',3);
  const bounds=i=>{
    const axis=p.filter((_,k)=>k%3===i);
    return [Math.min(...axis),Math.max(...axis)];
  };
  const [l,r]=bounds(0),[bottom]=bounds(1),[back,toe]=bounds(2);
  const scale=.278/(toe-back);
  for(let i=0;i<p.length;i+=3){
    const u=(p[i]-(l+r)/2)*scale,v=(p[i+2]-(back+toe)/2)*scale;
    p[i]=-.97*v-.23*u;
    p[i+1]=(p[i+1]-bottom)*scale;
    p[i+2]=.97*u-.23*v-slot*.14;
  }
}

for(const [id,...items] of [...rails,...collectionRails,...Object.values(footwear)]) {
  const pieces=[];
  for(const [n,sku] of items.entries()){
    const item=stock.find(s=>s.sku===sku);
    const design={...DEFAULT_PERSON,...item.design,hair:'none',beard:'none',brows:'none'};
    const {wear,look}=lookOf(design,human);
    design.wear=wear;
    await human.ready(design.wear);
    const built=human.build(design,{detail:'near'});
    const part=built.pieces.find(p=>(p.slot??p.kind)===item.slot);
    if(item.slot==='shoes')singleBoot(part,2*n-1);
    else {
      standStill(built.rig,[part],.17);
      drape(part,n-1);
    }
    part.dye=look.colours[part.kind+'/'+part.id];
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(part.position,3));
    g.setIndex(new Uint16BufferAttribute(part.index,1));
    g.computeVertexNormals();
    part.normal=g.attributes.normal.array;
    part.square=n;
    pieces.push(part);
  }
  display(id,pieces,await atlas(pieces),false);
}
