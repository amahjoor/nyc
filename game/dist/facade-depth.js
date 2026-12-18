import * as THREE from './vendor/three.module.min.js';
import { districtSign } from './district-signs.js';
import { gradedPanels, gradeShell, storeGrade } from './store-grade.js';
import { facadeFinish } from './facade-finish.js';
import { roofAt } from './roof-walk.js';
import { fireEscape, fitEscape } from './fire-escape.js';
import { createFoundry } from './foundry.js';
import { buildStreetBays, frontSegments, lobbyRise, reservedSpans } from './street-bays.js';
import { FLAG, HEIGHT_UNIT, MATERIAL, STYLES } from './facade.js';

// Each entry identifies two survey triangles that form one vertical rectangle.
// Keep only the information that would otherwise be released after GPU upload.
const STRIDE = 5;
export function collectFacadeWalls(positions, facade, style, start, end) {
  const walls = [];
  for (let i = start; i + 5 < end; i += 3) {
    const a = i * 4, length = facade[a + 2], top = facade[a + 3], type = style[a + 1], flags = style[a + 3];
    if (!length || length === 65535 || top === 65535 || top < 560 || (flags & (FLAG.BLANK | FLAG.SCREENS)) || STYLES[type]?.material === MATERIAL.GLASS) continue;
    let left = i, right = i, low = Infinity;
    for (let j = i; j < i + 6; j++) {
      if (facade[j*4] < facade[left*4]) left = j;
      if (facade[j*4] > facade[right*4]) right = j;
      low = Math.min(low, facade[j*4+1]);
    }
    const from = facade[left*4], to = facade[right*4];
    if (to-from < (flags & FLAG.SHOP ? 15 : 130) || top-low < 300 || to-from > (flags & FLAG.SHOP ? 32000 : 10000)) continue;
    let first = 0, second = 0;
    for (let j = i; j < i + 6; j++) {
      const o = j*4, u = facade[o], v = facade[o+1], edge = u === from ? left : right;
      if ((u !== from && u !== to) || (v !== low && v !== top) || facade[o+2] !== length || facade[o+3] !== top ||
          style[o+3] !== flags || positions[j*3] !== positions[edge*3] || positions[j*3+2] !== positions[edge*3+2]) break;
      const corner = 1 << (Number(u === to) + 2 * Number(v === top));
      if (j < i+3) first |= corner; else second |= corner;
    }
    // Complementary triangles must share the diagonal, not a side.
    if ((first | second) !== 15 || ![6,9].includes(first & second) ||
        ![7,11,13,14].includes(first) || ![7,11,13,14].includes(second)) continue;
    walls.push(i, left-i + (right-i)*8, from + to*65536, length, style[a] + type*256 + style[a+2]*65536 + flags*16777216);
    i += 3;
  }
  return walls.length ? Uint32Array.from(walls) : null;
}

function describe(p, anchor, at) {
  const w = anchor.fronts, first = w[at], ends = w[at+1], packed = w[at+4];
  const a = (first + (ends & 7))*3, b = (first + (ends >> 3))*3;
  const dx = p[b]-p[a], dz = p[b+2]-p[a+2], length = Math.hypot(dx,dz);
  let bottom = Infinity, top = -Infinity;
  for (let i = first; i < first+6; i++) {
    const y = p[i*3+1] - anchor.elevation;
    bottom = Math.min(bottom,y); top = Math.max(top,y);
  }
  return {first, x:p[a], z:p[a+2], tx:dx/length, tz:dz/length, length, bottom, top,
    from:(w[at+2] & 65535)/100, to:(w[at+2] >>> 16)/100, wallLength:w[at+3]/100,
    seed:packed & 255, type:(packed >>> 8) & 255, height:(packed >>> 16) & 255, flags:packed >>> 24};
}

// Cut the existing bay pattern out of the wall, then close each opening with
// glazing at its actual setback. The front and the glass share the city's material.
export function buildFacadeDepth(wall, facadeMaterial, depthMaterial, cube, fittingsMaterial, foundry) {
  const {from,to,bottom,top,wallLength,tx,tz,seed,type,height,flags} = wall, style = STYLES[type];
  const bays = Math.max(1,Math.round(wallLength/style.bay)), bay = wallLength/bays, storey = style.floor;
  const ground = height * HEIGHT_UNIT < style.ground*1.7 ? 0 : style.ground;
  const [widthFraction,heightFraction,sillFraction,recess] = style.window;
  const windows = [];
  for (let k = Math.max(0,Math.floor(from/bay)); k < Math.ceil(to/bay); k++) {
    const l = (k + (1-widthFraction)/2)*bay, r = l + widthFraction*bay;
    if (l >= from+.09 && r <= to-.09) windows.push([l,r]);
  }
  const floors = [];
  for (let f = Math.max(ground ? 0 : 1,Math.floor((bottom-ground)/storey)); ; f++) {
    const base = ground + f*storey, sill = base + sillFraction*storey, head = sill + heightFraction*storey;
    if (base + style.cornice + .78*storey > top || head > 42 || head >= top-.15) break;
    if (sill > bottom+.14 && sill >= 3.7 && base >= (wall.grade?.join ?? 0)-.01) floors.push({base,sill,head,f});
  }
  if (!windows.length || !floors.length || wall.length>100) return null;

  const spans = [], span = Math.min(2,bays)*bay*.94;
  if ((flags & FLAG.ESCAPE) && wallLength > 4.5 && height*HEIGHT_UNIT > 9 && bottom < .1 && top < 42) {
    const repeat = Math.max(span+2*bay,Math.floor(bays/Math.max(1,Math.floor(bays/6)))*bay);
    const origin = (wallLength-span)*.5;
    let partial = false;
    for (let l = origin + Math.floor((from-origin)/repeat)*repeat; l < to; l += repeat) {
      if (l+span <= from) continue;
      if (l < from-.015 || l+span > to+.015) partial = true;
      else spans.push(l);
    }
    if (partial) spans.length = 0;
  }
  const wallFlags = spans.length ? flags & ~FLAG.ESCAPE : flags;
  const pos = [], norm = [], coords = [], styles = [], indices = [];
  const fittings = [], filigree = [];
  const trim = new THREE.Color(style.palettes[flags & FLAG.PALETTE][1]).multiplyScalar(.82);
  const jamb = new THREE.Color(style.palettes[flags & FLAG.PALETTE][0]).multiplyScalar(.73);
  const iron = new THREE.Color(0x383939), sash = new THREE.Color(0x393835);
  const loft = style.material === MATERIAL.IRON;
  const stone = style.material === MATERIAL.BROWNSTONE || style.material === MATERIAL.STONE;
  const recessPaint = trim.clone().multiplyScalar(.52);
  const enamel = jamb.clone().lerp(trim,.38);
  const steel = new THREE.Color(0x767471);
  const frame = new THREE.Group();
  frame.name = 'Modeled facade';
  // Local +X points towards decreasing facade U, local +Z is out into the street.
  frame.rotation.y = Math.atan2(tz,-tx);
  frame.position.set(wall.x,0,wall.z);
  const scaleU = wall.length/(to-from);
  const localX = u => (from-u)*scaleU;
  function panel(l,r,b,t,d=0,pane=false,low=b,high=t,solid=false) {
    if (r <= l || t <= b) return;
    const start = pos.length/3;
    for (const [u,y,v] of [[l,b,low],[l,t,high],[r,t,high],[r,b,low]]) {
      pos.push(localX(u),y,d); norm.push(0,0,127,0);
      coords.push(Math.round(u*100),Math.round(v*100),Math.round(wallLength*100),Math.round(top*100));
      styles.push(seed,type,height,wallFlags | (pane ? FLAG.INSET : solid ? FLAG.BLANK | FLAG.INSET : 0));
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const pose = new THREE.Object3D(), up = new THREE.Vector3(0,1,0);
  function fit(color) {
    // Keep the awnings, mouldings and platforms together. The second
    // shadow map has an 18 cm sample spacing, too broad for spindles.
    const {x,y,z}=pose.scale;
    const broad=Number(x>=.11)+Number(y>=.11)+Number(z>=.11)>=2;
    pose.updateMatrix();
    (broad?fittings:filigree).push({matrix:pose.matrix.clone(),color});
  }
  function box(l,r,b,t,back,front,color,angle=0) {
    pose.position.set((localX(l)+localX(r))/2,(b+t)/2,(back+front)/2);
    pose.scale.set((r-l)*scaleU,t-b,front-back); pose.rotation.set(angle,0,0);
    fit(color);
  }
  function beam(l,b,d,r,t,e,width,color) {
    const dir = new THREE.Vector3(localX(r)-localX(l),t-b,e-d);
    pose.position.set((localX(l)+localX(r))/2,(b+t)/2,(d+e)/2);
    pose.scale.set(width,dir.length(),width); pose.quaternion.setFromUnitVectors(up,dir.normalize());
    fit(color);
  }
  // A projecting step in the masonry can sit in front of the shop's own
  // enamel fascia. Retain the ledge on both sides of each fitted panel.
  function ledge(l,r,b,t,back,front,color){
    if(wall.fascias&&b<4.4){
      for(const [a,end] of wall.fascias){
        if(a>=r)break;
        if(a-l>.01)box(l,a,b,t,back,front,color);
        l=Math.max(l,end);
        if(l>=r)return;
      }
    }
    if(r-l>.01)box(l,r,b,t,back,front,color);
  }
  if (wall.grade) {
    for (const {l,r,bottom:y,head} of wall.grade.offsets) {
      const h=head-y, top=y+.757*h;
      ledge(l,r,head-.12,head+.035,0,.14,enamel);
      ledge(l,r,head-.055,head+.012,.14,.20,trim);
      if (wall.customShade || r-l<1.85) continue;
      // Kick plates, drip caps and jambs follow the display opening.
      box(l,r,y+.09*h,y+.122*h,-.025,.092,jamb);
      box(l,r,y+.122*h,y+.13*h,.001,.113,steel);
      box(l,r,top-.047,top+.012,.002,.105,iron);
      for (const u of [l+.055,r-.055]) box(u-.045,u+.045,y-.28,head-.08,.001,.075,enamel);
    }
  }
  if (!wall.grade && ground && bottom < .1 && top > ground+.25) {
    ledge(from,to,ground-.22,ground-.14,0,.145,recessPaint);
    ledge(from,to,ground-.14,ground-.07,0,.29,trim);
    ledge(from,to,ground-.07,ground+.105,0,.19,enamel);
    if (loft) {
      ledge(from,to,ground+.105,ground+.17,0,.32,trim);
      if (flags & FLAG.SHOP) {
        ledge(from,to,ground*.745,ground*.762,0,.155,iron);
        ledge(from,to,ground*.762,ground*.768,0,.19,steel);
      }
    }
    // Canvas shades end above the tallest opening. Keep a little room at
    // the party walls and between neighbours with different awnings.
    if ((flags & FLAG.SHOP) && !wall.customShade && ground >= 3.9 && wallLength >= 3.2) {
      const pitch=.44, reach=1.07, drop=reach*Math.tan(pitch);
      const y=ground*.743, edge=y-drop, halfLength=reach/Math.cos(pitch)*.5;
      const shift=seed>=128 ? 1 : 0;
      for (let k=-shift; k<bays; k+=2) {
        const l=Math.max(0,k*bay)+.11, r=Math.min(wallLength,(k+2)*bay)-.11;
        const choice=(seed*19+(k+1)*43+Math.round(wallLength*3))%101;
        if (choice>39 || r-l<2.25 || l<from+.04 || r>to-.04) continue;
        const canvas=new THREE.Color([0x202725,0x5b2524,0x243843,0x2f453b,0x292625][choice%5]);
        const welt=new THREE.Color(choice%4 === 1 ? 0xcaa66d : 0x79766d);
        box(l,r,y-drop*.5-.024,y-drop*.5+.024,reach*.5-halfLength,reach*.5+halfLength,canvas,pitch);
        box(l,r,edge-.204,edge+.027,reach-.026,reach+.024,canvas);
        box(l,r,edge-.178,edge-.155,reach+.023,reach+.027,welt);
        for (const u of [l+.05,r-.05]) {
          beam(u,edge-.03,0,u,edge-.03,reach,.026,iron);
          beam(u,edge-.24,0,u,edge-.03,.54,.018,iron);
        }
      }
    }
  }
  function column(u, base, head) {
    if (u < from+.25 || u > to-.25 || base >= head-.8) return;
    box(u-.155,u+.155,base,head,-.005,.105,enamel);
    box(u-.106,u+.106,base+.2,head-.175,.102,.148,trim);
    box(u-.065,u+.065,base+.27,head-.24,.147,.152,enamel);
    box(u-.212,u+.212,base,base+.145,0,.195,enamel);
    box(u-.18,u+.18,base+.145,base+.214,0,.177,trim);
    box(u-.18,u+.18,head-.19,head-.117,0,.18,trim);
    box(u-.214,u+.214,head-.117,head,0,.2,enamel);
    box(u-.253,u+.253,head,head+.083,0,.235,trim);
  }
  let lastY = bottom, lobby;
  if (wall.grade) {
    gradedPanels(wall.grade,panel);
    lastY = wall.grade.join;
  } else if (ground && bottom < .02 && !(flags & FLAG.SHOP)) {
    lobby = buildStreetBays(wall,{bay,bays,ground,widthFraction,recess,panel,box,trim,jamb,enamel,recessPaint,loft});
    lastY = ground;
  }
  for (const {sill,head,base,f} of floors) {
    panel(from,to,lastY,sill);
    let lastU = from;
    for (const [l,r] of windows) {
      panel(lastU,l,sill,head);
      panel(l,r,sill,head,-recess,true);
      // The inner cheeks and head return from the masonry face to the sash.
      box(l-.035,l,sill,head,-recess,.012,jamb);
      box(r,r+.035,sill,head,-recess,.012,jamb);
      box(l-.075,r+.075,head,head+.1,-recess,.048,trim);
      box(l-.085,r+.085,sill-.115,sill,-recess,.14,trim);
      box(l,r,(head+sill)/2-.023,(head+sill)/2+.023,-recess,-recess+.046,sash);
      if (r-l > 1.55) box((l+r)/2-.022,(l+r)/2+.022,sill,head,-recess,-recess+.055,sash);
      if (loft) {
        column((l+r-bay)/2,base+.18,head+.12);
        box(l-.075,r+.075,head+.10,head+.175,0,.115,enamel);
        box(l-.16,r+.16,head+.175,head+.238,0,.18,trim);
        box(l-.115,r+.115,sill-.176,sill-.115,0,.095,recessPaint);
        box(l,r,head-.43,head-.39,-recess,-recess+.046,sash);
        for (const x of [.25,.75]) {
          const u = l+(r-l)*x;
          box(u-.012,u+.012,sill,head,-recess,-recess+.032,sash);
        }
      } else if (stone || style.id === 'prewar') {
        box(l-.155,r+.155,head+.10,head+.18,0,.16,trim);
        box((l+r)/2-.087,(l+r)/2+.087,head-.027,head+.23,0,.185,enamel);
      }
      // Window air conditioners sit on an individual sill. Avoid the
      // escape landings, whose stairs and door-width openings stay clear.
      const variant = ((seed*223 + f*73 + Math.round(l*109)) % 127);
      if (!loft && !stone && variant < 17 && r-l > .78 && !spans.some(u=>u<r && u+span>l)) {
        const x = (l+r)/2, front = .36 + variant*.004;
        box(x-.33,x+.33,sill,sill+.382,-recess,front,steel);
        box(x-.302,x+.302,sill+.036,sill+.352,front,front+.009,iron);
        for (let k=0; k<6; k++) {
          const y=sill+.061+k*.052;
          box(x-.304,x+.304,y,y+.018,front+.009,front+.027,steel);
        }
        beam(x-.246,sill-.39,.008,x-.246,sill,.304,.023,iron);
        beam(x+.246,sill-.39,.008,x+.246,sill,.304,.023,iron);
      }
      lastU = r;
    }
    panel(lastU,to,sill,head); lastY = head;
    if (loft) {
      const line = base+storey;
      box(from,to,line-.33,line-.276,0,.237,trim);
      box(from,to,line-.276,line-.095,0,.135,enamel);
      box(from,to,line-.095,line-.012,0,.205,trim);
    }
  }
  panel(from,to,lastY,top);
  if (top < 42 && style.cornice >= .5) {
    const band = style.cornice;
    box(from,to,top-band*.32,top-band*.15,0,band*.19,trim);
    box(from,to,top-band*.15,top,0,band*.32,trim);
    if (style.material === MATERIAL.IRON || style.material === MATERIAL.BROWNSTONE) {
      for (let u = Math.ceil((from+.13)/.52)*.52; u < to-.13; u+=.52) {
        box(u-.075,u+.075,top-band*.52,top-band*.32,0,band*.15,trim);
      }
    }
  }
  const levels=floors.map(row=>row.base+(sillFraction-.09)*storey);
  const escapes=spans.map(left=>fireEscape(wall,left,span,levels,style.cornice));
  for(const escape of escapes)fitEscape(escape,box,beam,iron);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Int8BufferAttribute(norm,4,true));
  g.setAttribute('aFacade',new THREE.Uint16BufferAttribute(coords,4));
  g.setAttribute('aStyle',new THREE.Uint8BufferAttribute(styles,4,true));
  g.setIndex(indices);
  const shell = new THREE.Mesh(g,facadeMaterial);
  shell.name = 'Recessed window openings'; shell.customDepthMaterial = depthMaterial;
  const total=fittings.length+filigree.length;
  const parts = new THREE.InstancedMesh(cube,fittingsMaterial,total);
  parts.name = 'Sills, frames and ironwork';
  let i=0;
  for(const list of [fittings,filigree])for(const {matrix,color} of list){
    parts.setMatrixAt(i,matrix);parts.setColorAt(i++,color);
  }
  const coarse=fittings.length;
  parts.onBeforeShadow=(_renderer,_scene,_camera,light)=>{
    const level=light.userData.nycCascade;
    parts.count=level===2?0:level===1?coarse:total;
  };
  parts.onAfterShadow=()=>{parts.count=total;};
  shell.castShadow = shell.receiveShadow = parts.castShadow = parts.receiveShadow = true;
  frame.add(shell,parts);
  if (lobby && foundry) frame.add(foundry.pulls(lobby,localX));
  if (!wall.grade && loft && bottom < .02 && ground) {
    const columns = foundry?.place(wall,{bay,bays,ground,shop:Boolean(flags & FLAG.SHOP),localX,enamel});
    if (columns) frame.add(columns);
  }
  return {frame, escapes, dispose() {
    frame.removeFromParent();
    g.dispose();
    for (const child of frame.children) if (child.isInstancedMesh) child.dispose();
  }};
}

// Replace only the selected survey triangles. Both the colour and the shadow
// pass see the same holes. The original triangles return as the camera leaves.
function showOriginal(record, first, visible) {
  const g = record.mesh.geometry;
  if (!g.index) {
    const count = g.attributes.position.count;
    const array = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    for (let i=0; i<count; i++) array[i]=i;
    g.setIndex(new THREE.BufferAttribute(array,1).setUsage(THREE.DynamicDrawUsage));
    record.bytes += array.byteLength;
  }
  for (let j = first; j < first+6; j++) g.index.array[j] = visible ? j : first;
  g.index.addUpdateRange(first,6);
  g.index.needsUpdate = true;
}

export function createFacadeDepth(facadeMaterial,depthMaterial,heightAt) {
  const cube = new THREE.BoxGeometry(), fittings = facadeFinish();
  const foundry = createFoundry();
  const active = new Map(), fitted = new Map();
  // A tile can span several blocks. Refit only the stores a street
  // camera could approach before the next scan. Terrain updates may
  // arrive from far-away tiles while the camera stands still.
  let revision=0, gradeX=Infinity, gradeZ=Infinity;
  let platforms=null;
  const escapes=new Map();
  function mount(entry){
    const {detail,anchor,key}=entry;
    if(!detail.escapes.length || !platforms)return;
    for(const deck of detail.escapes)deck.y=anchor.elevation+deck.rise;
    platforms.replace(key,detail.escapes);
    escapes.set(key,detail.escapes);
  }
  function unmount(key){
    platforms?.replace(key,[]);
    escapes.delete(key);
  }
  function removeGrade(record) {
    const fit=fitted.get(record);
    if(!fit)return;
    if(fit.shell) {
      for (const first of fit.shell.entries.keys()) {
        if (!active.has(record.node.id+'/'+first)) showOriginal(record,first,true);
      }
      fit.shell.dispose();
    }
    fitted.delete(record);
  }
  function gradeRecord(record) {
    const old = fitted.get(record);
    if(old?.revision===revision)return;
    const p=record.mesh.geometry.attributes.position.array, entries=new Map();
    let changed=false;
    for (const anchor of record.anchors) {
      const list=anchor.fronts;
      if(!list)continue;
      for(let at=0;at<list.length;at+=STRIDE) {
        if(!((list[at+4]>>>24)&FLAG.SHOP))continue;
        const first=list[at], ends=list[at+1];
        const a=(first+(ends&7))*3, b=(first+(ends>>3))*3;
        const x=p[a]-gradeX,z=p[a+2]-gradeZ,dx=p[b]-p[a],dz=p[b+2]-p[a+2];
        const t=Math.max(0,Math.min(1,-(x*dx+z*dz)/(dx*dx+dz*dz)));
        if ((x+t*dx)**2+(z+t*dz)**2 > 155**2) continue;
        const wall=describe(p,anchor,at);
        const grade=storeGrade(wall,anchor.elevation,heightAt);
        if(!grade)continue;
        const prev=old?.shell?.entries.get(wall.first);
        if (!prev || prev.base!==anchor.elevation ||
            grade.offsets.some((row,i)=>row.bottom!==prev.grade.offsets[i].bottom)) changed=true;
        entries.set(wall.first,{wall,grade,base:anchor.elevation});
      }
    }
    if(old && !changed && entries.size===(old.shell?.entries.size??0)) {
      old.revision=revision;
      return;
    }
    for(const entry of active.values()) {
      if(entry.record===record && (entry.wall.grade || entries.has(entry.wall.first))) release(entry);
    }
    removeGrade(record);
    const shell=entries.size?gradeShell(entries,facadeMaterial,depthMaterial):null;
    if(shell) {
      for (const first of entries.keys()) showOriginal(record,first,false);
      record.mesh.add(shell.mesh);
    }
    fitted.set(record,{revision,shell});
  }
  let shops=[], faces=[], rooms=[];
  const changed=(prev,next)=>prev.length!==next.length||next.some(([a,b],i)=>
    Math.abs(prev[i][0]-a)>.005 || Math.abs(prev[i][1]-b)>.005);
  function customShade(wall){
    return shops.some(f=>{
      const x=f.x-wall.x,z=f.z-wall.z,u=x*wall.tx+z*wall.tz;
      return Math.abs(x*wall.tz-z*wall.tx)<.26 && Math.abs(f.tx*wall.tx+f.tz*wall.tz)>.97 &&
        u> -f.width*.5 && u<wall.length+f.width*.5;
    });
  }
  let pending = [], dirty = true, lastX = Infinity, lastZ = Infinity, enabled = false;
  function release(entry) {
    if (!fitted.get(entry.record)?.shell?.show(entry.wall.first,true)) showOriginal(entry.record,entry.wall.first,true);
    entry.detail.dispose();
    active.delete(entry.key);
  }
  function refreshFittings() {
    for (const entry of active.values()) {
      const {wall} = entry;
      const next = reservedSpans(wall, faces, rooms);
      if (wall.customShade !== customShade(wall) || changed(wall.reserved,next) ||
          changed(wall.fascias,reservedSpans(wall,shops))) {
        release(entry);
        dirty = true;
      }
    }
  }
  return {
    setPlatforms(next){
      if(platforms===next)return;
      for(const key of escapes.keys())unmount(key);
      platforms=next;
      for(const entry of active.values())mount(entry);
    },
    invalidate() { dirty = true; },
    // A projecting sign or fitted canopy occupies the same space as a
    // generated awning. Handle both possible arrival orders of the tiles.
    setShopFronts(fronts) {
      faces = frontSegments(fronts);
      shops = faces.filter(f => f.residential || f.place?.fictional && f.place.storeSign || districtSign(f.place));
      refreshFittings();
    },
    setFurnishedRooms(plans) {
      rooms = plans;
      refreshFittings();
    },
    update(records,eye,on,focus=eye) {
      // Losing sight of the wall (or opening the map) must not remove
      // the steps under the player. Retain only nearby off-screen sets.
      for(const [key,list] of escapes)if(!active.has(key) &&
          list.every(d=>Math.hypot(d.x-focus.x,d.z-focus.z)>d.a+8))unmount(key);
      if (!on && !enabled) return;
      if (dirty || enabled !== on || Math.hypot(lastX-eye.x,lastZ-eye.z) > 4) {
        const near = [];
        if (Math.hypot(gradeX-eye.x,gradeZ-eye.z)>39) {
          gradeX=eye.x; gradeZ=eye.z; revision++;
        }
        for(const record of fitted.keys()) {
          const {mesh,node}=record;
          if(!on || !mesh.visible || Math.hypot(node.x-eye.x,node.z-eye.z)>node.radius+220) removeGrade(record);
        }
        if (on) for (const record of records.values()) {
          const {node,mesh} = record;
          if (!mesh.visible || node.children.length) continue;
          const distance = Math.hypot(node.x-eye.x,node.z-eye.z)-node.radius;
          if (distance>180) continue;
          gradeRecord(record);
          if (distance>48) continue;
          const p = mesh.geometry.attributes.position.array;
          for (const anchor of record.anchors) {
            if (!anchor.fronts) continue;
            for (let at=0; at<anchor.fronts.length; at+=STRIDE) {
              const first = anchor.fronts[at], ends = anchor.fronts[at+1];
              const a = (first+(ends & 7))*3, b = (first+(ends >> 3))*3;
              const dx=p[b]-p[a], dz=p[b+2]-p[a+2], x=eye.x-p[a], z=eye.z-p[a+2];
              const t = Math.max(0,Math.min(1,(x*dx+z*dz)/(dx*dx+dz*dz)));
              const distance = Math.hypot(x-t*dx,z-t*dz);
              const range=anchor.fronts[at+2];
              if ((range>>>16)-(range&65535)<130 || record.emptyFronts?.has(first))continue;
              let occupied=false;
              if((anchor.fronts[at+4]>>>24)&FLAG.ESCAPE){
                const sx=focus.x-p[a],sz=focus.z-p[a+2];
                const u=Math.max(0,Math.min(1,(sx*dx+sz*dz)/(dx*dx+dz*dz)));
                const setback=focus.y>anchor.elevation+5 ? 3.5*Math.hypot(dx,dz):.3;
                occupied=(sx-u*dx)**2+(sz-u*dz)**2<4.5**2 && sx*dz-sz*dx>=-setback;
              }
              if(!occupied && (distance>48 || x*dz-z*dx < -Math.hypot(dx,dz)*.45))continue;
              const key = node.id+'/'+first;
              near.push({key,distance:(occupied?-10:distance)-(active.has(key)?3:0),record,anchor,at});
            }
          }
        }
        near.sort((a,b)=>a.distance-b.distance);
        const chosen = near.slice(0,16), keep = new Set(chosen.map(item=>item.key));
        for (const entry of active.values()) if (!keep.has(entry.key)) release(entry);
        pending = chosen.filter(item=>!active.has(item.key));
        lastX=eye.x; lastZ=eye.z; enabled=on; dirty=false;
      }
      // Bound construction work per frame while rounding a corner or arriving.
      const next = pending.shift();
      if (!next) return;
      const {key,record,anchor,at} = next;
      const wall = describe(record.mesh.geometry.attributes.position.array,anchor,at);
      if(wall.flags & FLAG.ESCAPE){
        const building=record.buildings?.find(b=>b.featureId===anchor.featureId);
        if(building)wall.roofHeight=(x,z)=>(roofAt(building,x,z)??-Infinity)-anchor.elevation;
      }
      wall.grade=fitted.get(record)?.shell?.entries.get(wall.first)?.grade;
      wall.rise=lobbyRise(wall,anchor.elevation,heightAt);
      wall.fascias=reservedSpans(wall,shops);
      wall.customShade=customShade(wall);
      wall.reserved=reservedSpans(wall,faces,rooms);
      const detail = buildFacadeDepth(wall,facadeMaterial,depthMaterial,cube,fittings,foundry);
      if (!detail) {
        (record.emptyFronts ||= new Set()).add(wall.first);
        dirty = true;
        return;
      }
      if(!fitted.get(record)?.shell?.show(wall.first,false)) showOriginal(record,wall.first,false);
      detail.frame.position.y = anchor.elevation;
      record.mesh.add(detail.frame);
      const entry={key,record,wall,anchor,detail};
      active.set(key,entry);mount(entry);
    },
    reanchor(sampleStreet=heightAt) {
      heightAt = sampleStreet;
      revision++; dirty=true;
      for (const entry of active.values()) {
        const {detail,anchor,wall} = entry;
        detail.frame.position.y = anchor.elevation;
        for(const d of detail.escapes)d.y=anchor.elevation+d.rise;
        if (Math.abs(wall.rise-lobbyRise(wall,anchor.elevation,heightAt)) > .024) {
          release(entry);
          dirty = true;
        }
      }
    },
    forget(record) {
      removeGrade(record);
      for (const entry of active.values()) if (entry.record===record) release(entry);
      pending=pending.filter(item=>item.record!==record);
      dirty=true;
    },
    dispose() {
      for (const entry of active.values()) release(entry);
      for (const record of fitted.keys()) removeGrade(record);
      for(const key of escapes.keys())unmount(key);
      pending=[]; cube.dispose(); fittings.dispose(); foundry.dispose();
    },
  };
}
