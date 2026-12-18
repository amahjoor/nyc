import assert from 'node:assert/strict';
import test from 'node:test';
import {Simulation} from '../dist/simulation.js';
import {fireEscape,fireFloor,fitEscape} from '../dist/fire-escape.js';
import {onPlatform} from '../dist/street-platforms.js';

function escapeStreet(angle=0,width=5.3,rise=3.15,count=4,base=4.86){
  const tx=Math.cos(angle),tz=Math.sin(angle);
  const d=fireEscape({x:-8,z:14,from:0,to:width,length:width,tx,tz},0,width,
    Array.from({length:count},(_,i)=>base+i*rise));
  const {x,z}=onPlatform(d,d.ladder,d.b+.74);
  const polygon=[[-16,-d.b],[16,-d.b],[16,-d.b-10],[-16,-d.b-10]].map(([a,b])=>{
    const {x,z}=onPlatform(d,a,b);return [x,z];
  });
  const sim=new Simulation({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},roads:[],
    buildings:[{polygon,height:22}],spawn:{x,z,angle:Math.atan2(-tz,tx)}});
  sim.moves=true;sim.cars=[];
  sim.streetObjects.platforms.replace('fixture',[d]);
  const p=sim.player;
  Object.assign(p,{x,y:0,z,angle:Math.atan2(-tz,tx)});
  function walk(a,b,time,run=false){
    const input={moveX:a*tx+b*tz,moveZ:a*tz-b*tx,run};
    for(let i=0;i<Math.ceil(120*time);i++)sim.step(input,1/120);
  }
  return {p,d,sim,walk};
}

test('every iron tread has foot support in the right lane at the rendered height',()=>{
  for(const width of [3.9,4.7,6.05]){
    const {d}=escapeStreet(.57,width,3.71,6);
    let treads=0;
    fitEscape(d,(x0,x1,y0,y1,b0,b1)=>{
      if(Math.abs(y1-y0-.037)>1e-6 || b1-b0<.62 || b1-b0>.8 || x1-x0>.5)return;
      const mid=(x0+x1)*.5-d.a;
      const hit=fireFloor(d,mid,(b0+b1)*.5-d.b,y1-.14);
      assert.ok(hit?.flight && Math.abs(hit.elevation-y1)<1e-6);
      assert.ok(Math.abs(hit.flight.offset)<1e-6);
      treads++;
    },()=>{});
    assert.equal(treads,d.flights.reduce((n,f)=>n+f.count-1,0));
    assert.equal(fireFloor(d,d.ladder,.31,0),null);
  }
});

test('Space catches the first reachable rung, climbs with alternating steps and clears the ladder opening',()=>{
  for(const angle of [-2.7,-.55,.82,1.5]){
    const {sim,p,d}=escapeStreet(angle);
    sim.step({handbrake:true},1/120);
    assert.equal(p.move?.kind,'climb');
    assert.ok(p.move.steps>4 && p.move.steps<=d.rungs);
    let max=0,active=0;
    for(let i=0;i<660 && p.move;i++){
      const {x,y,z}=p;
      sim.step({},1/120);
      max=Math.max(max,Math.hypot(p.x-x,p.y-y,p.z-z));
      if(p.move?.ladderWeight>.9){
        active++;
        const {leftRung,rightRung,steps}=p.move;
        assert.ok([leftRung,rightRung].every(x=>x>=0 && x<=steps));
        if(p.move.ladderTime<.245*(steps-.23))assert.ok([leftRung,rightRung].some(Number.isInteger));
      }
    }
    assert.ok(max<.09 && active>100);
    assert.ok(p.grounded && !p.move && p.y===d.y);
    const hit=sim.streetObjects.platforms.floor(p.x,p.z,p.y);
    assert.equal(hit.deck,d);
  }
});

test('following the stairs goes both ways and releases for manual input',()=>{
  for(const angle of [0,.7,2.4]){
    const {sim,d,p,walk}=escapeStreet(angle,5.12,4.15,5,4.95);
    sim.step({handbrake:true},1/120);walk(0,0,5);
    assert.equal(sim.escapePrompt(),'Follow stairs up');
    assert.ok(sim.toggleEscape());
    walk(0,0,.34);
    assert.equal(sim.escapePrompt(),'Stop following stairs');
    walk(.2,0,.1);
    assert.equal(sim.escapeGuide,null);
    assert.ok(sim.toggleEscape());
    walk(0,0,38);
    assert.equal(p.y,d.y+d.landings.at(-1));
    assert.equal(sim.escapePrompt(),'Climb down');
    assert.ok(sim.toggleEscape());
    walk(0,0,46);
    assert.ok(!sim.escapeGuide && !p.move && p.grounded);
    assert.equal(p.y,0);
    assert.ok(Math.hypot(p.x-d.x,p.z-d.z)<3.2);
  }
});

test('a blocked drop keeps the climber on the safe side of the rail',()=>{
  const {sim,d,p,walk}=escapeStreet();
  Object.assign(p,onPlatform(d,d.ladder,.33),{angle:Math.atan2(d.tz,-d.tx)});
  sim.bystanders.push(onPlatform(d,d.ladder,d.b+.86,-d.y));
  assert.equal(sim.escapePrompt(),'Climb down');
  sim.toggleEscape();walk(0,0,5);
  assert.match(sim.notice,/blocked/);
  assert.equal(p.y,d.y);
  assert.ok(p.grounded && !p.move && !sim.escapeGuide);
});

test('all switchbacks can be walked up and down without dropping or skipping a landing',()=>{
  for(const angle of [.7,1.9,-2.2])for(const run of [false,true]){
    const {sim,p,d,walk}=escapeStreet(angle,4.6,3.05,5,4.25);
    sim.step({handbrake:true},1/120);walk(0,0,5);
    assert.equal(p.y,d.y);
    for(const dir of [1,-1])for(let j=0;j<d.flights.length;j++){
      const i=dir>0?j:d.flights.length-j-1;
      const f=d.flights[i];
      walk(0,Math.sign(f.b),.85);walk(0,0,.4);
      walk(dir*f.sign,0,6,run);walk(0,0,.45);
      const y=d.y+(dir>0?f.to:f.from);
      assert.ok(p.grounded && Math.abs(p.y-y)<.01,
        'flight '+i+' dir '+dir+' run '+run+' expected '+y+' got '+p.y);
    }
  }
});
