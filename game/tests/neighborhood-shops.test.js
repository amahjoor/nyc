import {ovalPose} from '../dist/display-motion.js';
import {roomLocal} from '../dist/room.js';
import {prepareFurnishings,unpackFurnishings} from '../dist/shop-prep.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {shopDetails} from '../dist/shop-detail.js';
import {shopAisle} from '../dist/room-walk.js';
import {counterPath} from '../dist/shop-life.js';
import {blocksShopEntry,CEILING} from '../dist/room.js';

// Input depth is the measured lot. planRoom leaves .4 m behind the back wall.
function shop(kind,x,width=7,depth=13,skew=0,side=1,glass=0){
  const place={kind,name:'place '+kind,x,z:0,id:'shop-'+x};
  const returns=glass?[{side:glass,length:3.206}]:[];
  return planRoom({place,x:0,z:0,tx:side,tz:0,nx:0,nz:1,skew,width,returns},(_,z)=>z>=-depth);
}

const trades=['cinema','theatre','smoke','dispensary','furniture','pets','hardware','variety','housewares','toys','bikes','cosmetics','postoffice','copyshop','tattoo'];

for(const kind of trades)test(kind+' shops keep an accessible register and clear staff routes across narrow, angled and corner rooms',()=>{
  const arrangements=new Set();
  for(const [w,d,skew] of [[4,4,0],[4.33,6,-.62],[5.43,9,.41],[6.2,11,-.28],[7,12,0]]){
    for(const x of [1,2,3,5,8,10]){
      const r=shop(kind,x,w,d,skew,x%2?1:-1,[0,-1,1][x%3]),label=[kind,w,d,x].join(' ');
      const solid=r.things.filter(t=>t.solid),aisle=shopAisle({plan:r});
      assert.ok(r.register && !r.register.podium && !r.register.support && counterPath(r),label);
      assert.ok(r.staff.length && r.finish.title,label);
      for(const person of r.staff)assert.ok(aisle.route(person,{a:0,b:.688}),label);
      for(const [i,t] of solid.entries()){
        assert.ok(!blocksShopEntry(r,t),label);
        for(const o of solid.slice(0,i))assert.ok(
          Math.abs(t.a-o.a)>=(t.w+o.w)*.5-.001 || Math.abs(t.b-o.b)>=(t.d+o.d)*.5-.001,
          label+' '+t.shape+' overlaps '+o.shape);
      }
      if(w===7)arrangements.add(JSON.stringify(solid.map(t=>[t.a,t.b,t.w,t.d])));
    }
  }
  assert.ok(arrangements.size>=2);
});

function meshBudget(r,maxTriangles){
  const model=shopDetails(r,0);
  for(const t of r.things)model.draw(t);
  const {wood,glass}=model.parts();
  let count=0;
  for(const g of [wood,glass]){
    if(!g)continue;
    count+=g.index.count/3;g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert.ok(min.x>=-r.width/2-.05 && max.x<=r.width/2+.05 &&
      min.y>=-.01 && max.y<=CEILING+.01 && min.z>=-r.depth-.05 && max.z<.05,JSON.stringify(g.boundingBox));
    g.dispose();
  }
  assert.ok(count>500 && count<=maxTriangles,r.name+' '+count+' triangles');
}

test('the cycle club, repair bench and commuter shop stock complete bikes on stands, plinths and wall mounts',()=>{
  const bikes=new Set(),mounts=new Set();
  for(const x of [0,1,5]){
    const r=shop('bikes',x);
    for(const t of r.things.filter(t=>t.shape==='bike')){
      bikes.add(t.more.kind);mounts.add(t.more.mount);
      assert.ok(Math.min(t.w,t.d)>=.565 && Math.max(t.w,t.d)>1.73 && t.solid);
    }
    meshBudget(r,22500);
  }
  assert.deepEqual(bikes,new Set(['city','road','track']));
  assert.deepEqual(mounts,new Set(['wall','plinth','stand']));
  assert.ok(shop('bikes',1,4,4).things.some(t=>t.shape==='bike'));
});

test('beauty departments put only low counters in front of corner glass and stock both tester faces',()=>{
  const designs=new Set();
  for(const x of [0,4,5]){
    const r=shop('cosmetics',x,7,12,0,1,-1);
    designs.add(r.finish.beauty);
    const left=r.things.filter(t=>t.face?.[0]===1);
    assert.ok(left.some(t=>t.shape==='showcase'));
    for(const t of left.filter(t=>t.h>1.1))assert.ok(t.b-t.d/2>3.206);
    if(r.finish.beauty!=='skin')assert.ok(left.some(t=>t.shape==='stylingStation'));
    assert.ok(r.things.some(t=>t.shape==='testerBar'));
    assert.ok(r.things.some(t=>t.shape==='scentRail'));
    meshBudget(r,34000);
  }
  assert.deepEqual(designs,new Set(['colour','skin','essence']));
});

test('recognisable beauty specialities keep their stock across addresses and fictional signage',()=>{
  for(const [registeredName,range] of [['MAC COSMETICS','colour'],['BATH & BODY WORKS','skin'],['FRAGRANCE HOUSE','essence']]){
    const desks=new Set();
    for(let x=3;x<12;x++){
      const place={kind:'cosmetics',name:'Canal',registeredName,x,z:0,id:'n'+x};
      const r=planRoom({place,width:7,x:0,z:0,tx:1,tz:0,nx:0,nz:1});
      assert.equal(r.finish.beauty,range);
      const desk=r.things.find(t=>t.shape==='serviceDesk');
      desks.add([desk.a,desk.b].join('/'));
    }
    assert.ok(desks.size>1);
  }
});

test('nearby SoHo beauty counters have their own palettes and fixture arrangements',()=>{
  const designs=new Set(),desks=new Set();
  for(const [name,x,z] of [['SEPHORA',275,-52],['MAC COSMETICS',190,135],['GLOSSIER',317,117]]){
    const r=planRoom({width:7,x:0,z:0,tx:1,tz:0,nx:0,nz:1,place:{name,x,z,kind:'cosmetics'}});
    designs.add(r.finish.feature);
    const t=r.things.find(t=>t.shape==='serviceDesk');
    desks.add([t.a,t.b].join('/'));
  }
  assert.equal(designs.size,3);
  assert.ok(desks.size>1);
});

test('postal clerks keep their scale clear of the register, with space for outgoing parcels',()=>{
  for(const x of [1,3,5,8]){
    const r=shop('postoffice',x);
    const scale=r.things.find(t=>t.shape==='parcelScale');
    assert.equal(scale.y,r.register.up);
    assert.ok(Math.hypot(scale.a-r.register.a,scale.b-r.register.b)>.495);
    for(const shape of ['poBoxes','parcelDrop','parcelSort','mailDesk'])assert.ok(r.things.some(t=>t.shape===shape),shape);
    meshBudget(r,16100);
  }
});

test('a print studio and shipping store on the same lot keep different priorities',()=>{
  for(const [name,style] of [['The UPS Store','parcels'],['FedEx Office','express'],['Canal Copy','studio']]){
    const r=planRoom({width:7,x:0,z:0,tx:-1,tz:0,nx:0,nz:1,place:{kind:'copyshop',name,x:0,z:0}});
    assert.equal(r.finish.mail,style);
    for(const shape of ['mailDesk','copier','mailSupplies',style==='parcels'?'labelKiosk':'plotter'])assert.ok(r.things.some(t=>t.shape===shape),name+' '+shape);
    assert.equal(r.things.some(t=>t.shape==='plotter'),style!=='parcels');
    assert.equal(r.register.da!==0,style==='express');
    meshBudget(r,15400);
  }
});

test('shallow branches keep the first machine beside the desk, even at a corner',()=>{
  for(const [w,d] of [[4,4],[7,4],[7,5],[9,5]])for(const [kind,shape] of [['copyshop','copier'],['postoffice','parcelDrop']]){
    for(const x of [1,2,5,8]){
      const r=shop(kind,x,w,d,-.27,-1,-1);
      assert.equal(r.depth,d-.4);
      assert.ok(r.things.some(t=>t.shape===shape));
      assert.ok(counterPath(r));
      if(w===7 && kind==='copyshop')assert.ok(r.things.filter(t=>t.solid).length>=4);
    }
  }
});

test('ink studios fit reclining workstations to both wall windings and keep the consultation seats separate',()=>{
  const looks=new Set();
  for(const x of [0,2,7])for(const winding of [-1,1]){
    const r=shop('tattoo',x,7,12,0,winding,-1);
    looks.add(r.finish.tattoo);
    assert.equal(r.style,'tattoo');
    assert.ok(!r.staff.some(s=>s.role==='barber'));
    assert.ok(r.things.some(t=>t.shape==='inkStation'));
    assert.ok(r.seats.length && r.seats.every(t=>t.fixture.shape==='bench'));
    const prints=r.things.filter(t=>t.shape==='flashFrame');
    assert.ok(prints.length>=7);
    for(const t of prints)assert.ok(t.a>0 || t.b-t.d*.5>3.206);
    meshBudget(r,21200);
  }
  assert.deepEqual(looks,new Set(['flash','line','blackwork']));
  assert.ok(shop('tattoo',2,7,5).things.some(t=>t.shape==='inkStation'));
});

test('a working model train follows its rails on both bends in reflected and skewed lots',()=>{
  for(const tx of [-1,1])for(const skew of [-.52,0,.52]){
    const room=shop('toys',tx===1?0:2,7,13,skew,tx);
    const {result}=prepareFurnishings(structuredClone(room));
    const {turns}=result.stock;
    assert.equal(turns.length,4);
    const detail=unpackFurnishings(room,result),mesh=detail.mesh(),position=mesh.geometry.attributes.position;
    const before=position.array.slice(),origin=turns[0];
    const period=(origin.run*2+Math.PI*2*origin.radius)/origin.speed;
    for(let k=0;k<36;k++){
      detail.spin(period/36);
      assert.equal(position.updateRanges.length,1);
      for(const t of turns){
        const {x,z}=ovalPose(t,t.offset+period*(k+1)/36*t.speed);
        // Centroid of each chassis, independent of which way it faces.
        let a=0,b=0;
        for(let i=t.start;i<t.start+24;i+=3){
          const p=roomLocal(room,position.array[i],position.array[i+2]);
          a+=p.a*.125;b+=p.b*.125;
        }
        const [da,db]=t.face;
        assert.ok(Math.hypot(a-t.a-db*x-da*z,b-t.b+da*x-db*z)<.00002);
      }
      if(k===11)assert.notDeepEqual(before.subarray(origin.start,origin.end),position.array.subarray(origin.start,origin.end));
    }
    assert.deepEqual(position.array.subarray(0,origin.start),before.subarray(0,origin.start));
    assert.deepEqual(position.array.subarray(turns.at(-1).end),before.subarray(turns.at(-1).end));
    for(let i=origin.start;i<turns.at(-1).end;i++)assert.ok(Math.abs(position.array[i]-before[i])<.00001);
    mesh.geometry.dispose();mesh.material.dispose();
  }
});

test('toy tables, kitchen displays and discount gondolas do not share the old striped blocks',()=>{
  for(const [kind,shape] of [['toys','trainSet'],['housewares','tableSetting'],['variety','discountRack']]){
    for(const x of [0,1,4]){
      const r=shop(kind,x);
      assert.ok(r.things.some(t=>t.shape===shape));
      assert.ok(r.things.some(t=>t.shape==='stockBay'));
      assert.ok(r.things.every(t=>t.shape));
      meshBudget(r,39000);
    }
  }
});

test('hardware stores have a sample library, three-dimensional stock and a parts counter',()=>{
  for(const x of [0,1,5]){
    const r=shop('hardware',x);
    for(const shape of ['pegboard','paintChips','paintBay','hardwareRack','partsDrawers'])
      assert.ok(r.things.some(t=>t.shape===shape && t.solid),shape);
    assert.ok(r.shopScenes.some(p=>p.id==='repair-bench'));
    meshBudget(r,39000);
  }
});

test('fish stay inside their glass on both windings and update only their own parts of the furniture buffer',()=>{
  for(const winding of [-1,1])for(const glass of [0,-1,1]){
    const r=shop('pets',0,7,13,.52*winding,winding,glass);
    const aquaria=r.things.filter(t=>t.shape==='tank');
    assert.ok(aquaria.length>1);
    if(glass===-1)assert.ok(aquaria.some(t=>t.h<1));
    assert.ok(r.finish.cat && r.things.some(t=>t.shape==='petStation'));
    const {result}=prepareFurnishings(structuredClone(r));
    const marks=result.stock.turns,detail=unpackFurnishings(r,result);
    const m=detail.mesh(),p=m.geometry.attributes.position;
    const original=p.array.slice(),tanks=marks.map(mark=>aquaria.find(t=>t.a===mark.a && t.b===mark.b));
    const sample=marks[0];
    assert.ok(marks.length>=aquaria.length*2 && m.children.some(k=>k.material.transparent));
    for(let step=0;step<51;step++){
      detail.spin(.77);
      assert.equal(p.updateRanges.length,aquaria.length);
      for(const [n,{start,end,a,b,face:[s]}] of marks.entries()){
        const tank=tanks[n];
        for(let k=start;k<end;k+=3){
          const q=roomLocal(r,p.array[k],p.array[k+2]);
          const up=p.array[k+1];
          assert.ok(Math.abs((q.a-a)*s)<tank.w/2-.036 && Math.abs(q.b-b)<tank.d/2-.045);
          assert.ok(up>(tank.h>1?.871:.331) && up<tank.h-.116);
        }
      }
    }
    assert.notDeepEqual(original.subarray(sample.start,sample.end),p.array.subarray(sample.start,sample.end));
    let from=0;
    for(const {start,end} of marks){
      assert.deepEqual(original.subarray(from,start),p.array.subarray(from,start));
      from=end;
    }
    assert.deepEqual(original.subarray(from),p.array.subarray(from));
    m.traverse(child=>{child.geometry.dispose();child.material.dispose();});
  }
});

test('pet shops fit solid bags, leads and carriers around the cat in front of the aquariums',()=>{
  for(const x of [0,1,4,5]){
    const r=shop('pets',x);
    for(const shape of ['petRack','petStock','petStation','tank'])
      assert.ok(r.things.some(t=>t.shape===shape && t.solid));
    meshBudget(r,39500);
  }
});

test('showrooms fit the floor sample, furniture groupings and lamps to the usable frontage',()=>{
  const styles=new Set();
  let beds=0;
  for(const x of [0,1,2,4,8,11])for(const glass of [0,1,-1]){
    const r=shop('furniture',x,7,13,0,x%2?1:-1,glass);
    styles.add(r.finish.showroom);
    assert.ok(r.finish.prints.length && r.finish.rugs.length && r.seats.length);
    assert.ok(r.things.some(t=>t.shape==='finishLibrary'));
    const aisle=shopAisle({plan:r});
    for(const s of r.seats){
      assert.equal(s.seatKind,'lounge');
      const front={a:s.a+s.da*(s.seatDepth*.5+.283),b:s.b};
      assert.ok(aisle.route({a:0,b:.616},front));
    }
    for(const p of r.finish.prints)if(p.side===glass)assert.ok(p.b-p.h/2>3.206);
    for(const t of r.things.filter(t=>t.shape==='displayBed')){
      assert.ok(t.w>=2.24 && t.d>=1.65 && t.solid);
      if(t.face[0]===-glass)assert.ok(t.b-.5*t.d>3.206);
      beds++;
    }
    meshBudget(r,33700);
  }
  assert.deepEqual(styles,new Set(['atelier','loft','linen']));
  assert.ok(beds>0);
});

test('cabinet shops distinguish timber shelving, low glazed cases and domed sample stands',()=>{
  let domes=0;
  for(const kind of ['smoke','dispensary'])for(const x of [0,2,4,8]){
    const r=shop(kind,x,7,13,0,x%2?1:-1,x%3===0?1:0);
    assert.equal(r.finish.cabinet,kind==='smoke'?'cedar':'gallery');
    assert.ok(r.things.some(t=>t.shape==='showcase'&&t.more.items==='sealed'));
    assert.ok(r.things.some(t=>t.shape==='specimenWall'));
    for(const t of r.things){
      if(t.shape==='samplePlinth'){assert.equal(kind,'dispensary');domes++;}
      for(const pane of r.returns)if(t.face?.[0]===-pane.side && t.h>1.1 && Math.abs(t.a)>r.width*.38)
        assert.ok(t.b-t.d/2>pane.length);
    }
    meshBudget(r,36500);
  }
  assert.ok(domes);
});
