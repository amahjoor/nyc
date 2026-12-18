import {savedTicket} from './parking-gate.js';
import { payFor, formatMoney } from './money.js';
import { homePlan } from './home-plans.js';
import { PIECES, furnitureSku, furnitureModel } from './home-catalog.js';
import './home-goods.js';
import { stagedPieces, starterPieces, countPieces, packPieces, readPieces, comfort } from './home-decor.js';

const DAY = 86400000, EPOCH = Date.UTC(2026, 6, 1);
const integer = n => Number.isSafeInteger(n) && n >= 0;
const color = value => /^#[0-9a-f]{6}$/i.test(value);
const dollars = (sim, amount, note) => {
  const method = payFor(sim,amount,note);
  if(method==='cash')sim.bank?.sync(sim.cash,sim.bankClock?.(),note);
  return method;
};
const unavailable = 'Insufficient available funds.';
export const dateLabel = day => new Date(EPOCH+day*DAY).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
export function rentDay(start, period) {
  const date = new Date(EPOCH+start*DAY), month = date.getUTCMonth()+period;
  const last = new Date(Date.UTC(date.getUTCFullYear(),month+1,0)).getUTCDate();
  return (Date.UTC(date.getUTCFullYear(),month,Math.min(last,date.getUTCDate()))-EPOCH)/DAY;
}
function periodsDue(lease,day) {
  const start = new Date(EPOCH+lease.start*DAY), end = new Date(EPOCH+day*DAY);
  const months = 12*(end.getUTCFullYear()-start.getUTCFullYear())+end.getUTCMonth()-start.getUTCMonth();
  return Math.max(0,months-Number(rentDay(lease.start,months)>day)-lease.paid+1);
}
export const streetCarId = car => 'personal-'+(car.titleId || car.id);
function issueTitle() {
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
const shapeSet = new Set(['sedan','suv','wagon','hatch','coupe','van','pickup','minivan']);
function carFinish(record) {
  const mods={};
  for(const part of ['engine','brakes','tyres'])if(integer(record.mods?.[part]))mods[part]=Math.min(3,record.mods[part]);
  return {color:color(record.color)?record.color:'#555b62',mods,plates:integer(record.plates)?record.plates:0,
    rims:typeof record.rims==='string'?record.rims.slice(0,25):null,damage:Math.max(0,Math.min(1,Number(record.damage)||0)),
    destroyed:Boolean(record.destroyed || record.flood),brokenGlass:(record.brokenGlass||0)&63,missingDoors:(record.missingDoors||0)&15};
}

// How a home is furnished, as the save file keeps it: whether it was handed over bare, and the
// pieces standing on each floor the player has arranged. A floor that is not listed is still as
// the open house was staged.
function readDecor(saved) {
  if (!saved || typeof saved !== 'object') return null;
  const levels = {};
  for (const [level, rows] of Object.entries(saved.levels || {})) {
    const pieces = /^\d$/.test(level) ? readPieces(rows) : null;
    if (pieces) levels[level] = pieces;
  }
  return { bare: saved.bare === true, levels };
}
const packDecor = decor => ({ bare: decor.bare, levels: Object.fromEntries(Object.entries(decor.levels).map(([level, pieces]) => [level, packPieces(pieces)])) });

export class Ownership {
  constructor(sim, {day = () => 0, save = () => {}} = {}) {
    this.sim=sim;this.day=day;this.save=save;
    this.homes=new Map();this.cars=new Map();this.checkedDay=-1;this.revision=0;
  }
  restore(record) {
    this.homes.clear();this.cars.clear();this.checkedDay=-1;
    for(const [id,entry] of Object.entries(record?.homes||{})) {
      if(!/^\d{10}-\d+$/.test(id) || !entry)continue;
      if(entry.type==='owned')this.homes.set(id,{type:'owned'});
      if(entry.type==='lease' && integer(entry.start) && entry.start<1e8 && integer(entry.paid) && entry.paid>0 &&
        entry.paid<4e6 && integer(entry.rent) && entry.rent>0 && integer(entry.deposit))
        this.homes.set(id,{type:'lease',start:entry.start,paid:entry.paid,rent:entry.rent,deposit:entry.deposit,autopay:entry.autopay!==false});
      const decor=this.homes.has(id) && readDecor(entry.decor);
      if(decor)this.homes.get(id).decor=decor;
    }
    for(const c of record?.cars||[]) {
      if(!c || typeof c.id!=='string' || typeof c.dealer!=='string' || typeof c.make!=='string' || typeof c.model!=='string' ||
        !integer(c.year) || !shapeSet.has(c.shape) || !integer(c.price) || !integer(c.miles))continue;
      const street=c.location==='street' && [c.x,c.z,c.angle].every(Number.isFinite);
      const home=this.homes.has(c.location);
      this.cars.set(c.id,{id:c.id,dealer:c.dealer,make:c.make,model:c.model,name:c.year+' '+c.make+' '+c.model,
        titleId:typeof c.titleId==='string' && /^[a-z0-9-]{8,45}$/i.test(c.titleId)?c.titleId:undefined,
        year:c.year,shape:c.shape,price:c.price,miles:c.miles,factoryNew:Boolean(c.factoryNew),...carFinish(c),location:street?'street':home?c.location:'dealer',
        ...(street?{x:c.x,z:c.z,angle:c.angle,parkingTicket:savedTicket(c.parkingTicket)}:{})});
    }
    this.revision++;
  }
  record() {
    this.capture();
    const homes=[...this.homes].map(([id,entry])=>[id,entry.decor?{...entry,decor:packDecor(entry.decor)}:entry]);
    return {homes:Object.fromEntries(homes),cars:[...this.cars.values()]};
  }
  updateDealers(market) {
    let moved = false;
    for (const car of this.cars.values()) {
      if (market.byId.has(car.dealer) || !market.dealers.length) continue;
      const coords = /^dealer-(-?\d+)-(-?\d+)/.exec(car.dealer);
      const x=coords?Number(coords[1]):this.sim.player.x, z=coords?Number(coords[2]):this.sim.player.z;
      let nearest=market.dealers[0], distance=Infinity;
      for(const dealer of market.dealers){
        const gap=Math.hypot(dealer.x-x,dealer.z-z);
        if(gap<distance){nearest=dealer;distance=gap;}
      }
      car.dealer=nearest.id;moved=true;
    }
    if(moved)this.changed();
  }
  changed(note) { this.revision++;this.save(note); }
  acquire(home,offer) {
    if(!home || home.offer!==offer || this.homes.has(home.id))return 'This listing is unavailable.';
    const rent=offer==='rent', cost=rent?2*home.rent:home.price;
    if(!dollars(this.sim,cost,(rent?'First rent + deposit · ':'Home purchase · ')+home.address))return unavailable;
    this.homes.set(home.id,rent?{type:'lease',start:this.day(),rent:home.rent,deposit:home.rent,paid:1,autopay:true}:{type:'owned'});
    this.homes.get(home.id).decor=this.moveIn(home);
    this.changed();return '';
  }
  // The furniture of an open house is the seller's. A home changes hands with its kitchen, its
  // bathroom, a bed, a lamp and the boxes the player moved in with. The rest is for them to bring.
  moveIn(home) {
    const levels={};
    let slept=false;
    for(let level=0;level<home.stories;level++){
      const kit=starterPieces(homePlan(home,level),!slept);
      slept ||= kit.some(piece=>PIECES[piece.model].bed);
      levels[level]=kit;this.grant(kit);
    }
    return {bare:true,levels};
  }
  /** These pieces become the player's, to stand in a home or wait in storage. */
  grant(pieces) {
    const owned=this.sim.purchases ??= {};
    for(const piece of pieces)owned[furnitureSku(piece.model)]=(owned[furnitureSku(piece.model)] || 0)+1;
  }
  /** The player's furniture on a floor of a home they hold. Nothing while a home held from before is still as it was staged. */
  layout(home,level=0) {
    const decor=this.homes.get(home.id)?.decor;
    if(!decor)return null;
    if(!decor.levels[level]){
      // A home held since before homes could be furnished keeps what it was staged with, now as the player's own.
      decor.levels[level]=decor.bare?[]:stagedPieces(homePlan(home,level));
      this.grant(decor.levels[level]);
    }
    return decor.levels[level];
  }
  /** How comfortable a home the player holds is, over all its floors. A floor not yet arranged counts as it was staged. */
  comfort(home) {
    const decor=this.homes.get(home.id)?.decor,floors=[];
    if(!this.homes.has(home.id))return null;
    for(let level=0;level<home.stories;level++)floors.push(decor?.levels[level] || (decor?.bare?[]:stagedPieces(homePlan(home,level))));
    return comfort(floors);
  }
  /** Start arranging a floor: from here on its furniture is the player's to move. */
  arrange(home,level=0) {
    const entry=this.homes.get(home.id);
    if(!entry)return null;
    const fresh=!entry.decor?.levels[level];
    entry.decor ??= {bare:false,levels:{}};
    const pieces=this.layout(home,level);
    if(fresh)this.changed();
    return pieces;
  }
  setLayout(home,level,pieces) {
    const decor=this.homes.get(home.id)?.decor;
    if(!decor)return false;
    decor.levels[level]=pieces;this.changed();return true;
  }
  /**
   * What it would take to furnish a floor as the open house showed it. What stands on the floor
   * now goes back to storage first, and anything in storage that the staging uses is used; `cost`
   * is for the pieces still missing.
   */
  stagingOffer(home,level=0) {
    const staged=stagedPieces(homePlan(home,level)),have=this.stored(),buy=[];
    for(const [sku,count] of countPieces(this.homes.get(home.id)?.decor?.levels[level] || []))have.set(sku,(have.get(sku) || 0)+count);
    for(const piece of staged){
      const sku=furnitureSku(piece.model);
      if(have.get(sku)>0)have.set(sku,have.get(sku)-1);else buy.push(piece);
    }
    return {staged,buy,cost:buy.reduce((sum,piece)=>sum+PIECES[piece.model].price,0)};
  }
  /** Buy what is missing and stand the floor as the open house showed it. */
  furnishAsStaged(home,level=0) {
    const decor=this.homes.get(home.id)?.decor;
    if(!decor)return 'Arrange this floor first.';
    const {staged,buy,cost}=this.stagingOffer(home,level);
    if(cost && !dollars(this.sim,cost,'Furniture · '+home.address))return unavailable;
    this.grant(buy);decor.levels[level]=staged;
    this.changed();return '';
  }
  /** How many of each piece stand in the player's homes, by SKU. */
  placed() {
    const counts=new Map();
    for(const entry of this.homes.values())for(const pieces of Object.values(entry.decor?.levels || {}))countPieces(pieces,counts);
    return counts;
  }
  /** What the player owns for a home that is not standing in one: SKU to count. */
  stored() {
    const placed=this.placed(),waiting=new Map();
    for(const [sku,count] of Object.entries(this.sim.purchases || {})){
      const left=furnitureModel(sku)?count-(placed.get(sku) || 0):0;
      if(left>0)waiting.set(sku,left);
    }
    return waiting;
  }
  statement(id) {
    const lease=this.homes.get(id);
    if(lease?.type!=='lease')return null;
    const months=periodsDue(lease,this.day());
    return {months,owed:months*lease.rent,next:rentDay(lease.start,lease.paid),...lease};
  }
  payRent(id) {
    const bill=this.statement(id);
    if(!bill?.months)return 'Rent is paid up.';
    if(!dollars(this.sim,bill.owed,'Rent · '+id.split('-')[0]))return unavailable;
    this.homes.get(id).paid+=bill.months;
    this.changed();return '';
  }
  tick() {
    if(this.checkedDay===this.day())return;
    this.checkedDay=this.day();
    for(const [id,lease] of this.homes)if(lease.autopay && this.statement(id)?.months)this.payRent(id);
  }
  toggleAutopay(id) {
    const lease=this.homes.get(id);
    if(lease?.type!=='lease')return 'No active lease.';
    lease.autopay=!lease.autopay;this.changed();return '';
  }
  endLease(id) {
    const bill=this.statement(id);
    if(!bill)return 'No active lease.';
    const refund=bill.deposit-bill.owed;
    if(refund<0 && !dollars(this.sim,-refund,'Final rent balance'))return unavailable;
    if(refund>0){
      if(this.sim.bank){
        this.sim.bank.checking+=refund*100;
        this.sim.bank.addEntry('Security deposit returned',refund*100,this.sim.bankClock?.()||'');
      }else this.sim.cash+=refund;
    }
    for(const car of this.parked(id))car.location='dealer';
    this.homes.delete(id);this.changed();return '';
  }
  parked(id) { return [...this.cars.values()].filter(car=>car.location===id); }
  garageError(home) {
    if(!home || !this.homes.has(home.id) || !home.spaces)return 'You need keys to this garage.';
    return this.parked(home.id).length>=home.spaces?'Every space is occupied.':'';
  }
  buyCar(offer,home=null) {
    if(!offer || this.cars.has(offer.id))return 'This car has already sold.';
    const error=home && this.garageError(home);
    if(error)return error;
    if(!dollars(this.sim,offer.price,'Vehicle purchase · '+offer.name))return unavailable;
    this.cars.set(offer.id,{...offer,...carFinish(offer),titleId:issueTitle(),location:home?.id||'dealer'});
    this.changed();return '';
  }
  capture() {
    for(const car of this.sim.cars) {
      if(!car.personalId)continue;
      const record=this.cars.get(car.personalId);
      if(record?.location==='street')Object.assign(record,carFinish(car),{
        x:car.x,z:car.z,angle:car.angle,parkingTicket:savedTicket(car.parkingTicket)});
    }
  }
  park(home) {
    const live=this.sim.vehicle,record=this.cars.get(live?.personalId);
    if(!record)return 'Bring a car you own to the garage.';
    if(live.parkingTicket)return 'Leave the public garage before storing your car at home.';
    if(live.flood)return 'Recover the flooded car from Autos first.';
    if(Math.abs(live.speed)>1 || Math.hypot(live.velocityX||0,live.velocityZ||0)>1)return 'Stop the car to park.';
    if(Math.hypot(live.x-home.x,live.z-home.z)>32)return 'Drive to the garage entrance.';
    const error=this.garageError(home);
    if(error)return error;
    this.capture();
    if(!this.sim.interact() || this.sim.player.mode!=='walk')return 'Make room to step out first.';
    // Storage moves the car and player into the garage together. Use the safe door exit
    // selected by the driving simulation as the street return point for that transition.
    const exit=this.sim.player.move;
    if(exit?.kind==='getOut'){
      Object.assign(this.sim.player,exit.to,{move:null});
      this.sim.updateGrounding();
    }
    this.sim.cars=this.sim.cars.filter(c=>c!==live);record.location=home.id;
    this.changed();return '';
  }
  collect(id, location, origin) {
    const record=this.cars.get(id);
    if(!record || record.location!==location || location==='street')return 'This vehicle is no longer here.';
    if(!origin || this.sim.player.mode!=='walk' || Math.hypot(this.sim.player.x-origin.x,this.sim.player.z-origin.z)>110)return 'Visit the pickup location on foot.';
    const spot=this.sim.personalCarSpace(origin,streetCarId(record));
    if(!spot)return 'The curb is blocked. Try again when traffic clears.';
    if(!this.sim.addPersonalCar(record,spot))return 'The vehicle is already outside.';
    Object.assign(record,{location:'street',x:spot.x,z:spot.z,angle:spot.angle});
    this.changed();return '';
  }
  recover(id) {
    const record=this.cars.get(id);
    if(record?.location!=='street')return 'This car is already in storage.';
    const live=this.sim.cars.find(car=>car.personalId===id);
    if(live?.controlled || this.sim.player.vehicleId===streetCarId(record))return 'Step out of the car first.';
    this.capture();
    const fee=record.destroyed?650:125;
    if(!dollars(this.sim,fee,'Vehicle recovery · '+record.model))return unavailable;
    if(live)this.sim.cars=this.sim.cars.filter(car=>car!==live);
    if(record.destroyed)Object.assign(record,{damage:0,destroyed:false,brokenGlass:0,missingDoors:0});
    delete record.parkingTicket;
    record.location='dealer';this.changed();return '';
  }
  restoreNearby() {
    const p=this.sim.player;
    for(const car of this.cars.values()){
      if(car.location!=='street' || Math.hypot(p.x-car.x,p.z-car.z)>150 || this.sim.cars.some(live=>live.personalId===car.id))continue;
      // A flooded vehicle remains listed for recovery. Loading it as
      // a road vehicle would place a second wreck at the waterline.
      if(car.destroyed && this.sim.city.waterColumn?.(car.x,car.z))continue;
      this.sim.addPersonalCar(car,car);
    }
  }
}
export function leaseSummary(bill) {
  return bill.months ? formatMoney(bill.owed)+' past due' : 'Paid through '+dateLabel(bill.next-1);
}
