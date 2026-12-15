// Run with node scripts/traffic-survey.mjs [--check] [--kerbs] from the game directory.
// Use the shipped Lower Manhattan centreline tiles. Drive one ordinary
// junction movement at a time, without signals, buildings or other actors.
// The geometric check covers the vehicle centre, not its swept body.
import {readFileSync} from 'node:fs';
import {Simulation} from '../dist/simulation.js';
import {buildCell,cellBounds} from '../dist/streetscape.js';
import {sampleLanes} from '../dist/traffic-lanes.js';

const roads=new Map();
for(const key of ['-1_-1','0_-1','-1_0','0_0']){
  const tile=JSON.parse(readFileSync(new URL('../dist/roads/'+key+'.json',import.meta.url)));
  for(const r of tile.roads)roads.set(r.id,r);
}
const sim=new Simulation({
  bounds:{minX:-1800,maxX:1800,minZ:-1800,maxZ:1800},roads:[...roads.values()],
  buildings:[],spawn:{x:1401,z:1401,angle:0},missionPoints:[]
});
const {edges,nodes}=sim._graph;
for(const node of nodes)node.plan=null;
const surveyed=process.argv.includes('--kerbs');
const grids=new Map();
function surface(x,z){
  const entry=grids.get(Math.floor(x/500)+','+Math.floor(z/500))?.find(x,z);
  return entry?(entry.road?'road':'sidewalk'):null;
}

let missed=0;
if(surveyed){
  for(let x=-2;x<2;x++)for(let z=-2;z<2;z++){
    const key=x+','+z;
    const file=new URL('../dist/street-detail/'+x+'_'+z+'.json',import.meta.url);
    const {surfaces}=JSON.parse(readFileSync(file));
    const {grid}=await buildCell(surfaces,[...roads.values()],{bounds:cellBounds(key,500),census:[]});
    grids.set(key,grid);
  }
  // Compare identical half-metre stations. Horizontal overlap with a
  // tunnel or bridge carries no information about its driving surface.
  let narrow=0,before=0,after=0,samples=0;
  for(const e of edges){
    if(e.road.fromLevel!==13 || e.road.toLevel!==13 || e.road.roadwayType!==1)continue;
    e.kerbFit=sampleLanes(e,surface);
    if(e.kerbFit)narrow++;
    const s=Math.sin(e.angle),c=Math.cos(e.angle);
    for(let lane=0;lane<e.lanes;lane++)for(let d=.25;d<e.length;d+=.5){
      const p=sim._lanePoint(e,d/e.length,lane);
      const old=e.first+lane*e.step;
      const x=e.from.x+s*d-c*old,z=e.from.z+c*d+s*old;
      if(surface(x,z)==='sidewalk')before++;
      if(surface(p.x,p.z)==='sidewalk')after++;
      samples++;
    }
  }
  console.log(narrow,'narrowings,',samples,'lane samples, on sidewalk:',before,'before,',after,'after');
  if(after>=before)missed++;
}
const turn=(a,b)=>Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));

function outside(edge,p){
  const s=Math.sin(edge.angle),c=Math.cos(edge.angle);
  const x=p.x-edge.from.x,z=p.z-edge.from.z;
  const at=Math.min(edge.length,Math.max(0,x*s+z*c));
  return Math.hypot(x-s*at,z-c*at)-(edge.road.width??9)*.5;
}

function drive(edge,next,lane){
  // Extend the route where the street has short segments either
  // side of a junction. Start up to 36 metres along the approach.
  const route=[edge,next];
  let first=edge;
  while(first.length+(first.approach?.extra||0)<36){
    const prev=edges.find(e=>e.to===first.from && e.approach?.edge===edge &&
      e.approach.lanes>lane && !route.includes(e));
    if(!prev)break;
    route.unshift(prev);
    first=prev;
  }
  // A hired driver brakes at the last destination. Give the driver a
  // continuation after short exits so a test turn isn't a drop-off.
  let onward=next,reach=next.length;
  while(reach<30){
    const more=onward.to.edges.filter(n=>n.to!==onward.from && !route.includes(n))
      .sort((a,b)=>Math.abs(turn(onward,a))-Math.abs(turn(onward,b)))[0];
    if(!more)break;
    route.push(more);
    onward=more;
    reach+=more.length;
  }
  const extra=first===edge?0:first.approach.extra;
  const near=sim._lanePoint(first,Math.max(0,1-(36-extra)/first.length),lane);
  const car=sim._makeCar('driver','sedan',near,first.angle,first);
  const speed=Math.min(9,Math.sqrt(3.4*(first.length+extra)));
  Object.assign(car,{_lane:lane,_route:route.slice(1),hired:true,y:0,speed,_cruise:9});
  sim.cars=[car];
  const fps=30,exit=route.indexOf(next);
  let lateral=0,braking=0,deviation=0;
  for(let i=0;i<fps*12;i++){
    const before={angle:car.angle,speed:car.speed};
    sim._traffic(car,1/fps);
    sim.elapsed+=1/fps;
    lateral=Math.max(lateral,Math.abs(turn(before,car))*fps*before.speed);
    braking=Math.max(braking,(before.speed-car.speed)*fps);
    // A carriageway can bend away from the straight map chord. Keep the
    // original envelope check unless the survey confirms asphalt here.
    const outsideBy=Math.min(...route.map(e=>outside(e,car)));
    if(outsideBy>deviation && (!surveyed || surface(car.x,car.z)!=='road'))deviation=outsideBy;
    if(route.indexOf(car._edge)<exit)continue;
    const d=(car.x-next.from.x)*Math.sin(next.angle)+(car.z-next.from.z)*Math.cos(next.angle);
    const stop=next.length-(car.identity?.asset?.design?.L??4.6)/2;
    const arrived=next===onward && d>0 && Math.abs(stop-d)<.45 && car.speed<.10;
    if(arrived || d>Math.min(15,next.length*.52)){
      return {lateral,braking,deviation,seconds:(i+1)/fps};
    }
  }
  return null;
}

const passes=[],failures=[];
let reversals=0;
for(const edge of edges){
  for(const next of edge.to.edges){
    const angle=turn(edge,next);
    if(next.to===edge.from || Math.abs(angle)<=.59)continue;
    if(Math.abs(angle)>2.5 && edge.to.edges.some(n=>Math.abs(turn(edge,n))<=2.5)){
      reversals++;
      continue;
    }
    const lane=(edge.step<0)===(angle<0)?0:edge.lanes-1;
    const result=drive(edge,next,lane);
    if(!result || !Object.values(result).every(Number.isFinite) || result.deviation>.35){
      failures.push([edge.road.id,next.road.id,edge.road.name,next.road.name,result]);
    }else passes.push(result);
  }
}
console.log(roads.size,'roads,',passes.length,'completed,',reversals,'near-reversals excluded,',failures.length,'failed');
for(const key of ['lateral','braking','deviation','seconds']){
  const values=passes.map(r=>r[key]).sort((a,b)=>a-b);
  console.log(key,'median, p90, p99, max',...[.5,.9,.99,1].map(p=>values[Math.floor(p*(values.length-1))]?.toFixed(2)));
}
if(failures.length)console.error(failures.slice(0,10));
if(process.argv.includes('--check') && (missed || failures.length || passes.length<1000))process.exitCode=1;
