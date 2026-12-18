import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.min.js';
import { layoutInstances, streetFrustum } from './street-instances.js';
import { makeSeatRoom, trackScanPiece, benchPlaces, crowdsSeat } from './scan-seating.js';
import { propInstance } from './prop-instance.js';
import { KIND } from './places.js';
import { snapToKerb } from './street-props.js';
import { scanDetails, distantBatch } from './scan-detail.js';
import { streetShadows } from './street-shadows.js';
import { fitStreetProps, disposeStreetProps } from './texture-budget.js';
import { bindCitySurface } from './city-materials.js';
import { blocksApproach, fitsFrontage, locatePile } from './door-access.js';

// Real things on the sidewalk.
//
// Most of what stands in this city is drawn from rules. These are not: each is a photographed object, measured and
// modelled by Poly Haven (polyhaven.com) and given away without conditions (CC0). A bag of rubbish at the kerb, a
// chalkboard outside a café, a planter by a shop door, crates stacked beside a grocer's, a plant in a pot. They are set
// out by the shop fronts near the player, the same things at the same doors every time.

const SCANS = ['trashbag', 'standing_chalkboard_01', 'planter_box_01', 'planter_box_02', 'planter_box_03', 'plastic_crate_02', 'wooden_crate_01', 'wooden_crate_02', 'cardboard_box_01',
  'potted_plant_04', 'metal_trash_can', 'painted_wooden_bench', 'outdoor_table_chair_set_01', 'hand_truck', 'street_rat'];
const EACH = 96, REACH = 95;
// Each slate in the scan has an inside and an outside face. Project the
// writing in the plane of the slate, keeping the scanned grain and wood.
function paintSlate(geometry,material) {
  geometry.setAttribute('chalk',new THREE.InstancedBufferAttribute(new Uint8Array(EACH),1));
  material.customProgramCacheKey=()=> 'standing-chalkboard';
  material.onBeforeCompile=(shader,renderer)=>{
    bindCitySurface(shader,renderer,'trade-signs','chalkArt','chalkReady');
    shader.vertexShader='attribute float chalk; varying vec3 slateUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        vec2 p = vec2(.5 + (position.x-.0136)*sign(position.z)/.769, (position.y-.325)/1.11);
        vec2 slot = vec2(mod(chalk,4.),3.-floor(chalk*.25));
        slateUV = vec3((slot+.025+.95*p)*.25, normal.z*position.z);`);
    shader.fragmentShader='uniform sampler2D chalkArt; uniform bool chalkReady; varying vec3 slateUV;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>', `#include <map_fragment>
        if (chalkReady && slateUV.z>0.) {
          vec3 chalkInk = texture2D(chalkArt,slateUV.xy).rgb;
          diffuseColor.rgb = diffuseColor.rgb*.57 + chalkInk*.91;
        }`);
  };
}

function chalkTile(kind,group,id) {
  if(group==='cafe')return kind==='juice'||(kind==='coffee'&&id!=='mercer-coffee'&&roll(id,80)<.3)?12:8;
  if(group==='bar')return id==='mercer-bar'||roll(id,81)<.2?13:9;
  if(kind==='pizza'||kind==='italian')return 10;
  if(kind==='american')return 11;
  if(kind==='mexican')return 14;
  return 15;
}
const roll = (id, k) => { let h = 2166136261 ^ k; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/**
 * @returns the set. `update(fronts, focus, kerbs, heightAt, shown)` sets the things out by `fronts` (places.js) within
 *   reach of `focus`; it does nothing until the models have arrived, and nothing again until the fronts or the place change.
 */
export function createStreetScans({ scene = null, physics = null, base = new URL('./assets/scans/', import.meta.url).href } = {}) {
  const group = new THREE.Group(); group.name = 'Scanned street things'; scene?.add(group);
  const models = new Map(), sight=streetFrustum();
  let disposed=false;
  if (typeof document !== 'undefined') {
    const loader = new GLTFLoader();
    const levels=fetch(new URL('../street-details.bin',new URL(base,import.meta.url)))
      .then(res=>res.ok?res.arrayBuffer():null).then(bytes=>bytes&&scanDetails(bytes)).catch(()=>null);
    for (const name of SCANS) loader.load(`${base}${name}/${name}.gltf`, async gltf => {
      const [detail]=await Promise.all([levels,fitStreetProps(gltf.scene)]);
      if(disposed){disposeStreetProps(gltf.scene);return;}
      const parts = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(node => {
        if (!node.isMesh) return;
        // Each part keeps its own place in the object: its position is baked into its points.
        const geometry = node.geometry.clone(); geometry.applyMatrix4(node.matrixWorld);
        const part=node.name.slice(name.length+1);
        if(name==='outdoor_table_chair_set_01')makeSeatRoom(geometry,part);
        // The high work bench uses a .65 m top. Lower the legs and seat
        // together to park bench height, preserving its width and depth.
        if(name==='painted_wooden_bench')geometry.scale(1,.72,1);
        if(node.material.name==='standing_chalkboard_01_board')paintSlate(geometry,node.material);
        const mesh = new THREE.InstancedMesh(geometry, node.material, EACH);
        mesh.name = 'Scanned ' + name; mesh.count = 0; mesh.castShadow = true; mesh.receiveShadow = true;
        const far=detail?.(name,geometry);
        const range=streetShadows(mesh,.032,far?.indices);
        if(range){
          let distant=false;
          mesh.onBeforeRender=(renderer,scene,camera)=>{
            distant=distantBatch(mesh,camera,renderer.domElement.height,far.error,distant);
            if(distant)geometry.setDrawRange(range.offset,range.count);
          };
          mesh.onAfterRender=()=>{if(distant)geometry.setDrawRange(0,range.full);};
        }
        if(name==='outdoor_table_chair_set_01'){
          mesh.userData.fixture=node.name.endsWith('_table')?'cafe-table':'chair';
          mesh.userData.part=part;
        }
        group.add(mesh); parts.push(mesh);
      });
      const box = new THREE.Box3();
      for(const part of parts){
        part.geometry.computeBoundingBox();
        box.union(part.geometry.boundingBox);
      }
      models.set(name, { parts, box, floor: box.min.y, count: 0 });
      stale = true;
    }, undefined, () => { /* without it the door is as bare as it was */ });
  }
  let stale = true, laidFronts = null, laidAt = null;
  const matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), position = new THREE.Vector3(), scale = new THREE.Vector3();
  const bodies=[],seats=[];
  let edge,lanes;
  function put(name, x, y, z, turn, size = 1, chalk = 0) {
    const model = models.get(name);
    if (!model || model.count >= EACH) return;
    quaternion.setFromAxisAngle(up, turn);
    matrix.compose(position.set(x, y - model.floor * size, z), quaternion, scale.setScalar(size));
    if(name!=='street_rat'){
      // Some scan origins are outside their mesh. Use its transformed centre
      // and long axis so the physical bag or crate stays under its photograph.
      const box=model.box,extent=box.getSize(new THREE.Vector3()).multiplyScalar(size);
      const center=box.getCenter(new THREE.Vector3()).applyMatrix4(matrix);
      const long=Math.max(extent.x,extent.z),radius=Math.min(extent.x,extent.z)/2;
      const along=turn+(extent.x>extent.z?Math.PI/2:0);
      const kind=name==='trashbag'?'bag':name==='metal_trash_can'?'basket':
        name==='standing_chalkboard_01'?'sandwichboard':'street-scan';
      const body={kind,id:name+':'+[x,y,z].map(v=>Math.round(v*100)).join(','),
        x:center.x,y,z:center.z,height:extent.y,radius,half:long/2-radius,
        tx:Math.sin(along),tz:Math.cos(along),fixed:kind==='street-scan'};
      if(kind!=='bag' && !fitsFrontage(edge,body))return false;
      if(lanes?.overlaps(body.x,body.z,radius,body.half,body.tx,body.tz))return false;
      if(blocksApproach(laidFronts,body.x,body.z,radius,body.half,body.tx,body.tz))return false;
      if(crowdsSeat(body,seats))return false;
      // Keep the whole set clear of the doorway on placement but give
      // each chair and table its own origin, momentum and persistent ID.
      if(physics && name==='outdoor_table_chair_set_01'){
        const table={};
        for(const mesh of model.parts){
          const kind=mesh.userData.fixture,box=mesh.geometry.boundingBox;
          const centre=box.getCenter(new THREE.Vector3()).applyMatrix4(matrix);
          const piece={id:body.id+'/'+mesh.userData.part,kind,x:centre.x,y,z:centre.z,
            height:(box.max.y-box.min.y)*size,radius:(kind==='chair' ? .203:.27)*size};
          piece.draw=propInstance(mesh,model.count,piece,matrix);
          const seat=trackScanPiece(piece,mesh.userData.part,turn,size,table);
          if(seat)seats.push(seat);
          bodies.push(piece);
        }
      }else if(physics){
        if(name==='painted_wooden_bench')seats.push(...benchPlaces(body,turn,size));
        if(!body.fixed){
          if(kind==='sandwichboard'){body.half=0;body.radius=Math.min(.254*size,long*.43);}
          const draw=model.parts.map(mesh=>propInstance(mesh,model.count,body,matrix));
          body.draw=pose=>{for(const update of draw)update(pose);};
        }
        bodies.push(body);
      }
    }
    for (const part of model.parts) {
      part.setMatrixAt(model.count, matrix);
      part.geometry.attributes.chalk?.setX(model.count,chalk);
    }
    model.count++;
    return true;
  }
  return {
    group, seats,
    update(fronts, focus, kerbs, heightAt, shown = true, cycleRoutes = null) {
      if(cycleRoutes!==lanes){lanes=cycleRoutes;stale=true;}
      group.visible = Boolean(shown);
      if (!shown || !models.size || !fronts?.length) {
        group.visible=false;seats.length=0;
        if(laidAt){physics?.replace('street-scans',[]);laidAt=null;}
        return;
      }
      if (!stale && laidFronts === fronts && laidAt && Math.hypot(focus.x - laidAt.x, focus.z - laidAt.z) < 25) return;
      stale = false; laidFronts = fronts; laidAt = { x: focus.x, z: focus.z };
      bodies.length=0;seats.length=0;
      for (const model of models.values()) model.count = 0;
      // Seat reservations come first even when a neighbour's dustbin
      // appears earlier in the place data.
      for (const seating of [true,false]) for (const front of fronts) {
        if (Math.hypot(front.x - focus.x, front.z - focus.z) > REACH) continue;
        const { place, x, z, tx, tz, nx, nz } = front, id = place.id ?? place.name, kind = place.kind, set = KIND[kind]?.group;
        if(seating && (set!=='cafe' && set!=='dining' || roll(id,58)>=.42))continue;
        const face = Math.atan2(nx, nz), side = roll(id, 1) < .5 ? -1 : 1, aside = side * (1.1 + roll(id, 2) * .7);
        const at = (out, along) => [x + nx * out + tx * along, z + nz * out + tz * along];
        const ground = (px, pz) => heightAt(px, pz) || 0;
        edge=kerbs && snapToKerb(kerbs,x+nx*2.6,z+nz*2.6,7,s=>s.nx*nx+s.nz*nz>.74);
        if(seating){
          const bench=roll(id,58)<.2;
          const [qx,qz]=at(bench ? .5 : 1,-aside-side*(bench?1.6:1.8));
          const angle=bench?face:face+Math.PI/2+(roll(id,59)-.5)*.4;
          put(bench?'painted_wooden_bench':'outdoor_table_chair_set_01',qx,ground(qx,qz),qz,angle);
          continue;
        }
        // Somewhere that serves coffee or a drink puts a board out.
        if ((set === 'cafe' || set === 'bar' || set === 'food' || set === 'dining') && roll(id, 3) < .45) {
          // Keep a clear walking line between the board and kerb furniture.
          const [px, pz] = at(.43, aside);
          put('standing_chalkboard_01',px,ground(px,pz),pz,face+(roll(id,4)-.5)*.65,.81,chalkTile(kind,set,id));
        }
        // A planter or a plant by the door of the places that mind how they look.
        if (['clothes', 'salon', 'hotel', 'cosmetics', 'jewelry', 'florist', 'books'].includes(kind) || set === 'dining' || set === 'cafe') {
          const pick = roll(id, 5);
          if (pick < .22) { const [px, pz] = at(.42, -aside); put(['planter_box_01', 'planter_box_02', 'planter_box_03'][Math.floor(roll(id, 16) * 3)], px, ground(px, pz), pz, face + Math.PI / 2); }
          else if (pick < .42) { const [px, pz] = at(.38, -aside); put('potted_plant_04', px, ground(px, pz), pz, roll(id, 6) * 6.28); }
        }
        // Crates outside a grocer's, stacked two or three high.
        const grocer = set === 'bodega' || set === 'market' || set === 'liquor' || set === 'stand';
        if (grocer && roll(id, 7) < .7) {
          const [px, pz] = at(.34, aside), high = 1 + Math.floor(roll(id, 8) * 3);
          for (let i = 0; i < high; i++) put('plastic_crate_02', px, ground(px, pz) + i * .285, pz, face + (roll(id, 9 + i) - .5) * .25);
          // A wooden crate beside them, and the truck they came in on.
          if (roll(id, 50) < .6) { const [qx, qz] = at(.4, aside + side * .75); put(roll(id, 51) < .5 ? 'wooden_crate_01' : 'wooden_crate_02', qx, ground(qx, qz), qz, face + roll(id, 52)); }
          if (roll(id, 53) < .3) { const [qx, qz] = at(.45, -aside); put('hand_truck', qx, ground(qx, qz), qz, face + Math.PI); }
        }
        // A delivery left at the door of any shop, now and then.
        if (set === 'shop' && roll(id, 54) < .09) { const [qx, qz] = at(.4, aside); put('cardboard_box_01', qx, ground(qx, qz), qz, face + roll(id, 55) * 1.5); }
        // A dustbin against the wall of one front in eight.
        if (roll(id, 56) < .12) { const [qx, qz] = at(.4, -aside - side * .9); put('metal_trash_can', qx, ground(qx, qz), qz, roll(id, 57) * 6.28); }
        // Bags at the kerb, as there are outside one door in five on any evening.
        if (edge && roll(id, 12) < .2) {
          if(edge.depth<2.06 || (edge.x-x)*nx+(edge.z-z)*nz<2.06)continue;
          const n=2+Math.floor(roll(id,13)*4);
          const pile=locatePile(fronts,edge,edge.x-edge.nx*.63,edge.z-edge.nz*.63,n,side,lanes);
          if(!pile)continue;
          for(let i=0;i<n;i++){
            const jitter=(roll(id,20+i)-.5)*.35,along=(i-(n-1)*.5)*.52;
            const px=pile.x-edge.nx*jitter+edge.tx*along,pz=pile.z-edge.nz*jitter+edge.tz*along;
            if(!put('trashbag',px,ground(px,pz),pz,roll(id,30+i)*6.28,.85+roll(id,40+i)*.35))continue;
            // And what the bags bring.
            if (i === 0 && roll(id, 60) < .3) put('street_rat', px + edge.tx * .5 - edge.nx * .3, ground(px, pz), pz + edge.tz * .5 - edge.nz * .3, roll(id, 61) * 6.28);
          }
        }
      }
      for (const model of models.values()) for (const part of model.parts) {
        layoutInstances(part,model.count);
      }
      physics?.replace('street-scans',bodies.slice());
    },
    submit(camera,light,hidden) {
      if(!group.visible)return;
      sight.look(camera,light);
      for(const part of group.children)sight.submit(part,3,hidden);
    },
    dispose() {
      disposed=true;seats.length=0;
      physics?.replace('street-scans',[]);scene?.remove(group);
      disposeStreetProps(group);
      group.clear();
      models.clear();
    },
  };
}
