import {marketIdentity} from './market-plan.js';
// One catalog drives shelf labels, the checkout, the handheld model and the bag.
const rows = [
  ['water','Ridgeline spring water','500 mL',2,'bottle','#9fcfdc','pep'],
  ['cola','Borough cola','355 mL',1.75,'can','#923a32','pep'],
  ['seltzer','Lime seltzer','355 mL',1.5,'can','#497944','pep'],
  ['chips','Sea salt kettle chips','43 g',2.25,'pouch','#deb148','meal'],
  ['pretzels','Twist salted pretzels','57 g',2,'pouch','#394b77','meal'],
  ['milk','Hudson whole milk','473 mL',2.75,'carton','#42749d','pep'],
  ['juice','Orange juice','473 mL',3.25,'carton','#ec9232','pep'],
  ['oats','Morning Oats cereal','340 g',4.75,'box','#dfc59a','meal'],
  ['pasta','Rigatoni','454 g',2.5,'box','#bd4634','pantry'],
  ['apple','Gala apple','1 apple',.85,'apple','#be4431','meal'],
  ['orange','Navel orange','1 orange',1,'orange','#e88a22','meal'],
  ['flakes','Street Beat corn flakes','360 g',4.5,'box','#ae3124','pantry'],
  ['oil','Paloma olive oil','500 mL',11,'oil','#344228','pantry'],
  ['porridge','Hudson Mills oatmeal','425 g',4.25,'box','#67371e','pantry'],
  ['coffee','Catskill ground coffee','300 g',8.5,'box','#204e41','pantry'],
  ['tomatoes','Red Hook tomatoes','400 g',2.25,'tin','#982712','pantry'],
  ['salmon','North Star salmon','170 g',4.95,'tin','#143a53','pantry'],
  ['peaches','Luna peaches','425 g',3.25,'tin','#438342','pantry'],
  ['beans','Field Club black beans','425 g',1.65,'tin','#de7233','pantry'],
  ['kibble','Gobble cat food','450 g',5.25,'box','#1b538d','pantry'],
  ['faro','Faro dog food','450 g',5,'box','#dfa646','pantry'],
  ['mist','Mist laundry powder','570 g',6.5,'box','#4d98b6','pantry'],
  ['glo','Glo kitchen cleaner','475 g',4.25,'box','#224835','pantry'],
];
export const groceries=Object.fromEntries(rows.map(([key,name,size,price,shape,color,effect],tile)=>{
  const id='grocery-'+key;return [id,{id,name,size,price,shape,color,effect,tile,...(tile>=11?{marketTile:tile-11}:{})}];
}));
export const groceryStore=place=>['grocery','supermarket','bodega','produce'].includes(place?.kind);
export const groceryPrice=(place,item)=>place.kind==='supermarket' && item.id==='grocery-water'?1.5:item.price;
// Hand-held meshes have the same origin at the base as a shelf facing.
// A package rides on an open palm, a curved grip surrounds the contents.
export const groceryGrip=({shape})=>shape==='box'||shape==='pouch'?0:.055;

export const coolerPanels=length=>Math.max(2,2*Math.round(length/1.695));

// Existing sales use integer positions in the saved stock list. Keep
// the order and counts of the first storeys, even on the new two-sided
// islands. Add upper bays only after the old fruit crate has been laid out.
export function furnishGrocer(r,prop){
  marketIdentity(r);
  const deli=r.place.kind==='bodega',desk=-r.half+.78,f=r.finish;
  const front=(deli?1.932:2.08)+(r.depth>6.64?.105*(f.aisle%3):0);
  r.add(desk,front,1.25,.70,1,f.wood).marketDesk=true;
  r.staff(desk,front-.70,0,1);
  prop('register',desk,front,.40,.33,.34,'#434c4b',{y:1,solid:false,face:[0,-1]});
  if(deli)prop('grill',-r.half+.31,r.depth-.731,.54,1.19,2.18,'#8e9694',{face:[1,0]});
  const stock=r.grocerySlots=[],produce=[];
  r.extraGroceries=[];
  r.groceryTickets=[];
  function unit(a,b,da,db,length,type){
    const cold=type==='cold',island=type==='island';
    const harvest=island&&f.farm;
    const d=island?.584:cold?.53:.39;
    const shape=cold?'cooler':'marketShelf',height=harvest?1.237:island?1.388:cold?2.236:2.128;
    const rows=harvest?[.167,.428,.69,.954]:island?[.203,.506,.813,1.10]:cold?[.201,.529,.841,1.16,1.496,1.798]:
      [.202,.507,.801,1.095,1.401,1.704];
    prop(shape,a,b,da?d:length,da?length:d,height,cold?'#c4cec7':f.feature,
      {face:[da,db],market:type,harvest,levels:rows,openRack:true});
    return r.things.at(-1);
  }
  function bay(a,b,da,db,length,type,ids){
    const t=unit(a,b,da,db,length,type),levels=t.more.levels;
    const cold=type==='cold',rear=type==='back';
    for(let tier=0;tier<3;tier++){
      const id=ids[tier];
      const across=cold?.086:groceries['grocery-'+id].shape==='pouch'?.174:.158;
      const copies=Math.max(3,Math.min(34,Math.floor((length-.13)/across)));
      // Rotate vertical groups by section. Adjacent doors have different
      // stock, and the level of every ticket follows its actual merchandise.
      const groups=Math.max(1,Math.min(4,Math.floor(length/.994)));
      for(let group=0;group<groups;group++){
        const first=Math.round(copies*group/groups),last=Math.round(copies*(group+1)/groups);
        const span=(length-.114)/groups,center=(group+.5-groups*.5)*span;
        const level=(tier+group+(f.aisle%3))%3;
        for(let i=first;i<last;i++){
          const u=center+((i+.5-first)/(last-first)-.5)*span;
          for(let row=0;row<2;row++){
            const h=cold?(level+row)%3+row*3:rear?[0,1,3][level]:level;
            const offset=cold?.023:row*.086;
            facing(stock,t,id,u,levels[h],offset);
            if(cold && (i+tier*3+row)%5)facing(r.extraGroceries,t,id,u,levels[h],.139);
          }
        }
        if(cold){
          ticket(r,t,id,center,levels[level]);
          ticket(r,t,id,center,levels[(level+1)%3+3]);
        }else ticket(r,t,id,center,levels[rear?[0,1,3][level]:level]);
      }
    }
    if(rear){
      const up=levels[2],lanes=Math.max(3,Math.floor((length-.22)/.13));
      for(let lane=0;lane<lanes;lane++)for(let row=0;row<2;row++){
        const u=((lane+.5+row*.20)/lanes-.5)*(length-.20);
        facing(produce,t,lane<lanes/2?'apple':'orange',u,up,.023+row*.105);
      }
      for(const [id,u] of [['apple',-length*.25],['orange',length*.25]])ticket(r,t,id,u,up);
      addGroup(r,t,4,['flakes','oil','porridge','coffee','tomatoes','salmon']);
      addGroup(r,t,5,['peaches','beans','kibble','faro','mist','glo']);
    }else if(type==='side'){
      addGroup(r,t,3,['coffee','porridge','flakes']);
      addGroup(r,t,4,['tomatoes','beans','peaches']);
      addGroup(r,t,5,['oil','salmon']);
    }
  }
  const start=1.53,span=r.depth-.67-start,pitch=span/2;
  bay(r.half-.29,start+pitch*.5,-1,0,pitch-.07,'cold',['water','cola','seltzer']);
  bay(r.half-.29,start+pitch*1.5,-1,0,pitch-.07,'cold',['milk','juice','water']);
  bay(0,r.depth-.23,0,-1,Math.min(r.width-1.72,4.4),'back',['chips','pretzels','oats']);
  if(r.depth>6.5)bay(-r.half+.22,(3+r.depth-1.48)/2,1,0,r.depth-4.50,'side',['pasta','oats','pretzels']);
  else bay(r.half-.22,.82,-1,0,.96,'side',['pasta','pretzels','chips']);

  if(r.width>=6.7 && r.depth>=7.5){
    const length=Math.min(r.depth-5.3,3.9);
    const split=f.aisle>=2;
    const islands=[];
    if(split){
      const transverse=f.aisle===3;
      const width=length/2;
      for(const s of [-1,1]){
        const a=transverse?.23:.29+.477*s;
        const b=3.354+length/2+(s>0?.769:-.558)+s*width*.5;
        islands.push(unit(a,b,transverse?0:1,transverse?-1:0,width,'island'));
      }
    }else islands.push(unit(f.aisle===1?.564:-.057,3.38+length/2,1,0,length,'island'));
    for(const [tier,id] of ['chips','oats','pasta'].entries()){
      const copies=Math.floor((length-.13)/(tier?.158:.174));
      for(let j=0;j<copies;j++){
        const part=split && j>=Math.ceil(copies/2)?1:0;
        const count=split?(part?Math.floor(copies/2):Math.ceil(copies/2)):copies;
        const i=part?j-Math.ceil(copies/2):j,t=islands[part];
        const u=((i+.5)/count-.5)*(length/islands.length-.092);
        for(const side of [1,-1])facing(stock,t,id,u*side,t.more.levels[tier],.006,side);
      }
      for(const t of islands)for(const side of [1,-1])ticket(r,t,id,0,t.more.levels[tier],side);
    }
    for(const t of islands)for(const side of [1,-1]){
      if(t.more.harvest)fruitStand(r,t,side);
      else addGroup(r,t,3,side===1?['coffee','porridge','flakes']:['kibble','faro','mist','glo'],side);
    }
  }
  for(const slot of produce){slot.index=stock.length;stock.push(slot);}
}

function fruitStand(r,t,side){
  const length=(t.face[0]?t.d:t.w)-.084;
  const count=t.more.crates=Math.max(2,Math.ceil(length/.643));
  const width=length/count,n=Math.max(2,Math.floor((width-.049)/.084));
  const up=t.more.levels.at(-1);
  for(let i=0;i<count;i++){
    const id=(i+(side<0?1:0)+r.seed)%2?'apple':'orange';
    const center=(i+.5-count*.5)*width;
    for(let row=0;row<3;row++)for(let k=0;k<n;k++){
      const u=center+(k+.5-n*.5)*(width-.054)/n;
      facing(r.extraGroceries,t,id,u,up+.056*row,row*.082,side);
      r.extraGroceries.at(-1).fixture=t;
    }
    ticket(r,t,id,center,up,side);
  }
}

function shelfPoint(t,u,offset,side){
  const da=t.face[0]*side,db=t.face[1]*side,v=(da?t.w:t.d)*.5-offset;
  return {a:t.a+u*db+v*da,b:t.b-u*da+v*db,da,db};
}

function facing(slots,t,id,u,y,back=0,side=1){
  const slot={index:slots.length,id:'grocery-'+id,...shelfPoint(t,u,.065+back,side),y};
  const length=t.face[0]?t.d:t.w;
  const span=t.shape==='cooler'?(length-.096)/coolerPanels(length):length-.096;
  const lane=(u+length*.5-.048)%span;
  // Keep the shopper's knuckles clear of the end posts and let them
  // take the front row first. The last copy remains available at the till.
  if(back>.04 || Math.min(lane,span-lane)<.121)slot.recessed=true;
  slots.push(slot);
}
function ticket(r,t,id,u,y,side=1){
  r.groceryTickets.push({id:'grocery-'+id,...shelfPoint(t,u,-.009,side),y:y-.042});
}
function addGroup(r,t,row,items,side=1){
  const length=(t.face[0]?t.d:t.w)-.115;
  const count=Math.min(Math.max(items.length,Math.round(length/.827)),Math.floor(length/.303));
  for(let k=0;k<count;k++){
    const id=items[k%items.length],u=length*((k+.5)/count-.5);
    const span=length/count,y=t.more.levels[row];
    const pitch=groceries['grocery-'+id].shape==='box'?.157:.093;
    const n=Math.max(1,Math.min(10,Math.floor(span/pitch)));
    for(let j=0;j<n;j++)facing(r.extraGroceries,t,id,u+((j+.5)/n-.5)*span,y,0,side);
    ticket(r,t,id,u,y,side);
  }
}

export function finishGrocer(r,prop){
  if(r.finish.farm && r.place.kind!=='bodega'&&r.depth>6.5 && r.width>=4.8){
    prop('produceCrate',r.half-.59,.75,.86,.69,.76,'#98764e');
    stockProduceCrate(r,r.things.at(-1));
  }
  for(const s of r.extraGroceries){
    s.index=r.grocerySlots.length;
    r.grocerySlots.push(s);
  }
}

export function stockProduceCrate(r,crate){
  const {a,b,w,d,h}=crate,da=-Math.sign(a)||1;
  crate.more.looseStock=true;
  for(let row=0;row<3;row++)for(let i=0;i<6;i++){
    const id=row===0 || row===1 && i<3?'grocery-apple':'grocery-orange';
    r.grocerySlots.push({index:r.grocerySlots.length,id,a:a+(i-2.5)*w*.143,b:b+(row-1)*d*.24,
      y:h-.139+.014*((i+row)%2),da,db:0,fixture:crate});
  }
  for(const [id,offset] of [['grocery-apple',-.18],['grocery-orange',.18]])
    r.groceryTickets.push({id,a:a+da*(w/2+.006),b:b+offset,y:h-.18,da,db:0});
}
