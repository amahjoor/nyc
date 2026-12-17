import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { localPoint,localFloor,stationFrame,worldPoint,JOIN } from '../dist/subway-space.js';
import { hallPlan,hallConnection,hallFloor,hallStart,hallRoute,moveInHall,streetDoor,oculusSide,
  DOOR,HALF,LOWER,RAIL,GALLERY,HALL_GATES } from '../dist/oculus-plan.js';

const data=JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url)));
const terrain=x=>6.8+.024*(x+834.8);
const hall=hallPlan(terrain);
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' should match '+b);
const exits=[-1,1].map(side=>({side,street:true}));

test('surveyed WTC doors and the passage to each rail platform meet the actual walk surfaces',()=>{
  const doors=data.stations.flatMap(station=>station.entrances.map(([x,z,kind,stop])=>({x,z,kind,station,stop}))).filter(oculusSide);
  assert.equal(doors.length,2);
  for(const entry of doors){
    const side=oculusSide(entry),door=streetDoor(hall,side,entry),q=hallStart(door,door);
    near(q.x,side*DOOR);near(q.z,0);near(door.y,terrain(door.x));
    near(hallFloor(hall,q),door.y-hall.y);
    assert.equal(door.source,entry);
  }
  for(const gate of HALL_GATES){
    const frame=stationFrame(hallConnection(hall,gate));
    const landing=worldPoint(frame,0,localFloor(JOIN,false),JOIN);
    const pt=localPoint(hall,landing);
    near(pt.x,gate.side*DOOR);near(pt.z,gate.z);near(landing.y,hall.y);
  }
});

test('enter stairs from an end and walk around or under the landing without crossing railings',()=>{
  const first={x:27,z:4,deck:'floor'};
  for(let i=0;i<40;i++)moveInHall(first,0,-.16);
  assert.ok(first.z>HALF);
  const up={x:LOWER-.1,z:1,deck:'floor'};
  for(let i=0;i<56;i++)moveInHall(up,.2,0);
  assert.equal(up.deck,'gallery');near(hallFloor(hall,up),GALLERY);
  for(let i=0;i<115;i++)moveInHall(up,0,.135);
  for(let i=0;i<200;i++)moveInHall(up,-.16,0);
  assert.ok(up.x<4);
  for(let i=0;i<64;i++)moveInHall(up,0,-.15);
  assert.ok(up.z>RAIL);
  const floor={x:35,z:-12,deck:'floor'};
  for(let i=0;i<151;i++)moveInHall(floor,0,.15);
  assert.ok(floor.z>10);near(hallFloor(hall,floor),0);
});

test('street exit and platform guides walk both ways from every level with no large vertical step',()=>{
  let journeys=0;
  for(const dest of [...HALL_GATES,...exits])for(const side of [-1,1]){
    const starts=[['upper',51,1.7],['upper',44,-2],['gallery',35,3.3],['gallery',31,-14.8],
      ['gallery',0,17],['lower',29,-1.94],['floor',15,0],['floor',25,14],['floor',48,-.3],
      ['floor',52.2,6],['floor',34.6,2],['floor',28,-4.2],['floor',6.5,-17.2]];
    for(const [deck,x,z] of starts) {
      const q={x:x*side,z,deck},route=hallRoute(q,dest);
      let result;
      let y=hallFloor(hall,q);
      for(let k=0;k<3200 && route.length;k++){
        const dx=route[0].x-q.x,dz=route[0].z-q.z,d=Math.hypot(dx,dz);
        if(d<.2){route.shift();continue;}
        result=moveInHall(q,dx*.11/d,dz*.11/d);
        if(result)break;
        const h=hallFloor(hall,q);
        assert.ok(Math.abs(y-h)<.22,JSON.stringify({q,y,h}));
        y=h;
      }
      assert.ok(dest.street?result?.street===dest.side:result?.gate===dest,JSON.stringify({side,deck,x,z,dest,q,route}));
      journeys++;
    }
  }
  assert.ok(journeys>175);
});
