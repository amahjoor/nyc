import * as THREE from './vendor/three.module.min.js';
import { FLAG, STYLES } from './facade.js';
import { cornerFront, roomLocal } from './room.js';

// A survey volume stands at the sampled centre of its footprint. The
// grade at a door can differ by a metre or more on a sloping block.
export function lobbyRise(wall, baseY, heightAt) {
  const style = STYLES[wall.type];
  if (!heightAt || !style.ground || wall.bottom >= .02 || (wall.flags & FLAG.SHOP)) return 0;
  const bays = Math.max(1,Math.round(wall.wallLength/style.bay));
  const middle = (Math.floor(bays/2)+.5)*wall.wallLength/bays;
  if (middle < wall.from || middle > wall.to) return 0;
  const u = (middle-wall.from)*wall.length/(wall.to-wall.from);
  const x = wall.x+wall.tx*u+wall.tz*.42, z = wall.z+wall.tz*u-wall.tx*.42;
  const y = heightAt(x,z);
  if (!Number.isFinite(y)) return 0;
  // Two low steps can take up 32 cm downhill. Keep a full-height double
  // door under the fanlight on the uphill side.
  const offset = y-baseY;
  return Math.max(-1.4,Math.min((style.ground*.72-2.04)/.9,
    offset >= 0 ? offset : Math.min(0,offset+.32)));
}

// Each return has its own wall normal, length and clearance around the glazing.
export function frontSegments(fronts) {
  const faces = [...fronts];
  for (const f of fronts) for (const edge of f.returns || []) faces.push(cornerFront(f, edge));
  return faces;
}

// Project fitted rooms onto the survey wall. The openings in the colour,
// depth and shadow passes must be clear of both masonry and solid fittings.
export function reservedSpans(wall, faces, rooms = []) {
  const {x,z,tx,tz,length,from,to} = wall;
  const scale = (to-from)/length, spans = [];
  function reserve(a,b,pad) {
    if (b+pad <= 0 || a-pad >= length) return;
    spans.push([Math.max(from,from+(a-pad)*scale), Math.min(to,from+(b+pad)*scale)]);
  }
  for (const f of faces) {
    const dot = Math.abs(f.tx*tx+f.tz*tz);
    if (dot < .94) continue;
    const dx = f.x-x, dz = f.z-z, along = dx*tx+dz*tz;
    const half = f.width*.5, skew = Math.abs(f.tx*tz-f.tz*tx);
    if (Math.abs(dx*tz-dz*tx) > .94 + half*skew) continue;
    reserve(along-half*dot,along+half*dot,.19+skew);
  }
  // A side wall may point straight through the back of a furnished shop.
  // Clip the wall against each room in its own (possibly skewed) frame.
  for (const room of rooms) {
    const p = roomLocal(room,x,z), q = roomLocal(room,x+tx*length,z+tz*length);
    const half = room.width*.5;
    let enter=0, exit=1;
    function clip(a,b,low,high) {
      const d = b-a;
      if (Math.abs(d)<1e-6) return a>=low && a<=high;
      const t = (low-a)/d, u = (high-a)/d;
      enter = Math.max(enter,Math.min(t,u));
      exit = Math.min(exit,Math.max(t,u));
      return enter<=exit;
    }
    if (clip(p.a,q.a,-half-.31,half+.31) && clip(p.b,q.b,-.94,room.depth+.31)) {
      reserve(enter*length,exit*length,.035);
    }
  }
  // Merge overlapping room and sign spans so a floor update or the arrival
  // of a second tenant need not rebuild an already-clear section of wall.
  spans.sort((a,b) => a[0]-b[0]);
  const merged = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (last && last[1] >= span[0]) last[1] = Math.max(last[1],span[1]);
    else merged.push(span);
  }
  return merged;
}

export function streetClear(wall, l, r) {
  return l >= wall.from && r <= wall.to && !wall.reserved?.some(([a,b]) => a < r && b > l);
}

// Fit the entire street opening or leave its survey panel intact. The shop
// system still owns all fitted entrances and all glazing on corner returns.
export function buildStreetBays(wall, {bay,bays,ground,widthFraction,recess,panel,box,trim,jamb,enamel,recessPaint,loft}) {
  const {from,to,bottom} = wall;
  const sash = new THREE.Color(0x262829);
  const depth = -Math.min(.285, recess + .048);
  const head = .8*ground;
  let cursor = from, lobby = null;
  for (let k = Math.max(0,Math.floor(from/bay)); k < Math.ceil(to/bay); k++) {
    const middle = (k+.5)*bay, door = k === Math.floor(bays/2);
    const half = bay*(door ? .3 : widthFraction*.4);
    const rise = door ? wall.rise || 0 : 0;
    const l = middle-half, r = middle+half, sill = door ? .03+rise : .34*ground;
    const lip = Math.min(.15,bay*.5-half-.04);
    if (lip < .06 || !streetClear(wall,l-lip,r+lip)) continue;
    panel(cursor,l,bottom,ground);
    // Refit the door to grade but retain the original texture coordinates
    // at its foot. A negative height would wrap in the unsigned attribute.
    panel(l,r,Math.min(bottom,rise),sill,0,false,0,sill-rise);
    panel(l,r,sill,head,depth,true,sill-rise,head);
    panel(l,r,head,ground);
    cursor = r;

    // Deep returns with a shadow reveal, a pale outer bead and projecting lintel.
    for (const side of [-1,1]) {
      const edge = side < 0 ? l : r;
      function post(a,b,back,front,colour) {
        const u = edge+side*(a+b)*.5;
        box(u-(b-a)*.5,u+(b-a)*.5,sill,head,back,front,colour);
      }
      post(0,.044,depth,.008,jamb);
      post(-.036,.01,depth-.003,depth+.055,sash);
      post(.004,.062,.007,.059,enamel);
      post(.002,.024,.058,.072,trim);
      post(.062,.081,0,.026,recessPaint);
    }
    box(l-.058,r+.058,head,head+.084,depth,.069,trim);
    box(l-lip,r+lip,head+.084,head+.138,.001,.152,enamel);
    box(l-lip,r+lip,head+.138,head+.165,.001,.17,trim);
    box(l,r,head-.047,head,depth,depth+.056,sash);
    if (door) {
      lobby = {middle,bay,depth,rise};
      // Only the front panel touches zero and extrudes down to the terrain.
      // Leave the recessed door above it and close the joint with a threshold.
      box(l-.058,r+.058,rise-.45,rise+.016,-.012,.066,jamb);
      box(l-.086,r+.086,rise-.082,sill+.019,depth,.133,enamel);
      box(l-.076,r+.076,rise-.275,rise-.185,-.012,.198,recessPaint);
      box(l-.07,r+.07,rise-.185,rise-.161,-.012,.19,enamel);
      const transom = head-(head-sill)*(.08*ground)/(head-.03);
      box(l,r,transom-.013,transom+.042,depth,depth+.078,sash);
      box(middle-.022,middle+.022,transom,head,depth,depth+.052,sash);
    } else {
      box(l-lip,r+lip,sill-.105,sill,depth,.136,trim);
      box(l-lip,r+lip,sill-.105,sill-.076,.135,.162,enamel);
      box(l-.05,r+.05,sill-.152,sill-.105,0,.082,recessPaint);
      box(l,r,sill,sill+.052,depth,depth+.06,sash);
      box(l,r,.547*ground,.563*ground,depth,depth+.055,sash);
      box(middle-.01*bay,middle+.01*bay,sill,head,depth,depth+.063,sash);
      if (loft && r-l > 1.24) {
        for (const a of [-.5,.5]) {
          const u = middle+half*a;
          box(u-.012,u+.012,sill,head,depth,depth+.034,sash);
        }
      }
    }
  }
  panel(cursor,to,bottom,ground);
  return lobby;
}
