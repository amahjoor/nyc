import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Scene, Vector3 } from '../dist/vendor/three.module.min.js';
import { createSportsCourts, addCourtPlaces } from '../dist/sports-courts.js';
import { createPlaceLayer } from '../dist/map-places.js';
import { createPlaceIndex } from '../dist/local-search.js';
import { StreetObjects } from '../dist/street-objects.js';
import { MEMBERS } from '../dist/human-cast.js';
import { createPickupMatch, fromCourt, PICKUP_STEP, toCourt } from '../dist/pickup-match.js';
import { createPickupPlay } from '../dist/pickup-play.js';
import { withTeamShirt } from '../dist/human-looks.js';

const { courts } = JSON.parse(readFileSync(new URL('../dist/courts.json', import.meta.url)));

test('the orange online player sees their teammates on both courts and quick shot-button taps reach the lobby',t=>{
  const previous=globalThis.document,brush=new Proxy({},{get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  for(const sport of ['basketball','soccer']){
    const elements=new Map(),classes=new Map(),inputs=[],shirts=[];
    const $=id=>{
      if(!elements.has(id))elements.set(id,{style:{},addEventListener(){},setAttribute(){},classList:{toggle:(name,on)=>classes.set(name,on)}});
      return elements.get(id);
    };
    const scene=new Scene(),sim={player:{x:0,y:0,z:0,angle:0},updateGrounding(){}};
    const court={sport,x:0,z:0,angle:0,length:sport==='soccer'?42:30,width:sport==='soccer'?26:16};
    const match=createPickupMatch(court);
    match.join(41);const slot=match.join(82);match.start();
    for(let i=0;i<64;i++)match.advance(PICKUP_STEP);
    const view=createPickupPlay({courts:[court],scene,floorAt:()=>0,turfAt:()=>0,$,sim,notice(){},onTeamChange:()=>shirts.push(view.shirtFor()),
      lobby:()=>({sendPickup(cmd,row){if(cmd==='input')inputs.push(row);return true;}})});
    view.enter({id:0,court},true);
    view.receive({court:0,slot,state:JSON.parse(JSON.stringify(match.snapshot()))});
    const frame=(keys,ms)=>view.tick(PICKUP_STEP,{moveX:0,moveZ:0,pickupAim:{x:1,z:0}},new Set(keys),ms);
    frame([],100);
    const group=scene.getObjectByName('Pickup match');
    assert.equal(classes.get('orange-side'),true);assert.match($('pickup-score').textContent,/Orange \(you\)/);
    const street={top:'service-polo',topColour:'#2a2632'};
    assert.equal(withTeamShirt(street,view.shirtFor(41)).topColour,'#60aeec');
    assert.equal(withTeamShirt(street,view.shirtFor(82)).topColour,'#ffac66');
    assert.equal(withTeamShirt(street,view.shirtFor(99)),street);
    view.receive({court:0,slot,state:match.snapshot()});
    assert.equal(group.children.filter(m=>m.name==='Pickup teammate' && m.visible).length,match.players.length/2-1);
    assert.equal(group.children.filter(m=>m.name==='Pickup opponent' && m.visible).length,match.players.length/2);
    const ball=scene.getObjectByName('Pickup ball');
    assert.ok(ball.position.toArray().every(Number.isFinite));
    if(sport==='basketball')assert.ok(Math.abs(ball.quaternion.w)<1,'the seams turn during a stationary dribble');
    frame(['Space'],106);frame([],114);frame([],130);frame([],160);
    assert.deepEqual(inputs.map(row=>row[8]),[0,1,0]);
    view.leave();assert.ok(!group.visible && $('pickup-hud').hidden);
    assert.deepEqual(shirts,[0xffac66,null]);assert.equal(withTeamShirt(street,view.shirtFor()),street);
  }
});
test('the map and search take players to the same courts that are drawn on the ground', () => {
  const places = { kinds: [], places: [] };
  addCourtPlaces(places, courts);
  const map = createPlaceLayer(places), search = createPlaceIndex(places);
  assert.equal(map.totals.courts, courts.length);
  for (const sport of ['basketball', 'soccer']) {
    const facilities = courts.filter(court => court.sport === sport);
    for (const borough of [1, 2, 3, 4, 5]) {
      const near = facilities.find(court => court.borough === borough);
      const result = search.search(sport, { near, borough })[0];
      assert.deepEqual([result.x, result.z], [near.x, near.z]);
      assert.equal(map.nearest(near, 1, ['courts']).name, result.name);
    }
  }
});

test('court furniture and collision follow terrain revisions, travel and the overview together', t => {
  const brush = new Proxy({}, { get: () => () => {} });
  const old = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  t.after(() => { if (old) globalThis.document = old; else delete globalThis.document; });
  const scene = new Scene(), physics = new StreetObjects();
  const hoop = courts.find(c => c.sport === 'basketball');
  const pitch = courts.find(c => c.sport === 'soccer' && Math.hypot(c.x - hoop.x, c.z - hoop.z) > 1000);
  let elevation = 12;
  const view = createSportsCourts([hoop, pitch], { scene, physics, heightAt: () => elevation });
  const furniture = () => [...physics.groups.values()].flat();
  const posts = () => furniture().filter(body => body.id.startsWith('court-post:'));
  view.update(hoop, true, 0);
  const original = scene.children[0];
  assert.equal(posts().length, 2);
  view.update(hoop, true, 0);
  assert.equal(scene.children[0], original);
  elevation += 3;
  view.update(hoop, true, 1);
  assert.ok(posts().every(p => Math.abs(p.y - elevation) < .1));
  view.update(pitch, true, 1);
  assert.equal(scene.children.length, 1);
  assert.equal(posts().length, 4);
  assert.equal(furniture().filter(p => p.id.startsWith('court-bench:')).length, 5);
  assert.ok(furniture().every(p => physics.contact(p.x, p.z, .3, elevation, null, 0)?.body.fixed));
  view.update(pitch, false, 1);
  assert.equal(physics.groups.size, 0);
  assert.equal(scene.children.length, 0);
  view.update(pitch, true, 1);
  assert.equal(scene.children.length, 1);
  view.dispose();
  assert.equal(physics.groups.size, 0);
  assert.equal(scene.children.length, 0);
});

test('soccer fields stream in cast practice and warmups before pickup and keep their bench spectators during it', t => {
  const previous = globalThis.document, brush = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
  const scene = new Scene(), physics = new StreetObjects(), sounds = new Set();
  const pitch = courts.find(court => court.park === 'James J Walker Park' && court.sport === 'soccer');
  const basketball = courts.find(court => court.park === 'Grand Canal Court' && court.sport === 'basketball');
  let terrain = 8;
  const view = createSportsCourts([basketball, pitch], { scene, physics, heightAt: () => terrain,
    sound: (sport, kind) => { if(sport==='soccer')sounds.add(kind); } });
  t.after(() => view.dispose());
  view.update(basketball, true, 0);
  view.updateLife(basketball, 1/60, true);
  assert.ok(view.actors.length>=6 && scene.getObjectByName('Playground basketball')?.visible);
  view.update(pitch, true, 0);
  view.updateLife(pitch, 1/60, true);
  const ball = scene.getObjectByName('Soccer practice ball');
  assert.ok(ball?.visible);
  assert.equal(view.actors.length, 7);
  assert.ok(view.actors.every(actor => actor.requiresFigure && actor.look.member >= 0 && actor.look.member < MEMBERS));
  const watchers = view.actors.filter(actor => actor.sitting);
  assert.equal(watchers.length, 2);
  assert.ok(watchers.every(actor => actor.seat.seatKind === 'bench' && toCourt(pitch, actor.x, actor.z).v > pitch.width * .46));
  const start = ball.position.clone();
  const runner = {mode:'walk',grounded:true,x:start.x+.15,y:8.06,z:start.z};
  view.updateLife(runner, .2, true, null, {x:start.x-.9,y:runner.y,z:runner.z});
  assert.ok(ball.position.x > start.x+.22,'a passing player nudges the ball in their direction of travel');
  const clips = new Set(), shooters = new Set();
  let high = 0, hands = false, feet = false;
  for (let i = 0; i < 4800; i++) {
    view.updateLife(pitch, 1/60, true);
    for (const actor of view.actors) {
      clips.add(actor.clip);
      if (actor.clip === 'pickupKick') shooters.add(actor);
      if (actor.soccerGrip?.weight > .9 && ball.position.y-actor.y > .6) hands = true;
      if (actor.clip?.startsWith('soccerTouch') && ball.position.y-actor.y < .18) feet = true;
    }
    high = Math.max(high, ball.position.y);
  }
  assert.ok(['soccerCalfLeft','soccerCalfRight','soccerShoulderRoll','idle'].every(clip => clips.has(clip)));
  assert.ok(hands && feet);
  assert.ok(clips.has('soccerKeeperCatch') && [...clips].some(clip => clip?.startsWith('soccerKeeperDive')));
  assert.equal(shooters.size, 2);
  assert.ok(sounds.has('contact') && sounds.has('save') && sounds.has('score'));
  assert.ok(high > 9.4);
  view.updateLife(pitch, 1/60, true, 1);
  assert.deepEqual(view.actors, watchers);
  assert.equal(ball.visible, false);
  view.updateLife(pitch, 1/60, true);
  assert.ok(ball.visible && view.actors.length === 7);
  const beforeRevision = ball.position.clone(), roster = [...view.actors];
  terrain++;
  view.update(pitch, true, 1);
  view.updateLife(pitch, 0, true);
  assert.equal(scene.getObjectByName('Soccer practice ball'),ball);
  assert.deepEqual(view.actors,roster);
  assert.ok(Math.abs(ball.position.y-beforeRevision.y-1)<1e-5);
  assert.equal(ball.position.x,beforeRevision.x);
  assert.equal(ball.position.z,beforeRevision.z);
  view.update(pitch, false, 1);
  view.updateLife(pitch, 0, false);
  assert.equal(ball.parent, null);
  assert.deepEqual(view.actors, []);
});

test('soccer grounding samples the same sloping triangles that players see', t => {
  const previous = globalThis.document, brush = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
  const court = {sport:'soccer', x:11, z:17, angle:.8, length:24, width:16};
  const scene = new Scene(), physics = new StreetObjects();
  const heightAt = (x,z) => {const {u,v}=toCourt(court,x,z);return 6+.03*u*u+.025*v*v+.03*u*v;};
  const view = createSportsCourts([court], { scene, physics, heightAt });
  t.after(() => view.dispose());
  view.update(court, true, 0);scene.updateMatrixWorld(true);
  for(const [u,v] of [[3.2,1.3],[-6.1,-2.4],[0,-3.1],[9.9,7.4]]){
    const {x,z}=fromCourt(court,u,v);
    const hit = new Raycaster(new Vector3(x,30,z),new Vector3(0,-1,0)).intersectObject(scene.children[0].children[0])[0];
    const ground = view.soccerSurfaceAt(x,z);
    assert.equal(ground.kind,'soccer-field');
    assert.ok(Math.abs(view.floorAt(0,x,z)-hit.point.y)<1e-4);
    assert.equal(view.floorAt(0,x,z),ground.elevation);
  }
});

test('surveyed playgrounds have reachable check balls and circular scoring arcs with straight corners',async()=>{
  const {basketballLayout,behindArc}=await import('../dist/basketball.js');
  let small=0,large=0;
  for(const court of courts.filter(c=>c.sport==='basketball')){
    const t=basketballLayout(court);
    if(t.single)small++;else large++;
    assert.ok(t.post>t.end && t.post<court.length/2);
    assert.ok(Math.abs(t.hoop-(t.board-.381))<1e-8);
    assert.ok(t.side<court.width/2 && t.arcWidth<t.side);
    assert.ok(t.start<t.hoop-t.arc-.9);
    assert.ok(behindArc(t,t.hoop-t.arc-.01,0));
    assert.ok(!behindArc(t,t.hoop-t.arc+.01,0));
    assert.ok(behindArc(t,t.board,t.arcWidth+.01));
    assert.ok(!behindArc(t,t.board,t.arcWidth-.01));
    const match=createPickupMatch(court);
    match.join(8);match.start();
    const handler=match.players[0];
    assert.ok(behindArc(t,handler.u,handler.v));
    for(const p of match.players){
      assert.ok(p.u>t.start && p.u<t.end && Math.abs(p.v)<t.side);
    }
  }
  assert.ok(small>30 && large>500);
});

test('the mesh, contact bodies and scoring plane agree on full and single-basket courts',async t=>{
  const {basketballLayout,RIM_HEIGHT}=await import('../dist/basketball.js');
  const previous=globalThis.document,brush=new Proxy({}, {get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  for(const court of [courts.find(c=>c.park==='Grand Canal Court'),courts.find(c=>c.sport==='basketball' && c.length<12),
      courts.find(c=>c.park==='Holcombe Rucker Park')]){
    const scene=new Scene(),physics=new StreetObjects(),target=basketballLayout(court);
    const view=createSportsCourts([court],{scene,physics,heightAt:()=>9.3});
    view.update(court,true,1);scene.updateMatrixWorld(true);
    const goals=scene.children[0].children.filter(m=>m.name==='Basketball goal');
    assert.equal(goals.length,target.single?1:2);
    for(const goal of goals){
      const actual=goal.getWorldPosition(new Vector3());
      const point=toCourt(court,actual.x,actual.z);
      assert.ok(Math.abs(point.v)<.001 && Math.abs(Math.abs(point.u)-target.hoop)<.001);
      assert.ok(Math.abs(actual.y-RIM_HEIGHT-view.surfaceAt(actual.x,actual.z).elevation)<.001);
    }
    const end=fromCourt(court,court.length/2-.065,2),gate=fromCourt(court,0,-court.width/2);
    assert.ok(physics.contact(end.x,end.z,.25,9.4,null,0)?.body.fixed);
    assert.ok(!physics.contact(gate.x,gate.z,.25,9.4,null,0));
    view.swish(0);view.updateLife(court,.1,true);
    assert.ok(scene.children[0].children.some(m=>m.name==='Basketball net' && m.scale.y>1));
    view.dispose();
    assert.equal(physics.groups.size,0);
  }
});

test('a court lends the same regulars to pickup and sends only the displaced players to the sideline',async t=>{
  const {courtRegulars}=await import('../dist/basketball-regulars.js');
  const previous=globalThis.document,brush=new Proxy({},{get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  const court=courts.find(c=>c.park==='Grand Canal Court' && c.sport==='basketball');
  const group=courtRegulars(court),elements=new Map();
  assert.deepEqual(courtRegulars({...court}),group);
  assert.equal(new Set(group.map(g=>g.look.member)).size,group.length);
  const $=id=>{
    if(!elements.has(id))elements.set(id,{style:{},addEventListener(){},setAttribute(){},classList:{toggle(){}}});
    return elements.get(id);
  };
  const scene=new Scene(),sounds=new Set(),sim={player:{x:court.x,y:0,z:court.z,angle:0},updateGrounding(){}};
  const view=createSportsCourts([court],{scene,physics:new StreetObjects(),heightAt:()=>0,sound:(_,name)=>sounds.add(name)});
  t.after(()=>view.dispose());
  view.update(court,true,0);view.updateLife(court,.05,true);
  const warm=scene.getObjectByName('Playground basketball'),start=warm.position.clone();
  const cast=new Map(view.actors.map(a=>[a.regular,a.look]));
  assert.equal(cast.size,group.length);
  assert.ok(group.length>=7 && group.length<=10);
  assert.ok(view.actors.find(p=>p.sitting));
  const clips=new Set();
  for(let i=0;i<750;i++){
    view.updateLife(court,.04,true);
    for(const a of view.actors){
      assert.ok(Number.isFinite(a.x+a.y+a.z+a.heading));
      clips.add(a.clip);
    }
  }
  assert.ok(warm.position.distanceTo(start)>.1);
  assert.ok(sounds.has('bounce') && sounds.has('score'));
  assert.ok([...clips].some(c=>c?.startsWith('basketballDribble')));
  assert.ok([...clips].some(c=>c==='pickupShot' || c?.startsWith('basketballLayup') || c==='basketballShotLeft'));
  const play=createPickupPlay({courts:[court],scene,floorAt:view.floorAt,turfAt:view.turfAt,$,sim,
    lobby:()=>({sendPickup:()=>true}),notice(){}});
  const match=createPickupMatch(court);
  const slot=match.join(11);match.start();
  play.enter({id:0,court},true);
  const check=n=>{
    play.receive({court:0,slot,state:JSON.parse(JSON.stringify(match.snapshot()))});
    play.tick(.04,{},new Set(),101);
    for(let i=0;i<130;i++)view.updateLife(court,.04,true,0,null,undefined,play.state);
    assert.equal(warm.visible,false);
    assert.equal(play.actors.length,6-n);
    assert.equal(view.actors.length,group.length-play.actors.length);
    const everyone=[...play.actors,...view.actors];
    assert.equal(new Set(everyone.map(a=>a.regular)).size,cast.size);
    for(const a of everyone)assert.equal(a.look,cast.get(a.regular));
    for(const a of view.actors)assert.ok(Math.abs(toCourt(court,a.x,a.z).v)>court.width*.46);
  };
  check(1);
  match.join(22);match.join(33);check(3);
  match.join(44);match.join(55);match.join(66);check(6);
  match.leave(33);check(5);
  play.leave();view.updateLife(court,.01,true);
  const snapshot=JSON.parse(JSON.stringify(match.snapshot()));
  play.receive({court:0,state:snapshot,watch:true});
  const watch=play.watching();
  assert.equal(play.active,false);
  assert.ok(play.shirtFor(11));
  assert.equal(play.watching(watch.received+900),null);
  for(let i=0;i<145;i++)view.updateLife(court,.04,true,null,null,undefined,null,watch);
  assert.equal(view.actors.length,cast.size);
  assert.equal(view.actors.filter(a=>Math.abs(toCourt(court,a.x,a.z).v)<court.width*.46).length,1);
  assert.equal(new Set(view.actors.map(a=>a.regular)).size,cast.size);
  assert.ok(Math.hypot(warm.position.x-court.x,warm.position.z-court.z)<court.length);
  play.receive({court:null});
  assert.equal(play.watching(),null);
  assert.equal(play.shirtFor(11),null);
  assert.ok(warm.visible);
  view.update(court,true,1);
  view.updateLife(court,.01,true);
  for(const a of view.actors)assert.equal(a.look,cast.get(a.regular));
});
