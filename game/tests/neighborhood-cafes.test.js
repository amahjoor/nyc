import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoom,planRoom} from '../dist/interiors.js';
import {menuFor,legacyDish} from '../dist/menu.js';
import {recipeFor} from '../dist/recipes.js';
import {servingFor} from '../dist/food-catalog.js';
import {servingGeometry} from '../dist/serving-models.js';
import {counterPath} from '../dist/shop-life.js';
import {stationOf} from '../dist/kitchen-line.js';

const counters=[
  ['chinese','YUNNAN RICE NOODLE HOUSE','noodle','Rice noodle soup'],
  ['chinese','WONTON NOODLE','noodle','Wonton soup'],
  ['chinese','HONG KONG CAFE','teaRoom','Hong Kong milk tea'],
  ['chinese','BAO & DIM SUM','buns','Roast pork bun'],
  ['coffee','VIVI BUBBLE TEA','pearl','Bubble tea','fountain','teaSealer'],
  ['coffee','AOKO MATCHA','matcha','Matcha latte','brew','teaWhisk'],
  ['coffee','COFFEE ROASTERS','roast','Latte','espresso','espresso'],
  ['coffee','ESPRESSO','espresso','Espresso','espresso','espresso'],
  ['coffee','BRUNCH','morning','Bagel with lox','case','showcase'],
  ['juice','DAILY PRESS','press','Smoothie','blender','blenders'],
];
function layout(kind,name,width=7,reach=13,skew=0,site=14){
  return planRoom({place:{kind,name,id:'test/'+name+site,x:site,z:-22},width,x:1,z:4,tx:1,tz:0,nx:0,nz:1,skew},(_,z)=>z>=4-reach);
}

test('menu board, register, kitchen and serving all use the specialty of this shop',()=>{
  for(const [kind,name,family,item,job,station] of counters)for(let i=0;i<9;i++){
    const room=layout(kind,name,7,13,0,191*i);
    assert.equal(room.finish.cafe||room.finish.family,family);
    const menu=menuFor(room.place);
    assert.deepEqual(room.board.lines,menu.map(row=>[row.name,row.price]));
    const dish=menu.find(row=>row.name===item);
    assert.ok(dish && dish.price>0,name+' '+item);
    assert.ok(recipeFor(item,kind).length);
    assert.ok(servingFor(item,true));
    assert.equal(new Set(menu.map(i=>i.name)).size,menu.length);
    if(job)assert.equal(stationOf({plan:room},job).thing.shape,station);
  }
  assert.equal(legacyDish('coffee','4').name,'Latte');
  assert.equal(legacyDish('chinese','1').name,'Pork fried rice');
  for(const kind of ['coffee','chinese']){
    const houses=new Set(counters.filter(row=>row[0]===kind).map(row=>row[3]));
    for(const item of menuFor({kind}))houses.delete(item.name);
    assert.equal(houses.size,0);
  }
});

test('specialty counters and their equipment survive narrow entrances and stay clear of the furniture',()=>{
  for(const [kind,name] of counters)for(const [width,reach,skew] of [
    [4,4,-.24],[4,4,.24],[4.26,6,0],[5.95,10,.14],[7,13,0],[9,13,-.22]
  ]){
    const plan=layout(kind,name,width,reach,skew);
    const label=[kind,name,width,reach,skew].join(' ');
    assert.ok(plan.register && counterPath(plan),label);
    const solid=plan.things.filter(t=>t.solid);
    if(plan.finish.cafe){
      const bar=solid.find(t=>t.counter==='coffee');
      assert.ok(bar && !plan.register.podium,label);
      for(const p of plan.things.filter(t=>t.more?.pickup||t.shape==='showcase'||t.shape==='teaSealer')){
        assert.ok(Math.abs(p.b-bar.b)+p.d/2<=bar.d/2+.001,label);
        assert.equal(p.y,bar.h+.035);
      }
    }
    for(let i=0;i<solid.length;i++)for(const t of solid.slice(i+1)){
      const p=solid[i];
      assert.ok(Math.abs(t.a-p.a)>=(t.w+p.w)*.5-.012 || Math.abs(t.b-p.b)>=(t.d+p.d)*.5-.012,
        label+' '+t.shape+' '+p.shape);
    }
    if(width!==7)continue;
    const model=buildRoom(plan);
    try{
      const batch=model.getObjectByName('Joinery, furniture and merchandise');
      assert.ok(batch?.geometry.index.count>0,name);
      batch.geometry.computeBoundingBox();
      assert.ok(Number.isFinite(batch.geometry.boundingBox.max.y));
    }finally{model.userData.dispose();}
  }
});

test('the saucer stays on the table, the straw is added after the press, and the drink levels stay distinct',()=>{
  const dimensions=key=>{
    const geo=servingGeometry(key);
    geo.computeBoundingBox();
    return geo.boundingBox;
  };
  for(const style of ['espresso','hk-milk-tea','cappuccino']){
    const counter=dimensions('drink-'+style),held=dimensions('drink-hand-'+style);
    assert.ok(counter.min.x<held.min.x-.011,style);
    assert.ok(Math.abs(counter.max.y-held.max.y)<.01);
  }
  const open=dimensions('drink-boba-open'),sealed=dimensions('drink-boba');
  assert.ok(open.max.y<.135 && sealed.max.y>.17);
  assert.ok(dimensions('drink-boba-open@0').max.y<sealed.max.y);
});
