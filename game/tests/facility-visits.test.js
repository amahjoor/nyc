import test from 'node:test';
import assert from 'node:assert/strict';
import {receiveImpulse} from '../dist/character-physics.js';
import {stepRoomInjury} from '../dist/room-injury.js';
import { planRoom,buildRoom } from '../dist/interiors.js';
import { populateShop,inviteCustomer } from '../dist/shop-life.js';
import { ShopDoor,roomLocal } from '../dist/room.js';
import {StreetObjects} from '../dist/street-objects.js';
import { pedestrianRadius } from '../dist/pedestrian-motion.js';
import { KIND,facilityIndex,unpackPlace } from '../dist/places.js';
import { fittingStock, fittedLook, purchaseStock } from '../dist/shop-stock.js';
import { servingFor,portionBase,takeawayServing } from '../dist/food-catalog.js';
import { plateStyle } from '../dist/menu.js';

const fixture=(kind,width,name=kind)=>planRoom({place:{id:name,kind,name,x:0,z:0},x:0,z:0,width,tx:1,tz:0,nx:0,nz:1},(x,z)=>z<0 && z>-(width===4?6:12));

test('customers take the open side of a sidewalk planter on the way in and out',()=>{
  for(const kind of ['coffee','gifts']){
    const plan=fixture(kind,8),group=buildRoom(plan),streetObjects=new StreetObjects();
    try{
      streetObjects.replace('patio',[{id:1,kind:'patio-planter',x:-1.84,y:2,z:1.066,
        tx:0,tz:1,half:.391,radius:.197,height:.6}]);
      const view={plan,group,streetObjects,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
      populateShop(view);
      const p={state:'walk',run:{},age:5,look:{pace:1.55},x:-3,z:1.48,y:2,phase:0};
      let paid=0,entered=false,around=0;
      for(let i=0;i<1000;i++){
        const time=20+i/20;
        view.door.step(.05);
        inviteCustomer(view,entered?[]:[p],time,()=>paid++);
        if(!p.visit)break;
        p.visit.step(p,.05,time);
        assert.ok(!streetObjects.contact(p.x,p.z,pedestrianRadius(p),p.y,null,time));
        if(p.z<0)entered=true;
        if(Math.abs(p.x+1.84)<.12 && p.z>1.97)around|=entered?2:1;
      }
      assert.equal(around,3);
      assert.equal(paid,1);
      assert.ok(!p.visit && Math.hypot(p.x+3,p.z-1.48)<.04);
    }finally{group.userData.dispose();}
  }
});

function visits(kind,width=7,name=kind) {
  const plan=fixture(kind,width,name),group=buildRoom(plan);
  const view={plan,group,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
  populateShop(view);
  const actors=Array.from({length:3},(_,i)=>({state:'walk',run:{},age:5,look:{pace:1.5},x:-.42+i*.42,z:2+i*.25,y:2,phase:0}));
  const phases=actors.map(()=>new Set()),rounds=actors.map(()=>new Set()),events=[],sales=[],preparations=new Set();
  for(const hook of ['mealAt','sampleAt']){
    const render=group.userData[hook];
    group.userData[hook]=(fixture,show,item)=>{events.push({hook,fixture,show,item});render(fixture,show,item);};
  }
  let concurrent=0;
  try{
    for(let t=20;t<220;t+=.05){
      view.door.step(.05);
      inviteCustomer(view,actors.filter((p,i)=>p.visit || !phases[i].size),t,(_shop,price)=>sales.push(price));
      concurrent=Math.max(concurrent,view.visitors.size);
      for(const [i,p] of actors.entries()){
        const v=p.visit;
        if(!v)continue;
        v.step(p,.05,t);
        phases[i].add(v.phase);
        if(['taking table order','listening to guest'].includes(v.phase))assert.equal(v.courseState,'menu');
        if(v.phase==='serving at the bar')assert.equal(v.courseState,'ordered');
        if(v.task?.sip)assert.equal(v.courseState,p.carry.endsWith('@1')?'tasting':'served');
        if(v.task?.meal && !v.task.transfer)assert.equal(v.courseState,v.task.meal.level===2?'served':'tasting');
        if(v.task?.receipt && v.table)assert.equal(v.courseState,'finished');
        if(v.phase==='waiting for host' && v.task) {
          const mark=v.task.point;
          assert.ok(Math.abs(mark.a+(plan.skew||0)*mark.b)>.92);
        }
        if(v.phase==='drinking' && v.task)assert.ok(p.sitting && portionBase(p.carry)===servingFor(v.item.name,true));
        if(v.mode==='cafe' && v.task?.sip){
          const {heading}=v.seat;
          const dx=p.tableGlass.x-p.x,dz=p.tableGlass.z-p.z;
          assert.equal(view.claims.get(v.table),v);
          assert.equal(v.cupRight,dx*Math.cos(heading)-dz*Math.sin(heading)<0);
          assert.equal(v.task.fromHand,!p.carry.endsWith('@1'));
          rounds[i].add(p.carry.split('@')[1]||'2');
        }
        if(v.mode==='bar' && p.tableGlass){
          assert.ok(p.sitting && v.table.bar);
          assert.equal(view.claims.get(v.table),v);
          assert.equal(portionBase(p.carry),servingFor(v.item.name,true));
          assert.ok(Math.hypot(p.tableGlass.x-p.x,p.tableGlass.z-p.z)<.79);
          assert.ok(plan.seats.some(s=>s.counterPlace?.bar && !view.occupied.has(s) && !view.claims.has(s.counterPlace)));
          if(v.task?.sip){
            assert.equal(v.employee,null);
            assert.equal(v.task.actor,p);
          }
          rounds[i].add(p.carry.split('@')[1]||'2');
        }
        if(v.task?.payment){
          assert.ok(p.sitting && !v.paid);
          assert.equal(v.task.actor,p);
          assert.equal(v.task.payment.exchange.tender,'cash');
          assert.equal(v.book.mesh.parent,group);
          assert.ok(v.book.mesh.visible);
          assert.ok(Math.abs(v.book.mesh.position.y-v.book.spot.y)<.001);
          assert.equal(v.book.mesh.children.length,1);
        }
        if(v.task?.receipt){
          const {phase,book}=v.task.receipt;
          assert.equal(book,v.book);
          assert.equal(v.task.actor,v.employee);
          if(phase==='collect'){
            assert.ok(v.paid && book.mesh.children[0].visible);
            assert.ok(p.sitting);
          }
        }
        if(v.phase==='eating' && v.task){
          assert.equal(view.claims.get(v.table),v);
          assert.ok(group.children.some(c=>c.name==='Served plate' && c.visible));
          assert.ok(p.sitting && p.carry==='fork');
        }
        if(v.phase==='showing ring' && v.task){
          assert.ok(v.employee.carry==='jewel' && view.claims.get(v.display)===v);
          assert.ok(group.children.some(c=>c.name==='Solitaire on display' && !c.visible));
        }
        if(v.employee?.preparation && !v.task?.point){
          const work=v.employee.preparation;
          preparations.add(work.station+'/'+work.action);
          if(work.station==='teaSealer' && work.action==='seal')assert.equal(work.mesh?.userData.ware,'filmPress');
          assert.equal(v.employee.serviceOwner,v);
          assert.equal(work.task,v.task);
          assert.ok(Math.hypot(v.employee.x-work.x,v.employee.z-work.z)<.9);
        }
        if(['combing sections','cutting hair','styling hair'].includes(v.phase) && v.task){
          assert.ok(p.sitting && v.seat.fixture.shape==='cuttingChair');
          assert.equal(v.employee.spot.role,'barber');
          assert.equal(v.employee.clip,'cutHair');
          assert.equal(v.haircut.task,v.task);
          assert.ok(Math.hypot(v.employee.x-p.x,v.employee.z-p.z)<.85);
          if(v.phase==='styling hair')assert.equal(p.look.haircut,v.item.design.hair);
        }
        if(v.phase==='picking up drink' && v.task){
          // The same cup that came off the machine changes hands at
          // the marble, with no second, static cup underneath it.
          assert.ok(v.task.glass.collect && p.carry && !v.employee.carry);
          const {x,y,z}=v.task.glass;
          assert.equal(y,view.floor+v.pickupSpot.y);
          for(const actor of [p,v.employee])assert.ok(Math.hypot(x-actor.x,z-actor.z)<.9);
          assert.ok(!group.children.some(c=>c.name==='Drink at pickup' && c.visible && c.userData.order===v.item.name && c.userData.level===2));
        }
        if(v.phase.startsWith('Chef · ') && v.task)assert.equal(v.employee.spot.role,'cook');
        if(v.phase==='serving table' && v.task){
          assert.equal(v.employee.spot.role,'server');
          assert.equal(v.employee.carry,'plate-'+plateStyle(v.item.name));
        }
        if(v.phase==='fitting shoes' && v.task){
          assert.ok(p.sitting && v.employee.carry==='shoebox');
          assert.ok(Math.hypot(v.employee.x-p.x,v.employee.z-p.z)<1.22);
        }
        if(v.task?.demo?.model==='shoebox'){
          const {actor,demo}=v.task,other=demo.partner;
          assert.equal(actor.carry,'shoebox');
          assert.ok(!other.carry && !p.sitting);
          assert.ok(Math.hypot(actor.x-other.x,actor.z-other.z)<.865);
        }
        if(v.phase==='training' && v.task){
          const point=roomLocal(plan,p.x,p.z);
          assert.ok(Math.hypot(point.a-v.display.a,point.b-v.display.b)<Math.max(1.4,v.display.d/2+.65));
        }
      }
      const occupants=[...view.actors,...view.visitors];
      for(let i=1;i<occupants.length;i++)for(let j=0;j<i;j++){
        const a=occupants[i],b=occupants[j];
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=pedestrianRadius(a)+pedestrianRadius(b)-.001,
          kind+' occupants overlapped during '+(a.visit?.phase||b.visit?.phase||'service'));
      }
      if(phases.every(s=>s.size) && !view.visitors.size && !view.cleanups.length)break;
    }
    assert.ok(concurrent>=2,kind+' has overlapping visits');
    for(const [i,p] of actors.entries()){
      assert.equal(p.state,'walk',kind+' visitor stuck at '+p.visit?.phase);
      assert.equal(p.x.toFixed(2),(-.42+.42*i).toFixed(2));assert.ok(Math.abs(p.z-2-i*.25)<.001);
    }
    assert.equal(view.claims.size,0);assert.equal(view.queue.length,0);
    assert.equal(group.getObjectByName('Guest check'),undefined);
    assert.ok(view.actors.every(a=>!a.serviceOwner && !a.requests?.length));
    return {phases,sales,events,actors,preparations,rounds};
  }finally{group.userData.dispose();}
}

test('café makes paid orders for dine-in and takeaway guests on a shared counter',()=>{
  for(const width of [4,7]){
    const {phases,sales,actors,rounds}=visits('coffee',width);
    assert.deepEqual([...rounds[0]],['2','1']);assert.ok(phases[0].has('at the café'));
    assert.equal(actors[0].tableGlass,null);
    assert.equal(sales.length,3);
    assert.ok(phases.some(p=>p.has('queuing')));
    assert.ok(phases.every(p=>[...p].some(text=>text.startsWith('Barista · '))));
    assert.ok(phases[0].has('drinking') && !phases[1].has('drinking'));
    assert.equal(actors[1].carry,'drink-togo-iced-coffee');assert.equal(actors[0].carry,null);
  }
});
test('tea and juice kiosks prepare and hand over their house drinks even when the pickup queue fills',()=>{
  for(const [kind,name,item,action] of [
    ['coffee','Bubble Tea','Bubble tea','teaSealer/seal'],
    ['coffee','Matcha House','Matcha latte','teaWhisk/whisk'],
    ['juice','Daily Juice','Smoothie','blenders/blend']
  ])for(const width of [4,7]){
    const {preparations,actors,sales}=visits(kind,width,name);
    assert.equal(sales.length,3);
    assert.equal(actors[1].carry,takeawayServing(item));
    assert.ok(preparations.has(action),name+' '+[...preparations].join(', '));
  }
});

test('bar patrons receive the drink a bartender prepared at their station',()=>{
  const {phases,sales,actors,rounds}=visits('bar',7);
  assert.ok(phases[0].has('drinking'));
  assert.ok(!phases[1].has('drinking'));
  assert.equal(sales.length,3);
  for(const [i,p] of phases.entries()){
    assert.ok([...p].some(text=>text.startsWith('Bartender · ')));
    assert.ok(p.has('handing over drink'));
    if(p.has('drinking')){
      for(const phase of ['sitting down','leaving check','settling check','collecting check','standing up'])assert.ok(p.has(phase));
      assert.deepEqual([...rounds[i]],['2','1','0']);
      assert.equal(actors[i].carry,null);
      assert.equal(actors[i].tableGlass,null);
    }else assert.ok(actors[i].carry?.startsWith('drink-'));
  }
});
test('restaurant staff plate, serve and clear the table assigned to each paying guest',()=>{
  for(const [kind,width] of [['american',5],['italian',7],['pizza',4],['pizza',7],['chinese',7],['latin',7]]){
    const {phases,sales,events}=visits(kind,width);
    assert.equal(sales.length,3);
    if(kind==='italian')assert.ok(phases.some(actions=>actions.has('waiting for host')));
    for(const actions of phases)for(const phase of ['escorting to table','taking table order','serving table','eating','leaving check','settling check','collecting check'])assert.ok(actions.has(phase),kind+' '+width+' '+phase+': '+[...actions].join('|'));
    // The kitchen works each plate through its own steps at the line.
    for(const actions of phases)assert.ok([...actions].filter(phase=>phase.startsWith('Chef · ')).length>=2,[...actions].join('|'));
    const served=new Set();
    for(const e of events.filter(e=>e.hook==='mealAt')){
      if(e.show){assert.ok(!served.has(e.fixture));served.add(e.fixture);}
      else assert.ok(served.delete(e.fixture));
    }
    assert.equal(served.size,0);
  }
});
test('grocery shoppers browse, queue and return to the sidewalk carrying what the clerk scanned',()=>{
  for(const [kind,width] of [['bodega',4],['supermarket',7]]){
    const {phases,sales,actors}=visits(kind,width);
    assert.equal(sales.length,3);
    for(const [i,p] of actors.entries()){
      assert.ok(p.carry.startsWith('grocery-'));
      assert.equal(p.purchaseBag.item,p.carry);
      assert.match(p.purchaseBag.key,/^parcel-([0-9]|1[0-5])$/);
      for(const stage of ['browsing groceries','picking from shelf','scanning groceries','returning purchase'])assert.ok(phases[i].has(stage));
    }
  }
});
test('jeweler gives a sold piece to the buyer and replaces a declined piece for continued browsing',()=>{
  const {phases,sales,actors,events}=visits('jewelry');
  assert.ok(phases[1].has('returning ring') && phases[1].has('browsing watches'));
  assert.equal(sales.length,2);assert.equal(actors[0].carry,'jewelBag');assert.equal(actors[1].carry,null);
  assert.ok(events.some(e=>!e.show));
});
test('barbers and salons finish each queued customer’s cut before releasing the chair',()=>{
  const service=['settling into the chair','combing sections','cutting hair','styling hair','checking the mirror','standing up'];
  for(const [kind,name] of [['barber','BARBER'],['salon','ARROJO STUDIO']])for(const width of [4,7]){
    const {phases,sales,actors}=visits(kind,width,name);
    assert.equal(sales.length,actors.length);
    for(const [i,actions] of phases.entries()){
      assert.deepEqual([...actions].filter(p=>service.includes(p)),service);
      assert.equal(actors[i].look.haircut,fittingStock(kind)[i].design.hair);
      assert.ok(!actors[i].sitting && !actors[i].visit);
    }
  }
});
test('shoe fittings leave a clear way off the bench and one box with each customer',()=>{
  for(const [name,width] of [['Foot Locker',4],['Thursday Boot',7],['Bared Footwear',9],['DSW',7]]){
    const {phases,sales,actors}=visits('shoes',width,name);
    assert.equal(sales.length,actors.length);
    for(const [i,actor] of actors.entries()){
      assert.equal(actor.carry,'shoebox',name);
      const events=[...phases[i]];
      assert.deepEqual(events.filter(s=>['fitting shoes','standing up','passing shoebox','accepting shoebox'].includes(s)),
        ['fitting shoes','standing up','passing shoebox','accepting shoebox'],name);
    }
  }
});
test('other trades use their own modeled merchandise, workstation or equipment',()=>{
  for(const [kind,name,phase] of [['shoes','FOOT LOCKER','fitting shoes'],['clothes','GU','trying on shirt'],
    ['music','GUITAR CENTER','auditioning guitar'],['music','GENERATION RECORDS','reading liner notes'],['phones','VERIZON','testing handset'],
    ['gym','POWERHOUSE GYM','training'],['gym','SOULCYCLE','training'],['gym','SUI YOGA','training']]){
    const {phases,sales}=visits(kind,4,name);
    assert.equal(sales.length,3);assert.ok(phases.some(p=>p.has(phase)),name);
  }
});
test('packed business, search, stock and saved wardrobe agree on the trade',()=>{
  const labels=Object.values(KIND).sort((a,b)=>a.index-b.index).map(k=>k.label);
  for(const [type,name,want] of [['american','POWERHOUSE GYM','gym'],['coffee','SUI YOGA','gym'],['secondhand','VERIZON','phones'],
    ['secondhand','23RD STREET JEWELERS','jewelry'],['secondhand','GUITAR CENTER','music'],['clothes','ALO YOGA','clothes'],
    ['american','EQUINOX JUICE BAR','american'],['bodega','NEW CITY COFFEE','coffee']]){
    const id=KIND[type].index;
    assert.equal(unpackPlace([0,0,id,name],name).kind,want);assert.equal(facilityIndex(id,name,labels),KIND[want].index);
  }
  const shop={kind:'shoes'},item=fittingStock(shop.kind)[0],look={top:'original',shoes:'old'};
  const sim={cash:item.price,room:{place:shop},buy(i){if(i.price>this.cash)return false;this.cash-=i.price;return true;}};
  const preview=fittedLook(look,item);assert.equal(look.shoes,'old');assert.equal(preview.shoes,item.design.shoes);
  assert.equal(purchaseStock(sim,shop,item).paid,item.price);assert.equal(sim.cash,0);
  assert.equal(purchaseStock(sim,shop,item).paid,0);assert.equal(sim.purchases[item.sku],1);
  assert.equal(purchaseStock(sim,shop,fittingStock('shoes')[1]),null);
  for(const [kind,name] of [['clothes','GU'],['clothes','OLD NAVY'],['department','TJ MAXX'],['phones','VERIZON'],['music','GUITAR CENTER'],['shoes','FOOT LOCKER']]){
    const plan=fixture(kind,7,name), catalog=fittingStock(plan.place),display=plan.things.filter(t=>t.more?.sku);
    assert.ok(display.length,name);
    for(const prop of display){
      const item=catalog.find(i=>i.sku===prop.more.sku);
      assert.ok(item,name+' sells '+prop.more.sku);
      assert.equal(prop.color,item.color||item.design?.topColour||item.design?.shoeColour);
    }
  }
  assert.equal(fittingStock({kind:'department',name:'TJ MAXX'})[0].sku,'knit-wine');
  assert.equal(fittingStock({kind:'clothes',name:'OLD NAVY'})[0].sku,'crew-navy');
});

test('interrupting a visiting guest at the check releases the same folio, staff and seat exactly once',()=>{
  for(const when of ['bringing check','settling check','collecting check']){
    const plan=fixture('italian',7),group=buildRoom(plan);
    const view={plan,group,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
    try{
      populateShop(view);
      const guest={state:'walk',run:{},age:5,look:{height:1.7,pace:1.5},x:.06,z:2,y:2,phase:0};
      let sales=0;
      inviteCustomer(view,[guest],20,()=>sales++);
      const v=guest.visit;
      for(let t=20;t<190 && v.phase!==when;t+=.05){
        view.door.step(.05);
        v.step(guest,.05,t);
      }
      assert.equal(v.phase,when);
      const {book,employee,table,spot}=v;
      assert.ok(group.children.includes(book.mesh) && view.claims.has(table));
      let released=0;
      book.mesh.geometry.addEventListener('dispose',()=>released++);
      v.bail();
      v.detach();
      assert.equal(released,1);
      assert.equal(book.mesh.parent,null);
      assert.equal(employee.serviceOwner,null);
      assert.ok(!view.occupied.has(spot) && !view.claims.has(table));
      assert.equal(sales,when==='collecting check'?1:0);
    }finally{group.userData.dispose();}
  }
});

test('a phone break uses the actual kitchen wait or the space between two sips, with no extra sale',async()=>{
  const {seatedCheck}=await import('../dist/seated-phone.js');
  const {seatedRest}=await import('../dist/seated-rest.js');
  for(const kind of ['coffee','bar','italian']){
    const plan=fixture(kind,7),group=buildRoom(plan);
    const view={plan,group,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
    try{
      populateShop(view);
      const guest={state:'walk',run:{},age:5,look:{member:6,height:1.73,pace:1.5},x:.06,z:2,y:2,phase:0};
      let sales=0,saw=false,rested=false,before=false,after=false;
      inviteCustomer(view,[guest],20,()=>sales++);
      const v=guest.visit;
      for(let t=20;t<200 && guest.visit;t+=.05){
        view.door.step(.05);v.step(guest,.05,t);
        const cue=seatedCheck(guest,guest.look,t);
        const rest=seatedRest(guest,t,3,cue);
        if(rest)rested=true;
        if(v.task?.sip || v.task?.meal || v.task?.payment || v.task?.notes || v.task?.seating){
          assert.ok(!cue && !rest,v.phase);
          if(saw)after=true;else before=true;
        }
        if(cue?.lift===1){
          assert.ok(before && !rest);
          assert.equal(cue.mode,'text');
          assert.ok(guest.sitting && !v.seat.leaving);
          if(kind!=='italian'){
            assert.equal(v.employee,null);
            assert.ok(guest.carry.endsWith('@1') && guest.tableGlass);
          }
          saw=true;
        }
      }
      assert.ok(saw && after && rested,kind+' guest returned to service');
      assert.equal(sales,1);
      assert.ok(!guest.visit && !guest.sitting && !guest.tableGlass);
    }finally{group.userData.dispose();}
  }
});

test('a server knocked over on the way to a guest gets up, cleans and delivers a fresh serving to that same guest',()=>{
  for(const kind of ['american','coffee','bakery','bar']){
    const plan=fixture(kind,8),group=buildRoom(plan);
    const view={plan,group,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
    populateShop(view);
    const guest={state:'walk',run:{},age:6,look:{pace:1.45},x:-.42,z:2,y:2,phase:0};
    const sales=[],steps=new Set();
    let lost,arrived=false,refired=false,entered=false,spill;
    try{
      for(let t=20;t<285;t+=.05){
        view.door.step(.05);
        inviteCustomer(view,entered?[]:[guest],t,(_shop,price)=>sales.push(price));
        const v=guest.visit;
        if(!v){if(entered)break;continue;}
        entered=true;
        for(const a of view.actors)if(a.reaction)stepRoomInjury(view,a,.05);
        v.step(guest,.05,t);
        if(!lost && v.load?.key && v.task?.point){
          lost=v.load;
          receiveImpulse(lost.server,1.62,.4,{fall:true,lift:.55,rest:.53});
        }
        if(!!view.spills?.length){
          spill=view.spills[0];
          steps.add(spill.stage);
          assert.ok(!guest.carry && !lost.server.carry);
        }
        if(!spill?.complete)continue;
        if(v.load && v.load!==lost){
          assert.equal(v.load.key,lost.key);
          refired=true;
        }
        if(v.task?.meal || v.task?.sip || guest.carry===lost.key)arrived=true;
      }
      assert.ok(lost && spill?.complete && steps.has('sweep'),kind+' cleans up');
      assert.ok(refired && arrived,kind+' serves');
      assert.equal(sales.length,1,kind);
      assert.equal(guest.visit,null,kind);
      assert.ok(!view.actors.some(a=>a.cleaning));
    }finally{group.userData.dispose();}
  }
});
