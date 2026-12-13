#!/usr/bin/env node
// NYC Department of Environmental Protection, NYC Open Data.
// https://data.cityofnewyork.us/Environment/Hydrants/5bgh-vtsn
// https://data.cityofnewyork.us/Environment/NYCDEP-Citywide-Catch-Basins/2w2g-fk3i
// node scripts/build-curbs.mjs hydrants|basins [path to a cached JSON response]
import {readFile,writeFile} from 'node:fs/promises';
import {projectPoint} from '../dist/streetscape.js';

const [name,cache]=process.argv.slice(2);
const id=new Map([['hydrants','5bgh-vtsn'],['basins','2w2g-fk3i']]).get(name);
if(!id)throw new Error('Choose hydrants or basins');
async function inventory(){
  const url=`https://data.cityofnewyork.us/resource/${id}.json?$select=the_geom&$order=:id&$limit=200000`;
  const response=await fetch(url);
  if(!response.ok)throw new Error(name+' inventory '+response.status);
  const rows=await response.json();
  if(rows.length===200000)throw new Error(name+' inventory needs pagination');
  return rows;
}

const rows=cache?JSON.parse(await readFile(cache,'utf8')):await inventory();
const points=new Map();
for(const row of rows){
  const pos=row.the_geom?.coordinates;
  if(!pos?.every(Number.isFinite)||pos.length<2)continue;
  const [x,z]=projectPoint(pos[0],pos[1]).map(Math.round);
  if(Math.max(Math.abs(x),Math.abs(z))>32767)continue;
  points.set(x*65536+z,[x,z]);
}
if(!points.size)throw new Error('Empty '+name+' inventory');
const bytes=Buffer.alloc(4*points.size);
let i=0;
for(const [x,z] of [...points.values()].sort(([x,z],[u,v])=>x-u||z-v)){
  bytes.writeInt16LE(x,i);bytes.writeInt16LE(z,i+2);i+=4;
}
await writeFile(new URL(`../dist/${name}.bin`,import.meta.url),bytes);
console.log(points.size+' distinct metre positions from '+rows.length+' records, '+bytes.length+' bytes');
