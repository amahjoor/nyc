// Real names over real shop fronts.
//
// The facade shader draws a shop front every two bays along a street wall
// (facade.js). This module tells it whose each one is. Three textures do it:
//
//   a map of the ground around the player, a metre to the texel, holding at
//   each point the number of the place whose street front lies there;
//   a table with a row per place: sign colours, whether it is open, its
//   inspection grade, and where its lettering is in the atlas;
//   an atlas of lettering for the nearest places.
//
// Mapped places take priority over the fictional window displays.
import * as THREE from './vendor/three.module.min.js';
import { shared } from './gfx-common.js';
import { ATLAS_CELL_HEIGHT } from './facade.js';
import { drawDisplayMarks } from './window-display.js';
import { prepareDisplays } from './display-preview.js';
import { tradeWindow } from './window-trades.js';
import { drawWordmark } from './chain-signs.js';
import { punMode } from './business-puns.js';
import { isOpen, signFor, brandKey, placeName } from './places.js';
import { bankIdentity, drawBankName } from './bank.js';
import { CEILING,cornerFront,roomPoint } from './room.js';
import {furnishedOverlap} from './room-fit.js';
import { shopWorkshop } from './shop-prep.js';
import { crossClubStairs } from './club-plan.js';
import {concourseShop} from './concourse-shop.js';
import { buildRoom, planUpstairs, roomStyle } from './interiors.js';
import { planShopEntrance, treadHeight } from './shop-entrance.js';
import { buildShopSteps } from './shop-steps.js';
import { buildShopFront } from './shop-front.js';
import { districtSign,districtLettering } from './district-signs.js';

/** The map covers this many metres square, at a metre to the texel. */
export const MAP_SPAN = 512;
/** Rows in the place table; row 0 means nobody. */
export const TABLE_ROWS = 1024;
/** The lettering atlas, in pixels, and one sign's share of it: eight times as wide as it is high, like a sign band. */
export const ATLAS = { width: 2048, height: 4096, cellWidth: 8 * ATLAS_CELL_HEIGHT, cellHeight: ATLAS_CELL_HEIGHT, columns: 3, rows: 51 };
// How far either side of the wall line a front reaches in the map, in metres.
const FRONT_DEPTH = 1.6;
const TABLE_WIDTH = 5, ROW_SIZE = TABLE_WIDTH * 4;
const WINDOW_RANGE = 48, MAX_ROOMS = 14;
// Kinds of place with something of their own on the front, as the shader numbers them.
const TRIM = { barber: 1, bar: 2, pub: 2, club: 2 };

// A float holds these 24 bits exactly. Preserve the low four for trim
// and logos. Every pane can then find the same room axes, in either
// winding, without a new texture or additional work on a plain facade.
// Bits 4..5 mark reversed and side, 6..15 index the other face of a
// corner, 16..23 give the shared display depth in sixteenths of a metre.
function windowFrame(face,rows,faces){
  const front=faces[rows[0]-1];
  const reverse=front.tx*front.nz-front.tz*front.nx<0?16:0;
  if(rows.length<2)return reverse;
  const depth=Math.max(6.8,...front.returns.map(edge=>edge.length));
  const other=face.side?rows[0]:rows[1];
  return (Math.min(255,Math.ceil(depth*16))<<16)|(other<<6)|(face.side?32:0)|reverse;
}

// A window may be a full shop depth from the door, around a corner.
// Project onto the glazed stretch only, in the shop's unscaled wall frame.
function windowDistanceSq(f,focus){
  const x=focus.x-f.x,z=focus.z-f.z;
  let best=x*x+z*z;
  if(!f.returns?.length)return best;
  const a=x*f.tx+z*f.tz,b=-x*f.nx-z*f.nz;
  const half=Math.min(9,f.width)/2,s=f.skew||0;
  for(const edge of f.returns){
    const dx=a-edge.side*half;
    const t=Math.max(0,Math.min(edge.length,(b+s*dx)/(1+s*s)));
    best=Math.min(best,(dx-s*t)**2+(b-t)**2);
  }
  return best;
}

const linear = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => { const s = c / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }); };

/**
 * Write the map: for every texel within a front, the row of the nearest one.
 * `fronts[i]` is given row i + 1. Returns nothing; fills `data` (two bytes a
 * texel, low then high) for a map whose corner is at (originX, originZ).
 */
export function rasterFronts(fronts, originX, originZ, data, nearest) {
  data.fill(0); nearest.fill(Infinity);
  for (let i = 0; i < fronts.length && i < TABLE_ROWS - 1; i++) {
    const front = fronts[i], half = front.width / 2, row = i + 1;
    const reachX = Math.abs(front.tx) * half + Math.abs(front.nx) * FRONT_DEPTH, reachZ = Math.abs(front.tz) * half + Math.abs(front.nz) * FRONT_DEPTH;
    const x0 = Math.max(0, Math.floor(front.x - reachX - originX)), x1 = Math.min(MAP_SPAN - 1, Math.ceil(front.x + reachX - originX));
    const z0 = Math.max(0, Math.floor(front.z - reachZ - originZ)), z1 = Math.min(MAP_SPAN - 1, Math.ceil(front.z + reachZ - originZ));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const dx = originX + x + .5 - front.x, dz = originZ + z + .5 - front.z, along = Math.abs(dx * front.tx + dz * front.tz), out = Math.abs(dx * front.nx + dz * front.nz);
      if (along > half + .5 || out > FRONT_DEPTH) continue;
      // The closest wall takes a corner texel. Neighbours on one wall split it along the frontage.
      const o = z * MAP_SPAN + x;
      const distance = out + .01 * along + (along > half ? 2 : 0);
      if (distance < nearest[o]) { nearest[o] = distance; data[o * 2] = row & 255; data[o * 2 + 1] = row >> 8; }
    }
  }
}

/** Letter a sign into its cell of the atlas: the name, and under it what else the sign says. White on nothing. */
export function drawSign(context, sign, x, y, width, height) {
  context.clearRect(x, y, width, height);
  context.fillStyle = '#ffffff'; context.textAlign = 'center'; context.textBaseline = 'middle';
  if(sign.wordmark)return drawWordmark(context,sign,x,y,width,height);
  if(sign.style?.district)return districtLettering(context,sign,x,y,width,height);
  const fit = (text, size, weight, limit) => {
    context.font = `${weight} ${size}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
    const measured = context.measureText(text).width;
    if (measured > limit) { size = Math.max(14, Math.floor(size * limit / measured)); context.font = `${weight} ${size}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; }
  };
  if (sign.tagline) {
    fit(sign.name, Math.round(height * .7), 800, width * .96); context.fillText(sign.name, x + width / 2, y + height * .38,width*.96);
    fit(sign.tagline, Math.round(height * .25), 700, width * .94); context.fillText(sign.tagline, x + width / 2, y + height * .85,width*.96);
  } else { fit(sign.name, Math.round(height * .86), 800, width * .96); context.fillText(sign.name, x + width / 2, y + height * .53,width*.96); }
}

/**
 * Draw a chain's logo as its sign: the image as large as fits, on the plain
 * ground it was made to stand on. Unlike lettering, which is kept as ink to
 * be coloured, a logo is kept in its own colours and fills its cell.
 */
export function drawLogo(context, logo, x, y, width, height) {
  context.fillStyle = logo.background; context.fillRect(x, y, width, height);
  const scale = Math.min(width * .9 / logo.width, height * .84 / logo.height), w = logo.width * scale, h = logo.height * scale;
  context.drawImage(logo.image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}
/** Added to a front's trim number in the table when its sign is a logo in its own colours. */
export const LOGO_TRIM = 8;

// Only a handful of new names enter the map when walking along a street.
// Keep one CPU copy for context restoration. A dirty row is RGBA texels
// and never spans two rows, as required by Three's DataTexture uploader.
export function signTexture(canvas,context) {
  if(context?.canvas!==canvas || typeof context?.getImageData!=='function'){
    return {texture:new THREE.CanvasTexture(canvas),paint(){}};
  }
  const {width,height}=canvas;
  const pixels=new Uint8Array(width*height*4);
  const texture=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat);
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  let full=true;
  texture.onUpdate=()=>{full=false;};
  function paint(x,y,w,h) {
    const bytes=context.getImageData(x,y,w,h).data;
    if(!full && texture.updateRanges.length+h>800){
      texture.clearUpdateRanges();full=true;
    }
    for(let i=0;i<h;i++){
      // Canvas starts at the top. Shader UVs start on the bottom row.
      const to=((height-y-i-1)*width+x)*4;
      pixels.set(bytes.subarray(i*w*4,(i+1)*w*4),to);
      if(!full)texture.addUpdateRange(to,w*4);
    }
  }
  return {texture,paint};
}

/**
 * Keep the three textures in step with the street fronts around the player.
 * `createCanvas` makes the canvas the lettering is drawn on.
 */
export function createStorefronts({ createCanvas = () => document.createElement('canvas'), scene, roomFor, floorFor, groundAt, clearApproach, physics, populate, workshop=shopWorkshop(), isClosed = () => false, policeUsing = () => false } = {}) {
  prepareDisplays();
  const mapData = new Uint8Array(MAP_SPAN * MAP_SPAN * 2), nearest = new Float32Array(MAP_SPAN * MAP_SPAN);
  const map = new THREE.DataTexture(mapData, MAP_SPAN, MAP_SPAN, THREE.RGFormat, THREE.UnsignedByteType);
  map.name = 'Whose shop front is where'; map.magFilter = map.minFilter = THREE.NearestFilter; map.generateMipmaps = false; map.needsUpdate = true;
  const tableData = new Float32Array(ROW_SIZE * TABLE_ROWS);
  const displays = new Uint16Array(TABLE_ROWS);
  const table = new THREE.DataTexture(tableData, TABLE_WIDTH, TABLE_ROWS, THREE.RGBAFormat, THREE.FloatType);
  table.name = 'Shop signs'; table.magFilter = table.minFilter = THREE.NearestFilter; table.generateMipmaps = false; table.needsUpdate = true;
  const canvas = createCanvas(); canvas.width = ATLAS.width; canvas.height = ATLAS.height;
  // This large surface is only used as a texture source. Keep it on the
  // CPU so changing a few labels never stalls the street's GPU queue.
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const {texture:atlas,paint:copyInk} = signTexture(canvas,context);
  atlas.name = 'Shop sign lettering'; atlas.colorSpace = THREE.NoColorSpace; atlas.anisotropy = 8; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter;
  const cells = ATLAS.columns * ATLAS.rows;
  const rect = cell => { const px = (cell % ATLAS.columns) * ATLAS.cellWidth, py = Math.floor(cell / ATLAS.columns) * ATLAS.cellHeight; return { px, py, u: px / ATLAS.width, v: 1 - (py + ATLAS.cellHeight) / ATLAS.height, w: ATLAS.cellWidth / ATLAS.width, h: ATLAS.cellHeight / ATLAS.height }; };
  // Cell 0 is not a sign: the letters of the inspection grades, and OPEN, a quarter of the cell each.
  if (context) {
    const { px, py } = rect(0), quarter = ATLAS.cellWidth / 4;
    context.clearRect(px, py, ATLAS.cellWidth, ATLAS.cellHeight); context.fillStyle = '#ffffff'; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = `800 ${Math.round(ATLAS.cellHeight * .9)}px Arial, sans-serif`;
    ['A', 'B', 'C'].forEach((letter, i) => context.fillText(letter, px + quarter * (i + .5), py + ATLAS.cellHeight * .54));
    context.font = `800 ${Math.round(ATLAS.cellHeight * .52)}px Arial, sans-serif`; context.fillText('OPEN', px + quarter * 3.5, py + ATLAS.cellHeight * .54);
    drawDisplayMarks(context);
    copyInk(px,py,ATLAS.cellWidth,ATLAS.cellHeight);
    const margin=ATLAS.columns*ATLAS.cellWidth;
    copyInk(margin,0,ATLAS.width-margin,ATLAS.height);
  }
  const glyphs = rect(0);
  shared.uNycPlaceMap.value = map; shared.uNycPlaceTable.value = table; shared.uNycPlaceAtlas.value = atlas;
  shared.uNycPlaceGlyphs.value.set(glyphs.u, glyphs.v, glyphs.w, glyphs.h);
  // Which sign each lettering cell holds, by place.
  const held = new Array(cells).fill(null), where = new Map();
  let shown = [], source = null, at = null, openAt = -1, lettered = 0;
  const rooms = new Map(), brokenGlass = new Map();
  let stationShop=null,concourse=null;
  const entries = new Map();
  // Fetch the worker's modules while the nearest blocks are streaming.
  if(scene && typeof Worker!=='undefined')workshop.warm();
  let pending = [], windowsVisible = false, floorRevision = -1, closureRevision = -1;
  let faces = [], faceRows = new Map(), active = null, privateRoom = null, closingDoor = null;
  const sameFront=(a,b)=>a===b || ['x','z','tx','tz','nx','nz','width','skew','maxDepth'].every(k=>a[k]===b[k]) &&
    JSON.stringify(a.returns)===JSON.stringify(b.returns);
  function removeSteps(entry){
    if(!entry.mesh)return;
    physics?.replace(entry,[]);
    entry.mesh.removeFromParent();entry.mesh.geometry.dispose();entry.mesh.material.dispose();
    entry.mesh=null;
  }
  function entranceFor(front,plan){
    const id=front.place.id;
    let entry=entries.get(id);
    if(entry && sameFront(entry.front,front)){
      if(entry.revision===floorRevision)return entry;
      plan??=entry.plan;
    }
    plan??=roomFor(front);
    if(!plan)return null;
    const nominal=floorFor(plan);
    const {floor,stairs}=groundAt ? planShopEntrance(plan,nominal,groundAt,clearApproach) : {floor:nominal,stairs:null};
    if(!entry){entry={};entries.set(id,entry);}
    const old=entry.stairs;
    if(!old || !stairs || entry.plan!==plan || old.turn!==stairs.turn || old.count!==stairs.count || old.tread!==stairs.tread ||
      Math.abs(old.floor-floor)>.001 || Math.abs(old.rise-stairs.rise)>.0005){
      removeSteps(entry);
      if(stairs){
        entry.mesh=buildShopSteps(stairs,groundAt);scene.add(entry.mesh);
        physics?.replace(entry,entry.mesh.userData.barriers);
      }
    }
    Object.assign(entry,{front,plan,floor,stairs,revision:floorRevision});
    return entry;
  }
  function release(view) {
    for (const person of new Set([...(view.visitors||[]), view.visitor])) {
      if (person?.visit?.view !== view) continue;
      person.visit.detach?.(); person.visit=null;
      if (person.driverCar?.errand) {
        const front=view.front;
        Object.assign(person,{x:front.x+front.nx*1.4,z:front.z+front.nz*1.4,state:'walk',sitting:false,seat:null});
        person.driverCar.errand.closed=true;
      } else person.gone=true;
    }
    view.upper?.group.userData.dispose();
    view.group.userData.dispose(); rooms.delete(view.plan.place.id);
  }
  // A tiny corner may have two valid entrances but too little depth to
  // divide. Keep both visits live. Only one set of fixtures belongs in
  // the player's room, even when the camera also sees a street window.
  function partition(view){
    const occupied=privateRoom||active;
    const hidden=!!occupied && occupied!==view &&
      occupied.floor<view.floor+(view.plan.ceiling??CEILING) &&
      view.floor<occupied.floor+(occupied.plan.ceiling??CEILING) &&
      furnishedOverlap(occupied.plan,view.plan);
    if(view.partitioned===hidden)return;
    view.partitioned=hidden;
    view.group.visible=!hidden;
  }
  function ensure(front, plan = null) {
    let view = rooms.get(front.place.id);
    if (view) return view;
    const entry=entranceFor(front,plan);
    if (!entry) return null;
    entry.shutter?.userData.dispose();entry.shutter=null;
    plan=entry.plan;
    const group = buildRoom(plan, 0, { streetView: true, furnishings:workshop.take(plan) }), floor = entry.floor-(plan.core?.entryY||0);
    group.position.y = floor; scene.add(group);
    view = { plan, front, group, floor, entry, groundAt, clearApproach, streetObjects:physics, door: group.userData.door, actors: [], occupied: new Set() };
    const broken = brokenGlass.get(plan.place.id);
    if (broken) group.userData.setBrokenGlass(broken);
    partition(view);
    populate?.(view); rooms.set(front.place.id, view);
    return view;
  }
  // Build the upper floor only on entry. Keep it with its lobby until
  // the venue streams out, including its athletes or dancers.
  function openUpstairs(view){
    if(!view.upper){
      const plan=planUpstairs(view.plan);
      const group=buildRoom(plan),floor=view.floor+plan.venue.rise;
      group.position.y=floor;
      group.name=plan.name+' · '+plan.venue.titles[1];
      const upper=view.upper={plan,floor,group,lobby:view,front:view.front,privateRoom:true,
        door:group.userData.door,actors:[],occupied:new Set(),groundAt,streetObjects:physics};
      for(const level of [view,upper])
        level.walkFloor=(at,to,sim)=>crossClubStairs(sim,level,at,to);
      populate?.(upper);
      scene.add(group);
    }
    view.upper.group.visible=true;
  }
  function panes(view) {
    for (const row of faceRows.get(view.plan.place.id) || []) {
      const face = faces[row - 1], offset = row * ROW_SIZE;
      let width = view.plan.width / 2;
      if (face.side) {
        const length = view.plan.returns.find(edge => edge.side === face.side)?.length;
        if (!length) continue;
        width = -length * Math.hypot(1,view.plan.skew) / 2;
        tableData.set(roomPoint(view.plan,face.side * view.plan.width / 2,length / 2),offset + 12);
      }
      tableData.set([face.nx, face.nz, view.floor+(view.plan.core?.entryY||0), width], offset + 16);
      if(!face.side && (face.place.fictional && face.place.storeSign || districtSign(face.place)))tableData[offset+7]=-1;
    }
    table.needsUpdate = true;
  }
  function updateRooms(focus, visible, hours, walker) {
    const wanted = new Set(), outside=new Set();
    pending = [];
    for (let row = 1; row <= faces.length; row++) {
      // The aperture's height only matters while its width is nonzero.
      // Restore its display model when a room goes out of range.
      const offset=row*ROW_SIZE;
      if(tableData[offset+19]){
        tableData[offset+18]=displays[row];
        tableData[offset+19]=0;
      }
      // The negative grade slot belongs to a modeled sign. Restore the
      // distant atlas lettering when that model leaves the scene.
      if(tableData[row*ROW_SIZE+7]<0)tableData[row*ROW_SIZE+7]=0;
    }
    for (const front of shown) {
      const id = front.place.id;
      const existing=rooms.get(id);
      const visiting = existing?.visitor?.visit || existing?.cleanups?.length || existing?.actors.some(actor=>actor.escape && !actor.gone) || (existing?.handoff && existing.clerk && !existing.clerk.gone);
      const occupied = existing?.collection || existing?.actors.some(a=>a.calling?.shop) || active?.plan.place.id === id || closingDoor?.plan.place.id === id || (existing && policeUsing(existing));
      const distance=Math.sqrt(windowDistanceSq(front,focus));
      if(!visiting && !occupied){
        if(!visible || distance>(front.place.core?152:WINDOW_RANGE))continue;
        if(!front.place.core && (!isOpen(front.place.kind,hours,front.place) || isClosed(front.place))){
          // The shutters can close while the stoop still belongs to the street.
          if(groundAt && outside.size<MAX_ROOMS && entranceFor(front))outside.add(id);
          continue;
        }
        if(wanted.size>=MAX_ROOMS && !front.place.core)continue;
      }
      if (visiting && (!visible || distance>(front.place.core?164:WINDOW_RANGE+12)) && !occupied) continue;
      let view = rooms.get(id);
      if (view && !visiting && view !== active && view.front !== front &&
          !sameFront(view.front,front)) {
        release(view); view = null;
      }
      if (view) {
        // Finish the visit against the doorway its occupants are walking through.
        if (!visiting) view.front = front;
        view.entry=entranceFor(view.front,view.plan);
        view.floor=view.entry.floor-(view.plan.core?.entryY||0); view.group.position.y = view.floor;
        if(view.upper)view.upper.group.position.y=view.upper.floor=view.floor+view.plan.venue.rise;
        panes(view); wanted.add(id);
      } else {
        const plan = entranceFor(front)?.plan;
        if (plan) { pending.push({ front, plan }); wanted.add(id); }
      }
    }
    for (const [id, view] of rooms) if (view !== active && view !== closingDoor && !wanted.has(id) && !policeUsing(view)) release(view);
    for(const [id,entry] of entries){
      // Original shop signs and shades remain on the building after the
      // store closes. The interior and its actors can be released as usual.
      if(outside.has(id) && (entry.plan.place.fictional || districtSign(entry.plan.place)) && !rooms.has(id)){
        if(!entry.shutter){
          entry.shutter=buildShopFront(entry.plan,true);
          scene.add(entry.shutter);
        }
        entry.shutter.position.y=entry.floor;
        for(const row of faceRows.get(id)||[])if(!faces[row-1].side)tableData[row*ROW_SIZE+7]=-1;
      }else if(entry.shutter){
        entry.shutter.userData.dispose();entry.shutter=null;
      }
      if(wanted.has(id) || outside.has(id) || rooms.has(id))continue;
      if(walker && treadHeight(entry.stairs,walker.x,walker.z)!==null)continue;
      removeSteps(entry);entries.delete(id);
    }
    if(active || privateRoom)for(const view of rooms.values())partition(view);
    table.needsUpdate = true;
  }
  // Logos fetched to this machine, by chain: { image, width, height, background }. Empty unless build-logos.mjs has been run.
  let logos = new Map();
  const state = {
    textures: { map, table, atlas },
    /** How many places have a front in the map, and how many of those are lettered. */
    fictionalSigns: punMode,
    get counts() { return { fronts: shown.length, lettered }; },
    /** The fronts in the table, row 1 first. */
    get fronts() { return shown; },
    get rooms() { return rooms.values(); },
    get landmark(){
      for(const view of rooms.values())if(view.plan.core && view.group.visible)return view;
      return null;
    },
    get occupiedFloors() {
      if(concourse)return [concourse];
      return active?.upper?[...rooms.values(),active.upper]:rooms.values();
    },
    visitStation(hall,hours,occupied){
      if(!hall){
        stationShop?.dispose();stationShop=concourse=null;
        return null;
      }
      stationShop??=concourseShop(scene,populate);
      const p=stationShop.place;
      const closed=!occupied && (!isOpen(p.kind,hours,p)||isClosed(p));
      concourse=stationShop.update(hall,closed);
      return concourse;
    },
    get brokenPanes() { return brokenGlass; },
    breakGlass(view,id) {
      const key = view.plan.place.id, broken = brokenGlass.get(key) ?? new Set();
      if (broken.has(id)) return false;
      broken.add(id); brokenGlass.set(key,broken);
      view.group.userData.setBrokenGlass(broken);
      return true;
    },
    stepHeightAt(x,z,referenceHeight){
      let highest=null;
      for(const {stairs,plan} of entries.values()){
        if(!stairs || Math.abs(x-plan.x)>stairs.toe+2 || Math.abs(z-plan.z)>stairs.toe+2)continue;
        const h=treadHeight(stairs,x,z);
        if(h!==null && (!Number.isFinite(referenceHeight) || referenceHeight>=h-.34) && (highest===null || h>highest))highest=h;
      }
      return highest;
    },
    get closingDoor() { return closingDoor; },
    get(id) { return rooms.get(id); },
    prepare(front) {
      const view = ensure(front);
      if (view) panes(view);
      return view;
    },
    // A suite keeps its original lobby and actors until checkout. Other
    // private premises can share a shop footprint without owning a lobby.
    setActive(view,interior=null) {
      if (active===view && privateRoom===interior)return;
      privateRoom=interior;
      const pendingClose = active && (isClosed(active.plan.place) || tableData[(faceRows.get(active.plan.place.id)?.[0] || 0) * ROW_SIZE + 3] === 0);
      if (active) { active.group.userData.indoors.value = 0; active.group.name = 'Through the windows of ' + active.plan.name; }
      closingDoor = !view && pendingClose ? active : null;
      if(active?.upper && active!==view)active.upper.group.visible=false;
      active = view;
      if(active?.plan.venue)openUpstairs(active);
      for(const room of rooms.values())partition(room);
      if (active) { active.group.userData.indoors.value = 1; active.detail=true;active.group.userData.setSceneDetail(true); active.group.name = 'Inside ' + active.plan.name; }
      if (!windowsVisible) floorRevision = -1;
    },
    /** Give the logos that have been fetched: a Map of chain key to { image, width, height, background }. Signs are drawn again. */
    setLogos(next) { logos = next || new Map(); for (let cell = 1; cell < cells; cell++) held[cell] = null; where.clear(); source = null; },
    /**
     * `fronts` is solveFrontages()'s answer for the places around `focus`;
     * pass the same array until it changes. `hours` is the time of day.
     */
    update(fronts = [], focus = { x: 0, z: 0 }, hours = 12, showWindows = true, revision = 0, closures = 0, walker = null) {
      if (closures !== closureRevision) { closureRevision=closures; openAt=-1; }
      if (closingDoor && (!showWindows || Math.hypot(focus.x-closingDoor.plan.x,focus.z-closingDoor.plan.z)>1.4)) {
        closingDoor = null; floorRevision = -1;
      }
      const moved = !at || Math.hypot(focus.x - at.x, focus.z - at.z) > 12;
      if (fronts !== source || moved) {
        source = fronts; at = { x: focus.x, z: focus.z };
        shown = fronts.map(front => ({ front, distance: Math.sqrt(windowDistanceSq(front,focus)) })).filter(entry => entry.distance < MAP_SPAN / 2 - 8)
          .sort((a, b) => a.distance - b.distance).slice(0, TABLE_ROWS - 1).map(entry => entry.front);
        // The map is laid on whole metres, so a texel is always the same square of ground.
        const originX = Math.round(focus.x) - MAP_SPAN / 2, originZ = Math.round(focus.z) - MAP_SPAN / 2;
        faces = [...shown]; faceRows = new Map();
        for (const front of shown) for (const edge of front.returns || []) {
          if (faces.length >= TABLE_ROWS - 1) break;
          faces.push(cornerFront(front, edge));
        }
        faces.forEach((face, i) => {
          if (!faceRows.has(face.place.id)) faceRows.set(face.place.id, []);
          faceRows.get(face.place.id).push(i + 1);
        });
        rasterFronts(faces, originX, originZ, mapData, nearest);
        map.needsUpdate = true;
        shared.uNycPlaceRect.value.set(originX, originZ, 1 / MAP_SPAN, shown.length ? 1 : 0);
        // Lettering for the nearest: a place keeps its cell for as long as it is among them.
        const wanted = new Set(shown.slice(0, cells - 1).map(front => front.place.id));
        for (let cell = 1; cell < cells; cell++) if (held[cell] && !wanted.has(held[cell])) { where.delete(held[cell]); held[cell] = null; }
        let free = 1, drawn = false;
        tableData.fill(0); lettered = 0;
        faces.forEach((front, i) => {
          const logo = !punMode && logos.get(brandKey(placeName(front.place))) || null;
          const identity = !logo && front.place.kind === 'bank' ? bankIdentity(front.place) : null;
          const wordmark = identity?.key === 'bank-of-america' || identity?.key === 'chase-bank';
          const sign = signFor(front.place, front.language || null), o = (i + 1) * ROW_SIZE, [br, bg, bb] = linear(logo ? logo.background : sign.background), [lr, lg, lb] = linear(sign.lettering);
          tableData[o] = br; tableData[o + 1] = bg; tableData[o + 2] = bb; tableData[o + 3] = 1;
          tableData[o + 4] = lr; tableData[o + 5] = lg; tableData[o + 6] = lb; tableData[o + 7] = { A: 1, B: 2, C: 3 }[front.place.grade] || 0;
          tableData[o + 16] = front.nx; tableData[o + 17] = front.nz;
          const rows=faceRows.get(front.place.id);
          displays[i+1]=front.side?displays[rows[0]]:tradeWindow(front.place,roomStyle(front.place));
          tableData[o+18]=displays[i+1];
          tableData[o + 12] = front.x; tableData[o + 13] = front.z; tableData[o + 14] = front.width / 2; tableData[o + 15] = windowFrame(front,rows,faces) | (TRIM[front.place.kind] || 0) | (logo || wordmark ? LOGO_TRIM : 0);
          if (!wanted.has(front.place.id) || !context) return;
          let cell = where.get(front.place.id);
          if (cell === undefined) {
            while (free < cells && held[free]) free++;
            if (free >= cells) return;
            cell = free; held[cell] = front.place.id; where.set(front.place.id, cell);
            const { px, py } = rect(cell);
            if (logo) drawLogo(context, logo, px, py, ATLAS.cellWidth, ATLAS.cellHeight);
            else if (wordmark) drawBankName(context, identity, px, py, ATLAS.cellWidth, ATLAS.cellHeight, sign.background);
            else drawSign(context, sign, px, py, ATLAS.cellWidth, ATLAS.cellHeight);
            copyInk(px,py,ATLAS.cellWidth,ATLAS.cellHeight);
            drawn = true;
          }
          const r = rect(cell);
          tableData[o + 8] = r.u; tableData[o + 9] = r.v; tableData[o + 10] = r.w; tableData[o + 11] = r.h; if (!front.side) lettered++;
        });
        if (drawn) atlas.needsUpdate = true;
        openAt = -1;
      }
      // Who is open changes with the hour; look again every quarter of one.
      const quarter = Math.floor(hours * 4);
      if (scene && (quarter !== openAt || windowsVisible !== showWindows || floorRevision !== revision)) {
        windowsVisible = showWindows; floorRevision = revision;
        updateRooms(focus, showWindows, hours, walker);
      }
      if (quarter !== openAt) {
        openAt = quarter;
        faces.forEach((front, i) => { tableData[(i + 1) * ROW_SIZE + 3] = isOpen(front.place.kind, hours, front.place) && !isClosed(front.place) ? 1 : 0; });
        table.needsUpdate = true;
      }
      // Build at most one new room per frame. Open its panes only once its
      // furniture is in the scene, including on the first frame after travel.
      while(pending.length && rooms.has(pending[0].front.place.id))pending.shift();
      if(pending.length && workshop.ready(pending[0].plan)){
        const {front,plan}=pending.shift();
        panes(ensure(front,plan));
        if(pending.length)workshop.ready(pending[0].plan);
      }
      // Load the same shelf, salon chair or counter visible from the aisle
      // before the customer gets to the door. Keep it through departure.
      for(const view of rooms.values()){
        if(view.plan.core){
          const shut=active!==view && (!isOpen(view.plan.place.kind,hours,view.plan.place) || isClosed(view.plan.place));
          if(shut!==view.closed){
            view.closed=shut;view.group.userData.closed(shut);
          }
        }
        const range=view.detail?14:10;
        const near=view===active || showWindows && windowDistanceSq(view.plan,focus)<range*range;
        if(near!==Boolean(view.detail)){
          view.detail=near;
          view.group.userData.setSceneDetail(near);
        }
      }
      shared.uNycPlaceRect.value.w = rooms.size ? 2 : shown.length ? 1 : 0;
    },
    dispose() {
      stationShop?.dispose();workshop.dispose();
      for (const view of rooms.values()) release(view);
      for(const entry of entries.values()){removeSteps(entry);entry.shutter?.userData.dispose();}
      entries.clear();
      rooms.clear(); pending = [];
      map.dispose(); table.dispose(); atlas.dispose();
      if (shared.uNycPlaceMap.value === map) { shared.uNycPlaceMap.value = null; shared.uNycPlaceTable.value = null; shared.uNycPlaceAtlas.value = null; shared.uNycPlaceRect.value.w = 0; }
    },
  };
  return state;
}
