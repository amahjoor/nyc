import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BufferGeometry,Float32BufferAttribute,Quaternion,Vector3,Mesh,Raycaster} from '../dist/vendor/three.module.min.js';
import {crowdsSeat,benchPlaces,makeSeatRoom,trackScanPiece} from '../dist/scan-seating.js';
import {seatApproach} from '../dist/seating.js';
import {Simulation} from '../dist/simulation.js';

function furniture(){
  const name='outdoor_table_chair_set_01',base='../dist/assets/scans/'+name+'/'+name;
  const gltf=JSON.parse(readFileSync(new URL(base+'.gltf',import.meta.url)));
  const bytes=readFileSync(new URL(base+'.bin',import.meta.url));
  const pieces=[],table={};
  for(const node of gltf.nodes){
    const part=node.name.slice(name.length+1),mesh=gltf.meshes[node.mesh];
    const pos=gltf.accessors[mesh.primitives[0].attributes.POSITION],view=gltf.bufferViews[pos.bufferView];
    const start=(view.byteOffset||0)+(pos.byteOffset||0);
    const xyz=Array.from({length:3*pos.count},(_,i)=>bytes.readFloatLE(start+4*i));
    const shape=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(xyz,3));
    const idx=gltf.accessors[mesh.primitives[0].indices],indices=gltf.bufferViews[idx.bufferView];
    const indexStart=(indices.byteOffset||0)+(idx.byteOffset||0);
    shape.setIndex(Array.from({length:idx.count},(_,i)=>bytes.readUInt16LE(indexStart+i*2)));
    shape.applyQuaternion(new Quaternion(...(node.rotation||[0,0,0,1])));
    shape.translate(...(node.translation||[0,0,0]));
    makeSeatRoom(shape,part);
    shape.computeBoundingBox();
    const {x,z}=shape.boundingBox.getCenter(new Vector3());
    const body={x,z,y:0,id:part,height:.86,kind:part==='table'?'cafe-table':'chair',radius:.2,draw(){}};
    trackScanPiece(body,part,0,1,table);
    pieces.push({body,shape});
  }
  return pieces;
}

test('both sidewalk seats face away from their scanned backs, with space for legs under the table',()=>{
  const seats=furniture().filter(p=>p.body.seat);
  assert.equal(seats.length,2);
  for(const {body:{seat},shape} of seats){
    const points=shape.attributes.position,s=Math.sin(seat.heading),c=Math.cos(seat.heading);
    const ray=new Raycaster(new Vector3(seat.x,.6,seat.z),new Vector3(0,-1,0));
    const [slat]=ray.intersectObject(new Mesh(shape),false);
    assert.ok(slat && Math.abs(slat.point.y+.006-seat.seatHeight)<.008);
    let back=0;
    for(let i=0;i<points.count;i++){
      const x=points.getX(i)-seat.x,z=points.getZ(i)-seat.z,y=points.getY(i)+.006;
      if(y>.78){assert.ok(x*s+z*c<-.22);back++;}
    }
    assert.ok(back>10);
    const dx=seat.table.x-seat.x,dz=seat.table.z-seat.z;
    assert.ok(dx*s+dz*c>.56 && dx*s+dz*c<.74);
    assert.ok(Math.abs(dx*c-dz*s)<.16);
  }
});

test('the current chair, player and standing transition follow a rotated seat after the block reloads',()=>{
  const sim=new Simulation({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},roads:[],buildings:[],spawn:{x:0,z:0,angle:0}});
  const street=sim.streetObjects;
  const load=()=>street.replace('scans',furniture().map(p=>p.body));
  const shift=(dx,yaw,rest=1,tilt=0)=>street.applyPose('chair_01',[dx,-.2,0,tilt,1,0,0,0,0,0,0,0,rest,yaw]);
  const step=()=>{for(let i=0;i<125;i++)sim.step({},1/60);};
  load();
  shift(.27,.73,0);
  assert.equal(sim.sit(street.byId.get('chair_01').seat),false);
  shift(.27,.73);
  street.replace('scans',[]);
  load();
  const anchor=street.byId.get('chair_01').seat;
  assert.ok(sim.sit(anchor));
  step();
  shift(.29,.9);
  step();
  assert.equal(sim.seat.weight,1);
  assert.ok(Math.hypot(anchor.x-sim.player.x,anchor.z-sim.player.z)<1e-6);
  assert.ok(Math.abs(Math.sin(sim.player.angle-anchor.heading))<1e-6);
  assert.ok(sim.stand());
  step();
  assert.equal(sim.seat,null);
  shift(.29,.9,1,1.5);
  assert.equal(sim.sit(anchor),false);
});

test('a bin or planter cannot overlap the next shop’s chairs or their table',()=>{
  const seats=furniture().map(q=>q.body.seat).filter(Boolean);
  const body={radius:.21,x:0,y:0,z:0,half:.32,tx:1,tz:0};
  for(const q of [seats[0],seats[1],seats[0].table]){
    assert.ok(crowdsSeat({...body,x:q.x+.77,z:q.z},seats));
    assert.ok(!crowdsSeat({...body,x:q.x+1.5,z:q.z},seats));
    assert.ok(!crowdsSeat({...body,x:q.x,z:q.z,y:3},seats));
  }
});

test('a bench offers two places on the pavement side only',()=>{
  const [a,b]=benchPlaces({x:13,z:-14,y:7},Math.PI/2,1);
  assert.ok(Math.abs(a.z-b.z)>.5);
  assert.equal(a.y,7);
  assert.ok(a.seatHeight>.46 && a.seatHeight<.48);
  assert.equal(seatApproach({x:12,z:a.z},a),null);
  assert.ok(seatApproach({x:14,z:a.z},a));
});
