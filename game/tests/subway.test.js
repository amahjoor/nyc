import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createSubway, createSubwayEntrances, FARE } from '../dist/subway.js';
import { Simulation } from '../dist/simulation.js';
import { createSubwayJourney, fareStation, TRAIN_X, RAMP_FRACTION,TRACK_FLOOR,platformTrainOffset,trackContact,CAR_HALF_LENGTH,CAR_CENTRES } from '../dist/subway-service.js';
import { platformAt, trainLeg, turnBetween, worldPoint } from '../dist/subway-space.js';

const data = JSON.parse(readFileSync(new URL('../dist/transit.json', import.meta.url), 'utf8'));

test('the bundled subway has every station, its lines and its street entrances', () => {
  assert.ok(data.stations.length > 400 && data.stations.length < 520);
  for (const station of data.stations) {
    assert.ok(station.name && /^[A-Z0-9]+( [A-Z0-9]+)*$/.test(station.routes) && station.entrances.length >= 1, station.name);
    for (const [x, z, kind] of station.entrances) assert.ok(Math.abs(x) < 40000 && Math.abs(z) < 40000 && [0, 1, 2].includes(kind) && Math.hypot(x - station.x, z - station.z) < 900, `${station.name}: an entrance is at the station`);
  }
  const named = name => data.stations.filter(station => station.name === name);
  assert.equal(named('34 St-Herald Sq').length, 1); assert.equal(named('34 St-Herald Sq')[0].routes, 'B D F M N Q R W');
  assert.ok(named('14 St-Union Sq')[0].routes.includes('L') && Math.hypot(named('14 St-Union Sq')[0].x - named('34 St-Herald Sq')[0].x, named('14 St-Union Sq')[0].z - named('34 St-Herald Sq')[0].z) > 1200, 'two stations, a mile apart');
  assert.match(data.source.url, /^https:\/\/data\.ny\.gov\/d\//);
});

test('a ride is to any station on a line that stops here, nearest first', () => {
  const subway = createSubway(data), prince = subway.stations.find(station => station.name === 'Prince St');
  assert.deepEqual(prince.lines, ['R', 'W']);
  const near = subway.entrancesNear(300, -85, 60);
  assert.ok(near.length >= 1 && near[0].station === prince && near.every(entrance => Math.hypot(entrance.x - 300, entrance.z + 85) <= 60));
  assert.deepEqual(subway.entrancesNear(350, -150, 5), []);
  const rides = subway.ridesFrom(prince);
  assert.ok(rides.length > 30 && rides.every(ride => ride.lines.every(line => 'RW'.includes(line)) && ride.station !== prince));
  assert.deepEqual(rides.slice(0, 2).map(ride => ride.station.name), ['Canal St', '8 St-NYU']);
  for (let i = 1; i < rides.length; i++) assert.ok(rides[i].distance >= rides[i - 1].distance);
  assert.ok(!rides.some(ride => ride.station.name === 'Spring St'), 'the 6 and the C do not stop at Prince Street');
  const exit = subway.exitOf(rides[0].station);
  assert.ok(rides[0].station.entrances.some(([x, z]) => x === exit.x && z === exit.z));
  assert.ok(FARE > 2 && FARE < 4);
  assert.deepEqual(createSubway(null).entrancesNear(0, 0, 500), []);
});

test('stairs are drawn where the entrances are, along the kerb', () => {
  const scene = new THREE.Scene(), subway = createSubway(data), stairs = createSubwayEntrances({ scene, heightAt: () => 4, facing: () => [1, 0] });
  assert.equal(stairs.update(subway, { x: 300, z: -85 }), true);
  assert.ok(stairs.entrances.length >= 4 && stairs.entrances.every(entrance => entrance.kind === 0));
  const mesh = scene.getObjectByName('Subway stairs'), matrix = new THREE.Matrix4(), at = new THREE.Vector3(), run = new THREE.Vector3(0, 0, 1);
  assert.equal(mesh.count, stairs.entrances.length); assert.equal(scene.getObjectByName('Subway globes').count, mesh.count * 2);
  mesh.getMatrixAt(0, matrix); at.setFromMatrixPosition(matrix); run.transformDirection(matrix);
  assert.ok(at.x === stairs.entrances[0].x && at.y === 4 && Math.abs(run.x - 1) < 1e-6);
  assert.equal(stairs.update(subway, { x: 310, z: -80 }), false, 'nothing is redone for a few steps');
  stairs.dispose(); assert.equal(scene.children.length, 0);
});

test('all four 45 St entrances have twelve descending treads and a landing at concourse level', () => {
  const subway = createSubway(data), station = subway.stations.find(s => s.name === '45 St');
  const stairs = createSubwayEntrances({ heightAt: () => 18, facing: () => [.6,.8] });
  stairs.update(subway, station);
  assert.equal(stairs.entrances.filter(e => e.station === station).length, 4);
  const mesh = stairs.group.getObjectByName('Subway stairs'), matrix = new THREE.Matrix4();
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  for (const [index, entrance] of stairs.entrances.entries()) {
    if (entrance.station !== station) continue;
    mesh.getMatrixAt(index, matrix);
    const tread = (x,z) => {
      ray.set(new THREE.Vector3(x,.7,z).applyMatrix4(matrix), down);
      return ray.intersectObject(mesh)[0]?.point.y;
    };
    for (const x of [-.5,.5]) {
      let previous = 18;
      for (let i = 0; i < 12; i++) {
        const along = -2.15 + (i + .5) * .32;
        const height = tread(x, along), world = new THREE.Vector3(x,0,along).applyMatrix4(matrix);
        assert.ok(height < previous - .06 && height > previous - .18, 'pavement or a cap must not hide a step');
        assert.ok(Math.abs(height - stairs.surfaceAt(world.x,world.z).elevation) < .001, 'feet rest on the visible tread');
        previous = height;
      }
      assert.ok(Math.abs(tread(x,2) - 16.06) < .01);
    }
  }
  stairs.dispose();
});

test('a survey point at the curb puts the full stairwell on the sidewalk and keeps the surveyed station identity', () => {
  const entrance = {x:4,z:0,kind:0,station:{name:'45 St'}};
  const subway = { entrancesNear: () => [entrance] };
  const edge = { x:0,z:0,tx:0,tz:1,nx:1,nz:0,distance:4 };
  const stairs = createSubwayEntrances({kerbAt:()=>edge});
  stairs.update(subway,entrance);
  const placed = stairs.entrances[0];
  assert.ok(placed.x + .88 < edge.x);
  assert.equal(placed.station,entrance.station); assert.equal(entrance.x,4);
  assert.equal(stairs.surfaceAt(entrance.x,entrance.z),null);
  assert.ok(stairs.surfaceAt(placed.x,placed.z).elevation < -1);
  stairs.dispose();
});

test('a stationary entrance updates its grade, kerb orientation and ground opening as the street streams', () => {
  const subway = { entrancesNear: x => x > 50 ? [] : [{x:3,z:6,kind:0}] };
  let base = 0, heading = [0,1];
  const stairs = createSubwayEntrances({ heightAt: (x,z) => base + .05*x + .1*z, facing: () => heading });
  const here = {x:3,z:6}, mesh = stairs.group.getObjectByName('Subway stairs'), matrix = new THREE.Matrix4();
  const ground = new THREE.MeshStandardMaterial();
  stairs.openings.clip(ground);
  const shader = { ...THREE.ShaderLib.standard, uniforms:{} };
  ground.onBeforeCompile(shader);
  const u = shader.uniforms;
  stairs.update(subway, here, [], 0);
  const kerbs = [];
  base = 14; heading = [1,0];
  assert.ok(stairs.update(subway, here, kerbs, 1));
  mesh.getMatrixAt(0,matrix);
  const corner = new THREE.Vector3(.6,0,1.7).applyMatrix4(matrix);
  assert.ok(Math.abs(corner.y - (base + .05*corner.x + .1*corner.z)) < 1e-5, 'rim follows the slope across the whole footprint');
  const { data: cells, width } = u.stairGrid.value.image;
  const first = width * width * 4;
  assert.deepEqual(Array.from(cells.slice(first,first+2)), [here.x,here.z]);
  assert.ok(Math.abs(cells[first+2] - matrix.elements[13]) < .001);
  assert.ok(Math.abs(cells[first+3] - Math.PI/2) < .001);
  assert.equal(stairs.update(subway, here, kerbs, 1),false);
  stairs.group.visible = false; stairs.update(subway, here, kerbs, 1); assert.equal(u.stairOpen.value,false);
  stairs.group.visible = true; stairs.update(subway, here, kerbs, 1); assert.equal(u.stairOpen.value,true);
  assert.ok(stairs.update(subway, {x:2000,z:1000}, kerbs, 1)); assert.equal(u.stairOpen.value,false);
  ground.dispose(); stairs.dispose();
});

test('a pedestrian can descend, stays inside the retaining walls and can walk back onto the sidewalk', () => {
  const ground = {elevation:5};
  let stairs;
  const sim = new Simulation({ roads:[], buildings:[], bounds:{minX:-80,minZ:-80,maxX:80,maxZ:80},
    spawn:{x:0,z:-3,angle:0}, sampleSurface:(x,z,options) => (options?.mode === 'walk' && stairs?.surfaceAt(x,z)) || ground });
  stairs = createSubwayEntrances({physics:sim.streetObjects,heightAt:()=>ground.elevation});
  stairs.update({entrancesNear:()=>[{x:0,z:0,kind:0}]},sim.player);
  sim.cars = [];
  const walk = (input, seconds) => {
    for (let i = 0; i < 60*seconds; i++) sim.step(input, 1/60);
  };
  // Stop on the landing before its open connection into the fare hall.
  walk({moveZ:1},2.72);
  assert.ok(sim.player.grounded && sim.player.z > 1.5 && sim.player.y < 3.2);
  walk({moveX:1},1.5);
  assert.ok(Math.abs(sim.player.x) < .76 && sim.player.y < 3.2, 'the retaining wall stops a below-grade exit');
  walk({moveZ:-1},4.7);
  assert.ok(sim.player.z < -2.15 && sim.player.grounded);
  assert.equal(sim.player.y,ground.elevation);
  stairs.dispose();
});

test('departures use the scheduled direction, branch and service day, including after midnight', () => {
  const net=createSubway(data), {platforms}=net.table;
  const station=net.stations.find(s=>s.name==='Prince St');
  const noon=2*86400+12*3600, rides=net.table.departures(station,noon);
  const uptown=rides.find(o=>o.route.name==='R' && o.pattern.headsign==='Forest Hills-71 Av');
  assert.ok(uptown.time>=noon);
  assert.deepEqual(uptown.pattern.stops.slice(uptown.index,uptown.index+3).map(id=>platforms[id].name),['Prince St','8 St-NYU','14 St-Union Sq']);
  assert.ok(rides.some(o=>o.route.name==='W'));
  assert.ok(!net.table.departures(station,5*86400+12*3600).some(o=>o.route.name==='W'));
  const a=net.stations.find(s=>s.stops.includes('A55')), branches=net.table.departures(a,noon).filter(o=>o.pattern.route==='A');
  assert.ok(branches.some(o=>o.pattern.stops.includes('A65')) && branches.some(o=>o.pattern.stops.includes('H11')));
  assert.ok(branches.every(o=>!(o.pattern.stops.includes('A65')&&o.pattern.stops.includes('H11'))));
  const overnight=net.table.departures(station,5*86400+65);
  assert.ok(overnight.length && overnight.every(o=>o.time>=5*86400+65));
  assert.ok(overnight.some(o=>o.base<5*86400),'an after-midnight call can originate on the previous service day');
  assert.ok(Object.keys(platforms).every(id=>net.table.stationAt(id)));
});

test('each scheduled leg docks at its two mapped platforms without flipping an occupied car',()=>{
  const checked=new Set();
  for(const pattern of data.patterns){
    assert.ok(pattern.shape);
    assert.equal(pattern.tracks.length,pattern.stops.length-1);
    for(const [i,id] of pattern.tracks.entries()){
      const pair=pattern.stops.slice(i,i+2),key=[id,...pair,pattern.direction].join('/');
      if(checked.has(key))continue;
      checked.add(key);
      const [a,b]=pair.map(stop=>data.platforms[stop]);
      const from=platformAt(a,{},0),to=platformAt(b,{},0);
      const run=trainLeg(data,pattern,i,from,to);
      for(const [time,stop] of [[0,a],[1,b]]){
        const pose=run(time),berth=worldPoint(pose,TRAIN_X,0,12);
        assert.ok(Math.hypot(berth.x-stop.x,berth.z-stop.z)<.001,key);
        assert.ok(Math.abs(turnBetween(pose.angle,stop.angle))<.0001,key);
      }
      let prev=run(0);
      for(let n=1;n<=240;n++){
        const pose=run(n/240);
        assert.ok(pose.distance>prev.distance && Math.abs(turnBetween(prev.angle,pose.angle))<Math.PI/4,key);
        prev=pose;
      }
    }
  }
});

test('both directions of the Q bend under Midtown between Lexington Av/63 St and 57 St-7 Av',()=>{
  for(const [from,to,direction] of [['B08','R14',1],['R14','B08',0]]){
    const pattern=data.patterns.find(p=>p.route==='Q' && p.direction===direction && p.stops[p.stops.indexOf(from)+1]===to && p.stops.includes(from));
    const [a,b]=[from,to].map(s=>data.platforms[s]);
    const i=pattern.stops.indexOf(from),run=trainLeg(data,pattern,i,platformAt(a,{},0),platformAt(b,{},0));
    const mid=worldPoint(run(.5),TRAIN_X,0,12);
    assert.ok(Math.hypot(mid.x-(a.x+b.x)/2,mid.z-(a.z+b.z)/2)>350);
    const track=data.tracks[pattern.tracks[i]];
    let error=Infinity;
    for(let n=2;n<track.length;n+=2){
      const x=track[n-2],z=track[n-1],dx=track[n]-x,dz=track[n+1]-z;
      const f=Math.min(1,Math.max(0,((mid.x-x)*dx+(mid.z-z)*dz)/(dx*dx+dz*dz)));
      error=Math.min(error,Math.hypot(mid.x-x-f*dx,mid.z-z-f*dz));
    }
    assert.ok(error<.01);
    assert.ok(run(.1).distance < run(.2).distance-run(.1).distance);
    const network=createSubway(data),station=network.table.stationAt(from);
    const j=createSubwayJourney(network.table,{station,stop:from},2*86400+12*3600);
    j.enterPaidArea();
    const departure=j.options().find(s=>s.pattern.route==='Q' && s.pattern.direction===direction && s.pattern.stops[s.index+1]===to);
    assert.ok(j.select(departure));
    j.x=-2;j.z=12;j.waitForTrain();j.update(j.remaining);j.update(1);
    j.walk(-2,0);assert.ok(j.aboard);j.update(j.remaining);
    assert.equal(j.phase,'running');
    const metres=network.table.trackLengths[departure.pattern.tracks[departure.index]];
    const speed=metres/(j.duration*(1-RAMP_FRACTION));
    assert.ok(speed<=24.001 && speed/(j.duration*RAMP_FRACTION)<=1.251);
    j.update(j.duration);assert.equal(j.stop,to);
  }
});

test('open-air stairs, station houses and elevators give access without cutting a hole in the street',()=>{
  const net=createSubway(data), views=createSubwayEntrances({facing:()=>[0,1]});
  try{
    for(const example of [
      net.stations.find(station=>station.entrances.some(e=>e[2]===0 && net.table.platforms[e[3]].structure==='Elevated')).entrances.find(e=>e[2]===0),
      ...[1,2].map(kind=>net.stations.flatMap(s=>s.entrances).find(e=>e[2]===kind)),
    ]){
      const [x,z,kind]=example;
      views.update(net,{x,z},[]);
      assert.ok(views.portals.some(p=>p.x===x && p.z===z && p.kind===kind));
      assert.ok(!views.entrances.some(p=>p.x===x&&p.z===z));
      if(kind===0)assert.ok(views.surfaceAt(x,z).elevation>0);
    }
  }finally{views.dispose();}
});

test('an open-cut platform sits below the curb and its street stairs descend into the cutting',()=>{
  const network=createSubway(data),stairs=createSubwayEntrances({heightAt:()=>9});
  try{
    const example=network.stations.flatMap(s=>s.entrances).find(e=>e[2]===0 && network.table.platforms[e[3]].structure==='Open Cut');
    const [x,z,,stop]=example;
    stairs.update(network,{x,z});
    const portal=stairs.entrances.find(e=>e.stop===stop && e.x===x && e.z===z);
    assert.ok(portal && stairs.surfaceAt(x,z).elevation<9);
    const dock=platformAt(network.table.platforms[stop],portal,9);
    assert.ok(dock.open && dock.belowGrade && dock.y<portal.y-4);
    const atGrade=Object.values(network.table.platforms).find(p=>p.structure==='At Grade');
    assert.ok(Math.abs(platformAt(atGrade,{},9).y-9)<1.5);
  }finally{stairs.dispose();}
});


test('missed trains depart, terminal riders alight and SIR fare control is at the two collection stations',()=>{
  const net=createSubway(data), station=net.stations.find(s=>s.stops.includes('902'));
  const entrance=net.entrancesNear(station.x,station.z,800).find(e=>e.station===station);
  const j=createSubwayJourney(net.table,entrance,2*86400+12*3600);
  const until=fn=>{for(let i=0;i<1600&&!fn();i++)j.update(.1);assert.ok(fn());};
  j.enterPaidArea();j.select(j.options().find(o=>o.pattern.route==='GS'));j.waitForTrain();
  j.walk(-.05,0);assert.equal(j.aboard,false);
  until(()=>j.doorsOpen);const missed=j.service;
  until(()=>j.phase==='departing');j.walk(-.05,0);assert.equal(j.aboard,false);
  until(()=>j.phase==='waiting');j.select(j.options().find(o=>o.pattern.route==='GS'));assert.ok(j.service.time>missed.time);
  j.x=-2.5;j.z=12;j.waitForTrain();until(()=>j.doorsOpen);
  j.walk(-2,0);assert.ok(j.aboard);until(()=>j.phase==='running');j.walk(2,0);assert.equal(j.aboard,true);
  until(()=>j.phase==='dwell' && j.doorsOpen);
  j.update(30);assert.ok(j.aboard && j.doorsOpen,'terminal waits for the rider to walk off');
  j.walk(2,0);assert.equal(j.aboard,false);
  until(()=>j.phase==='departing');
  assert.equal(j.platform.name,'Grand Central-42 St');
  assert.equal(j.inside,true);
  for(const name of ['St George','Tompkinsville','Annadale']){
    assert.equal(fareStation(net.stations.find(s=>s.name===name)),name!=='Annadale');
  }
});

test('a station lift carries the same walker down and back up to its street doorway',()=>{
  const subway=createSubway(data), station=subway.stations.find(s=>s.entrances.some(e=>e[2]===1 && subway.table.platforms[e[3]].structure==='Subway'));
  const [x,z,kind,stop]=station.entrances.find(e=>e[2]===1 && subway.table.platforms[e[3]].structure==='Subway');
  const portal={x,y:8,z,kind,stop,station,open:false,angle:Math.PI/2};
  const sim=new Simulation({spawn:{x,z,angle:portal.angle},roads:[],buildings:[],bounds:{minX:x-90,maxX:x+90,minZ:z-90,maxZ:z+90},sampleSurface:()=>({elevation:8})});
  const p=sim.player,element={hidden:true};
  const v=subway.visit(portal,43200,{$:()=>element,sim,interaction:{open:false},chime(){},exit(){sim.subway=null;},
    network:()=>null,turnCamera(){},stairSurface:()=>null});
  sim.subway=v;sim.cars=[];
  for(let i=0;i<45;i++)sim.step({moveX:1},1/60);
  assert.ok(p.y<7 && p.y>5);assert.ok(Math.abs(p.x-x)<.05);
  for(let i=0;i<230;i++)sim.step({moveX:1},1/60);
  assert.ok(p.y<4.8 && p.x>x+1);
  for(let i=0;i<500 && sim.subway;i++)sim.step({moveX:-1},1/60);
  assert.equal(sim.subway,null);assert.equal(p.y,8);assert.ok(Math.abs(p.x-x)<1.3);
});

test('riders step through open doors and retain their cast appearance on the moving train',async()=>{
  const {createSubwayRiders}=await import('../dist/subway-riders.js');
  const net=createSubway(data),station=net.stations.find(s=>s.name==='Prince St'),crowd=createSubwayRiders();
  const entrance=net.entrancesNear(station.x,station.z,200).find(e=>e.station===station);
  const j=createSubwayJourney(net.table,entrance,43200);
  j.enterPaidArea();j.waitForTrain();
  const frame={open:false},group={visible:true,position:{x:20,y:-8,z:40},rotation:{y:0}};
  const view={train:group,station:group};
  crowd.step(j,station,1/60);crowd.draw(view,frame);
  const waiting=crowd.visible.find(a=>!a.aboard && a.localZ===17.4);
  for(let i=0;i<800 && !waiting.aboard;i++){j.update(1/60);crowd.step(j,station,1/60);}
  assert.ok(waiting.aboard);
  view.station={...group,visible:false};
  view.train={...group,position:{x:300,y:-7,z:350}};
  crowd.draw(view,frame);
  assert.ok(crowd.visible.includes(waiting));assert.ok(Math.abs(waiting.x-300)<7);
  assert.ok(!crowd.visible.some(a=>!a.aboard));
});

test('only crossing the moving nose while inside the track counts as a strike',()=>{
  for(const direction of [0,1])for(const dt of [1/15,1/30,1/60,1/120]){
    const sign=direction?-1:1;
    const j={service:{pattern:{direction}},phase:'waiting',remaining:2.9,x:TRAIN_X};
    const previous=platformTrainOffset({...j,remaining:j.remaining+dt}),next=platformTrainOffset(j);
    const leading=direction?CAR_CENTRES[0]-CAR_HALF_LENGTH:CAR_CENTRES.at(-1)+CAR_HALF_LENGTH;
    j.z=leading+(previous+next)/2+sign*.23;
    const hit=trackContact(j,previous,j.x,j.z,dt);
    assert.equal(hit.sign,sign);
    assert.ok(Math.abs(hit.offset-(previous+next)/2)<1e-5);
    assert.ok(hit.speed>16 && hit.speed<18);
    assert.equal(trackContact({...j,x:-2.9},previous,-3.63,j.z,dt),null,'cleared the lip before contact');
    assert.equal(trackContact({...j,x:-3.63},previous,-2.9,j.z,dt),null,'late step misses the nose');
    assert.equal(trackContact({...j,z:j.z-sign*4},previous,j.x,j.z-sign*3,dt),null,'behind the nose for the entire step');
    assert.equal(trackContact({...j,aboard:true},previous,j.x,j.z,dt),null);
    assert.equal(trackContact(j,next,j.x,j.z,dt),null);
    assert.equal(trackContact(j,previous,j.x,j.z,0),null);
    assert.equal(trackContact({...j,impact:hit},previous,j.x,j.z,dt),null);
  }
});

test('walking over the edge drops to the track floor and an approaching train triggers WASTED in either direction',()=>{
  const network=createSubway(data),station=network.stations.find(s=>s.name==='Prince St');
  const entry=network.entrancesNear(station.x,station.z,200).find(e=>e.station===station);
  for(const direction of [0,1]){
    const portal={...entry,y:8,angle:0,open:false};
    const frame=platformAt(network.table.platforms[entry.stop],portal,8);
    const sim=new Simulation({roads:[],buildings:[],bounds:{minX:-40000,maxX:40000,minZ:-40000,maxZ:40000},
      spawn:worldPoint(frame,-3.2,0,17),sampleSurface:()=>({elevation:8})});
    sim.endingSeconds=3;sim.cars=[];
    const v=network.visit(portal,43200,{sim,$:()=>({}),interaction:{},turnCamera(){},chime(){},resolveExit:()=>portal});
    sim.subway=v;
    const j=v.journey;
    j.enterPaidArea();
    j.select(j.options().find(s=>s.pattern.direction===direction && s.pattern.stops[s.index]===entry.stop));
    assert.equal(j.service.pattern.direction,direction);
    j.x=-3.15;j.z=17;j.remaining=15;
    Object.assign(sim.player,worldPoint(frame,j.x,0,j.z));
    const dx=-Math.cos(frame.angle),dz=Math.sin(frame.angle);
    for(let n=0;n<65;n++)sim.step({moveX:dx,moveZ:dz},1/60);
    assert.ok(j.onTrack && !j.aboard);
    assert.ok(sim.player.y<frame.y-1 && sim.player.grounded);
    assert.equal(sim.health,100);
    j.waitForTrain();
    for(let n=0;n<300 && !sim.ending;n++)sim.step({},1/60);
    assert.equal(sim.ending?.kind,'wasted');assert.match(sim.ending.line,/subway train/i);
    assert.ok(sim.player.reaction?.train && j.impact);
    const face=direction?CAR_CENTRES[0]-CAR_HALF_LENGTH:CAR_CENTRES.at(-1)+CAR_HALF_LENGTH;
    const sign=direction?-1:1;
    let airborne=false,rolling=false;
    const start=j.z;
    for(let i=0;i<115;i++){
      sim.step({},1/60);
      const p=sim.player,r=p.reaction;
      assert.ok(r?.train && !r.recover);
      airborne||=!p.grounded;
      rolling||=r.roll?.phase>.1 && r.roll.phase<.95;
      assert.ok((j.z-face-platformTrainOffset(j))*sign>.2,'nose stays behind the body');
      assert.ok(p.y>=frame.y+TRACK_FLOOR-1e-5 && p.y<frame.y+.01);
      const view=v.impactView(p);
      assert.ok(Number.isFinite(view.eye.x) && view.focus.y>p.y);
      assert.ok(Math.hypot(view.eye.x-p.x,view.eye.z-p.z)<5);
    }
    assert.ok(airborne && rolling);
    assert.ok((j.z-start)*sign>1.4);
    assert.equal(j.impact.velocity,0);
    assert.equal(sim.player.reaction.clip,'lying');
    assert.equal(sim.player.grounded,true);
    assert.equal(sim.player.y,frame.y+TRACK_FLOOR);
  }
});

test('a car wall blocks boarding, open doorways preserve position along the platform, and the track has a climb-out',()=>{
  const network=createSubway(data),station=network.stations.find(s=>s.name==='Prince St');
  const j=createSubwayJourney(network.table,{station,stop:station.stops[0]},43200);
  j.enterPaidArea();j.phase='dwell';j.duration=10;j.remaining=7;
  j.x=-3.18;j.z=14;j.walk(-1,0);
  assert.equal(j.aboard,false);assert.equal(j.onTrack,false);
  j.z=12.24;j.walk(-.5,0);
  assert.equal(j.aboard,true);assert.equal(j.z,12.24);
  j.walk(.6,0);assert.equal(j.aboard,false);assert.equal(j.z,12.24);
  j.remaining=.15;j.walk(-1,0);assert.equal(j.onTrack,false);
  j.phase='waiting';j.remaining=40;j.walk(-1,0);assert.ok(j.onTrack);
  j.walk(1,0,-1.18);assert.ok(j.onTrack);
  j.z=39;j.walk(1,0,-1.18);assert.equal(j.onTrack,false);
});

test('E climbs to a free platform landing and stops there, including at both track ends',()=>{
  const network=createSubway(data),station=network.stations.find(s=>s.name==='Prince St');
  const [x,z,kind,stop]=station.entrances.find(e=>e[2]===0);
  const portal={x,z,y:8,angle:.815,station,kind,stop,open:false};
  const frame=platformAt(network.table.platforms[stop],portal,8);
  function make(start,x=TRAIN_X){
    const sim=new Simulation({roads:[],buildings:[],bounds:{minX:-40000,maxX:40000,minZ:-40000,maxZ:40000},
      spawn:worldPoint(frame,x,TRACK_FLOOR,start),sampleSurface:()=>({elevation:8})});
    sim.cars=[];
    const v=sim.subway=network.visit(portal,43200,{sim,$:()=>({}),interaction:{open:false},turnCamera(){},
      chime(){},resolveExit:()=>portal,stairSurface:()=>null,exit(){sim.subway=null;}});
    const j=v.journey;
    j.enterPaidArea();
    Object.assign(j,{x,z:start,remaining:56});
    sim.step({},1/60);
    return {sim,j,v};
  }
  for(const start of [2,3.17,16.7,23.31,39.11,40]){
    const {sim,j,v}=make(start);
    assert.ok(j.onTrack);
    v.interact();
    let lifted=false,seconds=0;
    while(seconds<5 && (v.guiding || sim.player.move)){
      sim.step({},1/60);
      seconds+=1/60;
      const p=sim.player;
      if(p.move?.platformPull && p.y>frame.y-.92 && p.y<frame.y-.17){
        lifted=true;
        assert.ok(p.move.grip && !p.grounded);
        assert.ok(Math.abs(p.move.grip.y-frame.y)<1e-6);
      }
    }
    assert.ok(lifted && seconds<4,'climbed from '+start+' to '+[j.x,j.z]+' in '+seconds);
    assert.ok(!v.guiding && !j.onTrack && !j.aboard && !sim.player.move && sim.player.grounded);
    assert.ok(Math.abs(j.z-start)<1.6);
    assert.ok(Math.abs(frame.y-sim.player.y)<1e-4);
    assert.equal(j.inside,true);
    assert.ok(j.remaining<55.3);
  }
  {
    const {sim,j,v}=make(9);
    const clear=j.clearRiders;
    j.clearRiders=(x,z,...args)=>(x<-3.48 || Math.abs(z-9)>.66) && clear(x,z,...args);
    v.interact();
    for(let i=0;i<340 && v.guiding;i++)sim.step({},1/60);
    assert.ok(!v.guiding && !j.onTrack && Math.abs(j.z-9)>.66,'sidesteps a crowded landing');
    const away=frame.angle+Math.PI/2;
    Object.assign(j,{phase:'dwell',remaining:4,duration:8,x:-2.56,z:10});
    assert.ok(v.cameraReach(away,0,frame.y+1.4)<1,'keep the lens out of the car');
    Object.assign(j,{phase:'waiting',remaining:20,x:-5.28});
    assert.ok(v.cameraReach(away,0,frame.y+1.4)<1.51,'keep the lens clear of trackside cable trays');
  }
  const {sim,j,v}=make(16,-3.91);
  sim.endingSeconds=3;
  j.select(j.options().find(s=>s.pattern.direction===0 && s.pattern.stops[s.index]===stop));
  j.remaining=3.3;
  v.interact();
  let caught=false;
  for(let i=0;i<122 && !sim.ending;i++){
    sim.step({},1/60);caught||=!!sim.player.move?.platformPull;
  }
  assert.ok(caught && j.impact && sim.ending && !sim.player.move,'train clock continues under the climb');
});

test('an elevated platform stays above the street on a drive past more than one staircase',t=>{
  const net=createSubway(data),stairs=createSubwayEntrances();
  t.after(()=>stairs.dispose());
  const platform=net.table.platforms.R04;
  stairs.update(net,platform);
  const stop=stairs.portals.filter(e=>e.stop==='R04' && e.kind===0);
  const origin=stop[0],other=stop.at(-1);
  const far={x:origin.x+127,z:origin.z};
  const preview=stairs.approach(far,false);
  assert.ok(preview?.open && preview.stop==='R04');
  assert.equal(stairs.approach(other,false,preview),preview);
  assert.equal(stairs.approach(other,true,preview),other);
  assert.equal(stairs.approach({x:origin.x+250,z:origin.z},false,preview),null);
  const prince=net.table.platforms.R22;
  stairs.update(net,prince);
  const down=stairs.portals.find(e=>e.stop==='R22' && e.kind===0);
  assert.equal(stairs.approach(down,false,preview),null);
  assert.equal(stairs.approach(down,true),down);
});

test('the street guide gets around people and benches, walks out of a train and returns control on movement',()=>{
  const subway=createSubway(data),prince=subway.stations.find(s=>s.name==='Prince St');
  for(const [station,x,z,kind,aboard] of [
    [prince,-5.26,16.3,0],
    [prince,-3.2,39,0],[prince,2.8,20,0],[prince,-1.44,2.3,0],
    [prince,-.43,-20,0],[prince,-5.36,36,0,true],[prince,-5.15,12,0,true],
    [subway.stations.find(s=>s.entrances.some(e=>e[2]===1 && subway.table.platforms[e[3]].structure==='Subway')),0,-12,1],
    [subway.stations.find(s=>s.entrances.some(e=>!e[2] && subway.table.platforms[e[3]].structure==='Elevated')),1.08,33.8,0]
  ]){
    const [sx,sz,,stop]=station.entrances.find(e=>e[2]===kind);
    const portal={x:sx,z:sz,y:8,station,stop,kind,angle:.61,open:subway.table.platforms[stop].structure==='Elevated'};
    const frame=platformAt(subway.table.platforms[stop],portal,8);
    const sim=new Simulation({roads:[],buildings:[],bounds:{minX:-60000,maxX:60000,minZ:-60000,maxZ:60000},
      spawn:worldPoint(frame,x,0,z),sampleSurface:()=>({elevation:8})});
    sim.cars=[];
    const v=sim.subway=subway.visit(portal,43200,{sim,$:()=>({}),interaction:{open:false},turnCamera(){},
      chime(){},resolveExit:()=>portal,stairSurface:()=>null,exit(){sim.subway=null;}});
    const j=v.journey;
    if(z>0)j.enterPaidArea();
    Object.assign(j,{x,z});
    if(aboard)Object.assign(j,{aboard:true,hasRidden:true,phase:'dwell',remaining:8,duration:8});
    sim.step({},1/60);
    v.walkOut();assert.equal(v.guiding,true);
    sim.step({moveZ:-1},1/60);assert.equal(v.guiding,false);
    v.walkOut();
    for(let i=0;i<1500 && sim.subway && !sim.ending;i++)sim.step({},.1);
    assert.ok(!sim.subway,station.name+' from '+[x,z]+' got to '+[j.x,j.z]);
    assert.equal(j.inside,false);
    assert.equal(sim.player.y,8);
    assert.ok(Math.hypot(sim.player.x-sx,sim.player.z-sz)<3);
    assert.equal(sim.heat,0);
  }
});
