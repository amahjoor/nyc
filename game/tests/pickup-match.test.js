import test from 'node:test';
import assert from 'node:assert/strict';
import { createPickupMatch, courtTargets, fromCourt, PICKUP_STEP, pickupInput, toCourt, validPickupInput } from '../dist/pickup-match.js';

const idle=[0,0,0,0,0,0,0,0,0];
function setup(sport) {
  const court={sport,x:34,z:-782,angle:1.2,length:sport==='soccer'?42:30,width:sport==='soccer'?26:16};
  const match=createPickupMatch(court), slots=match.players.length;
  for(let i=0;i<slots;i++)match.join(i);
  match.start();
  const advance=(seconds)=>{for(let i=0;i<Math.round(seconds/PICKUP_STEP);i++)match.advance(PICKUP_STEP);};
  advance(1);
  return {court,match,advance,targets:courtTargets(court)};
}

test('court geometry and scoring borders share the same surveyed transform',()=>{
  const court={x:180,z:30,angle:1.6,length:32,width:18};
  const at=fromCourt(court,2.4,6.1),point=toCourt(court,at.x,at.z);
  assert.ok(Math.abs(point.u-2.4)<1e-8 && Math.abs(point.v-6.1)<1e-8);
  assert.equal(courtTargets(court).end,32*.47);
  assert.ok(validPickupInput(idle));
  assert.ok(validPickupInput([...idle,1]));
  assert.ok(pickupInput([...idle,1],'basketball').crossover);
  assert.ok(!pickupInput([...idle,1],'basketball').slide);
  assert.ok(!validPickupInput([...idle,1,0]));
  assert.ok(!validPickupInput([1.1,...idle.slice(1)]));
});

test('a timed basketball shot falls through the rim to score from beyond the arc, then the other team checks in',()=>{
  const {match,advance,targets}=setup('basketball');
  const shooter=match.players[0];
  assert.equal(match.ball.owner,shooter.id);
  for(const p of match.players)if(p!==shooter){p.u=targets.end-1;p.v=5;}
  shooter.u=targets.hoop-7.4;shooter.v=0;shooter.aimU=1;
  const time=.51+7.4*.023;
  match.input(shooter.id,pickupInput([...idle.slice(0,8),1]));
  advance(time);
  match.input(shooter.id,pickupInput(idle));
  advance(1.08);
  assert.deepEqual(match.score,[2,0]);assert.equal(match.phase,'restart');
  advance(1);
  assert.equal(match.ball.owner,3);
});

test('a soccer goal counts once and a wide shot exits for a goal kick',()=>{
  const {match,advance,targets}=setup('soccer');
  const shooter=match.players[0];shooter.u=targets.end-7;shooter.v=0;
  Object.assign(match.ball,{u:shooter.u+.4,v:shooter.v});
  for(const p of match.players)if(p!==shooter)p.v=9;
  match.input(shooter.id,pickupInput([0,0,1,0,0,0,0,0,1]));advance(.22);
  match.input(shooter.id,pickupInput(idle));advance(.75);
  assert.deepEqual(match.score,[1,0]);assert.equal(match.event,'Goal');
  advance(1);
  const owner=match.players[match.ball.owner];
  owner.u=-targets.end+6;owner.v=targets.goalWidth+2;
  Object.assign(match.ball,{u:owner.u-.4,v:owner.v});
  for(const p of match.players)if(p!==owner)p.v=-9;
  match.input(owner.id,pickupInput([0,0,-1,0,0,0,0,0,1]));advance(.22);
  match.input(owner.id,pickupInput(idle));advance(.7);
  assert.deepEqual(match.score,[1,0]);assert.equal(match.event,'Goal kick');
});

test('human slots balance across teams and NPCs take over when a player leaves',()=>{
  const m=createPickupMatch({sport:'basketball',x:0,z:0,angle:0,length:30,width:16});
  const a=m.join(12),b=m.join(18);assert.notEqual(m.players[a].team,m.players[b].team);
  m.input(a,pickupInput([1,0,0,0,1,0,0,0,0]));m.leave(12);
  assert.equal(m.snapshot().players[a].user,null);
  const same=m.join(22);assert.equal(same,a);
  assert.deepEqual(m.players[same].input,pickupInput(idle));
});

function halfCourt(){
  const game=setup('basketball'),{match,advance}=game,handler=match.players[0];
  for(const q of match.players)Object.assign(q,{u:1+q.id*1.4,v:5.8,du:0,dv:0});
  Object.assign(handler,{u:5.4,v:0,aimU:1,aimV:0});
  advance(PICKUP_STEP);
  const input=(p,values)=>match.input(p.id,{...pickupInput(idle),...values});
  return {...game,handler,input};
}

test('a crossover bounces from one hip to the other and a shot gathers before the upward release',()=>{
  const {match,advance,handler,input}=halfCourt();
  const start=handler.dribbleHand;
  input(handler,{crossover:true});advance(PICKUP_STEP);input(handler,{});
  let floor=2,bounces=0;
  for(let n=0;n<76;n++){
    advance(PICKUP_STEP);
    floor=Math.min(floor,match.ball.y);
    if(match.ball.impact?.kind==='bounce' && match.ball.impact.tick===match.tick)bounces++;
  }
  assert.equal(handler.dribbleFrom,-start);assert.equal(handler.dribbleHand,-start);
  assert.ok(match.ball.v*start<-.3 && floor<.18 && floor>=.12 && bounces>=1);
  input(handler,{shoot:true,u:1});advance(.65);
  assert.ok(match.ball.y>1.4 && match.ball.owner===handler.id);
  const planted=handler.u;advance(.36);assert.ok(Math.abs(handler.u-planted)<.03);
  input(handler,{});advance(PICKUP_STEP);
  assert.equal(handler.action,'release');assert.equal(match.ball.owner,handler.id);
  advance(.14);assert.equal(match.ball.owner,null);assert.equal(match.ball.strikeKind,'shot');
  assert.ok(match.ball.y>2.1 && match.ball.dy>0 && handler.jump>0);
});

test('a drive gathers off the run, extends for a bank layup and drops through the net',()=>{
  const {match,advance,handler,input,targets}=halfCourt();
  Object.assign(handler,{u:targets.hoop-4.1,v:1.25,du:3.7,dv:0});
  input(handler,{u:1,shoot:true});advance(.56);
  input(handler,{u:1});advance(PICKUP_STEP);
  assert.equal(handler.action,'layup');assert.equal(match.ball.owner,handler.id);
  let board=false;
  for(let n=0;n<85 && match.phase==='play';n++){
    advance(PICKUP_STEP);
    if(match.ball.impact?.kind==='board')board=true;
  }
  assert.ok(board);assert.deepEqual(match.score,[1,0]);
  const scoredAt=match.ball.y;advance(.1);assert.ok(match.ball.y<scoredAt-.18);
});

test('chest passes and overhead lobs reach a moving teammate at different heights',()=>{
  const heights=[];
  for(const kind of ['pass','lob']){
    const {match,advance,handler,input}=halfCourt(),mate=match.players[1];
    Object.assign(mate,{u:10.5,v:.25,dv:.65});
    input(mate,{v:.2});input(handler,{aimU:1,[kind]:true});
    advance(.08);
    assert.equal(handler.action,kind);assert.equal(match.ball.owner,handler.id);
    input(handler,{});
    let high=0;
    for(let n=0;n<100 && match.ball.owner!==mate.id;n++){
      advance(PICKUP_STEP);if(match.ball.owner===null)high=Math.max(high,match.ball.y);
    }
    assert.equal(match.ball.owner,mate.id);assert.equal(mate.action,'catch');heights.push(high);
  }
  assert.ok(heights[1]>heights[0]+.42);
});

test('a timed defensive jump can block a rising release or secure a high rebound for a new possession',()=>{
  for(const kind of ['block','rebound']){
    const {match,advance,handler,input}=halfCourt(),defender=match.players[3];
    Object.assign(defender,{u:9.3,v:0,aimU:-1,aimV:0});
    input(defender,{shoot:true,aimU:-1});advance(.23);
    Object.assign(match.ball,{owner:null,last:handler.id,shot:1,strikeKind:'shot',u:defender.u-.34,v:0,
      du:0,dv:0,y:kind==='block'?2.48:2.32,dy:kind==='block'?2.1:-1.4,flight:0});
    advance(PICKUP_STEP);
    if(kind==='block'){
      assert.equal(match.ball.strikeKind,'block');assert.equal(match.ball.owner,null);assert.equal(match.ball.shot,0);
    }else{
      assert.equal(match.ball.owner,defender.id);assert.equal(defender.action,'rebound');
      assert.equal(match.cleared,false);assert.ok(match.shotClock>11.9);
      advance(.12);input(defender,{});advance(.25);
      assert.equal(match.ball.owner,defender.id,'releasing the rebound button secures the ball on landing');
      assert.equal(match.phase,'play');assert.equal(defender.jump,0);
    }
  }
});

test('both sports sprint on and off the ball, use stamina only while moving, and recover from exhaustion',()=>{
  for(const sport of ['basketball','soccer'])for(const carried of [false,true]){
    const {match,advance}=setup(sport),p=match.players[carried?0:1];
    const set=changes=>match.input(p.id,{...pickupInput(idle),...changes});
    set({run:true});advance(.3);assert.equal(p.energy,1);assert.equal(p.sprinting,false);
    set({u:1});advance(.43);const jog=Math.hypot(p.du,p.dv);
    set({u:1,run:true});advance(.43);
    assert.ok(p.sprinting && Math.hypot(p.du,p.dv)>jog+1.55 && p.energy<1,sport);
    p.energy=.036;advance(.04);assert.equal(p.winded,true);assert.equal(p.sprinting,false);
    set({});advance(1.8);assert.equal(p.winded,false);assert.ok(p.energy>=.34);
  }
});

test('both NPC teams complete games with goals and baskets on the measured footprint',()=>{
  for(const sport of ['basketball','soccer']){
    const m=createPickupMatch({sport,x:0,z:0,angle:0,length:sport==='basketball'?30:42,width:sport==='basketball'?16:26});
    m.start();
    for(let n=0;n<24500 && m.phase!=='finished';n++)m.advance(PICKUP_STEP);
    assert.equal(m.phase,'finished');assert.ok(m.score[0]+m.score[1]>0,sport);
  }
});

function soccerPlay(match, {u=0,v=0}={}){
  const carrier=match.players[0], defender=match.players[5];
  for(const [i,p] of match.players.entries())Object.assign(p,{u:-12+i*1.1,v:i%2?9:-9,du:0,dv:0});
  Object.assign(carrier,{u,v,aimU:1,aimV:0});
  Object.assign(match.ball,{owner:carrier.id,last:carrier.id,u:u+.47,v,y:.11,du:0,dv:0,dy:0});
  return {carrier,defender};
}

test('an NPC defender comes in ball-side, challenges at contact, and takes the ball from a human',()=>{
  const {match,advance}=setup('soccer'),{carrier,defender}=soccerPlay(match);
  Object.assign(defender,{u:2.2,v:.28,aimU:-1,aimV:0});
  match.leave(defender.user);
  let challenge=false;
  for(let i=0;i<106;i++){
    advance(PICKUP_STEP);
    if(defender.action==='tackle' && match.ball.owner!==carrier.id){challenge=true;break;}
  }
  assert.ok(challenge);
});

test('the closest defender goes around the carrier while their teammate stays in cover',()=>{
  const {match,advance}=setup('soccer'),{carrier,defender}=soccerPlay(match);
  const cover=match.players[6];
  Object.assign(defender,{u:-1.15,v:0,aimU:1,aimV:0});
  Object.assign(cover,{u:1.25,v:3.9,aimU:1,aimV:0});
  match.leave(defender.user);match.leave(cover.user);
  for(let i=0;i<120 && match.ball.owner===carrier.id;i++)advance(PICKUP_STEP);
  assert.equal(defender.action,'tackle');
  assert.ok(Math.abs(defender.v-carrier.v)>.48,'the challenge comes around the carrier’s shoulder');
  assert.ok(Math.hypot(cover.u-carrier.u,cover.v-carrier.v)>2.6);
  assert.notEqual(match.ball.owner,carrier.id);
  assert.equal(match.phase,'play');
});

test('the soccer kickoff places the player and ball once before the whistle',()=>{
  const match=createPickupMatch({sport:'soccer',x:0,z:0,angle:0,length:42,width:26});
  const kicker=match.players[match.join(7)];
  match.start();
  assert.equal(match.phase,'restart');
  const position=[kicker.u,kicker.v,match.ball.u,match.ball.v];
  assert.deepEqual(position.slice(0,2),[-.5,0]);
  match.advance(.25);match.advance(.25);match.advance(.25);match.advance(.16);
  assert.equal(match.phase,'play');
  assert.equal(match.ball.owner,kicker.id);
  assert.deepEqual([kicker.u,kicker.v,match.ball.u,match.ball.v],position);
});

test('a keeper reads a central shot, sets, and holds it with both possession and a save event',()=>{
  const {match,advance,targets}=setup('soccer');
  soccerPlay(match);
  const keeper=match.players[9];
  match.leave(keeper.user);
  Object.assign(keeper,{u:targets.end-1.3,v:0,aimU:-1,aimV:0});
  Object.assign(match.ball,{owner:null,u:targets.end-9,v:.04,y:.72,du:16,dv:0,dy:1.2,
    strikeTick:match.tick,strikeKind:'shot'});
  advance(.55);
  assert.equal(match.ball.owner,keeper.id);
  assert.equal(keeper.action,'keeperCatch');assert.ok(keeper.handBall>7);
  assert.equal(match.ball.impact.kind,'save');
  assert.deepEqual(match.score,[0,0]);
});

test('a keeper dives across an angled shot and a late strike beyond reach can still score',()=>{
  for(const reachable of [true,false]){
    const {match,advance,targets}=setup('soccer');
    soccerPlay(match);
    const keeper=match.players[9];
    match.leave(keeper.user);
    Object.assign(keeper,{u:targets.end-1.3,v:reachable?0:-2.65,aimU:-1,aimV:0});
    Object.assign(match.ball,{owner:null,u:targets.end-(reachable?8.6:3.2),v:reachable?1.25:3.03,
      y:1.58,du:reachable?21:22,dv:reachable?1.9:0,dy:reachable?1.9:1.1,
      strikeTick:match.tick,strikeKind:'shot'});
    advance(.47);
    if(reachable){assert.equal(keeper.action,'keeperDive');assert.equal(match.ball.strikeKind,'save');}
    else assert.deepEqual(match.score,[1,0]);
  }
});

test('slide tackles win the ball cleanly and fouls restart at the spot or award a penalty in the box',()=>{
  for(const kind of ['clean','freeKick','penalty']){
    const {match,advance,targets}=setup('soccer');
    const u=kind==='penalty'?targets.end-4:0,{carrier,defender}=soccerPlay(match,{u});
    const clean=kind==='clean', direction=clean?-1:1;
    Object.assign(defender,{u:carrier.u-direction*.94,v:0,aimU:direction,aimV:0});
    match.input(defender.id,pickupInput([direction,0,direction,0,0,0,0,0,0,1]));
    advance(.08);
    if(clean){
      assert.equal(match.phase,'play');assert.equal(defender.action,'slide');assert.notEqual(match.ball.owner,carrier.id);
      assert.equal(match.ball.tackled,carrier.id);continue;
    }
    assert.equal(match.phase,'restart');assert.equal(match.event,kind==='penalty'?'Penalty':'Free kick');
    advance(.91);
    assert.equal(match.setPiece?.kind,kind);assert.equal(match.setPiece?.kicker,carrier.id);
    if(kind==='penalty'){
      assert.equal(match.ball.v,0);
      assert.equal(match.ball.u,targets.end-targets.penaltySpot);
      const keeper=match.players[9];
      assert.ok(targets.end-keeper.u<.30 && keeper.keeperReady);
      match.input(carrier.id,pickupInput([0,0,1,.26,0,0,0,0,1]));advance(.31);
      match.input(carrier.id,pickupInput(idle));advance(.64);
      assert.deepEqual(match.score,[1,0]);
    }
  }
});

test('a throw-in uses the touchline and two-handed animation, and a defender deflection sets a corner',()=>{
  for(const kind of ['throwIn','corner']){
    const {match,advance,targets}=setup('soccer');
    const {carrier,defender}=soccerPlay(match);
    Object.assign(match.ball,kind==='throwIn'?
      {owner:null,last:defender.id,u:3,v:targets.side-.13,du:1,dv:8}:
      {owner:null,last:defender.id,u:targets.end-.13,v:7,du:8,dv:0});
    advance(.1);assert.equal(match.phase,'restart');
    advance(.91);assert.equal(match.setPiece?.kind,kind);assert.equal(match.ball.owner,carrier.id);
    assert.ok(match.ball.v>targets.side-.3);
    const mark=match.setPiece.point;
    match.input(carrier.id,pickupInput([0,0,0,-1,0,0,0,1,0]));
    advance(kind==='throwIn'?.30:.16);
    assert.equal(match.phase,'play');
    assert.ok(match.ball.dv<0 && match.ball.y>.35);
    assert.equal(match.ball.strikeKind,kind==='throwIn'?'throwIn':'lob');
    assert.equal(carrier.action,kind==='throwIn'?'throwIn':'lob');
    if(kind==='throwIn')assert.equal(mark.v,targets.side);
  }
});

test('soccer charges, plants before contact, and produces distinct driven and lifted shots',()=>{
  const shots=[];
  for(const power of [.13,.70]){
    const {match,advance}=setup('soccer'),{carrier}=soccerPlay(match);
    match.input(carrier.id,pickupInput([0,0,1,0,0,0,0,0,1]));advance(power);
    match.input(carrier.id,pickupInput(idle));advance(1/60);
    assert.equal(carrier.action,'kick');assert.equal(match.ball.owner,carrier.id,'the planted foot precedes ball release');
    advance(.14);
    assert.equal(match.ball.owner,null);
    assert.equal(match.ball.strikeKind,'shot');
    shots.push({speed:match.ball.du,lift:match.ball.dy});
  }
  assert.ok(shots[1].speed>shots[0].speed+7);
  assert.ok(shots[1].lift>shots[0].lift+2);
});

test('off-ball players keep their wings on a check even after a new ball handler takes over',()=>{
  const court={sport:'basketball',x:0,z:0,angle:0,length:25.06,width:13.13};
  for(const swap of [false,true]){
    const match=createPickupMatch(court);
    match.join(11);
    if(swap){match.join(12);match.join(13);match.leave(11);}
    match.start();
    for(let i=0;i<60;i++)match.advance(PICKUP_STEP);
    const holder=match.players[match.ball.owner];
    assert.equal(holder.user,swap?13:11);
    const wing=match.players.filter(p=>p.team===holder.team && p!==holder);
    assert.ok(wing[0].v*wing[1].v<0);
    const side=wing.map(p=>Math.sign(p.v));
    match.input(holder.id,pickupInput([...idle.slice(0,8),1]));
    for(let i=0;i<60;i++){
      match.advance(PICKUP_STEP);
      assert.ok(wing.every((p,k)=>p.v*side[k]>2.5));
    }
  }
});
