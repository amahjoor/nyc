import * as THREE from './vendor/three.module.min.js';
import { FLAG, HEIGHT_UNIT, STYLES } from './facade.js';

// Keep the window grid and the roof at survey height. Give each shop one
// level threshold, even on runs where the block climbs several storeys.
// The bay pairs and the odd half-shop at either end match nycFacade.
export function storeGrade(wall, base, sample) {
  const {flags, height, bottom, top, from, to, wallLength, seed, type} = wall;
  const style = STYLES[type], {ground, floor} = style;
  if (!sample || !(flags & FLAG.SHOP) || bottom > .025 || !ground ||
      height*HEIGHT_UNIT < 1.7*ground || top < ground+.25) return null;
  const bays = Math.max(1,Math.round(wallLength/style.bay)), bay = wallLength/bays;
  const first = seed < 128 ? 0 : -1;
  const offsets = [], scale = wall.length/(to-from);
  let join = ground, changed = false;
  for (let k=first+2*Math.floor((from/bay-first)/2); k*bay<to; k+=2) {
    const l = Math.max(from,k*bay), r = Math.min(to,(k+2)*bay);
    if (r<=l) continue;
    const inset = Math.min(.48,(r-l)*.22);
    let y = -Infinity;
    for (const u of [l+inset,(l+r)*.5,r-inset]) {
      const s = (u-from)*scale;
      const h = sample(wall.x+s*wall.tx+.65*wall.tz,wall.z+s*wall.tz-.65*wall.tx);
      if (Number.isFinite(h)) y = Math.max(y,h);
    }
    const rise = Number.isFinite(y) ? Math.round((y-base)*20)/20 : 0;
    // A storefront can lose part of its lintel while preserving headroom.
    // High curbs replace an upper opening. Supply any extra height with
    // full-scale masonry above the shop.
    const bottom = Math.max(-9,Math.min(top-3.15,rise));
    const seal = Math.min(top,ground+Math.max(0,Math.ceil((bottom-.14*ground)/floor))*floor);
    const head = Math.min(seal,bottom+1.08*ground);
    join = Math.max(join,seal);
    changed ||= bottom > .35 || bottom < -.45;
    offsets.push({l,r,bottom,head,seal});
  }
  return changed ? {ground,join,offsets} : null;
}

// The first centimetre anchors the original vertex shader's concrete
// foundation. A narrow strip of plain wall closes any space above the sign.
export function gradedPanels(grade,panel) {
  const {ground,join} = grade;
  for (const {l,r,bottom,head,seal} of grade.offsets) {
    panel(l,r,bottom,bottom+.01,0,false,0,.01);
    panel(l,r,bottom+.01,head,0,false,.01,ground);
    if (head < seal) panel(l,r,head,seal,0,false,ground+.02,ground+.02+(seal-head),true);
    if (seal < join) panel(l,r,seal,join);
  }
}

// Batch the corrected walls of a survey tile into one mesh. The ordinary
// detail pass can upgrade any of these walls to true recessed windows.
// Both levels use exactly the same panels, even after new terrain arrives.
export function gradeShell(entries, material, shadow) {
  const pos=[], norm=[], coords=[], style=[], index=[];
  let start = 0;
  for (const entry of entries.values()) {
    const {wall,grade,base} = entry;
    const {tx,tz,x,z,from,to,top,length,wallLength,seed,type,height,flags} = wall;
    const nx = Math.round(tz*127), nz = Math.round(-tx*127), scale = length/(to-from);
    function panel(l,r,b,t,_d,_pane,low=b,high=t,solid=false) {
      if (r<=l || t<=b) return;
      const i = pos.length/3;
      for (const [u,y,v] of [[l,b,low],[l,t,high],[r,t,high],[r,b,low]]) {
        const s = (u-from)*scale;
        pos.push(x+tx*s,base+y,z+tz*s);
        norm.push(nx,0,nz,0);
        coords.push(Math.round(u*100),Math.round(v*100),Math.round(wallLength*100),Math.round(top*100));
        style.push(seed,type,height,solid ? flags | FLAG.BLANK | FLAG.INSET : flags);
      }
      index.push(i,i+1,i+2,i,i+2,i+3);
    }
    gradedPanels(grade,panel);
    panel(from,to,grade.join,top);
    entry.start=start;
    entry.end=start=index.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Int8BufferAttribute(norm,4,true));
  g.setAttribute('aFacade',new THREE.Uint16BufferAttribute(coords,4));
  g.setAttribute('aStyle',new THREE.Uint8BufferAttribute(style,4,true));
  g.setIndex(index);
  g.index.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(g,material);
  mesh.name = 'Street-level storefronts';
  mesh.customDepthMaterial = shadow;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.renderOrder=5;
  return {mesh,entries,
    show(first,visible) {
      const entry = entries.get(first);
      if (!entry) return false;
      const {start,end} = entry;
      for(let i=start;i<end;i++) g.index.array[i]=visible?index[i]:index[start];
      g.index.addUpdateRange(start,end-start);
      g.index.needsUpdate=true;
      return true;
    },
    dispose(){mesh.removeFromParent();g.dispose();}
  };
}
