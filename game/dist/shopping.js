import {streetFood} from './street-goods.js';
import {stockProp,wrappedStock,counterParcel} from './stock-hand.js';
import {canCollect,followCheck,returnToShop,stepCollection} from './shop-collection.js';
import {availableWitness,shopWitness} from './witness-phone.js';
import {busTable} from './clearing.js';
import {withinCheckoutReach} from './checkout-model.js';
import {readRegulars} from './regular-order.js';
import {diningPlace,serviceTable} from './dining-place.js';
import { payFor, purchaseLimit } from './money.js';
import { breakableWare,servingFor,portionKey,isWrappedServing,isPastry,isBagel,isSliceServing,takeawayServing } from './food-catalog.js';
import { groceries,groceryPrice } from './grocery-stock.js';
import { carriedOrder,legacyDish,menuFor,PEP,plateStyle } from './menu.js';
import { KIND } from './places.js';
import { crossesFixture,roomLocal,roomPoint } from './room.js';

const dishes=new Map();
export function pantryItem(id){
  if(typeof id!=='string')return null;
  const partial=/^partial-([1-3])-(?!partial-|empty-)(.+)$/.exec(id);
  if(partial){
    const food=pantryItem(partial[2]),remaining=Number(partial[1]);
    if(!food || food.effect==='pantry' || remaining>=servingSize(food))return null;
    return {...food,id,source:food.id,remaining};
  }
  if(id.startsWith('empty-')){
    const source=id.slice(6);
    if(source.startsWith('empty-') || source.startsWith('partial-'))return null;
    const food=pantryItem(source);if(!food || food.effect==='pantry')return null;
    const shape=groceries[source]?.shape,style=plateStyle(food.preparation||food.name);
    let name=({bottle:'Empty bottle',can:'Empty can',pouch:'Empty snack bag',box:'Empty box',carton:'Empty carton',apple:'Apple core',orange:'Orange peel'})[shape] ||
      ({banana:'Banana peel',oranges:'Empty fruit bag',cone:'Paper sleeve',popcorn:'Empty popcorn carton',chocolate:'Candy wrapper',chips:'Empty chip bag','doughnut-box':'Empty bakery box'})[style];
    if(!name){
      if(isSliceServing(style))name='Used paper plate';
      else if(isWrappedServing(heldFood(food)))name='Empty paper wrapper';
      else if(beverage(food))name='Empty drink container';
      else if(food.toGo)name=style==='pizza-margherita'?'Empty pizza box':'Empty takeout container';
      else name='Cleared dish';
    }
    return {id,name:name+' · '+food.name,source,effect:'empty'};
  }
  if(Object.hasOwn(groceries,id))return groceries[id];
  if(dishes.has(id))return dishes.get(id);
  if(id.startsWith('meal-cart-') || id.startsWith('togo-meal-cart-'))return streetFood(id)||null;
  const match=/^(?:togo-)?meal-([a-z]+)-([a-z0-9-]+)$/.exec(id);
  if(!match || !Object.hasOwn(KIND,match[1]))return null;
  const menu=menuFor({kind:match[1]}),item=(/^\d+$/.test(match[2])?menu[Number(match[2])]:menu.find(row=>dishKey(row.name)===match[2])) || legacyDish(match[1],match[2]);
  if(!item || item.product || !preparedFood({kind:match[1]},item))return null;
  const food={...item,id,toGo:id.startsWith('togo-')};dishes.set(id,food);return food;
}
const dishKey=name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
export const preparedFood=(place,item)=>Boolean(carriedOrder(item));
export function foodId(place,item){
  if(item.product)return item.product;
  return menuFor(place).some(row=>row.name===item.name)?'meal-'+place.kind+'-'+dishKey(item.name):null;
}
export const beverage=item=>groceries[item.source||item.id]?item.effect==='pep':carriedOrder(item)==='cup';
export const servingSize=item=>beverage(item)?4:3;
const servingLevel=(item,remaining)=>2*remaining/servingSize(item);
const portionId=(item,remaining)=>remaining===0?'empty-'+item.id:remaining===servingSize(item)?item.id:'partial-'+remaining+'-'+item.id;
export function heldFood(item){
  if(item.effect==='empty')return portionKey(heldFood(pantryItem(item.source)),0);
  if(item.remaining)return portionKey(heldFood(pantryItem(item.source)),servingLevel(item,item.remaining));
  return groceries[item.id]?item.id:item.toGo?takeawayServing(item):servingFor(item);
}

export function diningTable(sim,view){
  const seat=sim.seat;if(!seat || seat.leaving || !view)return null;
  const at=roomLocal(view.plan,seat.x,seat.z);
  const spot=view.plan.seats.find(s=>Math.hypot(s.a-at.a,s.b-at.b)<.14);
  if(!spot)return null;
  return serviceTable(view.plan,spot);
}

// Keep menu availability, actual collection and the abandonment timer
// on the same distance check, including the customer side of the till.
export function withinOrderReach(sim,order){
  if(order.table)return diningTable(sim,order.view)===order.table;
  if(order.counterCup && withinCheckoutReach(order.room.register,sim.room))return true;
  return Math.hypot(sim.player.x-order.employee.x,sim.player.z-order.employee.z)<2.65;
}

export class Shopping{
  constructor(sim){
    this.regulars=[];
    this.sim=sim;this.inventory=Object.create(null);this.sold=Object.create(null);this.reservations=new Map();this.basket=null;this.order=null;this.revision=0;this.eating=null;this.held=null;
  }
  restore(record){
    if(!record || typeof record!=='object')return;
    this.regulars=readRegulars(record.regulars);
    // Before service was saved, pastries always came wrapped. For other dishes only
    // the held unit had a takeaway flag, even when the inventory held several.
    const packedCount=(id,count)=>{
      if(record.serviceVersion || typeof id!=='string')return 0;
      const item=pantryItem(id),source=item?.source?pantryItem(item.source):item;
      if(!source?.id.startsWith('meal-'))return 0;
      if(isPastry(plateStyle(source.preparation||source.name)))return count;
      return record.wrapped && record.held===id?1:0;
    };
    const packedId=id=>id.replace('meal-','togo-meal-');
    const savedId=id=>packedCount(id,1)?packedId(id):id;
    const inventory=Object.create(null);
    for(const [id,n] of Object.entries(record.inventory||{})){
      if(!pantryItem(id) || !Number.isSafeInteger(n) || n<=0)continue;
      const count=packedCount(id,n);
      if(count)inventory[packedId(id)]=(inventory[packedId(id)]||0)+count;
      if(n>count)inventory[id]=(inventory[id]||0)+n-count;
    }
    this.inventory=inventory;
    const held=savedId(record.held);
    for(const [key,slots] of Object.entries(record.sold||{}))if(key.length<160 && !['__proto__','constructor','prototype'].includes(key) && Array.isArray(slots)){
      this.sold[key]=new Set(slots.filter(i=>Number.isInteger(i) && i>=0 && i<4096));
    }
    this.held=this.inventory[held]?held:null;
    if(this.held)this.sim.player.carry=heldFood(pantryItem(held));
    const use=record.inUse,item=pantryItem(savedId(use?.id));
    if(item && item.effect!=='empty' && item.effect!=='pantry' && Number.isFinite(use.progress)){
      if(use.finish===undefined){
        const progress=use.progress>=3.56?4:use.progress>=1.31?1.4:0;
        this.beginEating(item,null,progress);
      }else this.beginEating(item,null,Math.max(0,Math.min(4.5,use.progress)),{finish:use.finish===true});
      this.tick();
    }
    this.revision++;
  }
  record(){
    const e=this.eating;
    const inUse=e && !e.onRemaining?{id:portionId(e.item,e.initial),progress:this.sim.elapsed-e.start,finish:e.finish}:null;
    return {serviceVersion:1,inUse,regulars:this.regulars,inventory:this.inventory,held:this.held,
      sold:Object.fromEntries(Object.entries(this.sold).map(([id,set])=>[id,[...set]]))};
  }
  missing(shop,index,visible=false){const visitor=this.reservations.get(shop)?.get(index);
    return this.sold[shop]?.has(index) || visitor && (!visible || visitor.collected) || (this.basket?.shop===shop && this.basket.units.some(s=>s.index===index)) ||
    (this.order?.shop===shop && this.order.slot?.index===index && (!visible || this.order.collected));}
  shopperStock(visit,reserve){
    const shop=visit.room.place.id,index=visit.slot.index;
    if(reserve){
      if(!this.reservations.has(shop))this.reservations.set(shop,new Map());
      this.reservations.get(shop).set(index,visit);
    }else{
      const slots=this.reservations.get(shop);slots?.delete(index);
      if(!slots?.size)this.reservations.delete(shop);
      if(visit.paid)(this.sold[shop]??=new Set()).add(index);
    }
    this.revision++;
  }
  shelf(room){
    if(!room?.grocerySlots || this.sim.player.armed)return [];
    const {a,b}=room;
    const slots=room.grocerySlots.filter(s=>{
      const da=a-s.a,db=b-s.b;
      return da*s.da+db*s.db>.02 && Math.hypot(da,db)<=1.22 && !room.things.some(t=>t!==s.fixture && t.solid && t.h+t.y>.7 && crossesFixture({a,b},{a:s.a+s.da*.21,b:s.b+s.db*.21},t));
    }).sort((s,t)=>Math.hypot(a-s.a,b-s.b)-Math.hypot(a-t.a,b-t.b));
    return slots;
  }
  setHand(id){
    if(this.eating)return false;
    this.stockInHand=null;
    this.held=id;this.sim.player.carry=id?heldFood(pantryItem(id)):null;return true;
  }
  // Only transfer the full, paid, portable item actually in the hand.
  // A carried plate, an open drink and an unpaid shelf sample stay put.
  shareable(){
    const {held,sim}=this;
    if(!held || !this.inventory[held] || this.eating || this.payment || this.basket ||
      this.order || this.stockInHand || sim.player.armed)return null;
    const item=pantryItem(held);
    if(!item || item.remaining || ['pantry','empty'].includes(item.effect))return null;
    const prop=heldFood(item);
    if(sim.player.carry!==prop || !prop)return null;
    const small=['bottle','can','pouch','apple','orange'].includes(item.shape);
    const coffee=prop==='cup'||prop==='drink-togo-coffee';
    if(!small && !coffee && !/^drink-togo-/.test(prop) && !(item.toGo && isWrappedServing(prop)))return null;
    return {id:held,name:item.name,prop,drink:beverage(item)};
  }
  share(id,person){
    const item=this.shareable();
    if(!item || item.id!==id || !person || person.carry || person.dead || person.reaction)return false;
    if(!--this.inventory[id])delete this.inventory[id];
    this.setHand(null);this.revision++;
    person.carry=item.prop;
    return true;
  }
  receive(id){
    this.inventory[id]=(this.inventory[id]||0)+1;
    this.setHand(id);this.revision++;
  }
  take(room,slot){
    if(this.eating || this.order || this.sim.room!==room || !this.shelf(room).includes(slot) || this.missing(room.place.id,slot.index))return false;
    if(this.basket && this.basket.shop!==room.place.id)return false;
    this.basket??={shop:room.place.id,units:[],reminded:false};
    this.basket.units.push(slot);this.sim.player.carry=slot.id;this.revision++;return true;
  }
  putBack(room,id){
    const bag=this.basket;if(this.eating || this.order || bag?.shop!==room.place.id || !bag)return false;
    const nearby=new Set(this.shelf(room).filter(s=>s.id===id).map(s=>s.index));
    const i=bag.units.findLastIndex(s=>s.id===id && nearby.has(s.index));if(i<0)return false;
    bag.units.splice(i,1);if(!bag.units.length && !bag.charges?.length)this.basket=null;
    this.sim.player.carry=bag.units.at(-1)?.id || (this.held && heldFood(pantryItem(this.held)));this.revision++;return true;
  }
  presentStock(item,unpaid){
    if(this.eating || this.order)return false;
    const prop=stockProp(item);
    this.held=null;
    this.stockInHand={item,unpaid,prop};
    this.sim.player.carry=prop;
    this.revision++;
    return true;
  }
  pendingStock(item){
    return this.basket?.charges?.findLast(row=>row.item?.sku===item.sku);
  }
  returnStock(place,item){
    const bag=this.basket,row=this.pendingStock(item);
    if(!row || bag.shop!==place.id || this.sim.room?.place.id!==place.id || this.eating || this.order)return false;
    row.restoreDisplay?.();
    bag.charges.splice(bag.charges.indexOf(row),1);
    const held=this.stockInHand;
    if(held?.unpaid && held.item.sku===item.sku){
      const next=bag.charges.findLast(line=>line.item);
      if(next)this.presentStock(next.item,true);
      else{
        this.stockInHand=null;
        if(this.sim.player.carry===held.prop)this.sim.player.carry=bag.units.at(-1)?.id||null;
      }
    }
    if(!bag.units.length && !bag.charges.length)this.basket=null;
    this.revision++;
    return true;
  }
  // A reserved sleeve still belongs to the shop. Only the receipt or
  // a completed walkout moves it into the permanent collection.
  clearDisplays(){
    for(const row of this.basket?.charges||[]){
      row.restoreDisplay?.();
      row.restoreDisplay=null;
    }
  }
  keepStock(){
    this.clearDisplays();
    for(const {item} of this.basket?.charges||[]){
      if(!item)continue;
      const collection=this.sim.purchases??={};
      collection[item.sku]=(collection[item.sku]||0)+1;
    }
    if(this.stockInHand)this.stockInHand.unpaid=false;
  }
  charge(place,price,sale,item=null){
    if(this.sim.room?.place.id!==place.id || this.basket && this.basket.shop!==place.id)return false;
    this.basket??={shop:place.id,units:[],reminded:false};
    (this.basket.charges??=[]).push({price,sale,item});this.revision++;
    return true;
  }
  charges(place){return this.basket?.shop===place.id?this.basket.charges?.reduce((sum,line)=>sum+line.price,0)||0:0;}
  total(place){return this.charges(place)+(this.basket?.shop===place.id?this.basket.units.reduce((sum,s)=>sum+groceryPrice(place,groceries[s.id]),0):0);}
  atRegister(place){
    const {room,doorway,player}=this.sim;
    if(room?.place.id!==place.id || player.armed || doorway?.handoff || !withinCheckoutReach(room.register,room))return false;
    const clerk=doorway?.clerk;
    return !clerk || !(clerk.gone || clerk.dead || clerk.escape || clerk.reaction?.fall || clerk.hostage);
  }
  payCharges(place){
    const due=this.charges(place);
    if(this.sim.room?.place.id!==place.id || this.eating || this.order || !due || !this.canPay(due))return false;
    const till=this.sim.room.register && this.sim.room.style==='clothes';
    if((till || this.basket.charges.some(line=>line.item)) && !this.atRegister(place))return false;
    const tender=this.pay(due,place.name);
    if(!tender)return false;
    const parcel=wrappedStock(this.basket.charges);
    this.settleCharges(place,tender);
    if(parcel){
      const {room,player,elapsed}=this.sim,till=room.register;
      const [x,z]=roomPoint(room,till.a,till.b);
      const floor=Number.isFinite(room.floor)?room.floor:player.y;
      this.payment={start:elapsed,x,y:floor+(till.up??.94)+.21,z,tender};
      const clerk=this.sim.doorway?.clerk;
      const station=counterParcel(room,player,clerk,parcel,x,floor,z);
      if(station){
        parcel.side=station.side;
        const task={parcel:station,time:station.duration};
        this.handover={clerk,task,parcel,at:elapsed+.321,x:player.x,z:player.z};
      }
      this.held=null;
      this.stockInHand=parcel;
      player.carry=parcel.prop;
    }
    if(!this.basket.units.length)this.basket=null;
    this.revision++;this.sim._say('Paid $'+due.toFixed(2)+'.',4);return true;
  }
  pay(amount,merchant){
    const tender=payFor(this.sim,amount,merchant || 'Store purchase');
    if(!tender)return null;
    this.sim.spent=(this.sim.spent||0)+amount;
    return tender;
  }
  settleCharges(place,tender){
    this.keepStock();
    for(const {price,sale} of this.basket.charges||[])sale?.(place,price,tender);
    this.basket.charges=[];
  }
  eatFromBasket(id,view,finish,sale){
    const room=this.sim.room,b=this.basket,item=pantryItem(id);
    if(this.eating || this.order || this.sim.player.armed || !room || b?.shop!==room.place.id || !item || item.effect==='pantry')return false;
    const index=b.units.findIndex(slot=>slot.id===id);
    if(index<0 || !this.charge(room.place,groceryPrice(room.place,item),sale))return false;
    this.transfer(b.shop,b.units.splice(index,1));
    return this.consume(id,view,finish);
  }
  transfer(shop,units){
    if(!units.length)return;
    const removed=this.sold[shop]??=new Set();
    for(const s of units){this.inventory[s.id]=(this.inventory[s.id]||0)+1;removed.add(s.index);}
    this.setHand(units.at(-1).id);this.revision++;
  }
  canPay(amount){const limit=purchaseLimit(this.sim);if(limit>=amount)return true;this.sim._say('You need $'+(amount-limit).toFixed(2)+' more.');return false;}
  accept(order,toGo=false,unpaid=false){
    const sim=this.sim;
    if(this.eating || !order || this.order!==order || !order.ready || sim.room?.place.id!==order.shop || order.view.closed || order.view.handoff || sim.player.armed ||
      (unpaid?order.basket:!this.canPay(order.price)))return false;
    if(!withinOrderReach(sim,order))return false;
    const [x,z]=order.table?roomPoint(sim.room,order.table.a,order.table.b):[order.employee.x,order.employee.z];
    let tender;
    if(unpaid){
      if(!this.charge(sim.room.place,order.price,order.sale))return false;
    }else{
      tender=this.pay(order.price,sim.room.place.name);
      if(!tender)return false;
      this.payment={start:sim.elapsed,x,z,tender};
    }
    let sale=order.price;
    if(order.basket){
      sale-=this.charges(sim.room.place);
      this.settleCharges(sim.room.place,tender);
      this.transfer(order.shop,this.basket.units);
      if(this.basket.units.length>1){this.held=null;sim.player.carry='takeout';}
      this.basket=null;
    }
    else if(order.slot)this.transfer(order.shop,[order.slot]);
    else{
      if(order.packed || toGo)this.receiveTakeaway(order.food);
      else this.receive(order.food.id);
    }
    if(!unpaid && sale>0)order.sale?.(sim.room.place,sale,tender);
    order.paid=!unpaid;this.cancelOrder();
    sim._say('Received '+order.label+(unpaid?'. Payment due $':'. $')+order.price.toFixed(2)+'.',4);return true;
  }
  cancelOrder(){
    const order=this.order;if(!order)return;
    this.order=null;order.release?.();this.revision++;
  }
  usableServing(sale) {
    const {sim,order}=this, view=sim.doorway, carry=sim.player.carry;
    if(this.eating || this.payment || sim.player.armed)return null;
    const held=this.held && this.inventory[this.held] && pantryItem(this.held);
    if(held && !['empty','pantry'].includes(held.effect) && (carry===heldFood(held) || carry==='takeout'))
      return {name:held.name,drink:beverage(held),start:()=>this.consume(held.id,view,false)};
    if(carry && this.basket?.shop===sim.room?.place.id && this.basket?.units.some(unit=>unit.id===carry)){
      const food=groceries[carry];
      if(food && food.effect!=='pantry')return {name:food.name,drink:beverage(food),start:()=>this.eatFromBasket(carry,view,false,sale)};
    }
    if(!order?.dineIn || view!==order.view || diningTable(sim,view)!==order.table)return null;
    // Use the plated course first when food and drink are both on this table.
    const ready=order.items.find(d=>d.state==='table' && !d.drink) || order.items.find(d=>d.state==='table');
    return ready?{name:ready.food.name,drink:ready.drink,start:()=>order.consume(ready,false)}:null;
  }
  finishServing(meal) {
    if(!meal || meal!==this.eating || meal.finish)return false;
    // Extend the bite already in progress, keeping its portion count and table ticket.
    meal.finish=true;meal.until=meal.start+meal.duration*meal.initial+meal.withdraw;
    return true;
  }
  consume(id,view=null,finish=true){
    if(this.eating || !this.inventory[id])return false;
    const item=pantryItem(id);if(!item || ['pantry','empty'].includes(item.effect))return false;
    this.payment=null;
    if(--this.inventory[id]===0)delete this.inventory[id];
    this.setHand(null);
    this.beginEating(item,view,0,{finish});
    this.sim._say((beverage(item)?'Drinking ':'Eating ')+item.name+'.');return true;
  }
  beginEating(item,view,progress=0,{finish=true,setting=null,drinkSpot=null,remaining=item.remaining||servingSize(item),onRemaining=null}={}){
    if(item.source)item=pantryItem(item.source);
    const seatTable=diningTable(this.sim,view),table=seatTable && !item.toGo && !groceries[item.id] && !view.claims.has(seatTable)?seatTable:null,drink=beverage(item);
    const level=servingLevel(item,remaining);
    const style=plateStyle(item.preparation||item.name);
    const lifted=isBagel(style) || !item.toGo && isPastry(style),base=lifted?'plate-hand-'+style:table && drink?servingFor(item,true):heldFood(item);
    const handheld=Boolean(lifted || isWrappedServing(base));
    if(table){
      view.claims.set(table,this);
      if(!drink){
        const sim=this.sim;
        setting??=diningPlace(view.plan,view.floor||0,table,roomLocal(view.plan,sim.player.x,sim.player.z),item);
        view.group?.userData.mealAt?.(table,true,item,lifted?0:level,setting);
      }
    }
    const carry=table && !drink && !handheld?'fork':portionKey(base,level);
    const utensil=carry==='fork'?view.group?.userData.utensilAt?.(table,setting):null;
    // Take up a utensil from the rim once, keep it between bites and
    // return it once. Extending the meal reuses the same grip.
    const withdraw=utensil?.25:0;
    const start=this.sim.elapsed-progress+withdraw;
    const duration=drink?(drinkSpot?1.84:1.05):utensil?1.3:1.4;
    this.eating={item,base,style,level,start,duration,setting,utensil,withdraw,
      until:start+duration*(finish?remaining:1)+withdraw,initial:remaining,remaining,finish,onRemaining,table,view,drink,drinkSpot,handheld,carry,seat:this.sim.seat};
    this.sim.player.carry=carry;this.revision++;
  }
  portion(e,level){
    if(e.level===level)return;
    e.level=level;
    if(e.table && !e.drink && !e.handheld)e.view.group?.userData.mealRemaining?.(e.table,e.item,level,e.setting);
    else{
      const next=portionKey(e.base,level);
      if(this.sim.player.carry===e.carry)this.sim.player.carry=next;
      e.carry=next;
    }
  }
  clearEating(){
    const e=this.eating;if(!e)return;
    this.eating=null;
    e.utensil?.hold(false);
    if(e.onRemaining?.(e.remaining,e)){
      if(this.sim.player.carry===e.carry)this.sim.player.carry=null;
    }else if(e.table && !e.remaining){
      const mug=e.drink?e.drinkSpot||{...e.table,y:e.table.h,temporary:true}:null;
      if(mug)e.view.group?.userData.drinkAt?.(mug,'mug',true,e.item,0);
      const emptyId='empty-'+e.item.id;
      const emptyCarry=portionKey(servingFor(e.item,true),0);
      const takeable=!mug && breakableWare(emptyCarry) && pantryItem(emptyId);
      // Give the guest a chance to pick up their own dish before a
      // server claims it. Adjacent place settings can still be bussed.
      e.view.cleanups.push({emptyId:takeable?emptyId:null,readyAt:this.sim.elapsed+(takeable?4:.86),table:e.table,seat:roomLocal(e.view.plan,e.seat.x,e.seat.z),setting:e.setting,mug,emptyCarry,server:null,left:1.4});
      if(this.sim.player.carry===e.carry)this.sim.player.carry=null;
    }else{
      if(e.table){
        if(!e.drink)e.view.group?.userData.mealAt?.(e.table,false);
        e.view.claims.delete(e.table);
      }
      const id=portionId(e.item,e.remaining);this.inventory[id]=(this.inventory[id]||0)+1;
      if(this.sim.player.carry===e.carry)this.setHand(id);
    }
    this.revision++;
  }
  receiveTakeaway(food,remaining=servingSize(food)){
    const packed=pantryItem('togo-'+food.id);
    this.receive(portionId(packed,remaining));
  }
  ownDish(view){
    const sim=this.sim;
    if(!view || view.closed || view.handoff || this.eating || this.payment || sim.player.armed ||
      sim.room?.place.id!==view.plan.place.id)return;
    const table=diningTable(sim,view);
    return table && view.cleanups?.find(j=>j.emptyId && j.table===table &&
      !j.server && !j.batch && !j.lifted && !j.cleared && !j.finished);
  }
  takeDish(view,job){
    if(!job || this.ownDish(view)!==job)return false;
    busTable(view,job);
    view.cleanups.splice(view.cleanups.indexOf(job),1);
    this.receive(job.emptyId);
    return true;
  }
  canReturn(id){
    const {room,player}=this.sim;
    if(!room || player.armed || this.eating || this.payment || !this.inventory[id] ||
      !withinCheckoutReach(room.register,room) || !id?.startsWith('empty-meal-'+room.place.kind+'-'))return false;
    const item=pantryItem(id);
    return Boolean(item && breakableWare(heldFood(item)));
  }
  returnDish(id){
    if(!this.canReturn(id) || !this.discard(id))return false;
    if(this.held===id)this.setHand(null);
    this.sim._say('Thanks for bringing that back.',3);
    return true;
  }
  heldEmpty(){
    const held=this.stockInHand;
    if(held?.item.form==='mug' && !held.wrapped && held.prop===this.sim.player.carry && !this.eating && !this.payment &&
       (held.unpaid?this.pendingStock(held.item):this.sim.purchases?.[held.item.sku]>0))return held.item;
    const id=this.held;
    if(!id?.startsWith('empty-') || !this.inventory[id] || this.eating || this.payment)return null;
    const item=pantryItem(id);
    return item && this.sim.player.carry===heldFood(item)?item:null;
  }
  tossEmpty(placedCount){
    const item=this.heldEmpty();
    if(!item)return null;
    if(item.form==='mug'){
      const {sku}=item,sim=this.sim;
      if(this.stockInHand.unpaid){
        // The charge stays on the bill. The broken item cannot be
        // returned, displayed or collected again at checkout.
        this.pendingStock(item).item=null;
      }else{
        const occupied=Math.max(placedCount?.(sku)||0,sim.favoriteGift===sku?1:0);
        if(sim.purchases[sku]<=occupied){
          sim._say('Take the mug off display first.',3);
          return null;
        }
        if(!--sim.purchases[sku])delete sim.purchases[sku];
      }
      this.setHand(null);this.revision++;
      return sku;
    }
    if(!this.discard(item.id))return null;
    // Only the unit in the hand is thrown when inventory contains a stack.
    this.setHand(null);
    return heldFood(item);
  }
  discard(id){
    if(!this.inventory[id] || pantryItem(id)?.effect!=='empty')return false;
    if(--this.inventory[id]===0){delete this.inventory[id];if(this.held===id)this.setHand(null);}
    this.revision++;return true;
  }
  endHandover(){
    const pass=this.handover;
    if(pass && pass.clerk.stockSale===pass.task)pass.clerk.stockSale=null;
    this.handover=null;
  }
  tick(){
    stepCollection(this);
    const sim=this.sim,b=this.basket;
    if(this.payment && sim.elapsed-this.payment.start>=.72)this.payment=null;
    if(this.handover){
      const {clerk,task,at,x,z,parcel}=this.handover,p=sim.player;
      task.time=task.parcel.duration-Math.max(0,sim.elapsed-at);
      if(task.time<=0 || sim.doorway?.clerk!==clerk || clerk.escape || clerk.reaction || clerk.gone ||
          clerk.serviceOwner || clerk.returning || clerk.preparation || clerk.carry ||
          p.armed || p.swing || p.move || p.reaction || this.stockInHand!==parcel || p.carry!==parcel.prop ||
          Math.hypot(p.x-x,p.z-z)>.36)this.endHandover();
      else if(sim.elapsed>=at)clerk.stockSale=task;
    }
    const e=this.eating;
    if(e){
      if(e.table && (e.seat!==sim.seat || sim.seat?.leaving || sim.room?.place.id!==e.view.plan.place.id)){
        if(!e.drink)e.view.group?.userData.mealAt?.(e.table,false);
        e.utensil?.hold(false);e.utensil=null;
        e.view.claims.delete(e.table);e.table=null;
        if(!e.handheld)e.base=heldFood(e.item);
        e.carry=sim.player.carry=portionKey(e.base,e.level);
      }
      const t=sim.elapsed-e.start;
      const bites=Math.min(e.finish?e.initial:1,Math.max(0,Math.floor((t-e.duration*.54)/e.duration)+1));
      if(e.initial-bites<e.remaining){
        e.remaining=e.initial-bites;
        const fraction=(servingSize(e.item)-e.remaining)/servingSize(e.item);
        sim.pep=e.item.effect==='drink'?0:Math.max(sim.pep||0,(PEP[e.item.effect]||PEP.pep)*fraction);
        this.portion(e,servingLevel(e.item,e.remaining));this.revision++;
      }
      if(sim.elapsed>=e.until)this.clearEating();
    }
    if(!b)return;
    if(b.until && sim.room?.place.id===b.shop){delete b.until;return;}
    if(b.until && (sim.elapsed>=b.until || sim.room && sim.room.place.id!==b.shop)){this.closeUnpaid();return;}
    if(!b.until && !b.reminded && sim.room?.place.id===b.shop && sim.room.b<.60 && sim.room.b>0 && this.witness(sim.doorway)){
      b.reminded=true;sim._say('Clerk: You still need to pay.',4);
    }
  }
  witness(view){
    const clerk=view?.clerk;
    if(!availableWitness(clerk) || view.closed)return false;
    const room=view.plan,from=roomLocal(room,clerk.x,clerk.z),door={a:0,b:.05};
    return !room.things.some(t=>t.solid && t.h+t.y>1.55 && crossesFixture(from,door,t));
  }
  leave(view){
    this.endHandover();
    this.clearDisplays();
    this.payment=null;
    const due=this.order?.walkout?.();
    this.cancelOrder();
    const b=this.basket;if(!b || b.until)return;
    // Staff sometimes call after the customer first. Only an observed, reported exit reaches dispatch.
    b.at={x:view?.plan.x??this.sim.player.x,y:this.sim.player.y,z:view?.plan.z??this.sim.player.z};
    const dining=due || (view?.plan.kind==='eat' || view?.plan.kind==='bar') && b.charges?.length;
    b.report=this.witness(view) && this.sim._random()<(dining?.85:.68);
    if(b.report){
      b.roomView=view;
      b.reporter=shopWitness(view,b.at,18,null,view.clerk)||shopWitness(view,b.at,18);
      if(!b.reporter)b.report=false;
    }
    if(dining && b.report){
      b.check=this.total(view.plan.place);
      if(followCheck(this,view,b.reporter,b.check))return;
    }
    if(b.report && !due && this.sim._random()<.55){
      b.until=this.sim.elapsed+9;this.sim._say('Clerk: Excuse me! Come back and pay.',6);
    }else this.closeUnpaid();
  }
  outsideCheck(){return canCollect(this)?this.collection.amount:0;}
  payOutside(){
    const due=this.outsideCheck();
    if(!due || !this.canPay(due))return false;
    const {view,actor}=this.collection,place=view.plan.place;
    const tender=this.pay(due,place.name);
    if(!tender)return false;
    this.payment={start:this.sim.elapsed,x:actor.x,z:actor.z,tender};
    this.settleCharges(place,tender);
    this.transfer(place.id,this.basket.units);
    this.basket=null;this.revision++;
    this.sim._say('That covers it. Thanks for stopping.',3);
    returnToShop(this);
    return true;
  }
  closeUnpaid(){
    const b=this.basket;if(!b)return;
    if(this.collection?.basket===b){
      returnToShop(this);
      if(b.reporter.serviceOwner===this.collection)b.reporter.serviceOwner=null;
    }
    this.keepStock();
    this.transfer(b.shop,b.units);this.basket=null;
    const unpaidCheck=Boolean(b.check || b.charges?.length);
    if(!b.report)this.sim.reputation?.harm(unpaidCheck?'check':'theft',this.sim.elapsed);
    if(b.report)this.sim.offence('theft',{...b.at,unpaidCheck,witnessReport:true,localResponse:true,identified:false,roomView:b.roomView,reporter:b.reporter,
      message:b.check?'The restaurant reported an unpaid $'+b.check.toFixed(2)+' check.':'A store employee reported a shop theft.'});
    else this.sim._say(b.charges?.length?'You left without settling the bill.':'You left with the unpaid groceries.',4);
  }
  interrupt(){
    this.endHandover();
    this.clearDisplays();
    this.payment=null;this.cancelOrder();this.clearEating();
    if(this.basket?.until)this.closeUnpaid();
    else if(this.basket){this.basket=null;this.setHand(this.held);this.revision++;}
  }
}
