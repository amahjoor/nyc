// The parcel data and saved layouts are shared with the indoor view.
// Only two houses expose rooms to the street. Build one floor per frame
// and put the shutters back before releasing a room or changing blocks.
import * as THREE from './vendor/three.module.min.js';
import {shared} from './gfx-common.js';
import {homePlan} from './home-plans.js';
import {buildPremises,sign} from './home-interiors.js';
import {houseMaterial,houseGeometry} from './house-front.js';
import {roomPoint} from './room.js';

export function thresholdHeight(door,plan,ground){
  // The floor must clear the sidewalk and high rear corners of a sloping lot.
  let base=ground(door.x+door.nx,door.z+door.nz);
  for(const a of [-plan.width/2,0,plan.width/2])for(const b of [0,plan.depth/2,plan.depth])
    base=Math.max(base,ground(...roomPoint(plan,a,b)));
  return base+.18;
}

function floorPlan(b,home,level,keys){
  const plan=homePlan(home,level,keys.layout(home,level));
  return Object.assign(plan,{x:b.x,z:b.z,nx:b.nx,nz:b.nz,tx:b.tx,tz:b.tz});
}

// Fixed supports use the street's usual capsule grid. Stairs have open
// ends so walking up them doesn't require a vault or an interaction.
function supports(b,floor,s){
  const bodies=[];
  for(const side of [-1,1]){
    function add(name,a,q,radius,half,height,slope=0){
      const [x,z]=roomPoint(b,s.a+a*side,-q);
      bodies.push({id:b.id+':'+name+side,kind:'stoop',x,z,tx:b.nx,tz:b.nz,
        y:floor-s.depth,radius,half,height:s.depth+height,slope,fixed:true});
    }
    if(s.posts)add('column',.686,.718,.086,0,2.5);
    if(s.steps>2){
      const half=(s.steps-1)*s.run*.5;
      add('rail',.723,.715+half,.039,half,.93-(s.steps-1)*s.step*.5,-s.step/s.run);
      add('base',.723,.565,.039,.15,.93);
    }
  }
  return bodies;
}

export function createHomeStreet(scene,ground,keys,objects){
  const material=houseMaterial(),houses=new Map();
  function open(b){
    const home=b.homes[0],plan=floorPlan(b,home,0,keys);
    const floor=thresholdHeight(b,plan,ground);
    const threshold=floor-ground(...roomPoint(b,plan.frontDoor.a,-.91));
    const {structure,panes,shutterEnds,stoop}=houseGeometry(b,plan,threshold);
    const group=new THREE.Group(),shutters=new THREE.Mesh(panes,material);
    const front=new THREE.Mesh(structure,material);
    front.name='House front and entry';front.receiveShadow=true;
    shutters.name='Window shutters';
    const number=sign(b.address.split(' ')[0],.66,.148,'#262721','#fff0c4');
    number.position.set(plan.frontDoor.a,2.246,-.438);number.rotation.y=Math.PI;
    group.position.set(b.x,floor,b.z);group.rotation.y=Math.atan2(-b.tz,b.tx);
    group.name=b.address;
    group.add(front,shutters,number);scene.add(group);
    const rooms=[];
    function clear(){
      for(const room of rooms)room.dispose();
      rooms.length=0;
      shutters.visible=true;panes.setDrawRange(0,Infinity);
    }
    function furnish(pack){
      const level=rooms.length;
      if(level>=Math.min(3,home.stories))return false;
      const plan=floorPlan(b,home,level,keys);
      // Keep the actual street room, right down to placed furniture,
      // window fittings and the partition behind the room. Do not render
      // the private stairwell, kitchen or back rooms from the street.
      const back=plan.rooms[0].back;
      plan.stairs=null;plan.streetPreview=true;
      plan.things=plan.things.filter(t=>t.kind==='wall'||t.b-t.d*.5<=back+.04);
      // Carry the real hall back to the same door visible inside.
      plan.rooms=[plan.rooms[0],plan.rooms.at(-1)];
      const view=buildPremises(plan,floor+level*home.rise,pack,[],null,0);
      view.group.name='Street view · '+home.name+' · '+(level+1);
      scene.add(view.group);rooms.push(view);
      const offset=shutterEnds[rooms.length];
      panes.setDrawRange(offset,panes.index.count-offset);
      shutters.visible=offset<panes.index.count;
      return true;
    }
    const fixtures=supports(b,floor,stoop);
    if(fixtures.length)objects?.replace(group,fixtures);
    return {b,plan,group,home,floor,stoop,rooms,clear,furnish,revision:keys.revision,
      dispose(){
        if(fixtures.length)objects?.replace(group,[]);
        clear();group.removeFromParent();
        structure.dispose();panes.dispose();
        number.geometry.dispose();number.material.map.dispose();number.material.dispose();
      }};
  }
  function update(entries,p,active,pack){
    const uniforms=shared.uNycHouses.value;
    shared.uNycHouseCount.value=0;
    if(!entries.length && !houses.size)return;
    const seen=new Set(),close=[];
    for(const b of entries){
      if(!b.homes?.[0].whole)continue;
      const dx=p.x-b.x,dz=p.z-b.z,range=Math.hypot(dx,dz);
      if(range>104)continue;
      seen.add(b.id);
      let house=houses.get(b.id);
      if(!house){house=open(b);houses.set(b.id,house);}
      house.group.visible=b.id!==active?.source.id;
      if(house.revision!==keys.revision){house.clear();house.revision=keys.revision;}
      if(!house.group.visible || dx*b.nx+dz*b.nz<-.6 || range>40)continue;
      house.distance=range-(house.rooms.length?4:0);
      close.push(house);
    }
    close.sort((a,b)=>a.distance-b.distance);
    close.length=Math.min(close.length,uniforms.length/2);
    for(const [id,house] of houses){
      if(!seen.has(id)){house.dispose();houses.delete(id);}
      else if(house.rooms.length && !close.includes(house))house.clear();
    }
    let built=false;
    for(const house of close){
      if(!built)built=house.furnish(pack);
      const {b,home,floor,rooms}=house;
      if(!rooms.length)continue;
      const i=2*shared.uNycHouseCount.value++;
      uniforms[i].set(b.x,floor,b.z,home.width/2-.024);
      uniforms[i+1].set(b.nx,b.nz,home.rise*(rooms.length-1)+rooms[0].plan.ceiling+.07,rooms[0].plan.rooms[0].back+.18);
    }
  }
  // Interpolate between the centers of consecutive treads, with a level
  // landing by the door. A passing bridge keeps its own walking surface.
  function surfaceAt(x,z,elevation){
    if(!houses.size)return elevation;
    for(const {b,floor,stoop:s} of houses.values()){
      const dx=x-b.x,dz=z-b.z;
      if(Math.abs(dx)>5 || Math.abs(dz)>5 || elevation>=floor || elevation<floor-s.depth-.8)continue;
      const q=dx*b.nx+dz*b.nz,side=Math.abs(dx*b.tx+dz*b.tz-s.a);
      const t=(q-s.landing)/s.run+.5;
      if(q<.04 || t>=s.steps || side>.78+.021*Math.max(0,t))continue;
      // Carry the whole sole onto the landing when the wall limits
      // forward travel. Ease the final step down to the local sidewalk.
      const run=t>=1?t:Math.max(0,(t-.4)/.6);
      const y=run>s.steps-1
        ? elevation+(floor-s.step*(s.steps-1)-elevation)*(s.steps-run)
        : floor-s.step*run;
      // Two-step stoops can also be approached from either side.
      const edge=Math.min(1,(.82+.021*Math.max(0,t)-side)/.16);
      elevation+=Math.max(0,y-elevation)*edge;
    }
    return elevation;
  }
  return {update,surfaceAt};
}
