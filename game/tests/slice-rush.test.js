import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoomCamera} from '../dist/shop-view.js';
import {PerspectiveCamera,Scene,Vector3} from '../dist/vendor/three.module.min.js';
import {createPizzaShift} from '../dist/slice-shift.js';
import {planRoom} from '../dist/interiors.js';
import {roomPoint,roomLocal,crossesFixture} from '../dist/room.js';
import {pathsFromDoor} from '../dist/room-walk.js';
import {pizzaVenue,deliveryStops} from '../dist/slice-venue.js';
import {openService,clockIn,clockOut,advanceService,workTicket,kitchenActions,pieModel,stationFor,inReach,BAKE,BURNT,TURN} from '../dist/slice-rush.js';
import {counterInReach} from '../dist/food-counter.js';

function floorplan(width=7,depth=10,skew=0){
  const place={id:'0,0:43',name:'NY FRESH PIZZA',x:56,z:603,kind:'pizza',group:'food'};
  return planRoom({place,x:56,z:603,nx:0,nz:-1,tx:1,tz:0,width,skew},(x,z)=>z<=603+depth);
}
const stand=p=>({x:p.sx,y:p.floor,z:p.sz,space:p.space,mode:0});
function setup(){
  const r=floorplan(),drop={id:'0,0:44',name:'Down the block',x:89,z:607,sx:89,sz:607,floor:4,y:5,space:'street',reach:2};
  const site=pizzaVenue(r,4,[drop]),s=openService(site,0);clockIn(s,1);clockIn(s,2);
  function act(id,op,no=1){
    const a=kitchenActions(s,id).find(a=>a.op===op && a.ticket===no);
    assert.ok(a,op+' on ticket '+no);return workTicket(s,id,op,no,stand(stationFor(site,a.point)));
  }
  return {site,s,act};
}
test('fixtures in narrow, deep and skewed pizza shops have a walkable path from their real door',()=>{
  for(const skew of [0,.24])for(const w of [4,4.5,5,6,7,9])for(const d of [4,6,8,12]){
    const r=floorplan(w,d,skew),site=pizzaVenue(r,4),nodes=pathsFromDoor(r,.25,.35);
    assert.ok(site,'width '+w+' depth '+d+' skew '+skew);
    for(const key of ['board','oven','pass','register']){
      const q=site[key],n=nodes.find(n=>{const [x,z]=roomPoint(r,n.a,n.b);return Math.hypot(x-q.sx,z-q.sz)<.001;});
      assert.ok(n);assert.equal(q.space,'room/0,0:43');assert.ok(q.y>q.floor);
      for(let step=n;step.prev;step=step.prev)assert.ok(!r.things.some(t=>t.solid && crossesFixture(step,step.prev,t,.35)));
    }
  }
});
test('every walkable checkout position in a skewed shop also reaches the Slice Rush register',()=>{
  const r=floorplan(7,10,.37),site=pizzaVenue(r,4),sim={room:{...r}},worker=stand(site.register);
  let customer=0,operator=0;
  for(const {a,b} of pathsFromDoor(r,.25,.35)){
    Object.assign(sim.room,{a,b});if(!counterInReach(sim))continue;
    const [x,z]=roomPoint(r,a,b);
    assert.ok(inReach(site,'register',{...worker,x,z}));
    if((a-r.register.a)*r.register.da+(b-r.register.b)*r.register.db>.34)operator++;
    else customer++;
  }
  assert.ok(customer && operator);
  assert.ok(!inReach(site,'register',{...worker,space:'street'}));
  assert.ok(!inReach(site,'register',{...worker,y:worker.y+3}));
  assert.ok(!inReach(site,'register',{...worker,x:worker.x+5}));
});
test('a pending clock-in or unfinished food order keeps the register interaction until the player can work',()=>{
  const sim={room:{...floorplan(),floor:4},player:{mode:'walk'},shopping:{}},sent=[];
  const net={joined:true,supportsSliceRush:true,sendSlice:(op)=>{sent.push(op);return true;}};
  const shift=createPizzaShift({sim,scene:new Scene(),layer:1,fronts:()=>[],ground:()=>4,blocked:()=>false,nameOf:p=>p.name,
    clockInIssue:()=>'',network:()=>net,announce:()=>{},sound:()=>{},save:()=>{}});
  const q=shift.workplace().register;Object.assign(sim.player,{x:q.sx,z:q.sz,y:q.floor});
  sim.shopping.order={};assert.match(shift.prompt().label,/food order/);
  assert.ok(shift.interact());assert.deepEqual(sent,[]);
  sim.shopping.order=null;assert.ok(shift.interact());assert.equal(shift.prompt().op,'pending');
  assert.ok(shift.interact());assert.deepEqual(sent,['clock']);
  shift.receive({error:'All four cooks are on shift.'});assert.equal(shift.prompt().op,'clock');
});
test('ingredients and the two oven decks persist across handoffs, and a real street handoff pays once',()=>{
  const {site,s,act}=setup();
  assert.equal(workTicket(s,1,'stretch',1,{...stand(site.board),space:'street'}),null);
  assert.equal(workTicket(s,1,'stretch',1,{...stand(site.board),mode:1}),null);
  assert.equal(workTicket(s,1,'stretch',1,{...stand(site.board),x:777}),null);
  for(const op of ['stretch','sauce','cheese','top'])act(1,op);
  assert.equal(pieModel(s.tickets[0]),'pizzaCheese');act(2,'lift');act(2,'load');
  for(const op of ['stretch','sauce','cheese','top','lift','load'])act(1,op,2);
  assert.deepEqual(s.tickets.slice(0,2).map(t=>t.deck),[0,1]);
  advanceService(s,TURN);act(1,'turn');assert.ok(advanceService(s,BAKE-TURN));
  act(2,'unload');assert.equal(pieModel(s.tickets[0]),'pizzaBakedCheese');
  act(2,'box');act(1,'take');const first=act(1,'serve');
  assert.deepEqual(first.crew.sort(),[1,2]);assert.equal(first.pay,47);
  assert.equal(workTicket(s,1,'serve',1,stand(site.register)),null);
  act(1,'unload',2);act(1,'box',2);act(2,'take',2);
  assert.equal(workTicket(s,2,'serve',2,stand(site.register)),null);
  assert.equal(act(2,'serve',2).pay,65);assert.equal(s.served,2);assert.equal(s.earned,112);
});
test('leaving with a pie or box returns it to an actual surface; burnt tickets can be refired',()=>{
  const {s,act}=setup();
  for(const op of ['stretch','sauce','cheese','top','lift'])act(1,op);
  clockOut(s,1);assert.equal(s.tickets[0].stage,'prepared');
  act(2,'lift');act(2,'load');advanceService(s,BURNT+.5);
  assert.equal(pieModel(s.tickets[0]),'pizzaBurnt');act(2,'clear');
  for(const op of ['stretch','sauce','cheese','top','lift','load'])act(2,op);
  advanceService(s,BAKE);act(2,'unload');clockIn(s,1);clockOut(s,2);
  assert.equal(s.tickets[0].stage,'onPass');act(1,'box');act(1,'take');clockIn(s,2);clockOut(s,1);
  assert.equal(s.tickets[0].stage,'boxed');act(2,'take');assert.ok(act(2,'serve').pay>0);
});
test('deliveries use a different mapped, accessible doorway, or stay at the counter',()=>{
  const r=floorplan(),f=(id,x)=>({place:{id,name:id},x,z:r.z,nx:0,nz:-1});
  const drops=deliveryStops(r,[f(r.place.id,90),f('closed pavement',80),f('unreachable',220),f('bakery',103)],()=>4,x=>x===80,p=>p.name);
  assert.deepEqual(drops.map(d=>d.name),['bakery']);
  const counterOnly=openService(pizzaVenue(r,4),0);assert.ok(counterOnly.tickets.every(t=>t.drop===null));
});

test('the playing camera clears the cook at the oven and stays inside the room through a full orbit',()=>{
  for(const width of [4,7]){
    const plan=floorplan(width,8),room={...plan,floor:4},oven=pizzaVenue(room,4).oven,p=stand(oven);
    const update=createRoomCamera(),camera=new PerspectiveCamera(),aim=new Vector3();
    Object.assign(room,roomLocal(room,p.x,p.z));
    for(let yaw=-Math.PI;yaw<Math.PI;yaw+=Math.PI/8){
      for(let i=0;i<90;i++)update(camera,room,p,yaw,.95,0,1/30,null,true);
      const eye=camera.position,at=roomLocal(room,eye.x,eye.z);
      camera.getWorldDirection(aim);
      assert.ok(Math.abs(at.a)<room.width/2 && at.b>0 && at.b<room.depth);
      assert.ok(eye.y>p.y+1.8 && eye.y<room.floor+3.1);
      assert.ok(Math.hypot(eye.x-p.x,eye.z-p.z)>.7 || eye.y>p.y+2.18);
      const alignment=(aim.x*Math.sin(yaw)+aim.z*Math.cos(yaw))/Math.hypot(aim.x,aim.z);
      assert.ok(alignment>.998,'the stick or mouse controls aim throughout the orbit');
    }
  }
});

test('four counter tickets close the on-site shift, save the pay and free the register for the next one',()=>{
  const room={...floorplan(),floor:4},sim={room,player:{mode:'walk'},shopping:{}},scene=new Scene();
  let cash=0,saved=null;
  const shift=createPizzaShift({sim,scene,layer:1,fronts:()=>[],ground:()=>4,blocked:()=>false,nameOf:p=>p.name,
    clockInIssue:()=>'',network:()=>null,announce:()=>{},sound:()=>{},paid:n=>{cash+=n;},save:()=>{saved=shift.record;}});
  const venue=shift.workplace();
  function at(key){
    const q=venue[key];Object.assign(sim.player,{x:q.sx,y:q.floor,z:q.sz});
  }
  function use(key,op){
    at(key);assert.equal(shift.prompt()?.op,op);
    assert.ok(shift.interact());shift.tick(.8);
  }
  use('register','clock');
  for(let i=0;i<4;i++){
    for(const op of ['stretch','sauce','cheese','top','lift'])use('board',op);
    use('oven','load');shift.tick(11);use('oven','unload');
    use('pass','box');use('pass','take');use('register','serve');
  }
  assert.equal(cash,175);assert.equal(shift.active,false);assert.equal(saved,null);
  assert.equal(scene.getObjectByName('Slice Rush kitchen').visible,false);
  use('register','clock');assert.equal(shift.state.served,0);assert.equal(cash,175);
});

function lastOrder(online=false,outside=false){
  const {site}=setup(),room={...floorplan(),floor:4};
  const sim={room:outside?null:room,player:{mode:'walk'},shopping:{}};
  if(sim.room)sim.doorway={plan:room,floor:4,visitors:new Set(),player:sim.player};
  const s=openService(site,0),me=online?9:0,t=s.tickets.at(-1);
  clockIn(s,me);
  for(const ticket of s.tickets)ticket.stage='served';
  t.drop=outside?0:null;t.stage='carrying';t.holder=me;s.served=3;
  const joined=[];
  const shift=createPizzaShift({sim,scene:new Scene(),layer:1,fronts:()=>[],ground:()=>4,blocked:()=>false,
    network:()=>({sendSlice:()=>true}),announce:()=>{},sound:()=>{},paid:()=>{},save:()=>{},
    joinStreet:actor=>{joined.push(actor);return true;}});
  const point=outside?site.drops[0]:site.register;
  Object.assign(sim.player,{x:point.sx,y:point.floor,z:point.sz});
  const sync=()=>shift.receive({state:structuredClone(s),me});
  if(online)sync();else shift.restore(s);
  const guest=shift.customer();
  assert.ok(guest);
  guest.look={height:1.78,pace:1.29};
  return {shift,guest,sim,t,s,sync,joined};
}

test('the last counter customer keeps their identity, takes the box and follows the aisle out',()=>{
  const {shift,guest,sim,joined}=lastOrder();
  const {x,z}=guest;
  assert.ok(Math.hypot(sim.player.x-x,sim.player.z-z)>.75);
  assert.equal(shift.interact(),true);assert.equal(shift.active,false);
  assert.equal(shift.customer(),null);
  shift.tick(.16);
  assert.equal(shift.release.show,true);
  assert.ok(!guest.carry && guest.acceptBox.grip>0);
  assert.strictEqual(shift.customers()[0],guest);
  assert.deepEqual([guest.x,guest.z],[x,z]);
  shift.tick(.3);assert.equal(guest.carry,'pizzaBox');
  assert.equal(shift.release.show,false);
  assert.equal(guest.acceptBox.grip,1);
  assert.equal(guest.clip,'idle');
  let through=false,walking=false;
  for(let i=0;i<380 && !joined.length;i++){
    const prev=roomLocal(sim.room,guest.x,guest.z);
    shift.tick(.05);
    const now=roomLocal(sim.room,guest.x,guest.z);
    if(guest.clip==='walk')walking=true;
    if(prev.b>=0 && now.b<0){through=true;assert.ok(Math.abs(now.a)<.55);}
    for(const fixture of sim.room.things)if(fixture.solid)
      assert.ok(!crossesFixture(prev,now,fixture,.14));
  }
  assert.ok(walking && through);
  assert.strictEqual(joined[0],guest);
  assert.equal(guest.shoppedUntil,90);
  assert.equal(guest.acceptBox,null);assert.equal(shift.release,null);
  assert.equal(shift.customers().length,0);
  assert.equal(guest.carry,'pizzaBox');
});

test('online handoff waits for the lobby and survives the final receipt without a duplicate customer',()=>{
  const {shift,guest,t,s,sync,joined}=lastOrder(true,true);
  assert.ok(shift.interact());shift.tick(.5);
  assert.strictEqual(shift.customer(),guest);
  assert.ok(!guest.carry);
  t.stage='served';t.holder=null;s.served=4;sync();sync();
  assert.equal(shift.active,false);
  assert.deepEqual(shift.customers(),[guest]);
  for(let i=0;i<60;i++)shift.tick(.05);
  assert.equal(guest.carry,'pizzaBox');
  assert.deepEqual(joined,[guest]);assert.equal(shift.customers().length,0);
});
