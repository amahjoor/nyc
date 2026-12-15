// Sidewalk cafes: tables and chairs outside the restaurants licensed for them.
//
// Which addresses have a sidewalk cafe is the city's Dining Out NYC licences
// (scripts/build-dining.mjs). A licence does not say how many tables there
// are or where along the building they stand, so a short row is set against
// the street wall nearest the licensed address, with a planter at each end.
// Licences for seating in the roadway are bundled but not drawn: a cabin in
// the parking lane would stand where the game parks cars.
import * as THREE from './vendor/three.module.min.js';
import { servingFor } from './food-catalog.js';
import { menuFor } from './menu.js';
import { KIND, wallFinder } from './places.js';
import { cafeChair,cafeTable,cafeBox,cafeSurface,marbleHeight,cupPlace } from './cafe-furniture.js';
import { patioBreeze } from './patio-garden.js';
import { propId } from './street-objects.js';
import { propInstance } from './prop-instance.js';
import { coffeeVessel } from './drink-motion.js';
import { drinkAtSeat } from './service-timing.js';
import { cornerFront, DOOR } from './room.js';

const CELL = 256;
/** How far apart tables stand along the wall, how far out from it, and the most in one row. */
export const CAFE = { pitch: 1.9, out: 1.05, most: 5, seatHeight: .47 };

/** The licensed addresses, from dining.json. */
export function createDining(data = null) {
  const grid = new Map();
  for (const [x, z, kind] of data?.dining || []) { const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push({ x, z, roadway: kind === 1 }); }
  return {
    count: data?.dining?.length || 0,
    /** Those within `radius` of (x, z), as { x, z, roadway }. */
    near(x, z, radius = 200) {
      const found = [];
      for (let gx = Math.floor((x - radius) / CELL); gx <= Math.floor((x + radius) / CELL); gx++) for (let gz = Math.floor((z - radius) / CELL); gz <= Math.floor((z + radius) / CELL); gz++) {
        for (const cafe of grid.get(`${gx},${gz}`) || []) if (Math.hypot(cafe.x - x, cafe.z - z) <= radius) found.push(cafe);
      }
      return found;
    },
  };
}

/**
 * Where each sidewalk cafe's row of tables stands: { x, z, tx, tz, nx, nz, tables },
 * centred at (x, z) on the wall, running along (tx, tz), with (nx, nz) out over
 * the sidewalk. `footprints` is places.js indexFootprints().
 */
export function planDining(points, footprints, isStreet, { fronts = [] } = {}) {
  const walls = wallFinder(footprints, isStreet), rows = [], taken = new Set();
  const facades = new Map();
  for (const front of fronts) {
    if (!facades.has(front.building)) facades.set(front.building, []);
    const faces=facades.get(front.building);
    faces.push(front);
    for(const edge of front.returns||[])faces.push(cornerFront(front,edge));
  }
  for (const point of points) {
    if (point.roadway) continue;
    let best = null;
    const candidates = new Set(footprints.near(point.x, point.z, 22)), inside = footprints.at(point.x, point.z);
    if (inside) candidates.add(inside);
    for (const building of candidates) for (const wall of walls(building)) {
      const t = Math.max(0, Math.min(1, ((point.x - wall.a[0]) * wall.tx + (point.z - wall.a[1]) * wall.tz) / wall.length)), x = wall.a[0] + wall.tx * wall.length * t, z = wall.a[1] + wall.tz * wall.length * t, distance = Math.hypot(x - point.x, z - point.z);
      if (distance < 22 && (!best || distance < best.distance)) best = { building, wall, t, distance };
    }
    if (!best || best.wall.length < CAFE.pitch * 2 || taken.has(best.wall)) continue;
    const { wall } = best, center = best.t * wall.length, clearance = DOOR/2+.55;
    let tenant, gap=9;
    const doors = (facades.get(best.building) || []).flatMap(front => {
      const dx = front.x-wall.a[0], dz = front.z-wall.a[1], along = dx*wall.tx+dz*wall.tz;
      if(front.nx*wall.nx+front.nz*wall.nz<=.99 || Math.abs(dx*wall.nx+dz*wall.nz)>=.1 ||
         along<0 || along>wall.length)return [];
      // Match the licensed point to the nearest café frontage before
      // setbacks. Side glass counts for the menu but adds no second door.
      const distance=Math.abs(along-center);
      const edge=Math.max(0,distance-(front.width||0)/2);
      if(distance<9 && edge<gap && (!front.side || edge<clearance) &&
          ['food','dining','cafe','bar'].includes(KIND[front.place?.kind]?.group)){
        tenant=front.place;gap=edge;
      }
      return front.side?[]:[along];
    }).sort((a,b)=>a-b);
    let low = 0, space = null;
    for (const door of [...doors, wall.length+clearance]) {
      const high = door-clearance;
      const tables = Math.min(CAFE.most, Math.floor((high-low-1) / CAFE.pitch));
      const half = tables*CAFE.pitch/2+.5;
      if (tables > 0) {
        const along = Math.max(low+half,Math.min(high-half,center));
        if (!space || tables > space.tables || tables === space.tables && Math.abs(along-center)<Math.abs(space.along-center))
          space = {along,tables};
      }
      low = Math.max(low,door+clearance);
    }
    if (!space) continue;
    taken.add(wall);
    const {along,tables} = space;
    rows.push({ x: wall.a[0] + wall.tx * along, z: wall.a[1] + wall.tz * along, tx: wall.tx, tz: wall.tz, nx: wall.nx, nz: wall.nz, tables, tenant });
  }
  return rows;
}

/**
 * The chairs of a row: where someone sitting on each is, and the way they face,
 * as { x, z, heading }. Two to a table, facing each other across it.
 */
export function seatsOf(row) {
  const seats = [];
  for (let i = 0; i < row.tables; i++) for (const side of [-1, 1]) {
    const along = (i - (row.tables - 1) / 2) * CAFE.pitch + side * .58;
    seats.push({ x: row.x + row.tx * along + row.nx * CAFE.out, z: row.z + row.tz * along + row.nz * CAFE.out, heading: Math.atan2(-row.tx * side, -row.tz * side), seatKind: 'chair', seatHeight: CAFE.seatHeight });
  }
  return seats;
}

const houseDrinks=[
  ['drink-espresso','drink-cappuccino','drink-iced-coffee','drink-latte'],
  ['mug','drink-lemonade','drink-iced-tea','drink-orange-juice'],
  ['drink-iced-coffee','drink-tea','drink-matcha','cup'],
];

function patioMenu(row,seed){
  if(row.tenant){
    const drinks=menuFor(row.tenant).map(item=>servingFor(item,true)).filter(id=>
      id==='mug' || id?.startsWith('drink-') && id!=='drink-wine' && id!=='drink-shot');
    return drinks.length?drinks:['drink-water'];
  }
  return houseDrinks[seed%houseDrinks.length];
}

// Project only the next second of traffic. A taxi passing parallel to the
// curb should not empty the patio. A diner who has to leave first unloads
// the cushion and steps sideways through the opening towards the sidewalk.
export function atTable(guest,now,dt,cars,leave){
  const seat=guest.seat,table=seat.table;
  if(guest.absentUntil>now)return false;
  if(!guest.rising){
    const shifted=Math.hypot(seat.x-seat.baseX,seat.z-seat.baseZ)>.32;
    const scattered=seat.tipped || shifted || table.tipped ||
      Math.hypot(table.x-table.baseX,table.z-table.baseZ)>.39;
    if(scattered && !guest.wasHere)return false;
    let from=null,lead=1.18;
    for(const car of cars){
      if(Math.abs(car.x-seat.x)>23 || Math.abs(car.z-seat.z)>23 || Math.abs(car.y-seat.y)>1.35)continue;
      const dx=seat.x-car.x,dz=seat.z-car.z;
      const vx=car.velocityX??car.speed*Math.sin(car.angle);
      const vz=car.velocityZ??car.speed*Math.cos(car.angle);
      const v2=vx*vx+vz*vz;
      if(!(v2>5))continue;
      const speed=Math.sqrt(v2),seconds=((vx*dx+vz*dz)/speed-2.15)/speed;
      if(seconds<-.2 || seconds>lead || Math.abs(dx*vz-dz*vx)>speed*1.53)continue;
      from=car;lead=seconds;
    }
    if(scattered || from || !guest.sitting){
      // Run out of the car's swept path across the curb. Using the
      // position of the oncoming car as a target would send the diner
      // down the same line as the approaching bumper.
      let nx=seat.nx,nz=seat.nz;
      if(from){
        const side=Math.cos(from.angle)*nx-Math.sin(from.angle)*nz;
        if(Math.abs(side)>.48){
          nx=Math.sign(side)*Math.cos(from.angle);
          nz=-Math.sign(side)*Math.sin(from.angle);
        }
      }
      guest.rising={from:{x:guest.x-nx*3,z:guest.z-nz*3},time:0,
        duration:Math.min(.55,Math.max(.224,scattered ? .25:lead*.575)),
        x:guest.x,z:guest.z,heading:guest.heading};
      guest.tableGlass=null;
      guest.suspendCarry=true;
    }else{
      guest.x=seat.x;guest.z=seat.z;guest.heading=seat.heading;guest.y=seat.y;
      guest.wasHere=true;seat.weight=1;
      guest.diningTable=table;
      // Each guest has a place on their half of the marble, between
      // the two folded napkins. A moving top has no stable cup rest.
      if((guest.carry==='cup' || guest.carry==='mug' || guest.carry?.startsWith('drink-')) &&
          !table.moving && !seat.moving){
        if(!seat.cup || seat.topX!==table.x || seat.topZ!==table.z || seat.topY!==table.y || seat.topAngle!==table.heading){
          const angle=seat.originalHeading+(table.heading-table.originalHeading);
          const cup=coffeeVessel(guest.carry);
          // Turn the loop towards the guest’s right shoulder, clear of
          // the sugar dispenser. The straw also starts toward the guest.
          const heading=angle+(cup?.handle?2.263:cup?.straw?Math.PI/2:cup?.sideDish?2.65:0);
          const {along,across}=cupPlace;
          seat.cup=drinkAtSeat({x:table.x-along*Math.sin(angle)-across*Math.cos(angle),
            y:table.y+marbleHeight,z:table.z-along*Math.cos(angle)+across*Math.sin(angle),heading,
            patio:true,contact:0});
          seat.cup.street={x:table.x+3*seat.nx,z:table.z+3*seat.nz};
          seat.topX=table.x;seat.topY=table.y;seat.topZ=table.z;seat.topAngle=table.heading;
        }
        guest.tableGlass=seat.cup;
      }else{
        seat.cup=null;
        guest.tableGlass=null;
      }
    }
  }
  const rise=guest.rising;
  if(rise){
    rise.time+=dt;
    const t=Math.min(1,rise.time/rise.duration),step=t*t*(3-2*t);
    seat.weight=1-step;
    guest.x=rise.x+seat.nx*.897*step;
    guest.z=rise.z+seat.nz*.897*step;
    const turn=Math.atan2(seat.nx,seat.nz)-rise.heading;
    guest.heading=rise.heading+Math.atan2(Math.sin(turn),Math.cos(turn))*step;
    if(t===1){
      leave(guest,rise.from);
      guest.absentUntil=now+90;
      guest.rising=null;guest.suspendCarry=false;guest.sitting=true;guest.wasHere=false;
      seat.weight=1;
      return false;
    }
  }
  return true;
}

/** Keep each row together under the existing ten-parts-per-table budget.
 * The three repeated models each use one instanced draw for the street. */
export function createDiningMesh({scene=null,heightAt=()=>0,capacity=4000,physics=null}={}) {
  const mesh=new THREE.Group(),material=cafeSurface();
  mesh.name='Sidewalk cafes';scene?.add(mesh);
  const tables=Math.floor(capacity/10);
  function batch(name,model,count){
    const attr=new THREE.InstancedBufferAttribute(new Float32Array(count*3),3);
    model.setAttribute('accent',attr);
    const batch=new THREE.InstancedMesh(model,material,count);
    batch.name=name;batch.count=0;batch.castShadow=batch.receiveShadow=true;
    mesh.add(batch);
    return batch;
  }
  const contacts=[],seats=[];
  let bodies=[];
  const tops=batch('Café tables',cafeTable(),tables);
  const chairs=batch('Woven café chairs',cafeChair(CAFE.seatHeight),tables*2);
  const boxes=batch('Sidewalk planters',cafeBox(),tables*2);
  const shade=boxes.customDepthMaterial=new THREE.MeshDepthMaterial({
    side:THREE.DoubleSide,depthPacking:THREE.RGBADepthPacking});
  shade.onBeforeCompile=patioBreeze;
  const matrix=new THREE.Matrix4(),colour=new THREE.Color();
  const flowers=[0xe04368,0xca3347,0xe87339,0x945bbc,0xe85649].map(hex=>new THREE.Color(hex));
  const accents=[0x203433,0x8b332a,0x194d3d,0x273b60];
  function put(item,x,z,angle,point){
    const first=contacts.length;
    matrix.makeRotationY(angle).setPosition(x,heightAt(x,z),z);
    item.setMatrixAt(item.count,matrix);
    const y=matrix.elements[13],planter=item===boxes;
    contacts.push({x,y,z,angle,w:planter?1.09:.562,d:planter?.416:.56,strength:planter?.8:.41,planter});
    if(!planter)for(const u of [-.163,.163])for(const v of [-.163,.163]){
      contacts.push({x:x+u*Math.cos(angle)+v*Math.sin(angle),y,z:z-u*Math.sin(angle)+v*Math.cos(angle),
        angle,w:.184,d:.184,strength:.83});
    }
    if(point)Object.assign(point,{baseX:x,baseZ:z,y,heading:angle,originalHeading:angle});
    if(physics){
      const chair=item===chairs,kind=chair?'chair':planter?'patio-planter':'cafe-table';
      if(!item.geometry.boundingBox)item.geometry.computeBoundingBox();
      const body={id:propId(kind,x,z),kind,x,y,z,radius:chair ? .213:.28,height:item.geometry.boundingBox.max.y};
      if(planter){
        point={};
        Object.assign(body,{half:.391,tx:Math.cos(angle),tz:-Math.sin(angle),height:.58,radius:.197});
      }
      const draw=propInstance(item,item.count,body,matrix);
      const marks=contacts.slice(first);
      point.propId=body.id;
      body.draw=p=>{
        draw(p);
        const heading=angle+(p.yaw||0);
        const floor=y+p.lift-(p.air||0)-body.radius*Math.sin(p.tilt);
        point.x=x+p.dx;point.z=z+p.dz;point.y=floor;point.heading=heading;
        point.moving=!p.settled;point.tipped=p.tilt>.16;
        // Move the five contact patches with the feet. A piece on its
        // side has a broad patch between its base and its far edge.
        const t=Math.sin(p.tilt),reach=body.height*t;
        const centre=marks[0],fade=Math.max(0,1-(p.air||0)*2);
        centre.x=point.x+p.nx*reach*.5;centre.z=point.z+p.nz*reach*.5;centre.y=floor;
        centre.angle=t>.2?Math.atan2(p.nx,p.nz):heading;
        if(planter){
          body.tx=Math.cos(heading);body.tz=-Math.sin(heading);
          centre.d=.416+reach;centre.strength=.79*fade;
          return;
        }
        centre.d=.56+reach;centre.strength=(.41+.14*t)*fade;
        for(let i=0;i<4;i++){
          const foot=marks[i+1],u=i<2?-.163:.163,v=i%2 ? .163:-.163;
          foot.x=point.x+u*Math.cos(heading)+v*Math.sin(heading);
          foot.z=point.z-u*Math.sin(heading)+v*Math.cos(heading);
          foot.y=floor;foot.angle=heading;foot.strength=.83*fade*(1-t);
        }
      };
      bodies.push(body);
    }
    const tint=planter?flowers[Math.abs(Math.round(x*17+z*31))%flowers.length]:colour;
    if(item===tops)item.geometry.attributes.accent.setXYZ(item.count++,0,0,0);
    else item.geometry.attributes.accent.setXYZ(item.count++,tint.r,tint.g,tint.b);
  }
  // Use only marks that were actually submitted with this frame's
  // guests. A vacated seat or a lifted cup leaves no spot behind.
  const shades=tops.geometry.attributes.accent;
  shades.setUsage(THREE.DynamicDrawUsage);
  function placeShadows(){
    let dirty=false;
    for(const seat of seats){
      const mark=seat.cup,i=seat.shadeIndex;
      const contact=mark?.contact||0;
      if(shades.array[i]!==contact){shades.array[i]=contact;dirty=true;}
      if(mark)mark.contact=0;
    }
    if(dirty)shades.needsUpdate=true;
  }
  let drawn=0;
  return {
    mesh,contacts,seats,atTable,placeShadows,
    get parts(){return drawn;},
    update(rows){
      let whole=0;
      drawn=0;contacts.length=0;seats.length=0;bodies=[];
      for(const batch of mesh.children)batch.count=0;
      for(const row of rows){
        const cost=row.tables*10+4;
        if(row.tables<1 || drawn+cost>capacity)break;
        const {x,z,tx,tz,nx,nz}=row,angle=Math.atan2(nx,nz);
        colour.setHex(accents[Math.abs(Math.round(x*3+z*7))%accents.length]);
        const places=[];
        for(let i=0;i<row.tables;i++){
          const along=(i-(row.tables-1)*.5)*CAFE.pitch;
          const table={x:x+tx*along+nx*CAFE.out,z:z+tz*along+nz*CAFE.out};
          put(tops,table.x,table.z,angle,table);
          places.push(table);
        }
        const seed=Math.abs(Math.round(x*31+z*17));
        const drinks=patioMenu(row,seed);
        let n=0;
        for(const seat of seatsOf(row)){
          // Stagger the orders on facing chairs. Reloading the block
          // or looking away and back keeps every order on its own seat.
          const drink=drinks[(Math.floor(seed/3)+n+Math.floor(n/4))%drinks.length];
          const shadeIndex=(seats.length>>1)*3+(Math.sin(seat.heading-angle)>0?0:1);
          Object.assign(seat,{table:places[n++>>1],nx,nz,drink,venue:row.tenant?.kind,shadeIndex});
          put(chairs,seat.x,seat.z,seat.heading,seat);
          seats.push(seat);
        }
        // Planters span the sidewalk, perpendicular to the row.
        const end=row.tables*CAFE.pitch*.5+.25;
        for(const side of [-1,1])put(boxes,x+tx*side*end+nx*CAFE.out,z+tz*side*end+nz*CAFE.out,
          angle+side*Math.PI*.5);
        whole++;
        drawn+=cost;
      }
      physics?.replace('patio',bodies);
      for(const batch of mesh.children){
        batch.instanceMatrix.needsUpdate=true;
        batch.geometry.attributes.accent.needsUpdate=true;
        if(batch.count)batch.computeBoundingSphere();
      }
      return whole;
    },
    dispose(){
      physics?.replace('patio',[]);
      for(const batch of mesh.children){batch.geometry.dispose();batch.dispose();}
      shade.dispose();material.dispose();mesh.removeFromParent();
    },
  };
}
