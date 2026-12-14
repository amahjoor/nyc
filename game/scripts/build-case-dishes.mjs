// Build the small plates behind glass from the actual meal models.
// With meshoptimizer 1.3.0 installed, run node scripts/build-case-dishes.mjs.
// MESHOPT_SIMPLIFIER can also point to a temporary meshopt_simplifier.js.
import { writeFileSync } from 'node:fs';
import { Color } from '../dist/vendor/three.module.min.js';
import { servingGeometry } from '../dist/serving-models.js';

const {MeshoptSimplifier:optimizer}=await import(process.env.MESHOPT_SIMPLIFIER || 'meshoptimizer');
await optimizer.ready;
const dishes=[
  'pho','banh-mi','stir-fry','dumplings','summer-rolls','scallion-pancake',
  'biryani','dosa','tikka','samosa','saag-paneer','naan',
  'papaya-salad','pad-thai','green-curry','satay','tom-yum','mango-sticky-rice',
  'jollof','suya','injera','plantains','egusi','puff-puff',
  'sambusa','misir','shiro','gomen',
];

function plate(name) {
  const {position,color,gloss,foodRelief}=servingGeometry('plate-'+name).attributes;
  // The original serving is a triangle soup with baked contact shading.
  // Weld identical corners before reducing it, retaining colour boundaries.
  const vertices=new Map(), pos=[], rgb=[], finish=[];
  const id=new Uint32Array(position.count);
  const byte=c=>Math.round(255*Math.min(1,Math.max(0,c)));
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const r=byte(color.getX(i)),g=byte(color.getY(i)),b=byte(color.getZ(i));
    const finishID=foodRelief.getX(i);
    const tag=finishID+','+x+','+y+','+z+','+(r*65536+g*256+b);
    if(!vertices.has(tag)){
      vertices.set(tag,vertices.size);
      pos.push(x,y,z);rgb.push(r/255,g/255,b/255);
      finish.push(finishID?16+finishID:gloss.getX(i)>.57?8:12);
    }
    id[i]=vertices.get(tag);
  }
  const budget=Math.min(1750,Math.round(.24*id.length/3+581));
  const [tri]=optimizer.simplifyWithAttributes(id,new Float32Array(pos),3,new Float32Array(rgb),3,
    [.016,.016,.016],null,budget*3,.05,['Permissive','Prune','RegularizeLight']);
  const [remap,count]=optimizer.compactMesh(tri);
  if(count>=65536 || tri.length>65535 || !tri.length)throw Error('Plate exceeds case format: '+name);
  // Consecutive corners usually reference nearby vertices. Zig-zag
  // signed deltas keep both clockwise and counterclockwise turns small.
  const corners=[];
  let last=0;
  for(const i of tri){
    const delta=i-last;
    let n=(delta<<1)^(delta>>31);
    while(n>=128){corners.push(128|(n&127));n>>>=7;}
    corners.push(n);
    last=i;
  }
  const data=Buffer.alloc(5+name.length+count*10+corners.length);
  data.writeUInt8(name.length,0);data.write(name,1,'ascii');
  const start=name.length+1;
  data.writeUInt16LE(count,start); data.writeUInt16LE(tri.length,start+2);
  const tint=new Color();
  for(let i=0;i<remap.length;i++){
    const k=remap[i];
    if(k>=count)continue;
    const offset=start+4+10*k;
    for(let j=0;j<3;j++){
      data.writeInt16LE(Math.round(pos[3*i+j]*10000),offset+2*j);
    }
    data.writeUIntBE(tint.fromArray(rgb,3*i).getHex(),offset+6,3);
    data[offset+9]=finish[i];
  }
  data.set(corners,start+4+10*count);
  console.log(name,id.length/3,tri.length/3,count,data.length);
  return data;
}
const packed=Buffer.concat([Buffer.from('NYD2'), ...dishes.map(plate)]);
writeFileSync(new URL('../dist/assets/case-dishes.bin',import.meta.url),packed);
