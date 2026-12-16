import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchen,bake} from '../dist/food-kit.js';
import {drink} from '../dist/food-drinks.js';
import {iceCrystal,chilledGlass,milkSwirl} from '../dist/food-relief.js';
import {servingGeometry} from '../dist/serving-models.js';

const highball=['iced-tea','sorrel','vodka-soda','mojito'];
const tumbler=['iced-coffee','soda','lemonade','thai-tea','horchata','morir-sonando','jamaica'];
const recipe=(id,level)=>{
  const k=kitchen('drink-'+id,level===0?0:2,level);
  drink(k,id);
  return k;
};

test('the ice rides down with the liquid, clearing the straw and the tapered side',()=>{
  for(const name of [...highball,...tumbler,'margarita']){
    let previous=Infinity;
    for(const amount of [1,.75,.5,.25,.125]){
      const {parts}=recipe(name,amount);
      const chips=parts.filter(p=>p.relief===iceCrystal);
      assert.equal(chips.length,['iced-coffee','soda','lemonade','thai-tea','jamaica'].includes(name)?4:3,name);
      const surface=parts.find(p=>!p.ware).top;
      assert.ok(surface<previous);
      previous=surface;
      for(const {pos,bottom,top,opacity} of chips){
        assert.ok(opacity>0 && opacity<1);
        assert.ok(top>surface+.09 && bottom<surface);
        const tall=highball.includes(name),height=tall?14:13;
        const lean=['thai-tea','iced-coffee'].includes(name)?.42:.22;
        for(let i=0;i<pos.length;i+=3){
          const x=pos[i],y=pos[i+1],z=pos[i+2];
          if(name==='margarita')continue;
          const inner=3.2-.13+(tall?.15*(y-.2)/13.8:1.3*(y-.25)/12.75);
          assert.ok(Math.hypot(x,z)<inner && y>=.45 && y<height,name);
          if(name==='sorrel'||name==='horchata')continue;
          const straw=lean*((y-.75)*(height*.5+6.25)/(height+3.75)-4);
          assert.ok(Math.hypot(x-straw,z)>.33,[name,amount,x,y,z].join(' '));
        }
      }
    }
    if(name==='margarita')assert.ok(!recipe(name,0).parts.some(p=>p.relief===iceCrystal));
  }
});

test('the last sip leaves the same number of cubes on the glass floor for collection',()=>{
  for(const id of [...highball,...tumbler]){
    const full=recipe(id,1).parts.filter(p=>p.relief===iceCrystal);
    const glass=recipe(id,0),left=glass.parts.filter(p=>!p.ware);
    assert.equal(left.length,full.length,id);
    const top=highball.includes(id)?14:13;
    const lean=['thai-tea','iced-coffee'].includes(id)?.42:.22;
    for(const {bottom,top:height,pos,relief} of left){
      assert.ok(Math.abs(bottom-.45)<1e-5 && height<1.81,id);
      assert.equal(relief,iceCrystal);
      for(let i=0;i<pos.length;i+=3){
        const x=pos[i],y=pos[i+1],z=pos[i+2];
        assert.ok(Math.hypot(x,z)<3.07);
        if(id==='sorrel'||id==='horchata')continue;
        const straw=lean*((y-.75)*(top*.5+6.25)/(top+3.75)-4);
        assert.ok(Math.hypot(x-straw,z)>.33,id);
      }
    }
    const {array}=bake(glass).attributes.foodRelief;
    assert.ok(array.lastIndexOf(iceCrystal)<array.indexOf(chilledGlass));
  }
});

test('the chilled drink draws ice before the outer glass and keeps its shape in hand',()=>{
  const tray=bake(recipe('iced-coffee',1)),{color,foodRelief,position}=tray.attributes;
  const first=foodRelief.array.indexOf(iceCrystal),last=foodRelief.array.lastIndexOf(iceCrystal);
  assert.ok(first>0 && last>first && last<color.count-1);
  assert.equal(color.getW(first-1),1);
  assert.ok(color.getW(last+1)<color.getW(last));
  assert.ok(position.count/3<=2352);
  const held=servingGeometry('drink-hand-iced-coffee');
  assert.deepEqual(held.attributes.position.array,position.array);
});

test('the glass stays cold as it empties and other vessels keep their original finish',()=>{
  for(const id of [...highball,...tumbler]){
    const glass=recipe(id,1).parts.find(p=>p.relief===chilledGlass);
    assert.ok(glass?.ware && glass.opacity<1,id);
    for(const amount of [.5,0]){
      const next=recipe(id,amount).parts.filter(p=>p.relief===chilledGlass);
      assert.equal(next.length,1);
      assert.deepEqual(next[0].pos,glass.pos);
    }
  }
  for(const id of ['red-wine','latte','coffee','orange-juice','sake']){
    assert.ok(recipe(id,1).parts.every(p=>p.relief!==chilledGlass));
  }
});

test('the mouth of a slanted straw has an open bore, with a darker inner wall',()=>{
  for(const [id,r] of [['iced-coffee',.28],['boba',.53],['thai-tea',.28]]){
    const {pos,col}=recipe(id,1).parts.find(p=>p.top>17);
    const h=17.5,x=.42*h*.5,slope=(x+.42*4)/(h-.75),c=1/Math.hypot(slope,1);
    let edge=0,inside=0;
    for(let i=0;i<pos.length;i+=3){
      const dx=pos[i]-x,dy=pos[i+1]-h;
      const depth=-c*(dy+dx*slope),radius=Math.hypot((dx-dy*slope)*c,pos[i+2]);
      const light=col[i]+col[i+1]+col[i+2];
      assert.ok(radius>r*.8 && radius<r*1.001 && depth>=-.00001,id);
      if(depth<.00001)edge=Math.max(light,edge);
      if(depth>.5 && radius<r*.9)inside=Math.max(inside,light);
    }
    assert.ok(edge>0 && inside>0 && inside<edge*.25,id);
  }
});

test('the milk and froth stay on the two milk drinks at each fill level',()=>{
  for(const id of [...tumbler,...highball,'red-wine','boba']){
    for(const amount of [1,.75,.5,.25,0]){
      const swirls=recipe(id,amount).parts.filter(p=>p.relief===milkSwirl);
      const milky=id==='iced-coffee' || id==='thai-tea';
      assert.equal(swirls.length,milky && amount>0?1:0,id);
      if(swirls.length)assert.ok(!swirls[0].ware && swirls[0].opacity===1);
    }
  }
});
