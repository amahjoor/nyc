import {roomModel,roomSurface} from './room-model.js';
import {roomPoint} from './room.js';

// Keep the empty crystal in the two shared room draws. Record the index
// spans, including the rim, so picking one up never leaves a second glass.
export function setStem(m,glass,a,b,y,fork){
  const shell=glass.indexMark(),edge=m.indexMark();
  glass.lathe(a,b,[[y,.034],[y+.002,.034],[y+.005,.007],[y+.012,.0032],[y+.08,.0032],
    [y+.086,.030],[y+.115,.04],[y+.16,.035]],0xf1f6f8,10,20,false);
  for(const [h,r] of [[.002,.034],[.159,.035]])m.lathe(a,b,
    [[y+h,r],[y+h+.0013,r],[y+h+.0013,r-.0014]],0xc3cfc9,10,20,false);
  (glass.stems??=[]).push({a,b,y,fork,shell:[shell,glass.indexMark()],edge:[edge,m.indexMark()]});
}

function hideSpan(index,[start,end],saved){
  if(saved)index.array.set(saved,start);
  else{
    const copy=index.array.slice(start,end);
    index.array.fill(copy[0],start,end);
    saved=copy;
  }
  index.addUpdateRange(start,end-start);
  index.needsUpdate=true;
  return saved;
}

// Volumes of the two frusta inside a 16 cm stem, sampled by fill fraction.
// Thin at the bottom, the first finger of wine rises faster than the last.
const low=.083,high=.114;
const width=h=>h<=.087?.009+(h-low)*4.55:.0272+(h-.087)*.345;
const heights=[low];
for(let i=1;i<=64;i++){
  const h=low+(high-low)*(i-.5)/64;
  heights.push(heights[i-1]+width(h)**2);
}
export function wineLine(amount){
  const v=Math.min(1,Math.max(0,amount))*(heights[64]-low)+low;
  let i=1;
  while(i<64 && heights[i]<v)i++;
  return low+(high-low)*(i-1+(v-heights[i-1])/(heights[i]-heights[i-1]))/64;
}

function contents(room,floor,mask,spot){
  const m=roomModel(room,floor),sides=20,rings=7;
  const {a,b,y}=spot;
  const [x,z]=roomPoint(room,a,b);
  const profile=[];
  for(let i=0;i<=rings;i++){
    const ring=[],h=low+(high-low)*i/rings;
    for(let j=0;j<sides;j++){
      const theta=j*Math.PI*2/sides;
      ring.push([a+width(h)*Math.cos(theta),b+width(h)*Math.sin(theta),y+h]);
    }
    profile.push(ring);
  }
  m.skin(profile,spot.wine==='white-wine'?0xe3c36a:0x6c1020,6);
  const mesh=m.mesh(mask);
  mesh.name='Wine in glass';
  const pos=mesh.geometry.attributes.position,points=pos.array.slice();
  let amount=-1;
  return {mesh,fill(value){
    if(value===amount)return;
    amount=value;
    const top=wineLine(amount);
    for(let i=0;i<=rings;i++){
      const h=low+(top-low)*i/rings,scale=width(h)/width(low+(high-low)*i/rings);
      for(let j=i*sides*3;j<(i+1)*sides*3;j+=3){
        pos.array[j]=x+(points[j]-x)*scale;
        pos.array[j+1]=floor+y+h;
        pos.array[j+2]=z+(points[j+2]-z)*scale;
      }
    }
    pos.needsUpdate=true;
  }};
}

// Only active orders have a liquid surface. When the glass is picked up,
// the carried model uses the same capacity, proportions and remaining level.
export function tableGlasses(room,floor,mask,solid,glass,stems=[]){
  const pours=new Map(),held=new Map();
  function find(table,guest){
    let nearest,distance=Infinity;
    for(const stem of stems){
      if(Math.abs(stem.a-table.a)>table.w/2+.02 || Math.abs(stem.b-table.b)>table.d/2+.02 ||
          Math.abs(stem.y-table.h-(table.y||0))>.03)continue;
      const d=Math.hypot(guest.a-stem.a,guest.b-stem.b);
      if(d<distance){nearest=stem;distance=d;}
    }
    return nearest;
  }
  function display(spot,visible,level){
    const {stem}=spot;
    if(stem){
      const hide=!visible && Boolean(spot.lifted);
      const saved=held.get(stem);
      if(hide!==Boolean(saved)){
        const shell=hideSpan(glass.geometry.index,stem.shell,saved?.shell);
        const edge=hideSpan(solid.geometry.index,stem.edge,saved?.edge);
        if(hide)held.set(stem,{shell,edge});else held.delete(stem);
      }
    }
    let pour=pours.get(spot);
    if(!visible || !level){
      if(pour){
        pour.mesh.removeFromParent();
        pour.mesh.geometry.dispose();
        pour.mesh.material.dispose();
        pours.delete(spot);
      }
      return;
    }
    if(!pour){
      pour=contents(room,floor,mask,spot);
      pours.set(spot,pour);
      pour.mesh.layers.mask=solid.layers.mask;
      solid.add(pour.mesh);
    }
    pour.fill(level*.5);
  }
  // Each setting owns its baked fork, even on the worker-built path.
  // Hide only its triangles while the same fork is in a diner's hand.
  function forkAt(setting){
    if(setting?.utensil!=='fork')return;
    const fork=stems.find(s=>s.fork?.a===setting.a && s.fork?.b===setting.b)?.fork;
    if(!fork)return;
    const point=([a,b,h])=>{
      const [x,z]=roomPoint(room,a,b);
      return {x,y:(setting.floor??floor)+h,z};
    };
    let saved;
    return {grip:point(fork.grip),tip:point(fork.tip),hold(lifted){
      if(lifted===Boolean(saved))return;
      const span=hideSpan(solid.geometry.index,fork.span,saved);
      saved=lifted?span:null;
    }};
  }
  return {find,display,forkAt};
}
