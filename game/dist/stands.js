// Licensed fruit and news stands share the street furniture registry with
// market displays. The licensed locations come from city business data.
import {marketBodies,marketKind,marketSeller} from './street-market.js';
import {marketView} from './market-view.js';
import {platform} from './street-platforms.js';
import * as THREE from './vendor/three.module.min.js';
import { marketCarts } from './market-carts.js';
import { blocksApproach } from './door-access.js';

/** The kinds drawn, and how far in from the kerb the middle of each stands. */
export const STANDS = { newsstand: { setback: 1.0, length: 3.0 }, fruitstand: { setback: .85, length: 2.4 } };

/**
 * Where the stands among `places` go: { kind, x, z, tx, tz, nx, nz, place },
 * at (x, z), running along the kerb (tx, tz), with (nx, nz) toward the
 * roadway. `kerb(x, z)` gives the nearest kerb as street-props' snapToKerb()
 * does, or null. Two stands are not put within four metres of each other.
 */
export function planStands(places, kerb, {fronts,lanes,clear}={}) {
  const stands = [], sites=[];
  for (const place of places) {
    const kind = STANDS[place.kind];
    if (!kind) continue;
    const edge = kerb(place.x, place.z);
    if (!edge) continue;
    const {tx,tz,nx,nz}=edge, radius=place.kind==='newsstand' ? .76 : .48, half=kind.length/2-radius;
    const site={x:edge.x-nx*kind.setback,z:edge.z-nz*kind.setback};
    if(sites.some(other=>Math.hypot(other.x-site.x,other.z-site.z)<4))continue;
    // Search the licensed curb in both directions. Keep a walking line
    // between the customer side and the nearest wall, clear of doors.
    for(const shift of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]){
      if(edge.before+shift<kind.length/2+.25 || edge.after-shift<kind.length/2+.25)continue;
      const x=edge.x+tx*shift-nx*kind.setback,z=edge.z+tz*shift-nz*kind.setback;
      if(stands.some(other=>Math.hypot(other.x-x,other.z-z)<4))continue;
      if(blocksApproach(fronts,x,z,radius,half,tx,tz) || lanes?.overlaps(x,z,radius,half,tx,tz))continue;
      if(clear && [-half,0,half].some(t=>!clear(x+tx*t,z+tz*t,radius) ||
        !clear(x+tx*t-nx*(radius+.58),z+tz*t-nz*(radius+.58),.52)))continue;
      sites.push(site);
      stands.push({kind:place.kind,x,z,tx,tz,nx,nz,place});
      break;
    }
  }
  return stands;
}

/** Where whoever minds a stand is, and the way they face: behind a fruit cart, inside a kiosk, looking at the sidewalk. */
export function vendorOf(stand) {
  if(marketKind(stand.kind))return marketSeller(stand);
  const back = stand.kind === 'newsstand' ? .15 : .75;
  return { x: stand.x + stand.nx * back, z: stand.z + stand.nz * back, heading: Math.atan2(-stand.nx, -stand.nz) };
}

export function standBodies(stand,y) {
  if(marketKind(stand.kind))return marketBodies(stand,y);
  const {x,z,tx,tz,nx,nz,place}=stand;
  const part=(id,a,b,half,radius,height,ax=tx,az=tz)=>({
    id:'stand:'+place.id+':'+id,kind:'stand',x:x+a*tx+b*nx,z:z+a*tz+b*nz,y,
    tx:ax,tz:az,half,radius,height,
  });
  if(stand.kind==='newsstand')return [
    part('rack',0,.63,1.34,.13,2.5),part('counter',0,-.6,1.29,.18,.97),
    ...[-1,1].map(side=>part('wall'+side,1.45*side,0,.68,.075,2.5,nx,nz)),
  ];
  return [
    part('cart',0,0,.77,.46,1.07),
    ...[-1,1].map(side=>part('post'+side,side*1.14,.32,0,.036,2.24)),
  ];
}

export function createStandMesh({ scene = null, physics = null, heightAt = () => 0, capacity = 3200 } = {}) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75, metalness: .1 }); material.name = 'Street stands';
  const mesh = new THREE.InstancedMesh(box, material, capacity); mesh.name = 'Street stands'; mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  scene?.add(mesh);
  const matrix = new THREE.Matrix4(), place = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), colour = new THREE.Color();
  const STEEL = 0x5d6468, GLASS = 0x26313a, PAPER = [0xe8e2d0, 0xc9402f, 0x2f6fb0, 0xe2b93a, 0x3f8f58, 0xd9d4c8];
  const cartParts=70,market=marketView(mesh,heightAt);
  let drawn = 0,carts=null;
  return {
    mesh,market,
    get parts() { return drawn; },
    stands:[],
    /** Returns how many stands were drawn whole. */
    update(stands) {
      let n = 0, whole = 0;
      const bodies=[],decks=[];
      carts?.begin();
      for (const stand of stands) {
        if(marketKind(stand.kind)){
          if(physics){
            const ground=heightAt(stand.x,stand.z);
            bodies.push(...standBodies(stand,ground));
            if(stand.kind==='halalcart'){
              decks.push(platform('cart:'+stand.place.id,stand.x,ground+2.52,stand.z,stand.tx,stand.tz,3.08,1.42));
            }
          }
          whole++;
          continue;
        }
        if (n + (stand.kind==='newsstand'?32:cartParts) > capacity) break;
        const angle = Math.atan2(stand.tx, stand.tz), ground = heightAt(stand.x, stand.z), seed = Math.abs(Math.round(stand.x * 5 + stand.z * 11));
        // (along the kerb, toward the roadway, up from the sidewalk): boxes are w toward the roadway, d along the kerb.
        const put = (along, out, y, w, h, d, hex) => {
          place.set(stand.x + stand.tx * along + stand.nx * out, ground + y, stand.z + stand.tz * along + stand.nz * out); turn.setFromAxisAngle(up, angle); size.set(w, h, d); matrix.compose(place, turn, size);
          mesh.setMatrixAt(n, matrix); mesh.setColorAt(n, colour.setHex(hex)); n++;
        };
        if (stand.kind === 'newsstand') {
          if(physics)decks.push(platform('newsstand:'+stand.place.id,stand.x-.15*stand.nx,ground+2.62,stand.z-.15*stand.nz,stand.tx,stand.tz,3.3,2));
          // A steel and glass kiosk: back and end walls, a roof that overhangs the counter, and the counter with its papers.
          put(0, .72, 1.25, .06, 2.5, 3.0, STEEL); put(-1.47, 0, 1.25, 1.5, 2.5, .06, GLASS); put(1.47, 0, 1.25, 1.5, 2.5, .06, GLASS);
          put(0, -.15, 2.56, 2.0, .12, 3.3, STEEL); put(0, -.6, .45, .3, .9, 2.9, STEEL); put(0, -.62, .92, .5, .05, 2.9, 0x2a2c30);
          for (let i = 0; i < 7; i++) put(-1.2 + i * .4, -.66, .97, .34, .05, .3, PAPER[(seed + i * 5) % PAPER.length]);
          // Snacks and drinks racked on the back wall.
          for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) put(-1.2 + i * .48, .62, 1.25 + row * .4, .1, .3, .4, PAPER[(seed + i + row * 2) % PAPER.length]);
          put(0, -.72, 2.3, .04, .32, 2.6, 0x1f5a3a);
        } else {
          carts??=marketCarts(mesh,Math.ceil(capacity/64));
          carts.draw(stand,ground,seed,put);
        }
        if(physics)bodies.push(...standBodies(stand,ground));
        whole++;
      }
      drawn = mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.stands=stands.slice(0,whole);
      market.update(this.stands);
      carts?.end();
      physics?.replace('stands',bodies);
      physics?.platforms?.replace('newsstands',decks);
      return whole;
    },
    dispose() { physics?.replace('stands',[]);physics?.platforms?.replace('newsstands',[]);market.dispose();carts?.dispose();box.dispose(); material.dispose(); mesh.dispose(); mesh.removeFromParent(); },
  };
}
