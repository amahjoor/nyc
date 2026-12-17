import { createHomeStreet, thresholdHeight } from './home-street.js';
import { stairCrossing, stairOffset } from './home-stairs.js';
import { ROOM_LAYER } from './gfx-common.js';
import { favoriteGift } from './city-gifts.js';
import { roomLocal, roomPoint } from './room.js';
import { nearestStreet } from './road-stream.js';
import { availableHomes } from './home-visits.js';
import { homePlan, garagePlan, showroomPlan } from './home-plans.js';
import { buildPremises, createEntrySigns, premisesFinish, pieceGhost } from './home-interiors.js';
import { formatMoney } from './money.js';
import { setFurniturePack } from './home-pack.js';
import { packPieces, readPieces } from './home-decor.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const cell=(x,z)=>Math.floor(x/160)+','+Math.floor(z/160);
export function createPropertyLife({sim,keys,scene,ground,vehicles,dealerFront,menu,notice,transition,ready,directions,travel,phone,prepareLayer,arrange}) {
  let finish=null;
  let active=null,near=[],data=null,lastFocus=null,doors=[],here=null;
  const street=createHomeStreet(scene,ground,keys,sim.streetObjects);
  const signs=createEntrySigns(scene,ground),grid=new Map();
  function attach(catalog) {
    data=catalog;grid.clear();lastFocus=null;
    setFurniturePack(catalog.furniture);
    keys.updateDealers(catalog.auto);
    for(const item of [...data.housing.buildings,...data.auto.dealers]){
      const key=cell(item.x,item.z);
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(item);
    }
  }
  // Reserve a surveyed one- or two-family footprint before the shop
  // allocator fills unclaimed bays. Mixed-use buildings stay available.
  function houses(footprints,focus){
    const used=new Set(),walls=[];
    if(!data)return {used,walls};
    const ix=Math.floor(focus.x/160),iz=Math.floor(focus.z/160);
    for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++){
      for(const b of grid.get(i+','+j)||[]){
        if(!b.homes?.[0].whole || gap(b,focus)>310)continue;
        const building=footprints.at(b.x-b.nx*.48,b.z-b.nz*.48);
        if(building)used.add(building);
        walls.push({x:b.x,z:b.z,nx:b.nx,nz:b.nz,tx:b.tx,tz:b.tz,width:b.wall,residential:true});
      }
    }
    return {used,walls};
  }
  function doorFor(item,fronts) {
    if(item.homes)return {...item,source:item};
    const front=fronts.find(f=>f.place.kind==='dealer' && f.place.x===item.x && f.place.z===item.z) || dealerFront?.(item);
    if(front)return {...item,...front,tx:-front.nz,tz:front.nx,dealer:true,source:item};
    const road=nearestStreet(sim.city.roads,item,120);
    if(!road)return null;
    const dist=road.distance;
    const acrossX=Math.cos(road.angle),acrossZ=-Math.sin(road.angle);
    const side=(road.x-item.x)*acrossX+(road.z-item.z)*acrossZ>=0?1:-1;
    const nx=acrossX*side,nz=acrossZ*side;
    // An outdoor lot can have no surveyed storefront. Set its sales sign just off the mapped road.
    const setback=Math.max(9.5,Math.min(20,dist));
    return {...item,x:road.x-nx*setback,z:road.z-nz*setback,nx,nz,tx:-nz,tz:nx,dealer:true,source:item};
  }
  // A landing belongs to both stories. Keep the facing floor in the scene
  // while the player turns at the far wall, with its own furniture and
  // light map. Large houses need at most the floors immediately adjacent.
  const adjoining=new Map();
  function releaseFloors(){
    for(const other of adjoining.values())other.dispose();
    adjoining.clear();
  }
  function flightTo(level){
    const {home,source,entryDoor,streetExit,plan:here,level:from,floor}=active;
    if(level<0 || level>=home.stories)return null;
    if(adjoining.has(level))return adjoining.get(level);
    const plan=homePlan(home,level,keys.layout(home,level));
    const place={...here.place,id:'home-'+home.id+'-'+level};
    Object.assign(plan,{x:here.x,z:here.z,nx:here.nx,nz:here.nz,tx:here.tx,tz:here.tz,
      place,atHome:!level && keys.homes.has(home.id)});
    const next=buildPremises(plan,floor+(level-from)*home.rise,data.furniture,[],vehicles);
    Object.assign(next,{home,source,entryDoor,streetExit,level,garage:false,walkFloor});
    next.setKeepsake?.(favoriteGift(sim));
    adjoining.set(level,next);
    scene.add(next.group);
    return next;
  }
  function watchLanding(){
    const {plan,level}=active;
    const near=sim.room.b>plan.depth-1.9;
    for(const other of adjoining.values())other.group.visible=near;
    if(!near)return;
    // Spread the two builds across frames, well before the first riser.
    if(level && !adjoining.has(level-1))flightTo(level-1);
    else if(!adjoining.has(level+1))flightTo(level+1);
  }
  function walkFloor(at,moved){
    const {plan,level}=active;
    if(moved.b<=plan.stairs.start)return active.floor;
    const direction=stairCrossing(plan.stairs,at,moved);
    if(direction){
      const next=flightTo(level+direction);
      if(next){
        adjoining.delete(next.level);adjoining.set(level,active);
        for(const [index,other] of adjoining)if(Math.abs(index-next.level)>1){
          other.dispose();adjoining.delete(index);
        }
        active=sim.doorway=next;active.group.visible=true;
        sim.room={...next.plan,...moved,floor:next.floor};
        sim.police.roomChanged();
      }
    }
    return active.floor+stairOffset(active.plan.stairs,moved.a,moved.b);
  }
  let restedAt=0;
  function update(fronts,playing) {
    if(active && sim.doorway!==active){releaseFloors();active.dispose();active=null;}
    if(active?.plan.stairs && sim.room)watchLanding();
    active?.updateDisplays();
    // At home the player recovers, faster the more comfortable the home: a bare flat mends a point
    // every few seconds, a finished one two a second. Nowhere else, and never while they are down.
    const now=sim.elapsed,dt=Math.min(.5,Math.max(0,now-restedAt));
    restedAt=now;
    if(playing && active?.home && !active.garage && keys.homes.has(active.home.id) && !sim.ending && sim.health>0 && sim.health<100){
      const ease=active.comfort ??= keys.comfort(active.home);
      sim.health=Math.min(100,sim.health+(.25+1.75*ease.score/ease.of)*dt);
    }
    if(!playing || !data){if(doors.length){signs.update([]);street.update([]);}doors=[];here=null;lastFocus=null;return;}
    const p=sim.player;
    if(!lastFocus || gap(lastFocus,p)>10 || lastFocus.fronts!==fronts){
      lastFocus={x:p.x,z:p.z,fronts};near=[];
      const ix=Math.floor(p.x/160),iz=Math.floor(p.z/160);
      for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++)for(const item of grid.get(i+','+j)||[])
        if(gap(item,p)<145)near.push(item);
      doors=near.map(item=>doorFor(item,fronts)).filter(Boolean);
      if(doors.length && !finish && prepareLayer)finish=premisesFinish(prepareLayer);
      keys.restoreNearby();
    }
    street.update(doors,p,active,data.furniture);
    signs.update(active?[]:doors.filter(d=>!d.homes?.[0].whole && gap(d,p)<100));
    here=null;
    if(sim.room || sim.seat || sim.ending || p.water || sim.subway || sim.busPassenger)return;
    for(const door of doors){
      const driving=p.mode==='drive' && door.homes?.some(h=>h.spaces && keys.homes.has(h.id));
      if(!driving && p.mode!=='walk')continue;
      const local=roomLocal(door,p.x,p.z);
      if(Math.abs(local.a)>(driving?16:4.8) || local.b>(driving?1:1.7) || local.b<-(driving?25:6.4))continue;
      if(Math.abs((p.y??0)-ground(p.x,p.z))>3)continue;
      if(!here || gap(p,door)<gap(p,here))here=door;
    }
  }
  function choices(title,rows,message='',available=()=>true) {
    menu().openList(title,rows,row=>row.act(),{message,cash:sim.cash,available});
  }
  function finishExit() {
    if(!active || !sim.exitPremises())return false;
    releaseFloors();active.dispose();active=null;transition();return true;
  }
  function enter(door,{home=null,level=0,garage=false}={}) {
    if(!data || !door || sim.player.mode!=='walk' || sim.seat || sim.ending || sim.player.move || sim.player.reaction || sim.subway || sim.busPassenger)return false;
    if(garage && (!home?.spaces || !keys.homes.has(home.id)))return false;
    const previous=active;
    if(sim.room && (!previous || previous.source.id!==door.source.id))return false;
    const exit=previous?.streetExit || {x:sim.player.x,z:sim.player.z,angle:Math.atan2(door.nx,door.nz)};
    if(!previous && gap(door,exit)>100)return false;
    let plan,cars=[],rise=0;
    if(home){
      plan=garage?garagePlan(home.spaces):homePlan(home,level,keys.layout(home,level));plan.property=home;
      rise=garage?0:(home.floor-1+level)*home.rise;
      if(garage)cars=keys.parked(home.id);
    }else{
      plan=showroomPlan();plan.name=door.name;
      cars=data.auto.inventory.get(door.id).filter(c=>!keys.cars.has(c.id)).slice(0,plan.bays.length);
    }
    const id=garage?'garage-'+home.id:home?'home-'+home.id+'-'+level:door.id;
    const offset=home && !garage?home.frontOffset:0;
    Object.assign(plan,{x:door.x-door.nz*offset,z:door.z+door.nx*offset,nx:door.nx,nz:door.nz,tx:-door.nz,tz:door.nx,
      place:{id,name:plan.name,kind:home?'residence':'dealer'}});
    const floor=thresholdHeight(door,plan,ground)+rise;
    if(previous && !finishExit())return false;
    plan.atHome=Boolean(home && !garage && !level && keys.homes.has(home.id));
    const view=buildPremises(plan,floor,data.furniture,cars,vehicles,ROOM_LAYER,finish);
    view.setKeepsake?.(favoriteGift(sim));
    Object.assign(view,{source:door.source,entryDoor:door,streetExit:exit,home,level,garage});
    if(plan.stairs)view.walkFloor=walkFloor;
    if(plan.frontDoor && !previous){
      const a=plan.entry.a,b=2.06;
      // Keep old saves usable if the player furnished the vestibule.
      if(!plan.things.some(t=>t.solid && Math.abs(a-t.a)<t.w/2+.37 && Math.abs(b-t.b)<t.d/2+.37))
        view.arrival={a,b,angle:Math.atan2(-plan.nx,-plan.nz)};
    }
    if(!sim.enterPremises(view)){view.dispose();return false;}
    scene.add(view.group);active=view;here=null;transition();
    notice(garage?'Residents’ garage':home?(keys.homes.has(home.id)?'Home · ':'Open house · ')+home.name:door.name);
    return true;
  }
  // The furniture of the home the player stands in has changed. Build the floor again where it
  // is, with the player where they stood.
  function refit(pieces) {
    const old=active;
    if(!old?.home || old.garage || !sim.room)return false;
    const {home,level}=old,plan=homePlan(home,level,pieces);
    plan.property=home;
    Object.assign(plan,{x:old.plan.x,z:old.plan.z,nx:old.plan.nx,nz:old.plan.nz,tx:old.plan.tx,tz:old.plan.tz,place:old.plan.place,atHome:old.plan.atHome});
    releaseFloors();
    const view=buildPremises(plan,old.floor,data.furniture,[],vehicles,ROOM_LAYER,finish);
    if(plan.stairs)view.walkFloor=walkFloor;
    view.setKeepsake?.(favoriteGift(sim));
    Object.assign(view,{source:old.source,entryDoor:old.entryDoor,streetExit:old.streetExit,home,level,garage:false});
    const {a,b}=sim.room;
    sim.doorway=view;sim.room={...plan,floor:old.floor,a,b};
    old.dispose();scene.add(view.group);active=view;
    return true;
  }
  // Online: how the home the player stands in is furnished, to send to the friends in it. Nothing for
  // a home they do not hold, or one still as the open house was staged, which their friends see anyway.
  function decorToShare() {
    if(!active?.home || active.garage || !keys.homes.has(active.home.id))return null;
    const pieces=keys.layout(active.home,active.level);
    return pieces?packPieces(pieces):null;
  }
  // Online: a friend who holds the home this player is visiting says how it is furnished.
  function showDecor(rows) {
    if(!active?.home || active.garage || keys.homes.has(active.home.id))return false;
    const key=JSON.stringify(rows);
    if(active.guestDecor===key)return false;
    const pieces=readPieces(rows);
    if(!pieces || !refit(pieces))return false;
    active.guestDecor=key;
    return true;
  }
  // A piece shown by itself in the home, for the designer. It belongs to whichever floor is built.
  let ghost=null;
  function showPiece(thing,ok,filled) {
    if(!active?.home){ghost?.show(null);return;}
    ghost ??= pieceGhost(data.furniture);
    if(ghost.group.parent!==active.group)active.group.add(ghost.group);
    ghost.show(thing,ok,filled);
  }
  function collect(car) {
    const view=active;
    if(!view)return;
    const origin=view.entryDoor,location=view.garage?view.home.id:'dealer';
    if(!view.garage && car.dealer!==origin.id)return;
    const error=keys.collect(car.id,location,origin);
    if(error){notice(error);return;}
    finishExit();
    const live=sim.cars.find(c=>c.personalId===car.id);
    if(live)directions({...live,name:car.name});
    notice(car.name+' is outside. Walk up and press F to drive.');
  }
  function dealerInventory(door,page=0){
    const available=()=>active?.source.id===door.source.id && !sim.ending;
    const stock=data.auto.inventory.get(door.id).filter(c=>!keys.cars.has(c.id));
    const rows=stock.slice(page*5,page*5+5).map(c=>({
      name:c.name,note:(c.factoryNew?'New':'Pre-owned')+' · '+formatMoney(c.price)+' · '+c.miles.toLocaleString('en-US')+' mi',color:c.color,
      act:()=>reviewCar(door,c,()=>dealerInventory(door,page))
    }));
    if((page+1)*5<stock.length)rows.push({name:'More vehicles',act:()=>dealerInventory(door,page+1)});
    if(page>0)rows.push({name:'Previous vehicles',act:()=>dealerInventory(door,page-1)});
    choices(door.name,rows,stock.length+' vehicles available',available);
  }
  function reviewCar(door,car,back){
    choices(car.name,[{name:'Buy for '+formatMoney(car.price),act:()=>{
      const error=keys.buyCar(car);if(error)notice(error);else{notice('Title issued. Collect your car here.');insideMenu();}
    }},{name:'Back to inventory',act:back}],(car.factoryNew?'New':'Pre-owned')+' · '+car.miles.toLocaleString('en-US')+' mi · Pickup at '+door.name,
    ()=>active?.source.id===door.source.id && !sim.ending);
  }
  function besideDisplay(){
    if(active?.plan.style!=='showroom' || !sim.room)return null;
    let closest=null,range=1.3;
    for(const [i,car] of active.cars.entries()){
      const bay=active.plan.bays[i];
      const distance=Math.hypot(Math.max(0,Math.abs(sim.room.a-bay.a)-1),Math.max(0,Math.abs(sim.room.b-bay.b)-2.35));
      if(distance<range && !keys.cars.has(car.id)){closest=car;range=distance;}
    }
    return closest;
  }
  function insideMenu(){
    const view=active;if(!view)return false;
    const {entryDoor:door,home,garage,level}=view;
    const valid=()=>active===view && !sim.ending;
    const rows=[];
    if(home){
      if(garage){
        for(const car of keys.parked(home.id))rows.push({name:'Take out '+car.name,act:()=>collect(car)});
        rows.push({name:'Go to residence',act:()=>enter(door,{home})});
      }else{
        if(level+1<home.stories)rows.push({name:'Go upstairs',note:'Floor '+(home.floor+level+1),act:()=>enter(door,{home,level:level+1})});
        if(level>0)rows.push({name:'Go downstairs',note:'Floor '+(home.floor+level-1),act:()=>enter(door,{home,level:level-1})});
        if(keys.homes.has(home.id) && arrange && sim.room.b<view.plan.depth)rows.unshift({name:'Arrange this floor',note:'Move, turn and store your furniture',act:()=>arrange(view)});
        if(keys.homes.has(home.id) && home.spaces)rows.push({name:'Enter garage',act:()=>enter(door,{home,garage:true})});
        rows.push({name:keys.homes.has(home.id)?'Property details':'View listing',act:()=>phone().openMarket('homes',home.id)});
      }
    }else{
      rows.push({name:'Browse the sales floor',act:()=>dealerInventory(door)});
      for(const car of keys.parked('dealer').filter(c=>c.dealer===door.id))rows.push({name:'Collect '+car.name,act:()=>collect(car)});
    }
    rows.push({name:'Return to street',act:finishExit});
    choices(view.plan.name,rows,garage?keys.parked(home.id).length+' of '+home.spaces+' spaces occupied':home?home.label+' · Floor '+(home.floor+level):'Vehicle sales and pickup',valid);
    return true;
  }
  function atFrontDoor(){
    return active?.plan.frontDoor && sim.room && sim.room.b<1.5 && Math.abs(sim.room.a-active.plan.frontDoor.a)<1.19;
  }
  function interact(inspect=false) {
    if(inspect && atFrontDoor())return finishExit();
    const display=inspect && besideDisplay();
    if(display){reviewCar(active.entryDoor,display,()=>dealerInventory(active.entryDoor));return true;}
    if(active)return insideMenu();
    if(!here)return false;
    const door=here,valid=()=>here?.id===door.id && !sim.ending;
    if(sim.player.mode==='drive'){
      const homes=door.homes?.filter(h=>keys.homes.has(h.id)&&h.spaces)||[];
      choices(door.address,homes.map(h=>({name:'Park in '+h.name,note:keys.parked(h.id).length+' / '+h.spaces,act:()=>{
        const error=keys.park(h);if(error)notice(error);else {enter(door,{home:h,garage:true});notice('Car parked in your garage.');}
      }})),'Resident parking',valid);return true;
    }
    if(door.dealer){
      const sameAddress=doors.filter(d=>d.dealer && gap(d,door)<1.6);
      if(sameAddress.length<2)return enter(door);
      choices('Auto sales',sameAddress.map(d=>({name:d.name,act:()=>enter(d)})),'Choose a showroom',valid);
      return true;
    }
    const rows=[];
    for(const h of door.homes){
      const mine=keys.homes.has(h.id);
      rows.push({name:(mine?'Enter ':'Tour ')+(h.unit?'unit '+h.unit:h.label),note:h.label+' · Floor '+h.floor,act:()=>enter(door,{home:h})});
      if(mine && h.spaces)rows.push({name:'Garage · '+h.name,act:()=>enter(door,{home:h,garage:true})});
    }
    choices(door.address,rows,door.area,valid);return true;
  }
  async function visit(item,isDealer=false,garage=false){
    if(!data || !ready())return;
    phone().setOpen(false);
    let source=isDealer?item:data.housing.buildings.find(b=>b.id===item.building);
    if(!source)return;
    if(active?.source.id===source.id && (isDealer || active.home?.id===item.id && active.garage===garage)){insideMenu();return;}
    if(active)finishExit();
    if(sim.room || sim.player.mode!=='walk' || gap(sim.player,source)>16){
      if(!await travel({...source,name:isDealer?item.name:item.address}))return;
    }
    const door=doorFor(source,lastFocus?.fronts||[]);
    if(!enter(door,isDealer?{}:{home:item,garage})){directions(source);notice('Follow the pin to the entrance.');}
  }
  return {attach,houses,stoopAt:street.surfaceAt,update,interact,visit,homesForVisits:()=>availableHomes(data?.housing,keys,sim.player,active),exit:finishExit,refit,showPiece,decorToShare,showDecor,get active(){return active;},get here(){return here;},
    get hint(){
      const car=besideDisplay();
      if(atFrontDoor())return 'E to step outside · G for residence options';
      if(active?.plan.stairs && sim.room){
        const {level,home,plan}=active;
        const place='Floor '+(level+1)+' of '+home.stories;
        if(sim.room.b>=plan.depth)return place+' · '+home.name;
        return place+' · Stairs in the rear hall · G for options';
      }
      if(car)return car.name+' · '+formatMoney(car.price)+' · E to inspect';
      return active?active.plan.name+' · G for '+(active.home?'residence options':'vehicle sales'):here?(here.name+' · '+(sim.player.mode==='drive'?'G to park':'E to enter')):'';
    },
    get touch(){return atFrontDoor()?'EXIT':active?'OPTIONS':here?(sim.player.mode==='drive'?'PARK':here.dealer?'SHOWROOM':'HOMES'):null;}};
}
