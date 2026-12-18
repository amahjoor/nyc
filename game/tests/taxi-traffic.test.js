import test from 'node:test';
import assert from 'node:assert/strict';
import {CityRides} from '../dist/phone-services.js';
import {Simulation} from '../dist/simulation.js';

test('a hailed cab reacts to an obstruction reported after booking and rejoins for the quoted fare',async()=>{
  const street=(name,from,to)=>({id:name,kind:'street',name,width:10,oneway:'yes',points:[from,to]});
  const a=[-160,0],b=[0,0],c=[80,0],d=[240,0],e=[0,56],f=[80,56];
  const roads=[street('Approach',a,b),street('Closed',b,c),street('Arrival',c,d),street('Side',b,e),street('Parallel',e,f),street('Return',f,c)];
  const bounds={minX:-550,maxX:550,minZ:-550,maxZ:550};
  const sim=new Simulation({bounds,roads,buildings:[],spawn:{x:-68,z:4},missionPoints:[]});
  const edges=sim._graph.edges;
  const cab=sim._makeCar('street-fare','taxi',sim._lanePoint(edges[0],.575),Math.PI/2,edges[0]);
  sim.cars=[cab];sim.cash=60;Object.assign(sim.player,{x:cab.x,z:cab.z+1.45});sim.updateGrounding();
  const planner={plan:()=>({ok:true,distance:290,legs:[
    {roadId:'Approach',points:[[-68,0],b],distance:68},
    {roadId:'Closed',points:[b,c],distance:80},
    {roadId:'Arrival',points:[c,[222,0]],distance:142}]})};
  let paid=0;
  const rides=new CityRides(sim,{planner:()=>planner,paid:()=>paid++});
  assert.ok(rides.boardStreetCab(cab));
  const quote=await rides.quote({name:'The Bowery',x:222,z:0});
  assert.equal(rides.request(quote),'');
  assert.equal(cab._route[0],edges[1]);
  edges[1]._blockedAt=sim.elapsed;
  const seen=new Set();
  for(let i=0;i<30*140 && rides.trip;i++){
    sim.step({},1/30);
    rides.update();
    seen.add(cab._edge?.road.name);
  }
  assert.deepEqual([...seen],['Approach','Side','Parallel','Return','Arrival']);
  assert.equal(rides.trip,null);
  assert.equal(sim.player.mode,'walk');
  assert.ok(Math.abs(sim.player.x-222)<8);
  assert.equal(paid,1);
  assert.equal(sim.cash,60-quote.fare);
});
