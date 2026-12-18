import {keptEdition} from './city-gifts.js';
import {keepsakeMesh} from './keepsake-models.js';
import {dropCoffee} from './coffee-spill.js';
import {hardback} from './book-model.js';
import {bouquet} from './bouquet.js';
import {headphones} from './headphones.js';
import {demoSample,touchScreen} from './demo-samples.js';
import {albumJacket} from './record-decks.js';
import {cafeLaptop} from './cafe-laptop.js';
import {bindReaders} from './reading-props.js';
import {createSteam,warmth} from './cup-steam.js';
import {coffeeVessel} from './drink-motion.js';
// Prop origins are the cup's centre and the tray's underside, in metres.
import * as THREE from './vendor/three.module.min.js';
import { uploadInstances } from './street-instances.js';

import { pizzaPieces } from './slice-props.js';
import { dinnerFork } from './flatware.js';
import { prepTool } from './prep-tools.js';
import { roomRayDistance } from './room.js';
import {holdViewDrink} from './view-drink.js';
import { viewHand } from './view-hand.js';
import { gripForItem } from './hand-poses.js';
import { groceries,groceryGrip } from './grocery-stock.js';
import { packageGeometry,packageMaterial } from './grocery-models.js';
import { lightServing } from './human-light.js';
import { servingMaterial } from './food-surface.js';
import { isServing,servingGeometry } from './serving-models.js';
import {fragments} from './ware-fragments.js';
import { portionBase,portionLevel,breakableWare } from './food-catalog.js';
import {shoeCarton} from './shoe-carton.js';
import { fittingStock } from './shop-stock.js';
import { inspectionMesh } from './room-props.js';

const box=(w,h,d,x,y,z,color)=>[new THREE.BoxGeometry(w,h,d).translate(x,y,z),color];
function model(model,color,configure,more) {
  const sample=inspectionMesh({model,color,more});configure?.(sample.geometry);sample.material.dispose();
  return [[sample.geometry,0xffffff]];
}

const cylinder=(r1,r2,h,x,y,z,colour)=>[new THREE.CylinderGeometry(r1,r2,h,20).translate(x,y,z),colour];
const ring=(r,t,x,y,z,colour)=>[new THREE.TorusGeometry(r,t,8,20).translate(x,y,z),colour];
function pieces(foodOnly){
  const food={
    serviceTray:prepTool('serviceTray'),
    dishes:[cylinder(.14,.125,.018,0,.009,0,0xe5ddcc)],
    tray:[cylinder(.157,.146,.018,0,.009,0,0x915d40),cylinder(.106,.089,.018,0,.026,0,0xf0e9dc),
      cylinder(.054,.058,.033,0,.049,0,0xcb854b)],
    fork:[dinnerFork()],
    morsel:[[new THREE.IcosahedronGeometry(.012,0).scale(1.18,.80,.93).translate(0,.119,0),0xffffff]],
    takeout:[box(.161,.149,.108,0,.073,0,0xb99c74),box(.166,.012,.114,0,.148,0,0xe6d0ab)],
  };
  if(foodOnly)return food;
  const handle=(radius,length,x,color)=>[new THREE.CylinderGeometry(radius,radius,length,16).rotateZ(Math.PI/2).translate(x,0,0),color];
  // A shear half pivots at the screw, with a bow behind and a blade ahead.
  const bladeProfile=new THREE.Shape();
  bladeProfile.moveTo(-.0035,-.005);bladeProfile.lineTo(.0065,-.002);
  bladeProfile.quadraticCurveTo(.009,.035,.001,.080);
  bladeProfile.lineTo(-.0035,.015);bladeProfile.closePath();
  const blade=new THREE.ExtrudeGeometry(bladeProfile,{depth:.002,bevelEnabled:false}).rotateX(Math.PI/2);
  const shear=[
    [new THREE.TorusGeometry(.013,.0026,8,24).rotateX(Math.PI/2).translate(.006,0,-.056),0x4e5d65],
    box(.005,.003,.054,.003,0,-.028,0xa2adb4),
    [blade,0xc5cfd2],
    cylinder(.004,.004,.005,0,0,0,0xa48c64),
  ];
  return {...food,
    card:[box(.086,.001,.054,.026,0,-.014,0x23486d),
      box(.014,.0005,.011,.044,.0008,-.019,0xc4aa6e),box(.046,.0005,.002,.026,.0008,-.001,0xb5d5df)],
    cash:[box(.151,.0015,.065,.044,0,-.017,0x94a886),
      box(.132,.0004,.047,.044,.001,-.017,0xcbd1aa),
      cylinder(.013,.013,.0005,.044,.0014,-.017,0x72846d)],
    shearA:shear,shearB:shear.map(([geometry,color])=>[geometry.clone().rotateZ(Math.PI),color]),
    barberComb:combPieces(),
    lacquer:[[new THREE.SphereGeometry(1,10,7),0xffffff]],
    polishBrush:[cylinder(.012,.011,.044,0,.005,0,0x24212a),
      cylinder(.003,.003,.034,0,-.034,0,0xb98544),
      cylinder(.002,.004,.009,0,-.0555,0,0xc33740)],
    dumbbell:[handle(.013,.16,0,0xbfc4c6),...[-.098,.098].map(x=>handle(.056,.052,x,0x383b40))],
    jewel:model('ringSample','#e6c681',g=>g.translate(0,.012,0)).concat([box(.079,.016,.071,0,.008,0,0x364942)]),
    ...Object.fromEntries(fittingStock('phones').map((item,i)=>[i?item.sku:'phone',
      model('phone',item.color,g=>g.rotateY(Math.PI).translate(0,-.05,0))])),
    ...Object.fromEntries(fittingStock('music').map((item,i)=>[i?item.sku:'guitar',
      model('guitar',item.color,g=>g.translate(0,-.65,0).rotateZ(-.99).translate(0,.02,.07))])),
    jewelBag:[[new THREE.BoxGeometry(.11,.105,.05).translate(0,-.089,0),0x305756],ring(.027,.003,0,-.026,0,0xc7b587)],
  };
}

function combPieces(){
  const spine=new THREE.Shape();
  spine.moveTo(-.045,.007);spine.lineTo(.113,.007);spine.lineTo(.113,-.015);
  for(let i=15;i>=0;i--){
    const z=.026+i*.0054;
    spine.lineTo(z+.003,-.019);spine.lineTo(z,.001);spine.lineTo(z-.001,.001);
  }
  spine.lineTo(.017,-.002);spine.lineTo(-.045,-.002);spine.closePath();
  const comb=new THREE.ExtrudeGeometry(spine,{depth:.004,bevelEnabled:false}).rotateY(-Math.PI/2);
  return [[comb,0xe6c694]];
}

// The same parts are drawn once on the player or instanced for the crowd.
// The server carries the full setting to the table. Once a guest lifts
// the drink, the saucer, lime or flask stays put. Distinguish these in
// the instance cache even when both people are carrying the same drink.
const serviceKey=key=>key.startsWith('set-drink-')?key.slice(4):key.startsWith('rest-drink-')?key.slice(5):key;
const heldServing=key=>{
  if(serviceKey(key)!==key)return serviceKey(key);
  const v=coffeeVessel(key);
  return v?.saucer || v?.sideDish || v?.bottle?key.replace(/^drink-/,'drink-hand-'):key;
};
export function carriedItems(capacity,foodOnly=false,centreDrinks=false,ready=null) {
  const rests=new Set();
  const group = new THREE.Group(), batches = {}, active = [];
  const models=pieces(foodOnly);
  if(ready){
    models.palmCup=[cylinder(.04,.033,.097,0,.004,0,0xeadcca)];
    models.pastry=[[new THREE.IcosahedronGeometry(.045,1).scale(1.15,.72,1),0xc78956]];
  }
  for (const [kind, parts] of Object.entries(models)) {
    batches[kind] = parts.map(([geometry,color])=>{
      const mesh = new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color,vertexColors:!!geometry.attributes.color,roughness:kind==='lacquer'?.21:.64,...geometry.userData.finish}),capacity);
      mesh.count = 0; mesh.visible = false; mesh.name = kind; mesh.castShadow = true; mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
      return mesh;
    });
  }
  // Each held product uses exactly the same shape and print as its shelf facing.
  const printed=packageMaterial(),bottle=packageMaterial(false,'grocery-water'),handMatrix=new THREE.Matrix4();
  let pantry,printedCups;
  const crockery=lightServing(servingMaterial());
  let press,steam;
  function ensure(key){
    if(batches[key])return true;
    const flowers=key==='tulips'||key==='roses';
    const edition=/^folio-([0-9]|[1-4][0-9]|5[0-5])$/.exec(key);
    const parcel=/^parcel-(?:(wide|tall)-)?([0-9]|1[0-5])$/.exec(key);
    const gift=key.startsWith('nyc-')?keptEdition(key):
      parcel?{sku:'parcel-'+parcel[2],name:'Shopping bag',form:'parcel',tile:Number(parcel[2])}:null;
    const carton=key==='shoebox'||key.startsWith('shoebox-');
    if(carton||gift||edition||flowers||/^lp-[0-7]$/.test(key)||key.startsWith('sample-')){
      const samples=carton?[shoeCarton(key)]:gift?[keepsakeMesh(gift)]:edition?[hardback(Number(edition[1]))]:flowers?[bouquet(key)]:key.startsWith('sample-')?demoSample(key.slice(7)):[albumJacket(Number(key.at(-1)))];
      if(!samples)return false;
      // The handles stay anchored to the grip. A framed print needs a
      // longer and deeper bag than a journal or a mug.
      if(parcel?.[1]){
        const tall=parcel[1]==='tall';
        samples[0].geometry.scale(1,tall?1.642:1.221,tall?1.881:1.291);
      }
      batches[key]=samples.map(({geometry,material})=>{
        const mesh=new THREE.InstancedMesh(geometry,material,capacity);
        mesh.count=0;mesh.visible=false;mesh.layers.mask=group.layers.mask;mesh.frustumCulled=false;mesh.name=key;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if(carton)mesh.castShadow=true;
        touchScreen(mesh,capacity);
        group.add(mesh);return mesh;
      });
      return true;
    }
    if(key==='cafeLaptop'){
      const laptop=cafeLaptop(capacity);
      laptop.layers.mask=group.layers.mask;
      group.add(laptop);
      batches[key]=[laptop];
      return true;
    }
    if(key==='readerBook'||key==='readerPage'){
      press=bindReaders(group,batches,capacity);
      return true;
    }
    if(key==='monitors' || key.startsWith('prep') || key.startsWith('pizza')){
      const parts=key==='monitors'?headphones():key.startsWith('pizza')?pizzaPieces(key):prepTool(key);
      if(!parts)return false;
      batches[key]=parts.map(([geometry,color])=>{
        const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color,vertexColors:!!geometry.attributes.color,roughness:.46,...geometry.userData.finish}),capacity);
        mesh.name=key;mesh.count=0;mesh.visible=false;mesh.layers.mask=group.layers.mask;mesh.frustumCulled=false;
        group.add(mesh);return mesh;
      });
      return true;
    }
    const base=portionBase(serviceKey(key)),item=groceries[base];
    if(!item && !isServing(base))return false;
    const heldKey=heldServing(key);
    let geometry=item?packageGeometry(base,false,portionLevel(key)):servingGeometry(heldKey);
    const cup=centreDrinks && coffeeVessel(base);
    if(cup && key.startsWith('rest-drink-')){
      geometry=geometry.clone();rests.add(geometry);
      geometry.setDrawRange(0,geometry.userData.resting||0);
    }
    const material=base.startsWith('drink-togo-')?(printedCups??=lightServing(servingMaterial(true))):
      item?.marketTile!=null?(pantry??=packageMaterial(false,item.id)):item?(item.shape==='bottle'?bottle:printed):crockery;
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);
    // Offset the mesh in the hand, leaving its local surface coordinates
    // (foam, ice, droplets) identical to the shared serving on the table.
    if(cup)mesh.userData.cupOffset=new THREE.Matrix4().makeTranslation(0,-cup.height*cup.grip,0);
    if(!item && !key.startsWith('rest-'))mesh.userData.warmth=warmth(serviceKey(key),centreDrinks);
    mesh.count=0;mesh.visible=false;mesh.name=key;mesh.frustumCulled=false;mesh.layers.mask=group.layers.mask;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);batches[key]=[mesh];group.add(mesh);return true;
  }
  const tint=new THREE.Color(),matrix = new THREE.Matrix4(),offset=new THREE.Matrix4().makeTranslation(0,-.055,0);
  return {
    group,ensure,
    printSpread(slot,page){
      ensure('readerBook');
      press.print(slot,page);
    },
    // Zero instances still enter the renderer's material and shadow lists.
    // Only visit last frame's props and expose each batch on its first use.
    begin() {
      steam?.begin();
      for (const mesh of active) { mesh.count=0; mesh.visible=false; }
      active.length=0;
    },
    add(kind, point, heading, rotation=null, color=null, size=null, page=null) {
      if(ready && !batches[kind] && isServing(serviceKey(kind)) && !ready(heldServing(kind))){
        // Keep the prop seated in the same grip while the detailed dish
        // is cooking. Only swap batches at the start of a new submission.
        if(kind.startsWith('rest-drink-'))return;
        if(kind.startsWith('bite-'))kind='prepBite';
        else if(kind.startsWith('plate-hand-'))kind='pastry';
        else if(kind.startsWith('plate-'))kind=portionLevel(kind)?'tray':'dishes';
        else kind='palmCup';
      }
      if(!ensure(kind))return;
      if(rotation)matrix.makeRotationFromQuaternion(rotation);
      else matrix.makeRotationY(heading);
      if(size)matrix.scale(size);
      matrix.setPosition(point);
      for (const mesh of batches[kind]||[]) if (mesh.count < mesh.instanceMatrix.count) {
        if (!mesh.count) { active.push(mesh); mesh.visible=true; }
        if(page && mesh.userData.page){
          mesh.userData.page.setXYZW(mesh.count,...page);
          uploadInstances(mesh.userData.page,mesh.count+1);
        }
        const item=groceries[portionBase(kind)];
        const grip=mesh.userData.cupOffset || (item && groceryGrip(item) && offset);
        const held=grip?handMatrix.copy(matrix).multiply(grip):matrix;
        if(color!==null){
          mesh.setColorAt(mesh.count,tint.setHex(color));
          uploadInstances(mesh.instanceColor,mesh.count+1);
        }
        const hot=mesh.userData.warmth;
        if(hot)(steam??=createSteam(group,capacity)).add(hot,matrix);
        mesh.setMatrixAt(mesh.count++,held);
        uploadInstances(mesh.instanceMatrix,mesh.count);
      }
    },
    dispose() {
      steam?.dispose();press?.dispose();
      for(const geometry of rests)geometry.dispose();
      rests.clear();
      const shared=new Set([pantry,printed,bottle,crockery,printedCups]);
      for(const mesh of Object.values(batches).flat()){
        mesh.dispose();
        if(shared.has(mesh.material))continue;
        mesh.geometry.dispose();
        if(mesh.name.startsWith('sample-') || mesh.name.startsWith('shoebox'))mesh.material.map?.dispose();
        mesh.material.dispose();
      }
      for(const material of shared)material?.dispose();
      group.removeFromParent();
    },
  };
}

// Resting containers share the held models and stop simulating after landing.
export function createContainerTosses(scene,roomLayer,groundAt,blocked,impact){
  const throws=[],materials=new Map(),up=new THREE.Vector3(0,1,0),down=new THREE.Vector3(0,-1,0);
  function release(t){
    if(t.spill)t.spill.dispose();
    else t.mesh.removeFromParent();
    if(t.pieces)t.mesh.dispose();
    if(t.keepsake){t.mesh.geometry.dispose();t.mesh.material.dispose();}
  }
  function shatter(t,wall){
    const pieces=fragments(t.mesh,t.material,t.forward,wall);
    release(t);
    t.keepsake=false;t.pieces=pieces;t.mesh=pieces.mesh;
    scene.add(t.mesh);
    impact?.(t.mesh.position,false,t.material);
    pieces.step(0);
  }
  function add(item){
    if(throws.length>=16)release(throws.shift());
    throws.push(item);
    scene.add(item.mesh);
  }
  function dropCup(release,item){
    if(!materials.has('serving'))materials.set('serving',servingMaterial());
    const spill=dropCoffee(release,materials.get('serving'),groundAt,blocked,impact);
    if(item){spill.group.name='Thrown container';spill.group.userData.item=item;}
    add({mesh:spill.group,spill,resting:false});
  }
  function toss(key,origin,angle,room){
    const base=portionBase(key),product=groceries[base];
    if(!room && base==='cup' && portionLevel(key)===0){
      dropCup({grip:origin,rotation:new THREE.Quaternion().setFromAxisAngle(up,angle),
        vx:Math.sin(angle)*3.6,vz:Math.cos(angle)*3.6,vy:2.2,empty:true},key);
      return;
    }
    const keepsake=key.startsWith('nyc-mug-') && keptEdition(key);
    const geometry=keepsake?null:product?packageGeometry(base,false,0):servingGeometry(key);
    const surface=base.startsWith('drink-togo-')?'sleeve':product?(product.marketTile!=null?'market':product.shape==='bottle'?'bottle':'printed'):'serving';
    if(!materials.has(surface))materials.set(surface,product?packageMaterial(false,surface==='bottle'?'grocery-water':base):servingMaterial(surface==='sleeve'));
    const mesh=keepsake?keepsakeMesh(keepsake):new THREE.Mesh(geometry,materials.get(surface));
    mesh.name='Thrown container';mesh.userData.item=key;
    mesh.position.copy(origin);mesh.rotation.y=angle;mesh.layers.set(room?roomLayer:0);
    add({mesh,keepsake,material:breakableWare(key),roomId:room?.place.id,forward:new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)),speed:3.6,vy:2.2,resting:false});
  }
  function update(dt,room){
    for(let i=throws.length-1;i>=0;i--){
      const t=throws[i],{mesh,forward}=t,p=mesh.position;
      mesh.visible=t.roomId===room?.place.id;
      if(t.pieces){
        if(dt && t.pieces.step(dt,room,groundAt,blocked)){release(t);throws.splice(i,1);}
        continue;
      }
      if(t.resting || !mesh.visible || !dt)continue;
      if(t.spill){t.resting=t.spill.update(dt);continue;}
      const step=t.speed*dt,x=p.x+forward.x*step,z=p.z+forward.z*step;
      const radius=t.material?(mesh.userData.item.startsWith('plate-')?.105:.038):0;
      const range=step+radius;
      const along=room?roomRayDistance(room,p,forward,range):blocked(x,p.y,z)?0:range;
      if(step && along<range){
        if(t.material){
          p.addScaledVector(forward,Math.max(0,along-radius));shatter(t,true);continue;
        }
        t.speed=0;
      }else p.set(x,p.y,z);
      const rise=(t.vy-4.9*dt)*dt;t.vy-=9.8*dt;
      const floor=room?room.floor:groundAt(p.x,p.z,p.y);
      const travel=room?roomRayDistance(room,p,rise>0?up:down,Math.abs(rise)):Math.abs(rise);
      if(rise<0 && (travel< -rise || p.y+rise<=floor+.002)){
        if(t.material){
          p.y=Math.max(floor,p.y-travel)+.012;shatter(t,false);continue;
        }
        // Bounds include the cup base or packet creases below its model origin.
        mesh.rotation.x=0;
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
        p.y=Math.max(floor,p.y-travel)+.002-mesh.geometry.boundingBox.min.y;
        t.resting=true;
      }else{
        p.y+=Math.sign(rise)*travel;mesh.rotation.x+=4*dt;
        if(travel<rise){
          if(t.material){p.y-=.03;shatter(t,true);}
          else t.vy=0;
        }
      }
    }
  }
  return {toss,dropCup,update};
}

export function createFoodHand(camera,scene,layer){
  const food=carriedItems(1),group=food.group,hand=viewHand(),origin=new THREE.Vector3();
  const fork=new THREE.Group(),eatingHand=viewHand(),bite=new THREE.Group();
  for(const part of group.children.filter(node=>node.name==='fork'))fork.add(new THREE.Mesh(part.geometry,part.material));
  const portion=group.getObjectByName('morsel');
  const morsel=new THREE.Mesh(portion.geometry,portion.material);
  morsel.visible=false;fork.add(morsel);
  const prongs=new THREE.Vector3(),direction=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  eatingHand.group.scale.z=-1;
  eatingHand.group.rotation.set(-1.3,.66,.16,'YXZ');
  bite.add(fork,eatingHand.group);bite.visible=false;
  group.add(hand.group,bite);group.traverse(p=>p.layers.set(layer));group.visible=false;
  if(!camera.parent)scene.add(camera);
  camera.add(group);
  const placeDrink=holdViewDrink(group,hand);
  let previous;
  return (id,tone,lift=0,eating=false,payment=0)=>{
    group.visible=Boolean(id && food.ensure(id));
    if(!group.visible)return;
    camera.layers.enable(layer);
    const changed=previous!==id;
    if(changed){food.begin();food.add(id,origin,0);previous=id;}
    if(placeDrink(coffeeVessel(id),lift)){
      bite.visible=morsel.visible=false;
      return;
    }
    const style=gripForItem(id);
    hand.pose(style,style==='pinch'?'index_03_l':'middle_01_l');
    if(changed){
      const support=style==='support',thin=style==='pinch';
      // Palm normal (+X) faces the load. Under a plate +X points up,
      // while around a mug the knuckles travel past its far side.
      hand.group.rotation.set(0,-.52,support?Math.PI/2:-.14,'YXZ');
      hand.group.rotateX(support?-1.43:-1.26);
      const item=groceries[portionBase(id)],bottom=item?-groceryGrip(item):0;
      if(support)hand.group.position.set(-.075,bottom-.018,.086);
      else if(thin)hand.group.position.set(-.007,.006,.004);
      else hand.group.position.set(-.040,-.004,-.014);
    }
    bite.visible=Boolean(eating && style==='support' && id.startsWith('plate-'));
    morsel.visible=Boolean(eating?.loaded && (bite.visible || id==='fork'));
    if(morsel.visible){
      const parent=bite.visible?fork:group;
      if(morsel.parent!==parent)parent.add(morsel);
      morsel.material.color.setHex(eating.color);
    }
    if(bite.visible){
      eatingHand.pose('pinch','index_03_l');
      // Touch the serving, lift the fork toward the mouth, then return it
      // to the same spot while the support hand holds the dish level.
      prongs.set(.008+.085*lift,.047+.055*Math.sin(Math.PI*lift)-.025*lift,.006+.34*lift);
      direction.set(-.66+.18*lift,-.48+1.05*lift,-.63+1.23*lift).normalize();
      fork.quaternion.setFromUnitVectors(up,direction);
      bite.position.copy(prongs).addScaledVector(direction,-.126);
      eatingHand.group.position.set(.006,-.004,.001);
      lift=0;
    }
    group.position.set(-.102+.08*lift,-.12+.085*lift,-.42+.20*lift);
    if(id==='cash' || id==='card'){
      group.position.z-=.18*payment;group.position.y+=.06*payment;
    }
    group.rotation.set(.02+(style==='support'?0:.46)*lift,.14,-.045);
  };
}
