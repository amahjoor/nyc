import test from 'node:test';
import assert from 'node:assert/strict';
import {createBikeTraffic} from '../dist/bike-traffic.js';
import {indexBikeLanes} from '../dist/bike-lanes.js';
import {cycleExit,cyclePoint,onCycleLink} from '../dist/cycle-links.js';
import {seeded} from '../dist/crowd.js';

function block(from,to,id,kind='residential'){
  const dx=to.x-from.x,dz=to.z-from.z;
  const edge={from,to,id,angle:Math.atan2(dx,dz),length:Math.hypot(dx,dz),
    road:{kind,width:10.36,name:'Forsyth St',fromLevel:13,toLevel:13}};
  from.edges.push(edge);return edge;
}
async function corner(){
  const index=await indexBikeLanes({
    lines:[['lane',13,900,0,0,0],['protected',13,28,-840,28,-1710]],
    links:[[1,2,1],[3,4,2]],streets:['','Rivington St','Forsyth St']});
  const [edge]=index.departures.get(1);
  const a={x:0,z:2,edges:[]},b={x:0,z:-82,edges:[]},c={x:-75,z:2,edges:[]};
  const turn=block(a,b,7),ramp=block(a,c,8,'ramp');
  const ctx={visible:true,roadGraph:{edges:[ramp,turn]},rideable:(x,z)=>Math.abs(z)<5 || Math.abs(x)<4.9};
  return {index,ctx,edge,turn};
}

test('a file leaves the end of the paint, follows the one-way cross street and rejoins a marked lane',async()=>{
  for(const hz of [15,30,60]){
    const {index,ctx,edge}=await corner(),focus={x:20,z:-26};
    const traffic=createBikeTraffic({index,heightAt:()=>0,capacity:4,random:seeded(22),appearance:id=>({id})});
    traffic.update(focus,0,ctx);
    assert.equal(traffic.riders.length,4);
    const riders=[...traffic.riders];
    riders.forEach((r,i)=>Object.assign(r,{edge,d:70-i*5,x:20+i*5,z:0,y:0,heading:-Math.PI/2,speed:4.5,cruise:4.5}));
    let shared=false;
    for(let i=0;i<39*hz;i++){
      const before=riders.map(r=>[r.x,r.z]);
      traffic.update(focus,1/hz,ctx);
      for(const [j,r] of riders.entries()){
        assert.ok(Math.hypot(r.x-before[j][0],r.z-before[j][1])<4.7/hz,'no position jump');
        assert.ok(ctx.rideable(r.x,r.z));
        if(j)assert.ok(Math.hypot(r.x-riders[j-1].x,r.z-riders[j-1].z)>1.88,'no overlap');
        if(r.edge.road?.id===7)shared=true;
      }
    }
    assert.ok(shared);
    riders.forEach(r=>{
      assert.equal(r.edge.start,3);
      assert.ok(r.z< -92 && r.look.id===r.id && traffic.riders.includes(r));
    });
  }
});

test('offset stripes at Bowery and E 2 St round a single corner without looping back in traffic',async()=>{
  const index=await indexBikeLanes({
    lines:[['shared',13,7900,-1906,8020,-2352],['lane',13,7988,-2328,9388,-1564]],
    links:[[1339,1340,1,0,56,77],[1340,6275,2,0,59,95]],streets:['','Bowery','E 2 St']});
  const [edge]=index.departures.get(1339);
  const link=cycleExit({id:66,edge,d:23,y:0,cruise:4},index,{},()=>0);
  assert.ok(link.start>edge.lane.length-edge.lane.exit && link.start<41);
  assert.ok(link.arrive>4.8);
  let yaw=Math.atan2(link.a.dx,link.a.dz),total=0;
  for(let i=1;i<=40;i++){
    const p=onCycleLink(link,link.length*i/40);
    const next=Math.atan2(p.dx,p.dz);
    total+=Math.abs(Math.atan2(Math.sin(next-yaw),Math.cos(next-yaw)));
    assert.ok(next<=yaw+.001);
    yaw=next;
  }
  assert.ok(total<1.82 && Math.abs(yaw-1.07125)<.001);
});

test('a severed survey cannot send a bike through a wall, up a ramp, onto the wrong deck or into water',async()=>{
  const {index,ctx,edge,turn}=await corner();
  const r={id:1,edge,y:0,d:0,cruise:4};
  for(const props of [{rideable:()=>false},{blocked:(x,z)=>z< -1}]){
    assert.equal(cycleExit(r,index,{...ctx,...props},()=>0),null);
  }
  turn.road.fromLevel=17;
  assert.equal(cycleExit(r,index,ctx,()=>0),null);
  turn.road.fromLevel=13;
  assert.equal(cycleExit(r,index,ctx,(x,z)=>z< -1?null:0),null);
  const link=cycleExit(r,index,ctx,()=>0);
  assert.equal(link.edge.road,turn);
  assert.deepEqual(onCycleLink(link,0),cyclePoint(edge,link.start));
  assert.deepEqual(onCycleLink(link,link.length),cyclePoint(link.edge,link.arrive));
});

test('a break in the surface survey inside a turn is distinct from a raised sidewalk',async()=>{
  const {edge,index,ctx}=await corner();
  const r={edge,d:65,y:0,id:4,cruise:4.8};
  const base=cycleExit(r,index,ctx,()=>0);
  assert.ok(base && base.start<edge.lane.length);
  const mid=onCycleLink(base,base.length/2);
  const road=ctx.rideable;
  ctx.rideable=(x,z)=>road(x,z) && Math.hypot(x-mid.x,z-mid.z)>.93;
  ctx.surfaceAt=()=>null;
  assert.ok(cycleExit(r,index,ctx,()=>0));
  ctx.surfaceAt=()=>'sidewalk';
  assert.equal(cycleExit(r,index,ctx,()=>0),null);
});

test('a connector can join the middle of a long path whose ends fall outside the junction',async()=>{
  const index=await indexBikeLanes({lines:[['lane',13,900,0,0,0],['path',13,-110,820,-110,-820]],
    links:[[0,1,0,0],[2,3,1,1]],streets:['Canal','Greenway']});
  const edge=index.departures.get(0)[0];
  const link=cycleExit({edge,d:73,y:0,id:1,cruise:5},index,{rideable:()=>true},()=>0);
  assert.ok(link && Math.abs(link.arrive-82)<3);
  assert.equal(link.edge.lane.street,'Greenway');
  assert.deepEqual(link.b,cyclePoint(link.edge,link.arrive));
});
