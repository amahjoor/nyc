import {readFileSync} from 'node:fs';
import {planRoom} from '../dist/interiors.js';
import {pizzaVenue} from '../dist/slice-venue.js';
import {unpackPlace,placeName} from '../dist/places.js';

const cells=new Map();
function licensed(id,nickname){
  const match=typeof id==='string' && /^(o?)(-?\d{1,2},-?\d{1,2}):(\d{1,5})$/.exec(id);
  if(!match)return null;
  const key=match[1]+match[2];
  if(!cells.has(key)){
    if(cells.size>=48)cells.delete(cells.keys().next().value);
    const file=new URL('../dist/'+(match[1]?'shops':'places')+'/'+match[2].replace(',','_')+'.json',import.meta.url);
    try{cells.set(key,JSON.parse(readFileSync(file,'utf8')).places);}catch{cells.set(key,[]);}
  }
  const row=cells.get(key)?.[Number(match[3])];
  if(!row)return null;
  const alias=unpackPlace(row,id,true);
  return alias && placeName(alias)===nickname?alias:unpackPlace(row,id,false);
}
const finite=(v,min,max)=>Number.isFinite(v) && v>=min && v<=max;
export function licensedKitchen(input){
  if(!input || !Array.isArray(input.drops) || input.drops.length>3)return null;
  const place=licensed(input.id,input.name),l=input.layout;
  if(!place || place.kind!=='pizza' || !l || !finite(l.x,-65000,65000) || !finite(l.z,-65000,65000) ||
    Math.hypot(l.x-place.x,l.z-place.z)>100 || !finite(l.width,4,9) || !finite(l.depth,3.59,12) ||
    !finite(l.skew||0,-1.5,1.5) || !finite(l.floor,-1000,2400) ||
    ![l.nx,l.nz,l.tx,l.tz].every(n=>finite(n,-1.001,1.001)) ||
    Math.abs(Math.hypot(l.nx,l.nz)-1)>.002 || Math.abs(Math.hypot(l.tx,l.tz)-1)>.002 ||
    Math.abs(l.nx*l.tx+l.nz*l.tz)>.002)return null;
  const returns=Array.isArray(l.returns)?l.returns.slice(0,2).filter(r=>r && [-1,1].includes(r.side) && finite(r.length,0,12)):[];
  const depth=l.depth>=12?13:l.depth+.4;
  const room=planRoom({...l,place,returns},(x,z)=>-(x-l.x)*l.nx-(z-l.z)*l.nz<=depth+.005);
  if(!room)return null;
  const drops=[];
  for(const d of input.drops){
    if(!d || d.id===input.id || !finite(d.x,-65000,65000) || !finite(d.z,-65000,65000) ||
      !finite(d.floor,l.floor-35,l.floor+35))continue;
    const target=licensed(d.id,d.name),distance=Math.hypot(d.x-l.x,d.z-l.z);
    if(!target || distance<17 || distance>158 || Math.hypot(d.x-target.x,d.z-target.z)>100 ||
      drops.some(p=>p.id===d.id))continue;
    drops.push({id:d.id,name:placeName(target),x:d.x,z:d.z,sx:d.x,sz:d.z,y:d.floor+1.08,
      floor:d.floor,space:'street',reach:2,angle:finite(d.angle,-Math.PI,Math.PI)?d.angle:0});
  }
  return pizzaVenue(room,l.floor,drops);
}
