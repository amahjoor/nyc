import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4} from '../dist/vendor/three.module.min.js';
import {handProbe} from './hand-probe.js';
import {keepsake} from '../dist/city-gifts.js';
import {fitPurchase,fitExchange} from '../dist/gift-motion.js';
import {stockProp,wrappedStock} from '../dist/stock-hand.js';
import {carriedItems} from '../dist/carried-items.js';
import {fittingStock} from '../dist/shop-stock.js';

const take=handProbe('idle');

test('the physical sample matches the item and both rotated edges stay in reach',()=>{
  const items=['card','journal','folio','frame','taxi','tower','ferry','train','spire','stoop','pencils','mug']
    .map(form=>keepsake(form,3));
  items.push(fittingStock('books')[4],fittingStock({kind:'music',name:'Town Records'})[2],
    ...fittingStock('phones').filter(t=>t.model==='phone'),...fittingStock('jewelry'));
  const props=carriedItems(3);
  try{
    for(const item of items){
      const id=stockProp(item);
      assert.doesNotMatch(id,/^parcel/);
      assert.ok(props.ensure(id),id);
      const wrapped=wrappedStock([{item}]);
      assert.ok(wrapped.wrapped && props.ensure(wrapped.prop),wrapped.prop);
    }
    for(const id of [1,8,15,36,68]){
      const sample=take(id);
      for(const item of items)for(const yaw of [-.52,0,.52])for(const clearance of item.form==='frame'?[.453,.94]:[.94]){
        sample(.54,new Matrix4(),(rig,pose)=>{
          const o=fitPurchase(rig,pose,stockProp(item),1.13,false,null,{start:0,yaw,clearance});
          assert.ok(o.position.toArray().every(Number.isFinite),item.name);
          for(const hand of [o.left,o.right])if(hand)assert.ok(hand.goal.distanceTo(hand.actual)<.006,item.name);
        },()=>{});
      }
    }
  }finally{props.dispose();}
});

test('each person can grip the near cord of a tall bag, including at a mirrored till',()=>{
  for(const id of [1,15,36,68]){
    const sample=take(id);
    for(const x of [-.53,.53]){
      const parcel={x,z:0,nx:0,nz:1,angle:0,top:.941,height:.598,duration:2.156,
        side:Math.sign(-x),workerSide:Math.sign(x)};
      for(let i=0;i<=24;i++){
        const task={parcel,time:parcel.duration*(1-i/24)};
        let drawn=0;
        for(const clerk of [false,true])sample(0,new Matrix4(),(rig,pose)=>{
          const heading=clerk?0:Math.PI;
          const matrix=new Matrix4().makeRotationY(heading).setPosition(0,0,clerk?-.664:.885);
          const {position,visible,fingers}=fitExchange(rig,pose,task,matrix,heading,clerk);
          if(visible)drawn++;
          if(fingers)assert.ok(fingers.actual.distanceTo(fingers.goal)<.006);
          if(i===13 || i===15)assert.ok(Math.abs(position.y-parcel.top-parcel.height)<.001);
        },()=>{});
        assert.equal(drawn,1);
      }
    }
  }
});
