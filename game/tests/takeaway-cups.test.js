import test from 'node:test';
import assert from 'node:assert/strict';
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from '../dist/vendor/three.module.min.js';
import {coffeeVessel} from '../dist/drink-motion.js';
import {packedDrink,glassFloor,strawAxis} from '../dist/drink-profile.js';
import {servingGeometry} from '../dist/serving-models.js';
import {drinkStyles,portionKey,servingFor,takeawayServing} from '../dist/food-catalog.js';
import {PLAIN_UV} from '../dist/food-surface.js';

const styles=drinkStyles.filter(id=>packedDrink(id));
const material=new MeshBasicMaterial({side:DoubleSide});

test('a real opening in the lid meets the straw or the mouth on each packaged drink',()=>{
  for(const id of styles){
    const key='drink-togo-'+id,pack=packedDrink(id),cup=coffeeVessel(key);
    const geometry=servingGeometry(key),mesh=new Mesh(geometry,material);
    const origin=new Vector3(0,cup.height,-cup.radius),direction=new Vector3(0,-1,0);
    if(pack.paper){
      assert.ok(!cup.saucer && !cup.handle && !cup.straw);
      origin.y+=.01;
    }else{
      const [bottom]=strawAxis({top:13,floor:glassFloor},pack.lean);
      origin.fromArray(cup.straw);
      direction.fromArray(bottom).multiplyScalar(.01).sub(origin).normalize();
    }
    const cast=new Raycaster(origin,direction);
    const contacts=cast.intersectObject(mesh,false);
    assert.ok(contacts.length && contacts[0].point.y<cup.height-.006,id);
    if(pack.paper){
      cast.ray.origin.x=.011;
      assert.ok(Math.abs(cast.intersectObject(mesh,false)[0].point.y-cup.height)<.0001,id);
    }
  }
});

test('asking to go changes the serving without replacing a mug, sealed bubble tea or beer on other tickets',()=>{
  for(const [name,here,toGo] of [
    ['Coffee','mug','drink-togo-coffee'],['Latte','drink-latte','drink-togo-latte'],
    ['Iced coffee','drink-iced-coffee','drink-togo-iced-coffee'],
    ['Bubble tea','drink-boba','drink-boba'],['Beer','drink-beer','drink-beer']
  ]){
    assert.equal(takeawayServing({preparation:name}),toGo);
    assert.equal(servingFor(name,true),here);
  }
});

test('printed sleeves stay fixed on all 27 takeaway drinks down to the last sip',()=>{
  assert.equal(styles.length,27);
  const plain=Math.fround(PLAIN_UV[0]),designs=new Set();
  for(const id of styles){
    let sleeve;
    for(const level of [2,1,0]){
      const key=portionKey('drink-togo-'+id,level);
      const {position,uv}=servingGeometry(key).attributes;
      assert.equal(uv.count,position.count);
      assert.ok(position.count<3600*3,key);
      const ink=[];
      for(let i=0;i<uv.count;i++){
        const x=uv.getX(i),y=uv.getY(i);
        if(x===plain)continue;
        assert.ok(x>0 && x<1024/1040 && y>0 && y<1,key);
        ink.push(x,y,position.getX(i),position.getY(i),position.getZ(i));
      }
      assert.ok(ink.length>0 && ink.every(Number.isFinite),key);
      if(sleeve)assert.deepEqual(ink,sleeve,key);
      else{sleeve=ink;designs.add(ink[0]+','+ink[1]);}
    }
  }
  assert.equal(designs.size,8);
});
