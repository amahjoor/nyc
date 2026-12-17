import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from '../dist/vendor/three.module.min.js';
import {BOARDINGS} from '../dist/transport-catalog.js';
import {createWaterfront} from '../dist/waterfront.js';
import {landPolygons,shorelineQuery,WATER_LEVEL} from '../dist/water.js';
import {harborLimits} from '../dist/harbor-limits.js';
import {LANDINGS,BOATS,HEADWAY,DWELL,CIRCUIT,deckPoint,harborPosition,nextDeparture} from '../dist/harbor-route.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const read=name=>JSON.parse(readFileSync(new URL('../dist/'+name+'.json',import.meta.url)));

test('all seven sailings clear the piers, islands, moorings and opposing ferries over a full circuit',()=>{
  const polygons=landPolygons(read('boroughs').boroughs),land=shorelineQuery(polygons);
  const tidal=shorelineQuery(harborLimits);
  const shore=createWaterfront(new Scene(),polygons,WATER_LEVEL,land);
  shore.setPiers(read('landscape/piers').piers);
  for(const {board,berth} of LANDINGS){
    assert.ok(land(board.x,board.z) || shore.deckAt(board.x,board.z));
    assert.ok(tidal(berth.x,berth.z) && !land(berth.x,berth.z));
  }
  const moorings=BOARDINGS.filter(d=>d.type==='ferry');
  let last=harborPosition(-.25);
  for(let t=0;t<CIRCUIT;t+=.25){
    const p=harborPosition(t);
    assert.ok(gap(last,p)<4.4);
    const turn=4*Math.atan2(Math.sin(last.angle-p.angle),Math.cos(last.angle-p.angle));
    assert.ok(Math.abs(turn)<.4 && Math.abs(turn*p.speed)<1.3,'turning at '+t);
    assert.ok(Math.abs(last.speed-p.speed)<.28,'accelerating at '+t);
    for(const a of [-4,0,4])for(const b of [-12.7,-7,-2,3,8,13]){
      const {x,z}=deckPoint(p,a,b);
      assert.ok(tidal(x,z) && !shore.deckAt(x,z) && !land(x,z),'clear hull at '+t);
    }
    for(let j=1;j<BOATS;j++)assert.ok(gap(p,harborPosition(t,j))>42,'passing at '+t);
    for(const m of moorings)assert.ok(gap(p,m.berth)>32,'moored craft at '+t);
    last=p;
  }
  shore.dispose();
});

test('boarding closes before departure and the next sailing always calls at the same landing',()=>{
  for(const stop of LANDINGS)for(const n of [-8,-1,0,3,6,7,120018]){
    const start=stop.at+n*HEADWAY;
    for(const after of [0,1,DWELL-5,DWELL-4,DWELL,90,HEADWAY-.01]){
      const t=start+after;
      const {index,wait,remaining}=nextDeparture(t,stop);
      const ship=harborPosition(t+wait,index);
      assert.equal(ship.at,stop);
      assert.equal(ship.speed,0);
      assert.equal(ship.angle,stop.angle);
      assert.ok(gap(ship,stop.berth)<.001);
      if(after>=DWELL-4)assert.ok(wait>0 && remaining===0);
      else assert.equal(remaining,DWELL-after);
    }
  }
});
