import test from 'node:test';
import assert from 'node:assert/strict';
import {Work} from '../dist/work.js';
import {stepEscape} from '../dist/shop-life.js';
import {crossThreshold,waitOutside} from '../dist/venue-sidewalk.js';
import {contextFor} from '../dist/quick-talk.js';

function restaurant(id=1){
  const chair={a:-.92,b:3,da:1,db:0},place={a:.92,b:3,da:-1,db:0};
  const top={shape:'table',a:0,b:3,w:1.08,d:1.1,h:.76,solid:true};
  const register={a:2,b:1.3,role:'cashier'};
  const room={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:7,depth:6,kind:id%2?'eat':'bar',
    place:{id:'cafe',name:'Counter'},things:[top],seats:[chair,place],staff:[register]};
  const staff={shopIdentity:'clerk',spot:register,x:2,z:1.3,y:0,look:{member:3,height:1.72}};
  const p={id,shopIdentity:'diner/'+id,x:chair.a,z:chair.b,y:0,heading:Math.PI/2,spot:chair,seat:chair,
    sitting:true,look:{height:1.78,member:5,pace:1.33}};
  const view={plan:room,actors:[p,staff],clerk:staff,visitors:new Set(),floor:0,menu:[],occupied:new Set([chair])};
  const sim={room:{...room},elapsed:12,doorway:view,player:{x:place.a,y:0,z:place.b,mode:'walk',angle:Math.PI},
    stand(){this.seat.leaving=true;},_hasSight:()=>true};
  const work=new Work({sim,phone:()=>null,save(){},hours:()=>17});
  return {sim,work,view,p,staff,d:work.disputes};
}

function argument(s){
  for(let i=0;i<4 && !s.p.escape && !s.d.current;i++){
    const t=s.work.quickTurn(s.p,'taunt');
    assert.ok(t && t.text);
    if(!i)assert.ok(!s.d.current && !s.p.escape);
    s.sim.elapsed+=1.4;
  }
  return s;
}

function challenge(){
  for(let id=1;id<=50;id++){
    const s=argument(restaurant(id));
    if(s.d.current)return s;
  }
  assert.fail('No challengers');
}

test('the same provocation can end with a quiet exit or a challenge, never a forced fight',()=>{
  let leave=0,offer=0;
  for(let i=1;i<=80;i++){
    const {d,p,view,work,staff}=argument(restaurant(i));
    if(p.escape){
      assert.ok(p.escape.composed);leave++;continue;
    }
    if(!d.current)continue;
    assert.equal(d.current.phase,'offer');
    const choices=work.chatOptions(p);
    assert.equal(work.focusAbout(p).positive,'Back down');
    assert.ok(choices.includes('Right here, then.'));
    assert.ok(choices.includes('All right. Let’s step outside.'));
    const voice=d.hear();
    assert.equal(voice?.person,staff);
    assert.equal(d.hear(),undefined);
    const line=work.quickTurn(p,'greet');
    assert.equal(line.event,'repair');
    assert.ok(!d.current && p.sitting && !p.escape && view.occupied.has(p.spot));
    offer++;
  }
  assert.ok(leave>=12 && offer>=12,`walkouts ${leave}, challenges ${offer}`);
});

test('no unwitnessed staff comment, no fighting a cashier, and no remote escalation',()=>{
  const {p,view,staff,work,sim,d}=challenge();
  d.hear();work.quickTurn(p,'greet');
  for(let i=0;i<5;i++)work.quickTurn(staff,'taunt');
  assert.ok(!staff.escape && !d.current);
  view.actors=[p];view.clerk=null;
  argument({p,work,d,sim});
  assert.equal(d.hear(),undefined);
  sim.elapsed+=24;d.step();
  assert.equal(d.current,null);
  sim.player.z=32;
  for(let i=0;i<5;i++)work.quickTurn(p,'taunt');
  assert.equal(d.current,null);
});

function sidewalk(s){
  const {p,sim,work,d,view}=s;
  const before=contextFor(work,p).identity.key;
  const t=work.spokenTurn(p,'Let’s take this outside.');
  assert.equal(t.intent,'provoke');
  assert.equal(d.current.phase,'leaving');
  let walker;
  const dt=1/30;
  for(let i=0;i<480 && !walker;i++){
    sim.elapsed+=dt;
    stepEscape(view,p,dt,actor=>{
      walker={x:p.x,z:p.z,y:p.y,heading:p.heading,look:p.look};
      crossThreshold(actor,walker);
    },sim.player);
    d.step();
    assert.ok(Math.abs(p.x)>.54 || Math.abs(p.z-3)>.55,'crossed the tabletop');
  }
  assert.ok(p.gone && walker && walker.z<0 && !view.occupied.size);
  assert.equal(contextFor(work,walker).identity.key,before);
  assert.equal(walker.exchange,p.exchange);
  for(let i=0;i<112;i++){
    sim.elapsed+=dt;
    waitOutside(walker,dt,null,[],x=>x>-.95);
    d.step();
  }
  assert.ok(walker.x>1.1,'stay clear of the door and steer around the blocked side');
  assert.equal(walker.state,'wait');
  return walker;
}

test('walks to the sidewalk before squaring up and cannot swing through a shop window',()=>{
  const s=challenge(),{sim,d}=s,walker=sidewalk(s);
  Object.assign(sim.player,{x:0,z:-1.3});sim.room=sim.doorway=null;
  sim._hasSight=()=>false;
  for(let i=0;i<60;i++){sim.elapsed+=.05;d.step();}
  assert.equal(walker.state,'wait');
  sim._hasSight=()=>true;
  for(let i=0;i<54;i++){sim.elapsed+=.05;d.step();}
  assert.equal(walker.state,'fight');
  assert.ok(!d.current && !walker.venueDuel);
});

test('outside the guest accepts a last apology and walks away if ignored',()=>{
  for(const apologize of [true,false]){
    const s=challenge(),{work,sim,d}=s,walker=sidewalk(s);
    if(apologize){
      sim.room=sim.doorway=null;
      assert.equal(work.focusAbout(walker).positive,'Call it off');
      assert.equal(work.spokenTurn(walker,'Sorry. My bad.').event,'repair');
    }else{
      sim.elapsed+=38;d.step();
    }
    assert.equal(d.current,null);assert.ok(walker.returnFromTable);
    assert.notEqual(walker.state,'fight');
  }
});

function brawl(s){
  const {work,p,sim}=s;
  sim.player.angle=-Math.PI/2;
  sim.offences=[];sim.offence=(k,o)=>sim.offences.push([k,o]);
  sim.hurt=amount=>sim.damage=(sim.damage||0)+amount;
  sim.pushPlayer=(x,z)=>{sim.knockback={x,z};};
  work.spokenTurn(p,'Right here, then.');
  assert.equal(s.d.current?.phase,'inside');
}
function untilSwing(s){
  const {view,d,sim,p}=s;
  for(let i=0;i<330;i++){
    sim.elapsed+=1/60;
    d.step();
    stepEscape(view,p,1/60,()=>assert.fail('left before facing the player'),sim.player);
    assert.ok(Math.abs(p.x)>.54 || Math.abs(p.z-3)>.55,'crossed a table');
    assert.ok(!sim.damage,'hit before the contact frame');
    if(d.current?.swing)return;
  }
  assert.fail('never reached the player '+[p.x,p.z,p.clip]);
}

test('they have to leave the chair, get around the table and land a real swing, with room to dodge',()=>{
  for(const response of ['stand','evade','block','leave']){
    const s=challenge(),{view,d,sim,p}=s;
    brawl(s);untilSwing(s);
    assert.ok(!p.sitting && !view.occupied.has(p.spot));
    assert.ok(Math.hypot(p.x-sim.player.x,p.z-sim.player.z)<1.19);
    if(response==='evade')sim.player.x=2.95;
    if(response==='block'){
      sim.player.meleeBlock=true;
      sim.player.angle=Math.atan2(p.x-sim.player.x,p.z-sim.player.z);
    }
    if(response==='leave')sim.room=null;
    for(let i=0;i<27;i++){
      sim.elapsed+=1/60;d.step();
      stepEscape(view,p,1/60,null,sim.player);
    }
    if(response==='stand'){
      assert.ok(sim.damage===8 || sim.damage===12);
      assert.ok(Math.hypot(sim.knockback.x,sim.knockback.z)>2);
    }else assert.ok(!sim.damage,response);
    assert.equal(sim.offences.length,0);
  }
});

test('an indoor combination produces one real witness call and a temporary refusal of new orders',()=>{
  const s=challenge(),{sim,d,p,staff,view}=s;
  brawl(s);untilSwing(s);
  const action={profile:{limb:'hand'},momentum:0,timing:{reaction:'hitHead'}};
  for(let i=0;i<3;i++){
    assert.ok(d.impact(p,action));sim.elapsed+=.42;
    assert.ok(p.reaction);
    assert.equal(sim.offences.length,1);
    assert.equal(sim.offences[0][1].reporter,staff);
    assert.equal(sim.offences[0][1].roomView,view);
  }
  assert.ok(view.serviceSuspendedUntil>sim.elapsed);
  assert.ok(!p.dead && p.reaction.fall && !d.current);
  assert.ok(!view.closed);
  sim.elapsed+=61;assert.ok(view.serviceSuspendedUntil<sim.elapsed);
});

test('defusing during the windup cancels the impact and stale staff warnings',()=>{
  const s=challenge(),{work,d,p,sim,view}=s;
  brawl(s);untilSwing(s);
  const end=work.quickTurn(p,'defuse');
  assert.equal(end.event,'repair');
  assert.equal(d.hear(),undefined);
  assert.equal(d.current,null);
  for(let i=0;i<42;i++){
    sim.elapsed+=1/60;d.step();
    stepEscape(view,p,1/60,null,sim.player);
  }
  assert.ok(!sim.damage);
});
