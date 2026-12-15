// Offline only. Pass a path to meshoptimizer 1.3.0's meshopt_simplifier.js.
// The game uses the existing vertices, normals, UVs, materials and textures.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {indexSignature} from '../dist/scan-detail.js';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {MeshoptSimplifier:simplify}=await import(process.argv[2]?pathToFileURL(resolve(process.argv[2])):'meshoptimizer');
await simplify.ready;

const assets=new URL('../dist/assets/',import.meta.url);
const root=new URL('scans/',assets);
const table=[],parts=[];
let offset=0;
for(const name of readdirSync(root).sort()){
  const file=new URL(name+'/'+name+'.gltf',root);
  const data=JSON.parse(readFileSync(file));
  const buffers=data.buffers.map(({uri})=>readFileSync(new URL(uri,file)));
  function array(n){
    const a=data.accessors[n],view=data.bufferViews[a.bufferView];
    const width={SCALAR:1,VEC2:2,VEC3:3}[a.type],type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    if(a.sparse||!width||!type||view.byteStride)throw Error('Unsupported accessor '+n+' in '+name);
    const buf=buffers[view.buffer];
    return new type(buf.buffer,buf.byteOffset+(view.byteOffset||0)+(a.byteOffset||0),a.count*width);
  }
  for(const mesh of data.meshes)for(const p of mesh.primitives){
    const indices=array(p.indices);
    if(indices.length<3*3000)continue;
    const positions=array(p.attributes.POSITION),count=positions.length/3;
    if(count>65535)throw Error('A wider index is needed for '+name);
    const normals=array(p.attributes.NORMAL),uv=array(p.attributes.TEXCOORD_0);
    const attributes=new Float32Array(count*5);
    for(let i=0;i<count;i++){
      for(let c=0;c<3;c++)attributes[i*5+c]=normals[i*3+c];
      for(let c=0;c<2;c++)attributes[i*5+c+3]=uv[i*2+c];
    }
    const target=Math.max(450,Math.min(1800,Math.round(indices.length*.065)));
    const [lod,error]=simplify.simplifyWithAttributes(
      new Uint32Array(indices),positions,3,attributes,5,[.022,.022,.022,.15,.15],null,
      3*target,.012,['PreserveFolds']);
    console.log(name,indices.length/3,'→',lod.length/3,error.toFixed(5));
    if(lod.length>indices.length*.63||!lod.length)continue;
    const key=indexSignature(name,count,indices);
    if(table.some(row=>row[0]===key))throw Error('Duplicate primitive '+key);
    table.push([key,offset,lod.length,Math.ceil(error*1e6)/1e6]);
    parts.push(Buffer.from(Uint16Array.from(lod).buffer));
    offset+=lod.length;
  }
}
const json=Buffer.from(JSON.stringify(table));
const head=Buffer.alloc(4+json.length+(json.length%2),32);
head.writeUInt32LE(head.length-4);json.copy(head,4);
const out=Buffer.concat([head,...parts]);
console.log(table.length+' parts, '+out.length+' bytes');
writeFileSync(new URL('street-details.bin',assets),out);
