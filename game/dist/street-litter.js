import * as THREE from './vendor/three.module.min.js';
import { streetScraps } from './street-scraps.js';
import { snapToKerb } from './street-props.js';

// What collects in a gutter: scraps of paper, a flattened cup, a bag, leaves. A few to each stretch of kerb, lying
// against it on the road side, the same ones in the same places every time a street is walked. A car going by at any
// speed sends the ones beside it skittering along after it, and they settle again a little further on.

const PIECES = 260, CELL = 7, REACH = 70;
// Mesh, width/length in metres for flat pieces, tint, susceptibility to
// drafts, minimum distance to the kerb. Drinks use their model dimensions.
const KINDS = [
  [0,.257,.343,0xf4f1ed,.86,.211], [1,.076,.181,0xf7f7ef,1.25,.107],
  [2,.121,.17,0xf5efe8,.74,.114], [3,1,1,0xfffafa,.17,.076],
  [4,1,1,0xf3f0eb,.38,.083], [5,.098,.125,0xb88b42,1.1,.067],
  [5,.084,.11,0x967235,1.2,.067], [5,.09,.108,0x8f4828,1.2,.065],
  [5,.103,.126,0x716029,1,.076], [5,.089,.109,0x8d642e,1.1,.066],
];
const hash = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/**
 * @returns the litter. `update(dt, focus, kerbs, heightAt, cars, shown)` lays it out round `focus` along `kerbs`
 *   (street-props.js's index) at `heightAt(x, z)`, and lets `cars` (`{x, z, angle, speed}`) blow it about.
 */
export function createStreetLitter({ scene = null } = {}) {
  const {group:mesh,meshes,dispose}=streetScraps(PIECES);
  scene?.add(mesh);
  const pieces = [], matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), euler = new THREE.Euler(), position = new THREE.Vector3(), scale = new THREE.Vector3(), colour = new THREE.Color();
  let laidAt = null, laidWith = null;
  function lay(focus, kerbs, heightAt) {
    const previous=new Map(pieces.map(piece=>[piece.id,piece]));
    pieces.length = 0;
    const cx = Math.round(focus.x / CELL), cz = Math.round(focus.z / CELL), span = Math.ceil(REACH / CELL);
    for (let i = -span; i <= span && pieces.length < PIECES; i++) for (let j = -span; j <= span && pieces.length < PIECES; j++) {
      const gx = cx + i, gz = cz + j;
      // Most stretches of kerb are clean; a few have something lying at them.
      if (hash(gx, gz, 0) > .47) continue;
      const edge = snapToKerb(kerbs, (gx + hash(gx, gz, 1)) * CELL, (gz + hash(gx, gz, 2)) * CELL, 6);
      if (!edge) continue;
      const leaves=hash(gx,gz,6)<.33;
      const count=1+Math.floor(hash(gx,gz,3)*(leaves?6:3));
      for(let k=0;k<count&&pieces.length<PIECES;k++){
        const along=(hash(gx,gz,10+k)-.5)*(leaves?1.05:3.18);
        const choice=Math.floor(hash(gx,gz,30+k)*KINDS.length);
        const index=leaves?5+choice%5:choice,kind=KINDS[index];
        const out=kind[5]+hash(gx,gz,20+k)**2*(leaves?.26:.39);
        const x=edge.x+edge.nx*out+edge.tx*along,z=edge.z+edge.nz*out+edge.tz*along;
        const id=gx+','+gz+'/'+k,prior=previous.get(id);
        const old=prior && Math.hypot(prior.originX-x,prior.originZ-z)<.03;
        const px=old?prior.x:x,pz=old?prior.z:z,y=heightAt(px,pz);
        if(!Number.isFinite(y))continue;
        if(old){prior.y=y;pieces.push(prior);continue;}
        pieces.push({id,x,y,z,originX:x,originZ:z,turn:hash(gx,gz,40+k)*6.283,
          kind,vx:0,vz:0,spin:0,lift:0,tx:edge.tx,tz:edge.tz,roll:0});
      }
    }
    laidAt = { x: focus.x, z: focus.z }; laidWith = kerbs;
  }
  return {
    mesh, pieces,
    update(dt, focus, kerbs, heightAt, cars = [], shown = true) {
      mesh.visible = Boolean(shown && kerbs);
      if (!mesh.visible) return;
      const rebuild=!laidAt || laidWith !== kerbs || Math.hypot(focus.x - laidAt.x, focus.z - laidAt.z) > 22;
      if(rebuild)lay(focus, kerbs, heightAt);
      for (const car of cars) {
        const speed = Math.abs(car.speed || 0);
        if (speed < 4 || Math.hypot(car.x - focus.x, car.z - focus.z) > REACH) continue;
        const direction=Math.sign(car.speed),sin=direction*Math.sin(car.angle),cos=direction*Math.cos(car.angle);
        for (const piece of pieces) {
          const dx = piece.x - car.x, dz = piece.z - car.z, along = dx * sin + dz * cos, across = dx * cos - dz * sin;
          // Just behind and beside it, where the air it drags along is.
          if (along > 1 || along < -5 || Math.abs(across) > 2.4) continue;
          if(Number.isFinite(car.y) && Math.abs(car.y-piece.y)>1.6)continue;
          const pull = Math.min(1, speed / 14) * dt * 5 * piece.kind[4];
          piece.vx += sin * speed * .25 * pull; piece.vz += cos * speed * .25 * pull; piece.spin += (across > 0 ? 1 : -1) * pull * 6; piece.lift = Math.min(.18, piece.lift + pull * .2);
        }
      }
      // Wheels catch lightweight scraps along the whole frame's path, even
      // when the board crosses a receipt between two rendered frames.
      if(dt>0 && focus.mode==='skate' && focus.grounded && focus.speed>.4){
        const tx=Math.sin(focus.angle),tz=Math.cos(focus.angle);
        for(const piece of pieces){
          const dx=piece.x-focus.x,dz=piece.z-focus.z,along=dx*tx+dz*tz;
          if(along>.42 || along<-.42-focus.speed*dt || Math.abs(dx*tz-dz*tx)>.21 ||
              Math.abs(piece.y-focus.y)>.14)continue;
          piece.vx=tx*focus.speed*.43;piece.vz=tz*focus.speed*.43;
          piece.spin=3;piece.lift=.08;
        }
      }
      if(!rebuild && !pieces.some(p=>p.vx||p.vz))return;
      for(const m of meshes)m.count=0;
      for(const piece of pieces){
        const [type,wide,long,hex]=piece.kind;
        if(piece.vx || piece.vz){
          // Keep each object on its road and respect a raised corner.
          const run=piece.vx*piece.tx+piece.vz*piece.tz;
          const nx=piece.x+piece.tx*run*dt,nz=piece.z+piece.tz*run*dt;
          const y=heightAt(nx,nz);
          if(Math.abs(run)<.03 || !Number.isFinite(y) || Math.abs(y-piece.y)>.09){
            piece.vx=piece.vz=piece.spin=piece.lift=0;
          }else{
            piece.x=nx;piece.z=nz;piece.y=y;
            if(type===3||type===4){
              const across=piece.tx*Math.cos(piece.turn)-piece.tz*Math.sin(piece.turn);
              piece.roll-=run*dt*across/(type===3?.032:.038);
            }
            piece.turn+=piece.spin*dt;
            const drag=Math.exp(-dt*(type===3?3.7:2.2));
            piece.vx*=drag;piece.vz*=drag;piece.spin*=drag;piece.lift*=Math.exp(-dt*3);
          }
        }
        const m=meshes[type],centre=type===3?.0335:type===4?.0378:0;
        euler.set(piece.lift*2.2,piece.turn,piece.roll+piece.lift*1.4,'YXZ');
        quaternion.setFromEuler(euler);
        const rise=centre*(1-Math.cos(piece.roll));
        const swing=centre*Math.sin(piece.roll);
        position.set(piece.x+swing*Math.cos(piece.turn),piece.y+.003+rise+piece.lift,piece.z-swing*Math.sin(piece.turn));
        matrix.compose(position,quaternion,scale.set(wide,1,long));
        m.setMatrixAt(m.count,matrix);
        if(rebuild)m.setColorAt(m.count,colour.setHex(hex));
        m.count++;
      }
      for(const m of meshes)if(m.count){
        m.instanceMatrix.needsUpdate=true;
        if(rebuild)m.instanceColor.needsUpdate=true;
      }
    },
    dispose,
  };
}
