import test from 'node:test';
import assert from 'node:assert/strict';
import {HALL,JOIN,passageStep} from '../dist/subway-space.js';
import {createSubwayVisit} from '../dist/subway-visit.js';
import {advanceTap,createSubwayJourney,GATE_CONTACT,GATE_Z} from '../dist/subway-service.js';

function hall(name='Prince St'){
  const station={name,lines:[name==='Prince St'?'R':'SIR'],stops:['A']};
  const trip={index:0,time:60,pattern:{stops:['A','B']}};
  return createSubwayJourney({stationAt:()=>station,departures:()=>[trip]},{station},0);
}

test('a paid pass, a reversal at the reader and a free exit use exactly the distance walked',()=>{
  for(const rate of [30,60,120])for(const speed of [1.14,2.8,6.5]){
    const step=speed/rate,j=hall();
    while(j.z<GATE_Z-GATE_CONTACT)j.walk(0,step);
    const at=j.z;
    assert.equal(at,GATE_Z-GATE_CONTACT);
    j.entryPaid=true;
    j.walk(0,.11);j.walk(0,-.11);
    assert.equal(j.z,at);
    assert.ok(!j.inside && j.entryPaid && !j.service);
    for(const dir of [1,-1]){
      const start=j.z;
      for(let i=1;i<=Math.ceil(1/step);i++){
        assert.ok(!j.walk(0,dir*step));
        assert.ok(Math.abs(j.z-(start+i*dir*step))<1e-10);
        assert.equal(j.inside,j.z>=GATE_Z);
        assert.equal(!!j.service,j.inside);
        if(j.inside)assert.equal(j.entryPaid,false);
      }
    }
    assert.ok(!j.inside && j.leaving);
    j.walk(0,.5);
    assert.ok(Math.abs(j.z-at)<1e-10);
  }
});

test('the lane guides shoulders around the cabinets without pulling people through other riders',()=>{
  for(const start of [-1.4,-.74,.33,1.4]){
    const j=hall();
    j.x=start;j.entryPaid=true;
    j.clearRiders=(_x,z)=>z<GATE_Z-.06;
    for(let step=0;step<360;step++){
      const {x,z}=j;
      j.walk(0,.032);
      assert.ok(Math.hypot(j.x-x,j.z-z)<=.032001);
      if(Math.abs(j.z-GATE_Z)<.84)assert.ok(Math.abs(j.x)<.18);
      if(step===200){
        assert.ok(!j.inside && j.entryPaid && j.z<GATE_Z-.06);
        j.clearRiders=null;
      }
    }
    assert.ok(j.inside && j.z>GATE_Z+2.5);
  }
});

test('Staten Island retains two-way fare collection only at the two controlled stations',()=>{
  for(const name of ['St George','Tompkinsville','Annadale']){
    const j=hall(name);
    j.x=1.15;
    const free=name==='Annadale';
    for(let i=0;i<140;i++)j.walk(0,.04);
    assert.equal(j.inside,free);
    if(free)assert.equal(j.x,1.15);
    else{
      j.entryPaid=true;
      for(let i=0;i<50;i++)j.walk(0,.04);
    }
    assert.ok(j.inside);
    j.hasRidden=true;
    for(let i=0;i<80;i++)j.walk(0,-.04);
    assert.equal(j.inside,!free);
    if(!free){
      assert.ok(j.exitFare);
      assert.equal(j.z,GATE_Z+GATE_CONTACT);
      j.hasRidden=false;
      for(let i=0;i<22;i++)assert.ok(!j.walk(0,-.04));
      assert.ok(!j.inside && !j.exitFare);
    }
  }
});

test('a jump over a closed gate registers once at the spindle and never on a free exit',()=>{
  const j=hall();
  j.z=GATE_Z-GATE_CONTACT;
  for(const dir of [1,-1]){
    let hops=0;
    for(let i=0;i<20;i++){
      if(j.walk(0,dir*.04,3,true))hops++;
      if(i===5)assert.ok(j.hopping);
    }
    assert.equal(hops,dir>0?1:0);
  }
});

test('a confirmed fare is charged once and reads only at the pad on either side',()=>{
  for(const dir of [1,-1])for(const hz of [20,60,120]){
    const sim={player:{x:0,z:0,angle:0,grounded:true},cash:10};
    const station={name:'St George',lines:['SIR'],stops:['A']};
    const platform={x:1,z:5,angle:0,structure:'Subway'};
    const table={platforms:{A:platform},departures:()=>[]};
    const entry={station,stop:'A',angle:0,kind:0,x:0,y:0,z:-25};
    let pay,count=0;
    const interaction={openList(title,rows,ok){pay=ok;}};
    const visit=createSubwayVisit(table,entry,0,{sim,$:()=>({}),interaction,pay(){count++;}});
    const j=visit.journey,dt=1/hz;
    j.inside=j.hasRidden=dir<0;
    j.z=GATE_Z-dir*1.75;
    visit.interact();pay();pay();
    assert.equal(count,1);assert.equal(sim.cash,7);
    assert.equal(j.tap.dir,dir);
    for(let i=0;i<hz;i++)assert.ok(!advanceTap(j,dt));
    assert.equal(j.tap.reach,0);
    j.z=GATE_Z-dir*.74;
    for(let i=0;i<hz/8;i++)advanceTap(j,dt);
    assert.ok(j.tap.reach>0 && !j.tap.read);
    j.z=GATE_Z-dir*2;
    for(let i=0;i<hz/3;i++)advanceTap(j,dt);
    assert.equal(j.tap.reach,0);
    let beeps=0;
    for(let i=0;i<2*hz;i++){
      if(advanceTap(j,dt)){
        assert.ok(!beeps && Math.abs(GATE_Z-j.z)<=.75);
        beeps++;
      }
      assert.ok(!j.walk(0,dir*3.15*dt));
      if(!beeps)assert.equal(j.inside,dir<0);
    }
    assert.equal(beeps,1);assert.equal(j.tap,null);
    assert.equal(j.inside,dir>0);
    assert.equal(sim.cash,7);
  }
});

test('a step crossing either end of a passage keeps its physical length in both directions',()=>{
  for(const length of [3,7,23,208,905]){
    const metres=z=>z<JOIN?z-JOIN:z>HALL?length+z-HALL:length*(z-JOIN)/(HALL-JOIN);
    for(const pivot of [JOIN,HALL])for(const offset of [-.04,-.00001,0,.00026,.06]){
      for(const delta of [-.12,-.036,.05,.13]){
        const z=pivot+offset,next=z+passageStep(z,delta,length);
        assert.ok(Math.abs(metres(next)-metres(z)-delta)<1e-10);
        assert.ok(Math.abs(next+passageStep(next,-delta,length)-z)<1e-10);
      }
    }
  }
});
