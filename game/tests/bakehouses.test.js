import test from 'node:test';
import assert from 'node:assert/strict';
import {pastryRoute} from '../dist/bakery-service.js';
import {shopAisle} from '../dist/room-walk.js';
import {seatedCheck} from '../dist/seated-phone.js';
import {populateShop} from '../dist/shop-life.js';
import {roomLocal,roomPoint} from '../dist/room.js';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {legacyDish,menuFor} from '../dist/menu.js';
import {drinkStyle,servingFor} from '../dist/food-catalog.js';
import {roomModel} from '../dist/room-model.js';
import {dressCounter,counterDisplay,bakeryTableSupplies} from '../dist/pastry-top.js';
import {pastry,pastryTrays} from '../dist/pastry-case.js';
import {stationOf,plateUp,clearPlate} from '../dist/kitchen-line.js';
import {shutIn} from '../dist/service-way.js';
import {counterPath} from '../dist/shop-life.js';

const examples=[
  ['bakery','Baked by Melissa','cupcakes'],['bakery','Tai Pan Bakery','buns'],
  ['bakery','Don Paco López Panadería','dulce'],
  ['bakery','Maison Pâtisserie','viennoiserie'],['bakery','Pasticceria','pasticceria'],['bakery','Bread Co','bread'],
  ['bakery','Cookies','cookies'],['donuts','Donut Pub','counter'],['donuts','Glaze','glaze'],['donuts','Dunkin','commuter'],
  ['bagels','Kettle Bagels','kettle'],['bagels','Black Seed','hearth'],['bagels','Lox & Bagels','appetizing'],
  ['icecream','Gelato','gelato'],['icecream','Swirl','swirl'],['icecream','Soda Fountain','fountain'],
];
function shop(kind,name,width,depth,hand=1){
  const x=13,z=-11;
  return planRoom({x,z,tx:hand,tz:0,nx:0,nz:1,width,skew:.42*hand,
    returns:[{side:1,length:2.64}],place:{kind,name,x,z}},(_,b)=>b>=z-depth);
}

test('bakeries, bagel shops, doughnut counters and parlours keep accessible cases, equipment and pickup space',()=>{
  const sizes=[[4,4],[4.32,7],[5.66,6],[6.8,9.5],[7.5,10],[9,13]];
  const axes=new Set();
  for(const [kind,name,style] of examples)for(const [w,d] of sizes)for(const hand of [-1,1]){
    const r=shop(kind,name,w,d,hand),view={plan:r},id=[name,w,d,hand].join(' ');
    assert.equal(r.finish.bakery,style,id);
    assert.ok(r.register&&counterPath(r)&&!shutIn(r).length,id);
    const route=pastryRoute(view),aisle=shopAisle(view);
    assert.equal(route.staff,r.staff[r.register.clerk],id);
    const register=route.path.at(-1);
    const [da,db]=r.finish.bar.face;
    const side=q=>(q.a-r.finish.bar.a)*da+(q.b-r.finish.bar.b)*db;
    const gap=(p,q)=>Math.hypot(p.a-q.a+r.skew*(p.b-q.b),p.b-q.b);
    assert.ok(side(register)<-.65 && gap(register,r.register)<1.1,id);
    for(const [i,spot] of r.kitchen.pickup.entries()){
      const {customer,worker}=route.pickup[i];
      assert.ok(aisle.route(register,customer) && aisle.route(route.staff,worker),id);
      assert.ok(side(customer)<-.65 && side(worker)>.65,id);
      assert.ok(gap(spot,customer)<.89 && gap(spot,worker)<.89,id);
      assert.ok(aisle.clear(customer,customer,.281) && aisle.clear(worker,worker,.281),id);
    }
    assert.equal(route.queue[0],register);
    assert.ok(route.queue.length<=4,id);
    for(const [i,p] of route.queue.entries()){
      if(!i)continue;
      assert.ok(side(p)<-.72 && aisle.clear(p,route.queue[i-1],.256),id);
      assert.ok(route.queue.slice(0,i).every(q=>gap(p,q)>.85),id);
      assert.ok(route.pickup.every(q=>gap(p,q.customer)>.93),id);
      assert.ok(r.staff.every(s=>gap(p,s)>.79) && r.seats.every(s=>gap(p,s)>1.08),id);
    }
    if(!r.finish.bar.sideBar){
      for(const seat of r.seats)assert.ok(r.finish.bar.b-seat.b>1.57,id+' cross aisle');
    }
    const base=r.things.find(t=>t.counter==='pastry');
    const glass=r.things.find(t=>t.shape==='showcase');
    assert.ok(base&&glass&&r.things.some(t=>t.shape==='breadrack'),id);
    axes.add(Boolean(glass.face[0]));
    if(r.finish.bar.sideBar){
      for(const t of r.things.filter(t=>['chair','booth','table'].includes(t.shape))){
        assert.ok(t.b+t.d/2<=r.depth-1.84,id+' oven access');
      }
    }
    const buys=pastryTrays(r,glass);
    assert.ok(buys.length>1,id);
    for(const {name,price,card} of buys){
      assert.ok(r.board.lines.some(([text,n])=>text===name&&n===price),id);
      assert.ok(Math.abs(card[0]-glass.a)<=glass.w*.5&&Math.abs(card[1]-glass.b)<=glass.d*.5,id);
    }
    assert.equal(stationOf(view,'case').thing,base,id);
    if(kind==='icecream')assert.equal(stationOf(view,'scoop').thing.shape,'gelatoWell');
    const stock=r.things.filter(t=>t.y===base.h&&['coffeeBrewer','toaster','shakeMixer','sodaFountain','espresso','gelatoWell','register'].includes(t.shape));
    for(const t of stock){
      assert.ok(Math.abs(t.a-base.a)+t.w/2<=base.w/2+.001&&Math.abs(t.b-base.b)+t.d/2<=base.d/2+.001,id+' '+t.shape);
      for(const o of stock)if(t!==o)assert.ok(Math.abs(t.a-o.a)>=(t.w+o.w)/2 || Math.abs(t.b-o.b)>=(t.d+o.d)/2,id);
    }
    const ready=r.kitchen.pickup.map(()=>plateUp({view},{name:buys[0].name}));
    assert.equal(plateUp({view},{name:buys[0].name}),null);
    for(const plate of ready){
      assert.ok(plate&&Math.hypot(plate.a-r.register.a,plate.b-r.register.b)>.39,id);
      for(const t of stock)assert.ok(Math.abs(plate.a-t.a)>=t.w/2+.14||Math.abs(plate.b-t.b)>=t.d/2+.14,id);
      clearPlate({view},plate);
    }
  }
  assert.equal(axes.size,2);
});

test('specialty pastries in the glass are orderable at the displayed price in a shallow shop',()=>{
  for(const [house,names] of [
    ['Baked by Melissa',['Red velvet mini','Cocoa mini','Berry mini','Lemon mini']],
    ['Chinatown Tai Pan Bakery',['Egg tart','Pineapple bun','Roast pork bun']],
    ['Don Paco López Panadería',['Concha','Chocolate concha']],
    ['Chip City',['Chocolate chip cookie','Black and white cookie']],
  ]){
    const r=shop('bakery',house,7,4);
    const menu=menuFor(r.place);
    assert.equal(r.depth,3.6);
    const trays=pastryTrays(r,r.things.find(t=>t.shape==='showcase'));
    for(const name of names){
      const item=menu.find(t=>t.name===name),tray=trays.find(t=>t.name===name);
      assert.ok(item&&tray,house+' '+name);
      assert.equal(tray.price,item.price);
      assert.ok(servingFor(item,true)?.startsWith('plate-'));
    }
    assert.equal(new Set(names.map(name=>servingFor(name,true))).size,names.length);
    assert.deepEqual(menu,menuFor({...r.place,name:'Alias',registeredName:house}));
  }
  assert.equal(legacyDish('bakery','0').name,'Roll with butter');
  assert.equal(legacyDish('bakery','7').name,'Cupcake');
});

test('parlour drinks match the fitted machines, from narrow corners to a long side counter',()=>{
  const names=['Italian Gelato','Soda Fountain','Swirl'];
  const expected=[['Espresso','Cappuccino'],['Shake','Egg cream'],['Shake']];
  for(const [i,name] of names.entries())for(const width of [4,4.32,5.7,7.4,9])for(const depth of [4,7,8,13]){
    const room=shop('icecream',name,width,depth);
    const cups=menuFor({...room.place,id:name}).filter(row=>drinkStyle(row.name));
    assert.deepEqual(cups.map(row=>row.name),expected[i]);
    for(const cup of cups){
      const [job,shape]=cup.name==='Shake'?['blender','shakeMixer']:
        cup.name==='Egg cream'?['fountain','sodaFountain']:['espresso','espresso'];
      assert.equal(stationOf({plan:room},job)?.thing.shape,shape);
      assert.ok(room.board.lines.some(([item])=>item===cup.name));
    }
    const well=room.things.find(t=>t.shape==='gelatoWell');
    assert.ok(well.more.pans.every(p=>p.span>.11));
  }
  assert.equal(legacyDish('icecream','7').name,'Shake');
  assert.ok(expected.flat().every(name=>menuFor({kind:'icecream'}).some(item=>item.name===name)));
});

test('both directions of the serving case and every type of shelf build finite indexed geometry',()=>{
  for(const [kind,name] of examples){
    const r=shop(kind,name,8,12),group=buildRoom(r);
    let vertices=0;
    try{
      group.traverse(child=>{
        const g=child.geometry;
        if(!g?.attributes.surfaceTile)return;
        if(g.index)vertices+=g.attributes.position.count;
        assert.ok(g.attributes.position.array.every(Number.isFinite),name);
        if(g.index)assert.ok(g.index.array.every(i=>i<g.attributes.position.count),name);
        else assert.equal(g.attributes.position.count%3,0,name);
      });
      assert.ok(vertices>800,name);
    }finally{group.userData.dispose();}
  }
});

test('bakeries and ice cream parlours leave a cup within reach and both hands free for a phone',()=>{
  const orders=new Set(),checked=new Set(),pairs=new Set();
  for(const [kind,name,style] of examples)for(let i=0;i<24;i++){
    const x=i*7.77,z=-67.38*Math.sin(i),tx=i%2?1:-1,skew=.505*Math.sin(1.71*i);
    const place={kind,name,x,z,id:'test/'+kind+i};
    const width=[5,6.8,7.4,9][i%4];
    const plan=planRoom({place,x,z,tx,tz:0,nx:0,nz:1,width,skew});
    const view={plan,actors:[],floor:3.7,occupied:new Set()};
    populateShop(view);
    const served=new Map();
    for(const a of view.actors){
      if(!a.sitting)continue;
      const t=a.diningTable,cup=a.tableGlass;
      if(!t){assert.equal(a.carry,null);continue;}
      assert.ok(t.cafeSet && cup);
      assert.ok(a.carry==='mug'||a.carry.startsWith('drink-'));
      assert.ok(view.menu.some(item=>servingFor(item,true)===a.carry));
      orders.add(a.carry);
      const reach=Math.hypot(a.x-cup.x,a.z-cup.z);
      assert.ok(reach>.37 && reach<.68);
      assert.equal(cup.y,view.floor+t.h);
      const {a:u,b:v}=roomLocal(plan,cup.x,cup.z);
      assert.ok(t.w*.5-Math.abs(u-t.a)>.085 && t.d*.5-Math.abs(v-t.b)>.085);
      for(const [du,dv,r] of [[.172,.084,.083],[.045,.041,.031],[.045,.127,.031]]){
        const [x,z]=roomPoint(plan,t.a+du,t.b+dv);
        assert.ok(Math.hypot(x-cup.x,z-cup.z)>r+.081);
      }
      if(served.has(t)){
        const other=served.get(t);
        assert.ok(Math.hypot(cup.x-other.x,cup.z-other.z)>.18);
        pairs.add(style);
      }
      served.set(t,cup);
      if(seatedCheck(a,a.look,2*cup.interval-cup.offset+cup.duration+1.52))checked.add(style);
    }
  }
  for(const id of ['mug','drink-cappuccino','drink-espresso','drink-shake','drink-egg-cream'])assert.ok(orders.has(id),id);
  for(const [,,style] of examples)assert.ok(pairs.has(style)&&checked.has(style),style);
});

test('pastry displays sit on the marble clear of the cook and both pickups on skewed lots',()=>{
  const built=new Set();
  for(const [kind,name] of examples)for(const width of [4,6,9])for(const hand of [1,-1]){
    const room=shop(kind,name,width,12,hand);
    const t=room.things.find(t=>t.counter==='pastry');
    const {face:[da,db]}=t;
    const along=q=>db*(q.a-t.a)-da*(q.b-t.b);
    const board=stationOf({plan:room},'board');
    const placements=counterDisplay(room);
    assert.ok(!room.shopScenes.some(t=>t.id==='service-pass'),name);
    let previous=Infinity;
    for(const {kind,u,v,width,depth} of placements){
      built.add(kind);
      assert.ok(u+width/2<previous && u-width/2>along(board)+.32,name);
      assert.ok(Math.abs(v)+depth/2<.4,name);
      previous=u-width/2;
    }
    const model=roomModel(room,0),glass=roomModel(room,0);
    dressCounter(model,glass,room,t,(at,label)=>pastry(model,at,label));
    const cover=glass.buildGeometry(),goods=model.buildGeometry();
    assert.equal(Boolean(cover),placements.some(p=>p.kind==='stand'));
    assert.equal(Boolean(goods),placements.length!==0);
    for(const geo of [cover,goods]){
      if(!geo)continue;
      const p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const {a,b}=roomLocal(room,p.getX(i),p.getZ(i));
        assert.ok(Math.abs(a-t.a)<t.w/2 && Math.abs(b-t.b)<t.d/2,name);
        assert.ok(p.getY(i)>t.h-.0001 && p.getY(i)<t.h+.39,name);
        for(const q of room.kitchen.pickup)assert.ok(Math.hypot(a-q.a,b-q.b)>.28,name);
      }
      geo.dispose();
    }
  }
  assert.deepEqual(built,new Set(['cones','stand','supplies','toppings','bagels']));
});

test('folded napkins, dispenser trim and sugar pourers stay inside the reserved footprints',()=>{
  for(const [kind,name] of examples)for(const hand of [-1,1]){
    const room=shop(kind,name,9,12,hand);
    const t=room.things.find(t=>t.cafeSet),model=roomModel(room,0);
    assert.ok(t,name);
    model.rigid(t.b+.084,()=>bakeryTableSupplies(model,t,room.finish));
    const geometry=model.buildGeometry(),p=geometry.attributes.position;
    const reserved=[[.172,.084,.082],[.045,.041,.031],[.045,.127,.031]].map(
      ([u,v,r])=>[...roomPoint(room,t.a+u,t.b+v),r]);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i)-t.h;
      assert.ok(y>-.0001 && y<.215,name);
      const shadow=y<.002?.021:0;
      assert.ok(reserved.some(([a,b,r])=>Math.hypot(x-a,z-b)<=r+shadow),name+' '+i);
    }
    geometry.dispose();
  }
});
