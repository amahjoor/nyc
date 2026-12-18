import test from 'node:test';
import assert from 'node:assert/strict';
import {tradeWindow,tradeModels,baseWalls} from '../dist/window-trades.js';
import {roomStyle} from '../dist/interiors.js';
import { FACADE_FRAGMENT_PARS } from '../dist/facade.js';
import { WINDOW_MODEL_COUNT,windowSolids,windowModel } from '../dist/window-models.js';
const {image:{data,width,height}}=windowSolids();
function rayTrace(id,o,ray,skip=true){
 const row=data[id*4+3]*4,count=data[id*4+2],inv=ray.map(d=>1/(Math.abs(d)<1e-6?1e-6:d));
 let t=Math.min(...inv.map((d,i)=>d*(Number(d>0)-o[i]))),leaf=null;
 let budget=0;
 for(let i=0;i<count;){
   budget++;
   const p=row+i*4,m=data[p+3];
   let enter=0,leave=t;
   for(let j=0;j<3;j++){
     const x=data[p+j];
     const lo=m<0?(x&4095)/4095:x,hi=m<0?(x>>12)/4095:data[p+4+j];
     const a=inv[j]*(lo-o[j]),b=inv[j]*(hi-o[j]);
     enter=Math.max(enter,Math.min(a,b));
     leave=Math.min(leave,Math.max(a,b));
   }
   if(m<0){i=skip&&leave<enter?-m:i+1;continue;}
   i+=2;
   if(leave<enter||enter>=t)continue;
   if(data[p+7]>=8){
     const ratio=(data[p+7]>>4)/64;
     let a=0,b=0,c=ratio?0:-1;
     for(let j=0;j<3;j++){
       const k=2/(data[p+4+j]-data[p+j]),u=(o[j]+enter*ray[j]-data[p+j])*k-1,v=ray[j]*k;
       if(ratio && j===1){
         const slope=.5*(ratio-1)/Math.max(1,ratio),r=(1+ratio)*.5/Math.max(1,ratio)+u*slope;
         a-=(v*slope)**2;b-=r*v*slope;c-=r*r;
       }else{a+=v*v;b+=u*v;c+=u*u;}
     }
     const disc=b*b-a*c;
     if(c>.000001){
       if(disc<=0 || Math.sqrt(disc)<=b)continue;
       enter+=c/(Math.sqrt(disc)-b);
       if(enter>=t || enter>leave)continue;
     }
   }
   t=enter;leaf=i-2;
 }
 return {t,leaf,budget};
}
// This also exercises the same hierarchy with jumps disabled. An
// over-aggressive skip would reveal the wall behind a piece of furniture.
test('window displays use bounded 3D furniture with distinct depths and no projection sampler',()=>{
  assert.equal(WINDOW_MODEL_COUNT,baseWalls.length+tradeModels.length);
  assert.equal(width*height*4,data.length);
  assert.ok(width<=2048 && data.byteLength<512*1024);
  assert.match(FACADE_FRAGMENT_PARS,/texelFetch\(uWindowSolids/);
  assert.doesNotMatch(FACADE_FRAGMENT_PARS,/uWindowRooms/);
  let next=(WINDOW_MODEL_COUNT+1)&~1;
  for(let i=0;i<WINDOW_MODEL_COUNT;i++){
    const {parts}=windowModel(i);
    const row=i*4,count=data[row+2],base=data[row+3];
    assert.equal(count,parts.length*3-1);
    assert.equal(base,next);
    const start=(base+count)*4;
    next=start/4+16*16;
    assert.ok(next<=width*height);
    const field=data.subarray(start,start+4*16*16);
    assert.ok(field.every(x=>Number.isInteger(x)&&x>=0&&x<16777216));
    assert.ok(field.some(x=>x>0),'each room casts shadows on the floor');
    // The lattice vertices shared by two blocks must match exactly.
    for(let z=0;z<16;z++)for(let x=0;x<16;x++){
      const tile=(z*16+x)*4;
      if(z)assert.equal(field[tile],field[tile-64+3]);
      if(x)for(let lane=0;lane<4;lane++)assert.equal(field[tile+lane]&63,field[tile-4+lane]>>18);
    }
    assert.ok(parts.length>15);
    const depths=new Set();
    for(const p of parts){
      depths.add(Math.floor(p.lo[2]*8));
      assert.ok(p.lo.every((v,i)=>v>=0 && v<p.hi[i] && p.hi[i]<=1));
      assert.ok(p.color>=0 && p.color<1<<24);
    }
    assert.ok(depths.size>=4);
  }
});

test('one texel holds each branch, conservatively enclosing both children even at row boundaries',()=>{
  let splitSurface=false;
  for(let id=0;id<WINDOW_MODEL_COUNT;id++){
    const start=data[id*4+3],end=data[id*4+2];
    let i=0;
    function next(){
      const p=(start+i++)*4,m=data[p+3],lo=[],hi=[];
      if(m>=0){
        if((start+i)%width===0)splitSurface=true;
        i++;
        return {lo:data.slice(p,p+3),hi:data.slice(p+4,p+7)};
      }
      for(let k=0;k<3;k++){
        const q=data[p+k];
        assert.ok(Number.isInteger(q)&&q>=0&&q<=0xffffff);
        lo.push(Math.fround((q&4095)/4095));
        hi.push(Math.fround((q>>12)/4095));
      }
      for(const part of [next(),next()])for(let k=0;k<3;k++){
        assert.ok(lo[k]<=part.lo[k]&&hi[k]>=part.hi[k],id+' axis '+k);
      }
      assert.equal(i,-m);
      return {lo,hi};
    }
    next();
    assert.equal(i,end);
  }
  assert.ok(splitSurface);
});

test('hierarchy traversal agrees with every solid from both directions and stays within the shader budget',()=>{
  const limit=Number(FACADE_FRAGMENT_PARS.match(/count<([0-9]+);count\+\+/)[1]);
  let seed=0x6627;
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let id=0;id<WINDOW_MODEL_COUNT;id++){
    let count=0;
    for(let i=0;i<2400;i++){
      // Shallow angles see the full length of a shelf. Include a close
      // approach from either end as well as views across the street.
      let o=[next(),next(),0];
      let ray=i<600 ? [next()*2-1,next()*1.75-.875,1]
        : [(o[0]-(i%2?1.4:-.4))/.42,(o[1]-.49)/.42,1];
      if(i>=1200){
        // Corner returns enter the very same room along its X axis.
        const end=i%2;
        o=[end,o[1],o[0]];
        ray=[1-2*end,ray[1],next()*3-1.5];
      }
      const step=rayTrace(id,o,ray),exact=rayTrace(id,o,ray,false);
      assert.equal(step.leaf,exact.leaf);
      assert.equal(step.t,exact.t);
      assert.ok(step.budget<=limit,'traversal budget on room '+id+' at '+i+': '+step.budget);
      if(step.leaf!=null)count++;
    }
    assert.ok(count>20);
  }
});

const display=kind=>tradeWindow({kind},roomStyle({kind}));

test('street menus, ovens and counters face the same cuisine as the walk-in room',()=>{
  const choices=['american','italian','pizza','chinese','mexican','japanese'].map(display);
  assert.equal(new Set(choices).size,choices.length);
  assert.equal(display('french'),display('italian'));
  assert.equal(display('korean'),display('japanese'));
  for(const id of choices){
    assert.ok(id>=baseWalls.length && id<WINDOW_MODEL_COUNT);
    const {wall,floor,parts}=windowModel(id);
    assert.ok(Number.isInteger(wall) && Number.isInteger(floor));
    assert.ok(parts.some(p=>p.lo[0]<.05 && p.hi[2]>.21));
    assert.ok(parts.some(p=>p.hi[0]>.95 && p.hi[2]>.21));
    assert.ok(parts.some(p=>(p.finish&7)===3 && p.hi[1]>.46));
  }
});

test('the coffee bar runs along the left wall with the centre aisle clear and tables opposite',()=>{
  const {parts}=windowModel(display('coffee'));
  assert.ok(parts.some(p=>p.hi[0]<.3 && p.hi[2]-p.lo[2]>.71 && p.hi[1]>.28));
  assert.ok(parts.some(p=>p.lo[0]>.7 && p.lo[1]<.25 && p.hi[0]-p.lo[0]>.13));
  assert.ok(!parts.some(p=>p.lo[0]<.6 && p.hi[0]>.4 && p.lo[2]<.72 && p.lo[1]<.53));
});

test('service businesses retain their counter or equipment in the street model',()=>{
  const trades=['barber','salon','nails','laundromat','cleaners','repair','bank','pharmacy'];
  assert.equal(new Set(trades.map(display)).size,trades.length);
  assert.equal(display('repair'),display('bodyshop'));
  assert.equal(display('tailor'),display('cleaners'));
  for(const kind of trades){
    const id=display(kind);
    assert.notEqual(id,display('clothes'));
    assert.notEqual(id,display('school'));
    const {parts}=windowModel(id);
    assert.ok(parts.some(p=>p.hi[1]>.18 && p.hi[2]<.56));
    assert.ok(parts.some(p=>p.hi[1]>.56 && p.lo[2]>.56));
  }
});

test('the street display catalogue has distinct stock, a live trade per row and bounded storage',()=>{
  const kinds=['music','gifts','jewelry','phones','cosmetics','bodega','liquor','sports','gym'];
  assert.equal(new Set(kinds.map(display)).size,kinds.length);
  for(const [a,b] of [['music','books'],['liquor','bar'],['bodega','supermarket'],['sports','clothes']]){
    assert.notEqual(display(a),display(b));
  }
  const labels={basics:'UNIQLO',workroom:"LEVI'S",loft:'J.CREW',resale:'L TRAIN VINTAGE',
    trail:'THE NORTH FACE',gallery:'ZARA',track:'ADIDAS'};
  tradeModels.forEach(({rooms=[],kinds=[],line,specialty},i)=>{
    const row=baseWalls.length+i;
    assert.ok(kinds.length || rooms.length || line || specialty);
    if(specialty){
      assert.equal(specialty,'cupcakes');
      const place={name:'BAKED BY MELISSA',kind:'bakery'};
      assert.equal(tradeWindow(place,roomStyle(place)),row);
      assert.equal(tradeWindow({...place,registeredName:place.name,name:'Baked by Melissah'},roomStyle(place)),row);
      assert.notEqual(display('bakery'),row);
      assert.ok(windowModel(row).parts.some(p=>p.color===0xea8baf));
    }
    if(line){
      assert.ok(labels[line]);
      const place={kind:'clothes',name:labels[line],x:43,z:24};
      assert.equal(tradeWindow(place,roomStyle(place)),row);
      assert.equal(tradeWindow({...place,registeredName:place.name,name:'Public name'},roomStyle(place)),row);
      delete labels[line];
    }
    for(const kind of kinds)assert.equal(display(kind),row);
    for(const room of rooms)assert.equal(tradeWindow({},room),row);
  });
  assert.deepEqual(labels,{});
  assert.ok(data.byteLength<=452608,'fits inside the previous 16-window texture');
});

// A broad-phase check of the display bounds, not a physics simulation.
// Allow for trim and for fittings mounted on the wall or suspended
// from the ceiling. Catch disconnected plinths, stands and merchandise
// in the middle of a window even when a straight-on view hides the gap.
test('freestanding window displays meet their base or an adjacent fixture',()=>{
  const joins=(a,b)=>a.lo.every((v,i)=>v<=b.hi[i]+.007 && a.hi[i]+.007>=b.lo[i]);
  for(let id=0;id<WINDOW_MODEL_COUNT;id++){
    const free=new Set(windowModel(id).parts);
    while(free.size){
      const group=[free.values().next().value];
      free.delete(group[0]);
      for(const part of group)for(const other of free)if(joins(part,other)){
        group.push(other);
        free.delete(other);
      }
      const lo=[0,1,2].map(k=>Math.min(...group.map(p=>p.lo[k])));
      const hi=[0,1,2].map(k=>Math.max(...group.map(p=>p.hi[k])));
      if(lo[0]<.008 || hi[0]>.992 || lo[2]>.697 || hi[2]>.929 || lo[1]>.76 || hi[1]>.992)continue;
      if(hi.every((v,k)=>v-lo[k]<.06))continue;
      assert.ok(lo[1]<.008,'suspended group in model '+id+' at '+lo.join(', '));
    }
  }
});
