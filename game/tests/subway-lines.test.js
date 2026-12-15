import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elevatedIndex,elevatedLinks} from '../dist/subway-lines.js';
import * as THREE from '../dist/vendor/three.module.min.js';
import {StreetObjects} from '../dist/street-objects.js';
import {viaductView} from '../dist/subway-viaduct.js';
import {indexKerbs} from '../dist/kerb-index.js';
import {createSubway,createSubwayEntrances} from '../dist/subway.js';
import {stairSpeed} from '../dist/stair-flight.js';
import {entranceFlight,treadHeight,raisedFollowDistance,raisedFollowDip,RAISED_EYE,UP_RUN,UP_STEPS,STREET_SIGN,RISE} from '../dist/subway-entrance.js';
import {elevatedWalkway,sameWalkway} from '../dist/subway-walkway.js';
import {platformFlight,STAIR_START,STAIR_DEPTH,STAIR_COUNT,localFloor,raisedStation,platformAt,streetPassage,turnBetween,localPoint,HALL} from '../dist/subway-space.js';

const data=JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url)));
const links=elevatedLinks(data),index=elevatedIndex(links);

test('opposite services and express patterns share one raised alignment',()=>{
  const has=(a,b)=>links.filter(pair=>[pair.a,pair.b].includes(data.platforms[a]) && [pair.a,pair.b].includes(data.platforms[b])).length;
  assert.equal(has('R03','R04'),1);
  assert.equal(has('R04','R05'),1);
  assert.equal(has('707','712'),0);
  for(let i=707;i<712;i++)assert.equal(has(String(i),String(i+1)),1);
  assert.equal(has('R22','R23'),0);
  assert.ok(links.length>130 && links.length<160);
  assert.ok([...index.served].every(p=>raisedStation(p.structure)));
  assert.deepEqual(elevatedIndex(elevatedLinks(null)).nearby(0,0,100),[]);
});

test('every span meets the train path at both ends and both platforms are in the street index',()=>{
  let count=0;
  for(const link of links){
    const {a,b,path}=link;
    const pieces=index.nearby(a.x,a.z,path.length+150).filter(p=>p.link===link).sort((u,v)=>u.start-v.start);
    assert.ok(pieces.length>0);
    let prev=a;
    for(const span of pieces){
      const {left,right}=span;
      assert.ok(Math.hypot(prev.x-left.x,prev.z-left.z)<.001);
      const d=Math.hypot(right.x-left.x,right.z-left.z);
      assert.ok(d>1 && d<18.1);
      const target=path.at(span.end*path.length);
      assert.ok(Math.hypot(target.x-right.x,target.z-right.z)<.001);
      prev=right;count++;
    }
    assert.ok(Math.hypot(prev.x-b.x,prev.z-b.z)<.001);
    assert.ok(index.nearby(b.x,b.z,20).includes(pieces.at(-1)));
  }
  assert.ok(count>5000);
});

test('on the tightest curves both outer girders share a horizontal joint with the track centre',()=>{
  function edge(span,end,x){
    const p=end?span.right:span.left;
    const z=x*(end?span.far:span.near),c=Math.cos(span.angle),s=Math.sin(span.angle);
    return {x:p.x+c*x+s*z,z:p.z-s*x+c*z};
  }
  for(const link of links){
    const spans=index.nearby(link.a.x,link.a.z,link.path.length+150).filter(s=>s.link===link).sort((a,b)=>a.start-b.start);
    for(let i=1;i<spans.length;i++)for(const side of [-2.88,2.88]){
      const left=edge(spans[i-1],true,side),right=edge(spans[i],false,side);
      assert.ok(Math.hypot(right.x-left.x,right.z-left.z)<.0001);
    }
  }
});

test('piers sit behind both kerbs, skip crossings and steps and retire with the local spans',()=>{
  const group=new THREE.Group(),objects=new StreetObjects();
  const view=viaductView(group,objects,()=>8);
  const a={x:0,z:-45},b={x:0,z:45};
  const spans=[-36,-18,0,18,36].map((z,i)=>({
    x:0,z,left:{x:0,z:z-9},right:{x:0,z:z+9},link:{a,b},near:0,far:0,start:i/5,end:(i+1)/5
  }));
  const kerbs=indexKerbs([-1,1].map(side=>({points:[[8*side,-36],[8*side,36]],normals:[[-side,0]]})));
  view.update(spans,kerbs,[{x:-9,z:18}]);
  const deck=group.getObjectByName('Elevated spans');
  const caps=group.getObjectByName('Crossheads'),posts=group.getObjectByName('Kerbside piers');
  assert.equal(deck.count,5);
  assert.equal(caps.count,2);assert.equal(posts.count,4);
  const bodies=objects.groups.get('pier');
  assert.equal(bodies.length,4);
  for(const body of bodies){
    assert.ok(Math.abs(body.x)>=8+body.radius);
    assert.ok(body.z===0 || body.z===-18);
    assert.ok(body.fixed && body.height>5);
  }
  view.update(spans.slice(1,3),null,[]);
  assert.equal(deck.count,2);
  assert.equal(posts.visible,false);
  assert.equal(objects.groups.has('pier'),false);
  view.update(spans,kerbs,[]);
  assert.equal(posts.count,6);
  let disposed=0;
  for(const mesh of [deck,caps,posts])mesh.geometry.addEventListener('dispose',()=>disposed++);
  view.dispose();assert.equal(disposed,3);
  assert.equal(group.children.length,0);assert.equal(objects.groups.has('pier'),false);
});

test('raised walks reach their halls without folding a railing at a bend',t=>{
  const net=createSubway(data),stairs=createSubwayEntrances();
  t.after(()=>stairs.dispose());
  let count=0;
  for(const station of net.stations)for(const [x,z,kind,stop] of station.entrances){
    const e=stairs.resolve({x,z,kind,stop,station},net);
    if(!e.open)continue;
    const frame=platformAt(net.table.platforms[stop],e,0);
    const path=streetPassage(e,frame);
    assert.ok(path.raised && path.length>0);
    const end=localPoint(frame,path.at(path.length));
    assert.ok(Math.abs(end.x)<.001 && Math.abs(end.z-HALL)<.001);
    for(let i=1;i<path.points.length;i++){
      const a=path.points[i-1],b=path.points[i];
      const d=Math.hypot(a.x-b.x,a.z-b.z);
      const angle=Math.abs(turnBetween(a.angle,b.angle));
      assert.ok(2*Math.sin(angle*.5)*b.width<d,stop+' railing clearance');
      if(b.riser)assert.ok(Math.abs(b.y-a.y)<=.196);
    }
    count++;
  }
  assert.ok(count>500);
});

test('the four 30 Av entries share the same visible landings without rebuilding on a change of entrance',t=>{
  const net=createSubway(data),stairs=createSubwayEntrances();
  t.after(()=>stairs.dispose());
  const platform=net.table.platforms.R04;
  stairs.update(net,platform);
  const entries=stairs.portals.filter(e=>e.stop==='R04' && e.entry && e.kind===0);
  const paths=entries.map(e=>streetPassage(e,platformAt(platform,e,0),()=>0,net.elevated));
  assert.equal(paths.length,4);
  const path=paths[0];
  assert.ok(path.sections.length>=5);
  for(const other of paths)assert.ok(sameWalkway(path,other));
  assert.ok(path.hangers.length>6);
  for(const h of path.hangers){
    assert.ok(h.h>3.6 && h.h<3.82);
    const local=localPoint(platformAt(platform,entries[0],0),h);
    assert.ok(Math.abs(local.x+5.05)<.001);
  }
  assert.equal(sameWalkway(path,{...path,hangers:[]}),false);
  const g=elevatedWalkway(path);
  t.after(()=>g.dispose());
  assert.equal(g.index.count/6,g.attributes.position.count/4);
  assert.equal(g.index.array.at(-1),g.attributes.position.count-1);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  const changed=streetPassage(entries[0],platformAt(platform,entries[0],1),()=>1,net.elevated);
  assert.equal(sameWalkway(path,changed),false);
});

test('the chase eye passes below the elevated entrance header at every pitch',()=>{
  for(let i=0;i<=430;i++){
    const progress=i*.01;
    const height=Math.min(UP_STEPS,1+Math.floor(progress/UP_RUN))*RISE;
    for(let pitch=.035;pitch<=.85;pitch+=.005){
      const back=raisedFollowDistance(progress,pitch);
      if(back<progress)continue;
      const sight=height+RAISED_EYE+Math.sin(pitch)*progress;
      assert.ok(sight<STREET_SIGN-.35,'clearance below the sign at '+progress+' m, pitch '+pitch);
    }
  }
});

test('the walking eye follows the incline between the real street, bridge and platform treads',()=>{
  function walk(distance,sample){
    let previous,steps=0;
    for(let i=0;i<distance*100;i++){
      const [ground,stair]=sample((i+.031)*.01);
      const eye=ground+(stair?.offset??0)+1.38;
      if(previous){
        if(Math.abs(previous.ground-ground)>.03)steps++;
        assert.ok(Math.abs(previous.eye-eye)<.008,'eye moved by '+(eye-previous.eye)+' m at '+i);
      }
      previous={ground,eye};
    }
    return steps;
  }
  for(const open of [false,true]){
    const portal={open,angle:.941};
    assert.equal(walk(4.3,d=>{
      const i=Math.floor(d/UP_RUN);
      return [open ? RISE*Math.min(UP_STEPS,1+i) : treadHeight(i),entranceFlight(portal,d-4.3)];
    }),open?UP_STEPS-1:UP_STEPS);
    assert.equal(walk((STAIR_COUNT+1)*STAIR_DEPTH,d=>{
      const z=STAIR_START-.5*STAIR_DEPTH+d;
      return [localFloor(z,open),platformFlight({belowGrade:!open,angle:2.84},z)];
    }),STAIR_COUNT);
  }
  const p=data.platforms.R04;
  const portal={open:true,angle:p.angle,x:p.x+14,z:p.z+28,kind:0,y:0};
  const path=streetPassage(portal,platformAt(p,portal,0));
  assert.equal(walk(path.length,d=>[path.at(d).y,path.stairs(d)]),path.points.filter(p=>p.riser).length);
  const flight=path.stairs(1.63);
  assert.equal(stairSpeed(null,1.85),1.85);
  assert.ok(stairSpeed(flight,1.85)>1 && stairSpeed(flight,1.85)<1.2);
  assert.ok(stairSpeed(flight,8.6)>stairSpeed(flight,1.85));
  assert.equal(stairSpeed(flight,.4),.4);
});

test('the default chase view fits the trailing heel below the player on the raised flight',()=>{
  for(let progress=0;progress<4.3;progress+=.01){
    const pitch=.38,back=raisedFollowDistance(progress,pitch);
    const up=Math.sin(pitch)*back;
    const tilt=Math.atan2(up+raisedFollowDip(back),back+.28),halfView=57*Math.PI/360;
    const heel=Math.atan2(RAISED_EYE+up+.105,back-.384);
    const head=Math.atan2(RAISED_EYE+up-1.94,back);
    assert.ok(heel<tilt+halfView && head>tilt-halfView);
  }
});

test('a train at every elevated berth has rails on both sides of its centre',()=>{
  const net=createSubway(data);
  let singles=0,isolated=0;
  for(const p of Object.values(net.table.platforms)){
    if(!raisedStation(p.structure))continue;
    assert.ok(net.elevated.served.has(p));
    const spans=net.elevated.nearby(p.x,p.z,80).filter(s=>s.link.a===p || s.link.b===p);
    const sides=new Set(),ends=new Set();
    for(const s of spans){
      const x=s.x-p.x,z=s.z-p.z;
      sides.add(Math.sign(x*Math.sin(p.angle)+z*Math.cos(p.angle)));
      if(!s.link.apron)continue;
      assert.equal(s.link.a,s.link.b);
      assert.ok(Math.abs(x*Math.cos(p.angle)-z*Math.sin(p.angle))<.001);
      ends.add(s.link.apron);
    }
    assert.equal(sides.size,2,p.name);
    if(ends.size===1)singles++;
    if(ends.size===2)isolated++;
  }
  assert.ok(singles>25 && isolated>0);
  assert.equal(links.some(link=>link.apron),false);
});
