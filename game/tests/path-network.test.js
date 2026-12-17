import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSubway} from '../dist/subway.js';
import {createSubwayJourney,TRAIN_X,GATE_Z} from '../dist/subway-service.js';
import {platformAt,trainLeg,worldPoint,localFloor} from '../dist/subway-space.js';
import {withPath,PATH_FARE} from '../dist/path-network.js';
import {hallPlan,streetDoor} from '../dist/oculus-plan.js';

const data=JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url)));
const net=createSubway(data),table=net.table;
const stop=id=>table.stationAt('PATH-'+id);
const noon=43200;
const heightAt=()=>5;
const door=streetDoor(hallPlan(heightAt),-1,{kind:2,stop:'138',station:table.stationAt('138')});

test('PATH is a separate network with six NYC exits and seven indoor transfers, with routes home at all hours',()=>{
  const network=withPath(data);
  assert.equal(network.stations.length-data.stations.length,13);
  assert.equal(network.patterns.length-data.patterns.length,10);
  assert.equal(withPath(network),network);
  assert.ok(!data.platforms['PATH-WTC']);
  const path=net.stations.filter(s=>s.fare===PATH_FARE);
  assert.equal(path.length,13);
  for(const station of path){
    assert.equal(station.lines.join(''),'PATH');
    if(station.transferOnly)assert.equal(net.exitOf(station),null);
    else{
      const e=net.exitOf(station);
      assert.ok(Math.hypot(e.x-station.x,e.z-station.z)<159);
      if(station===stop('WTC'))assert.ok(Math.hypot(e.x-door.x,e.z-door.z)<3);
      else assert.ok(net.entrancesNear(e.x,e.z,1).some(p=>p.station===station));
    }
    for(let hour=0;hour<168;hour++){
      const services=table.departures(station,hour*3600);
      assert.ok(services.length>0);
      const journeys=new Set();
      for(const service of services){
        assert.equal(service.route.name,'PATH');assert.ok(service.time>=hour*3600);
        const onward=service.pattern.stops.slice(service.index+1).join('/');
        assert.ok(!journeys.has(onward));journeys.add(onward);
      }
      if(station.transferOnly)assert.ok(services.some(s=>!table.stationAt(s.pattern.stops.at(-1)).transferOnly),
        station.name+' stranded at hour '+hour);
    }
  }
  const patterns=h=>table.departures(stop('WTC'),h*3600).map(d=>d.pattern.headsign);
  assert.deepEqual(patterns(12).sort(),['Hoboken','Newark']);assert.deepEqual(patterns(3),['Newark']);
  assert.ok(table.departures(stop('JSQ'),3*3600).some(d=>d.pattern.headsign==='33rd Street via Hoboken'));
});

test('the simulated ride follows finite tracks in both directions and pulls in at each boarding position',()=>{
  const network=withPath(data);
  const dock=s=>platformAt(table.platforms[s],{},3);
  for(const pattern of network.patterns.filter(p=>p.route.startsWith('PATH-'))){
    for(let i=0;i<pattern.stops.length-1;i++){
      const a=dock(pattern.stops[i]),b=dock(pattern.stops[i+1]);
      const leg=trainLeg(table,pattern,i,a,b);
      for(const [t,frame] of [[0,a],[1,b]]){
        const at=leg(t);
        assert.ok(Math.abs(at.x-frame.x)+Math.abs(at.z-frame.z)<.001);
      }
      for(let k=0;k<=30;k++){
        const f=leg(k/30);assert.ok(Number.isFinite(f.x+f.z+f.y+f.angle));
      }
      assert.ok(table.trackLengths[pattern.tracks[i]]>240);
    }
  }
});

test('PATH fare uses the price on the sign and cannot charge twice',()=>{
  const station=stop('33S'),e=net.exitOf(station);
  const portal={...e,y:5,angle:0,open:false};
  const dock=platformAt(table.platforms[e.stop],portal,5);
  const player={...worldPoint(dock,0,localFloor(GATE_Z,false),GATE_Z-.68),grounded:true};
  const sim={cash:10,player};
  let chosen,paid=0;
  const interaction={openList(title,rows,fn){assert.equal(rows[0].note,'$3.25');chosen=fn;}};
  const v=net.visit(portal,noon,{sim,$:()=>({}),interaction,heightAt,pay(){paid++;}});
  Object.assign(v.journey,{x:0,z:GATE_Z-.68});
  v.interact();chosen();chosen();
  assert.equal(sim.cash,6.75);assert.equal(paid,1);
  assert.equal(v.journey.entryPaid,true);assert.equal(v.journey.tap.dir,1);
});

test('ride from the Oculus to Hoboken, change for Manhattan and keep the original fare',()=>{
  const j=createSubwayJourney(table,{station:stop('WTC')},noon);
  j.enterPaidArea();
  function ride(headsign,dest){
    assert.ok(j.select(j.options().find(d=>d.pattern.headsign===headsign)));
    j.waitForTrain();j.update(4);
    assert.equal(j.phase,'dwell');
    j.update(.75);
    Object.assign(j,{x:-3.44,z:12});
    j.walk(-1,0);
    assert.equal(j.aboard,true);
    for(let i=0;i<25 && j.station!==stop(dest);i++){
      const before=j.station;
      j.update(j.remaining+.001);
      assert.equal(j.phase,'running');assert.ok(j.duration>=4);
      j.update(j.remaining+.001);
      assert.notEqual(before,j.station);
      assert.equal(j.phase,'dwell');
    }
    assert.equal(j.station,stop(dest));
    j.update(.75);
    Object.assign(j,{x:TRAIN_X,z:12});
    j.walk(3,0);assert.equal(j.aboard,false);
    assert.equal(j.inside,true);
  }
  ride('Hoboken','HOB');
  Object.assign(j,{x:0,z:2.1});
  for(let i=0;i<100;i++)j.walk(0,-.18,1.1,true);
  assert.equal(j.inside,true);assert.ok(j.z>GATE_Z);assert.equal(j.action,'services');
  ride('33rd Street','33S');
  assert.equal(j.exitFare,false);
  Object.assign(j,{x:0,z:2.1});
  for(let i=0;i<100;i++)j.walk(0,-.18);
  assert.equal(j.inside,false);
});
