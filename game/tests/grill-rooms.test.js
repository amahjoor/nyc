import test from 'node:test';
import assert from 'node:assert/strict';
import {roomModel} from '../dist/room-model.js';
import {grillPass} from '../dist/grill-pass.js';
import {buildRoom,planRoom} from '../dist/interiors.js';
import {shutIn} from '../dist/service-way.js';
import {displayStrips} from '../dist/shop-daylight.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {counterPath} from '../dist/shop-life.js';
import {blocksShopEntry} from '../dist/room.js';

const fronts=[
  ['sandwiches','Sweetgreen','garden'],['sandwiches','Subway','heros'],['sandwiches','Panini','press'],
  ['kosher','Pastrami Queen','carvers'],['kosher','Knishes','knish'],
  ['chicken','Blue Ribbon Fried Chicken','hotBird'],['chicken','Wings','wings'],['chicken','Crown Fried Chicken','crispy'],
  ['burgers','Shake Shack','smash'],['burgers','Five Guys','driveIn'],['burgers','Shake Bar','malt'],
  ['mediterranean',"Mamoun's Falafel",'falafel'],['mediterranean','Taverna Kyclades','aegean'],
  ['mediterranean','The Halal Guys','riceBox'],['mediterranean','Ayat','mezze'],
  ['mediterranean','Brooklyn Kebab','doner'],['mediterranean','Olives and Pita','cedar'],
  ['indian','Dosa Delight','dosa'],['indian','Chai Samosa','chaat'],['indian','Hyderabadi','biryani'],
  ['indian','Tandoor','tandoor'],['asian','Pho 2','pho'],['asian','Wok Wok','wok'],
  ['asian','Poke Bowl','poke'],['asian','Kiko Sushi','maki'],['asian','Ramen','broth'],
  ['asian','Banh Mi','baguette'],['asian','Tasty Momo','baskets'],
  ['thai','Zaab Zaab','somTam'],['thai','Market','market'],['thai','Kati','curry'],['thai','Noodles','noodles'],
  ['african','Buka','egusi'],['african','Brooklyn Suya','suya'],['african','Bunna','injera'],['african','Joloff','jollof'],
  ['bbq','Dinosaur Bar-B-Que','ribShack'],['bbq','Hometown BBQ','smokehouse'],['bbq','Soul Food','soul']
];
function shop([kind,name],width,depth,hand=1,x=1){
  const door={x:0,z:0,nx:0,nz:1,tx:hand,tz:0,skew:hand*.55,width,
    returns:[{length:1.86,side:1}],place:{kind,name,x,z:0}};
  return planRoom(door,(_,z)=>z>=-depth);
}

test('lunch counters keep the entrance, kitchen, register and at least one seat usable',()=>{
  for(const front of fronts)for(const hand of [-1,1])for(const [width,deep] of [[4,4],[4.34,6],[5.4,7],[6,8],[7,12],[9,14]]){
    const label=[front[1],width,deep,hand].join(' ');
    const r=shop(front,width,deep,hand),f=r.finish;
    assert.equal(f.quick,front[2],label);
    assert.ok(r.seats.length && counterPath(r) && !shutIn(r).length,label);
    assert.ok(!r.things.some(t=>t.solid && blocksShopEntry(r,t)),label);
    const tables=r.things.filter(t=>t.shape==='table');
    for(const a of tables)for(const b of tables)if(a!==b){
      assert.ok(Math.abs(a.a-b.a)>=(a.w+b.w)/2-.01 || Math.abs(a.b-b.b)>=(a.d+b.d)/2-.01,label);
    }
    const photos=wallPhotos(r);
    assert.equal(photos.sheet,f.spice?['steam','coffee','shoyu','broth'].includes(f.spice)?19:18:f.salad||f.dishes?17:16);
    if(f.spice)assert.ok(f.plates.length && photos.prints.every(p=>f.tiles.includes(p.tile)));
    const strips=displayStrips(r).filter(v=>v.w!==0);
    const cases=r.things.filter(t=>t.shape==='orderPass');
    assert.equal(strips.length,cases.length,label);
    for(const t of cases){
      const strip=strips.find(l=>Math.abs(t.a-l.x)<.25&&Math.abs(t.b-l.y)<.25);
      assert.ok(strip&&Math.abs(strip.z-(t.y+t.h-.064))<.0001,label);
      assert.equal(Math.sign(strip.w),t.face[0]===1?1:-1);
    }
    if(f.salad)assert.ok(r.things.some(t=>t.more?.chute),label);
    for(const p of photos.prints)assert.ok(p.b-p.h/2>(p.side===1?1.86:0)&&p.b+p.h/2<r.depth,label);
    assert.ok(r.board?.lines.length,label);
    for(const t of r.things.filter(t=>t.shape==='exhaustHood'))assert.ok(t.b-t.d/2>r.board.b,label);

    const desk=r.things.find(t=>t.shape==='checkoutCounter');
    const stock=r.things.filter(t=>['lemonade','houseService','orderPass','pickupSupplies','sodaFountain','shakeMixer','blenders','register'].includes(t.shape) && t.y===desk.h);
    if(f.spice && (desk.w>=3.4||desk.face[0]===1)){
      assert.ok(r.things.some(t=>t.shape==='houseService'),label);
    }
    assert.equal(stock.filter(t=>t.shape==='orderPass').length,1,label);
    assert.equal(stock.filter(t=>t.shape==='pickupSupplies').length,1,label);
    for(const t of stock){
      assert.ok(Math.abs(t.a-desk.a)+t.w/2<=desk.w/2+.001 &&
        Math.abs(t.b-desk.b)+t.d/2<=desk.d/2+.001,label+' '+t.shape);
      for(const s of stock)if(t!==s)assert.ok(Math.abs(t.a-s.a)>=(t.w+s.w)/2 ||
        Math.abs(t.b-s.b)>=(t.d+s.d)/2,label+' '+t.shape+' '+s.shape);
    }
  }
});

test('a single glass batch fronts the cases and hanging lights clear the order board',()=>{
  for(const i of [0,3,5,8,11,12,13,17,18]){
    const r=shop(fronts[i],7,12,i%2?1:-1);
    const g=buildRoom(r);
    try{
      const glass=g.getObjectByName('Stemware'),group=g.getObjectByName('Joinery, furniture and merchandise');
      assert.ok(glass?.material.transparent && !glass.material.depthWrite);
      assert.equal(group.children.filter(m=>m.name==='Stemware').length,1);
      const {position:p,surfaceTile:tile}=group.geometry.attributes;
      assert.ok(p.array.every(Number.isFinite));
      const lamps=new Set();
      for(let j=0;j<p.count;j++)if(tile.getX(j)===7 && Math.abs(p.getY(j)-r.light.height)<.036){
        const b=-p.getZ(j);
        assert.ok(b<r.board.b);
        lamps.add(Math.round(b/1.5));
      }
      assert.ok(lamps.size>1);
    }finally{g.userData.dispose();}
  }
});

test('the same service case repeats its order on return and varies it across the block',()=>{
  const r=shop(fronts[8],7,12);
  const t=r.things.find(t=>t.shape==='orderPass' && t.solid);
  function positions(seed){
    const m=roomModel(r,0),pane=roomModel(r,0);
    grillPass(m,t,{...r,finish:{...r.finish,seed}},pane);
    const geo=m.buildGeometry(),result=geo.attributes.position.array;
    assert.ok(result.every(Number.isFinite));
    geo.dispose();
    return result;
  }
  const a=positions(111);
  assert.deepEqual(a,positions(111));
  const b=positions(437);
  assert.ok(a.length!==b.length || a.some((n,i)=>n!==b[i]));
});
