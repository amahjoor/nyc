// Make one small, vertex-coloured mesh library from the same dressed GLBs
// used at arm's length. Requires the tools in build-mannequins.mjs.
import {readFile,writeFile} from 'node:fs/promises';
import {convert} from './display-surfaces.mjs';
import {forms,rails,collectionRails,footwear} from '../dist/display-stock.js';

const {MeshoptSimplifier:opt}=await import(process.env.MESHOPT_SIMPLIFIER||'meshoptimizer');
await opt.ready;
const directory=new URL('../dist/assets/shop-scenes/',import.meta.url);
const atlasSize=112;
const previews=[Buffer.from('CJW1')];
const displays=[...Object.keys(forms),...[...rails,...collectionRails,...Object.values(footwear)].map(row=>row[0])];
for(const id of displays){
  // These GLBs all come from our exporter. Indices are 16 bit, the
  // embedded JPEG uses four dye squares, and only one mesh is present.
  const file=await readFile(new URL(id+'.glb',directory)),length=file.readUInt32LE(12);
  const doc=JSON.parse(file.toString('utf8',20,20+length)),base=28+length;
  const {attributes,indices}=doc.meshes[0].primitives[0];
  const bytes=id=>{
    const {byteOffset,byteLength}=doc.bufferViews[id];
    return file.subarray(base+byteOffset,base+byteOffset+byteLength);
  };
  function stream(id,Type){
    const b=bytes(doc.accessors[id].bufferView);
    return new Type(b.buffer,b.byteOffset,b.byteLength/Type.BYTES_PER_ELEMENT);
  }
  const P=stream(attributes.POSITION,Float32Array),N=stream(attributes.NORMAL,Float32Array);
  const UV=stream(attributes.TEXCOORD_0,Float32Array),C=stream(attributes.COLOR_0,Uint8Array);
  const src=Uint32Array.from(stream(indices,Uint16Array));
  const image=await convert(['jpeg:-','-resize',atlasSize+'x'+atlasSize+'!','-depth','8','rgb:-'],bytes(doc.images[0].bufferView));
  const {min,max}=doc.accessors[attributes.POSITION];
  // Decimate across UV seams. Colour is sampled once per retained vertex
  // from a low mip to avoid picking an isolated stitch or specular dot.
  const weld=opt.generatePositionRemap(P,3),welded=src.map(k=>weld[k]);
  let n,remap,triangles;
  for(let budget=430;budget>=120;budget-=25){
    [triangles]=opt.simplify(welded,P,3,budget*3,.05,['Prune','RegularizeLight','Permissive']);
    [remap,n]=opt.compactMesh(triangles);
    if(n<=255)break;
  }
  if(n>255||triangles.length<90)throw Error('Cannot reduce '+id+' to byte indices');
  const header=Buffer.alloc(28);
  header.writeUInt8(id.length,0);
  header.writeUInt8(n,1);
  header.writeUInt16LE(triangles.length,2);
  [...min,...max].forEach((x,i)=>header.writeFloatLE(x,i*4+4));
  const vertices=Buffer.alloc(n*6);
  const px=uv=>Math.min(atlasSize-1,Math.max(0,Math.floor(uv*atlasSize)));
  for(let i=0;i<remap.length;i++){
    const j=remap[i];
    if(j>=n)continue;
    const pixel=(px(UV[i*2+1])*atlasSize+px(UV[i*2]))*3;
    const light=.91+.21*Math.max(0,N[i*3+1]*.8+N[i*3+2]*.6);
    for(let k=0;k<3;k++){
      vertices[j*6+k]=Math.round(255*(P[i*3+k]-min[k])/(max[k]-min[k]));
      vertices[j*6+3+k]=Math.round(image[pixel+k]*Math.sqrt(light*C[i*4+k]/255));
    }
  }
  previews.push(header,Buffer.from(id,'ascii'),vertices,Buffer.from(triangles));
}
const target=new URL('lookbook.bin',directory),data=Buffer.concat(previews);
if(process.argv.includes('--check')){
  if(!data.equals(await readFile(target)))throw Error('Rebuild shop previews');
}else await writeFile(target,data);
console.log(displays.length+' displays, '+data.length+' bytes');
