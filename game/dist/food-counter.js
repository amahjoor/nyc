import {corePhone,ownedPhone} from './core-products.js';
import { groceries,groceryPrice } from './grocery-stock.js';
import { pantryItem,withinOrderReach,diningTable,beverage,preparedFood,heldFood } from './shopping.js';
import { isWrappedServing,isSliceServing } from './food-catalog.js';
import { bowls } from './food-dishes-bowls.js';
import { handheld } from './food-dishes-handheld.js';
import { sweets } from './food-dishes-sweets.js';
import { menuFor,plateStyle } from './menu.js';
import { startCounterOrder } from './facility-visits.js';
import { collectedGifts,favoriteGift } from './city-gifts.js';
import { sharedShopPreview } from './shop-preview.js';
import {ownedStock} from './shop-stock.js';
import { openTableService } from './table-service.js';
import { withinCheckoutReach } from './checkout-model.js';
import { beginRegisterTake, registerAction } from './register.js';

const money=n=>'$'+n.toFixed(2);
const stepName=item=>beverage(item)?'Take a sip':'Take a bite';
const finishName=item=>beverage(item)?'Finish drink':'Finish food';
function basketContents(basket){
  const counts=new Map();
  for(const slot of basket.units)counts.set(slot.id,(counts.get(slot.id)||0)+1);
  return [...counts].map(([id,count])=>count+' × '+groceries[id].name).join(' · ');
}
function paymentNote(bag,place){
  if(!place || bag.basket?.shop!==place.id)return '';
  const contents=basketContents(bag.basket),due=bag.charges(place);
  return [contents && 'Unpaid basket · '+contents,due && 'Payment due '+money(due)].filter(Boolean).join(' · ');
}
export function counterInReach(sim){
  return withinCheckoutReach(sim.room?.register,sim.room);
}
function previewModel(item){
  if(!item || item.sku)return item;
  const carry=heldFood(item);
  return carry?{...item,model:'serving',carry}:null;
}
function productPreview($){
  const el=$('shop-preview'),status=$('mirror-status');
  let mirror,current,timer;
  function close(){clearTimeout(timer);current=null;mirror?.close();el.hidden=true;}
  function show(item,fromMenu=false){
    if(!item){close();return;}
    if(current===item)return;
    clearTimeout(timer);current=item;
    const model=previewModel(item);
    if(!model){close();return;}
    el.hidden=false;status.textContent='Loading…';
    try{
      mirror=sharedShopPreview($('shop-mirror'));
      $('mirror-left').onclick=()=>mirror.rotate(-.32);$('mirror-right').onclick=()=>mirror.rotate(.32);
      $('mirror-closer').onclick=()=>mirror.zoom(1.18);$('mirror-farther').onclick=()=>mirror.zoom(1/1.18);
      mirror.show(model,null).then(()=>{
        if(current===item)status.textContent=(fromMenu?(item.preparation||item.name)+' · ':'')+'Drag to rotate · Scroll to zoom';
      }).catch(()=>{if(current===item)status.textContent=item.size||'';});
    }catch{el.hidden=true;}
  }
  function focus(row){
    const item=groceries[row.item?.product]||row.item;
    clearTimeout(timer);
    if(!previewModel(item)){close();return;}
    timer=setTimeout(()=>{show(item,true);document.activeElement?.closest?.('#interaction-options button')?.scrollIntoView?.({block:'nearest'});},100);
  }
  return {show,options:{onFocus:focus,onRotate:angle=>mirror?.rotate(angle),onClose:close}};
}
export const foodPreviewOptions=$=>productPreview($).options;
function inspect(ctx,item,rows,back,available,message,browse=null){
  const preview=productPreview(ctx.$);
  const {onRotate,onClose}=preview.options;
  ctx.interaction.openList(item.name,[...rows,{name:'Back',run:back}],row=>row.run(),{message,available,onRotate,onClose,browse});
  preview.show(item);
}

const servingIcons=Object.fromEntries([
  ['🍕',['pizza','pizza-pepperoni','pizza-sicilian','pizza-palermo','pizza-vodka','pizza-white','pizza-combo','pizza-margherita']],
  ['🍔',['burger','burger-deluxe','burger-double','bacon-burger','sliders']],
  ['🌭',['hot-dog','bratwurst']], ['🌮',['taco','tacos']], ['🌯',['burrito','gyro','shawarma']],
  ['🍟',['fries','fish-chips']], ['🍗',['fried-chicken','wings','tenders']],
  ['🍝',['pasta','meatballs','alfredo','lasagna','lo-mein']], ['🍣',['sushi','nigiri','kimbap','onigiri']],
  ['🥗',['greek-salad','caprese','caesar','wedge-salad','papaya-salad']],
  ['🍦',['cone','soft-serve','sundae','ice-cream-cup','banana-split','ice-cream-sandwich','italian-ice']],
  ['🍩',['doughnut','doughnut-chocolate','doughnut-sprinkle','doughnut-jelly','boston-cream','doughnut-box']],
  ['🍌',['banana']], ['🍊',['oranges']], ['🍎',['fruit']], ['🍫',['chocolate']], ['🍿',['popcorn']],
  ['☕',['cup','drink-espresso','drink-latte','drink-cappuccino','drink-matcha','drink-hot-chocolate']],
  ['🍵',['drink-tea','drink-green-tea','drink-barley-tea','drink-chai']], ['🧋',['drink-boba']],
  ['🍺',['drink-beer','drink-stout','drink-ginger-beer']], ['🍷',['drink-red-wine','drink-white-wine']],
  ['🍸',['drink-cocktail','drink-martini','drink-margarita','drink-mojito','drink-old-fashioned','drink-whiskey','drink-vodka-soda','drink-shot']],
  ['🍾',['drink-wine','drink-champagne','drink-sake','drink-soju']],
].flatMap(([icon,models])=>models.map(model=>[model,icon])));

function inventoryIcon(item,source){
  const model=heldFood(source);
  if(beverage(source))return servingIcons[model]||'🥤';
  if(item.effect==='empty')return isWrappedServing(model)?'📄':source.toGo && !isSliceServing(plateStyle(source.preparation||source.name))?'📦':'🍽️';
  const dish=model?.startsWith('plate-')?model.slice(6).replace(/^togo-/,''):null;
  if(servingIcons[dish])return servingIcons[dish];
  if(Object.hasOwn(bowls,dish))return '🍲';
  if(Object.hasOwn(sweets,dish))return '🍰';
  if(Object.hasOwn(handheld,dish))return '🥪';
  return '🍛';
}

function keepsakes(ctx,back,selected=0){
  const {sim,$,save,interaction}=ctx;
  const owned=collectedGifts(sim);
  const rows=owned.map(item=>({item,name:item.name,note:sim.favoriteGift===item.sku?'On display':'× '+sim.purchases[item.sku]}));
  rows.push({name:'Back to inventory'});
  interaction.openList('Keepsakes',rows,({item})=>{
    if(!item)return back();
    const active=sim.favoriteGift===item.sku;
    const again=()=>keepsakes(ctx,back,owned.indexOf(item));
    const actions=[{name:active?'Put away':'Put on display',run:()=>{
      if(!favoriteGift(sim,item.sku))return;
      sim.favoriteGift=active?undefined:item.sku;
      sim.doorway?.setKeepsake?.(favoriteGift(sim));
      save();
      again();
    }}];
    actions.unshift({name:'Hold in hand',disabled:Boolean(sim.shopping.eating || sim.shopping.order || sim.player.armed),run:()=>{
      if(favoriteGift(sim,item.sku))sim.shopping.presentStock(item,false);
    }});
    const current=favoriteGift(sim);
    const note=current && !active?'Replaces '+current.name+' at home and in hotel rooms.':
      'One keepsake can travel with you between your home and hotel rooms.';
    inspect(ctx,item,actions,again,()=>Boolean(favoriteGift(sim,item.sku)),note);
  },{...productPreview($).options,index:selected});
}

export function openInventory(ctx){
  const {sim,interaction,save,sale}=ctx,bag=sim.shopping;
  const list=()=>{
    const rows=[];
    for(const [id,count] of Object.entries(bag.inventory)){
      const item=pantryItem(id);
      if(!item || !(count>0))continue;
      const empty=item.effect==='empty', source=item.source?pantryItem(item.source):item;
      const product=groceries[source.id];
      rows.push({name:item.name,note:'× '+count+(source.toGo?' · To go':'')+(item.remaining?' · '+item.remaining+(beverage(item)?' sips':' bites')+' left':''),item,product,icon:product?null:inventoryIcon(item,source),empty});
    }
    if(bag.eating)rows.unshift({name:bag.eating.drink?'Stop drinking':'Stop eating',run:()=>{bag.clearEating();save();}});
    else if(bag.held || bag.stockInHand)rows.push({name:'Put away held item',run:()=>{bag.setHand(null);save();}});
    if(sim.room && bag.basket?.shop===sim.room.place.id)for(const id of new Set(bag.basket.units.map(slot=>slot.id))){
      const item=groceries[id];
      if(item.effect==='pantry')continue;
      rows.push({name:item.name,note:'Unpaid',product:item,item,unpaid:true});
    }
    if(sim.room && bag.basket?.shop===sim.room.place.id)for(const line of bag.basket.charges||[]){
      const item=line.item;
      if(!item)continue;
      rows.push({name:item.name,note:'Unpaid · $'+line.price.toFixed(2),run:()=>{
        const available=()=>!!bag.pendingStock(item);
        const choices=[
          ...(item.model==='book' && item.edition?[{name:'Read',note:item.author,run:()=>interaction.openBook(sim,item,list,available)}]:[]),
          {name:'Hold in hand',run:()=>bag.presentStock(item,true)},
          {name:'Put back',run:()=>{bag.returnStock(sim.room.place,item);save();}},
          {name:'Back',run:list}
        ];
        interaction.openList(item.name,choices,choice=>choice.run(),{available});
      }});
    }
    // Paid stock is independent of the grocery bag and unpaid basket.
    for(const item of ownedStock(sim)){
      const held=bag.stockInHand?.item.sku===item.sku && !bag.stockInHand.unpaid && !bag.stockInHand.wrapped;
      const count=sim.purchases[item.sku];
      const label=sim.activePhone===item.sku?'In use':item.model==='album'?'Vinyl':item.model==='book'?'Book':'Owned';
      rows.push({name:item.name,note:label+' · '+(held?'In hand':'× '+count),run:()=>{
        const available=()=>sim.purchases[item.sku]>0 && !bag.eating && !bag.order && !sim.player.armed;
        const actions=[{name:held?'Put away':'Hold in hand',disabled:!available(),run:()=>{
          if(available() && (held?bag.setHand(null):bag.presentStock(item,false)))save();
        }}];
        if(item.model==='book' && item.edition)actions.unshift({
          name:'Read',disabled:!available(),run:()=>interaction.openBook(sim,item,list,available)
        });
        if(corePhone(item.sku))actions.unshift({
          name:sim.activePhone===item.sku?'Use original phone':'Use this phone',disabled:!available(),
          run:()=>{
            if(!available() || !ownedPhone(sim,item.sku))return;
            sim.activePhone=sim.activePhone===item.sku?undefined:item.sku;
            if(held || bag.stockInHand?.wrapped && bag.stockInHand.item.sku===item.sku)bag.setHand(null);
            save();
            sim._say('Now using '+(sim.activePhone?item.name:'your original phone')+'.',3);
          }
        });
        inspect(ctx,item,actions,list,()=>sim.purchases[item.sku]>0,item.author?'By '+item.author:label+' · '+count+' owned');
      }});
    }
    const gifts=collectedGifts(sim);
    if(gifts.length)rows.push({name:'Keepsakes',note:String(gifts.length),run:()=>keepsakes(ctx,list)});
    const message=paymentNote(bag,sim.room?.place) || (rows.length?'':'Your bag is empty.');
    interaction.openList('Inventory',rows,row=>{
      if(row.run){row.run();return;}
      const {item}=row,available=()=>row.unpaid?bag.basket?.units.some(slot=>slot.id===item.id):Boolean(bag.inventory[item.id]);
      const actions=row.unpaid?[]:[{name:'Hold in hand',disabled:Boolean(bag.eating),run:()=>{bag.setHand(item.id);save();}}];
      if(item.effect==='empty')actions.push({name:'Discard',run:()=>{bag.discard(item.id);save();}});
      else if(item.effect!=='pantry'){
        const eat=finish=>()=>{
          if(row.unpaid?bag.eatFromBasket(item.id,sim.doorway,finish,sale):bag.consume(item.id,sim.doorway,finish))save();
        };
        actions.push({name:stepName(item),disabled:Boolean(bag.eating),run:eat(false)});
        if(item.remaining!==1)actions.push({name:finishName(item),disabled:Boolean(bag.eating),run:eat(true)});
      }
      inspect(ctx,item,actions,list,available,item.preparation||item.size||'');
    },{message});
  };list();
}

export function openFoodCounter(ctx){
  const {sim,interaction,sale,save}=ctx,room=sim.room,view=sim.doorway,bag=sim.shopping;
  // Seated at a table, the key is for the server.
  if((bag.order || !bag.ownDish(view)) && openTableService(ctx))return true;
  if(view?.plan?.place.id!==room?.place.id || !view?.clerk || (!room?.grocerySlots && !['eat','bar'].includes(room?.kind)))return false;
  const place=room.place,available=()=>sim.room?.place===place && !view.closed && !view.handoff && !sim.player.armed;
  if(!available()){sim._say('The counter is closed.');return true;}
  if(bag.eating){
    interaction.openList(bag.eating.item.name,[{name:bag.eating.drink?'Stop drinking':'Stop eating',run:()=>bag.clearEating()}],row=>row.run(),{available:()=>available() && Boolean(bag.eating)});
    return true;
  }
  const o=bag.order;
  if(o){
    const ready=o.ready && withinOrderReach(sim,o);
    const rows=[];
    if(ready){
      const drink=o.food && beverage(o.food);
      if(o.table && o.food)rows.push({name:'Pay and '+(drink?'take a sip':'take a bite'),note:money(o.price),run:()=>{
        if(bag.accept(o)){bag.consume(o.food.id,view,false);save(place.name);}
      }});
      const here=drink?'Pay and drink here':'Pay and eat here';
      const collect=o.table?'Pay and take away':o.pack && !o.packed?here:'Pay and collect';
      rows.push({name:collect,note:money(o.price),run:()=>{if(bag.accept(o,Boolean(o.table)))save(place.name);}});
      if(!o.basket)rows.push({name:'Collect and pay later',note:money(o.price)+' due',run:()=>{if(bag.accept(o,Boolean(o.table),true))save(place.name);}});
      if(o.pack && !o.table && !o.packed)rows.push({name:drink?'Make it to go':'Pack my order to go',run:o.pack});
    }
    rows.push({name:'Keep waiting',run:()=>{}},{name:'Cancel order',run:()=>bag.cancelOrder()});
    interaction.openList(o.label,rows,r=>r.run(),{cash:sim.cash,message:o.phase,available});return true;
  }
  const near=bag.shelf(room),atCounter=counterInReach(sim),table=diningTable(sim,view);
  function shelves(){
    const rows=[],browse={room,slot:near[0]};
    const slotFor=id=>near.find(s=>s.id===id && !bag.missing(place.id,s.index))||near.find(s=>s.id===id);
    for(const id of new Set(near.map(s=>s.id))){
      const item=groceries[id],stock=near.filter(s=>s.id===id && !bag.missing(place.id,s.index));
      const canReturn=bag.basket?.units.some(unit=>unit.id===id && near.some(slot=>slot.index===unit.index));
      rows.push({name:item.name,product:item,note:money(groceryPrice(place,item))+' · '+(stock.length?'On shelf':'Sold out'),run:()=>{
        const next=()=>bag.shelf(room).find(s=>s.id===id && !bag.missing(place.id,s.index));
        const actions=[{name:'Add to basket',disabled:!stock.length,run:()=>{if(bag.take(room,next()))sim._say(item.name+' • Basket '+money(bag.total(place)));}}];
        if(item.effect!=='pantry')actions.push({name:stepName(item)+' before checkout',disabled:!stock.length && !canReturn,run:()=>{
          if(canReturn || bag.take(room,next())){if(bag.eatFromBasket(id,view,false,sale))save();}
        }});
        if(canReturn)actions.push({name:'Return one to shelf',run:()=>{bag.putBack(room,id);}});
        inspect(ctx,item,actions,shelves,()=>available() && bag.shelf(room).some(s=>s.id===id),item.size+' · '+money(groceryPrice(place,item)),{room,slot:slotFor(id)});
      }});
    }
    if(atCounter)rows.push({name:'Go to checkout',run:counter});
    interaction.openList('Shop the shelf',rows,r=>r.run(),{browse,onFocus:row=>{browse.slot=slotFor(row.product?.id);},message:bag.basket?'Unpaid basket · '+money(bag.total(place)):'',available:()=>available() && bag.shelf(room).length>0});
  }
  function counter(){
    const menu=menuFor(place),rows=[];
    const dish=table && bag.ownDish(view);
    if(dish)rows.push({name:'Pick up empty dish',note:'Return it at the counter',run:()=>{
      if(bag.takeDish(view,dish))save();
    }});
    if(atCounter)for(const id of Object.keys(bag.inventory))if(bag.canReturn(id)){
      const item=pantryItem(id),source=pantryItem(item.source);
      rows.push({name:beverage(source)?'Return empty glass':'Return empty dish',note:source.name,run:()=>{
        if(bag.returnDish(id))save();
      }});
    }
    if(bag.basket?.units.length)rows.push({name:'Check out basket',note:bag.basket.units.length+' items · '+money(bag.total(place)),run:()=>{
      if(startCounterOrder(sim,view,{basket:true,sale}))sim._say('The clerk is scanning your basket.');
    }});
    else if(bag.charges(place))rows.push({name:'Pay outstanding bill',note:money(bag.charges(place)),run:()=>{if(bag.payCharges(place))save(place.name);}});
    for(const item of menu)rows.push({item,name:item.name,product:groceries[item.product],note:(item.preparation?item.preparation+' · ':'')+money(item.price),run:()=>{
      if(item.product || preparedFood(place,item)){
        if(startCounterOrder(sim,view,{item,sale}))sim._say(table?'Your server has your order.':'Order placed. Collect here or take a seat.',5);
      }else if(sim.buy(item,{sale}))save(place.name);
    }});
    if(near.length)rows.push({name:'Browse nearby shelf',run:shelves});
    const shift=atCounter && ctx.work?.counterShift(room);
    if(shift){
      if(place.kind==='pizza')rows.unshift(shift);
      else rows.push(shift);
    }
    const canTakeDrawer=()=>place.kind==='pizza' && ctx.work && !ctx.work.pizzaShift?.active && registerAction(sim)==='drawer';
    if(atCounter && canTakeDrawer())rows.push({name:'Take cash from the register',run:()=>{
      if(available() && canTakeDrawer())beginRegisterTake(sim,ctx.work);
    }});
    interaction.openList(table?'Order at your table':place.name,rows,r=>r.run(),{...foodPreviewOptions(ctx.$),cash:sim.cash,message:paymentNote(bag,place),available:()=>available() && (counterInReach(sim)||Boolean(diningTable(sim,view)))});
  }
  if(atCounter||table)counter();else if(near.length)shelves();
  else sim._say(room.grocerySlots?'Walk up to a stocked shelf or checkout.':'Order at the counter or take a seat at a table.');
  return true;
}
