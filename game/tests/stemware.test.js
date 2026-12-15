import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {prepareFurnishings,unpackFurnishings} from '../dist/shop-prep.js';
import {diningTable} from '../dist/shopping.js';
import {menuFor} from '../dist/menu.js';
import {roomPoint} from '../dist/room.js';
import {wineLine} from '../dist/stemware.js';
import {diningPlace,servingEdge} from '../dist/dining-place.js';
import {shopAisle} from '../dist/room-walk.js';

test('newly set tables have a distinct empty glass at each place in direct and worker-built rooms',()=>{
  for(const kind of ['italian','steakhouse','french','seafood','bar']){
    for(const tx of [-1,1]){
      const place={kind,id:kind+tx,name:kind==='bar'?'Wine Bar':'Cedar',x:12,z:23};
      const plan=planRoom({place,x:12,z:23,tx,tz:0,nx:0,nz:1,skew:.17,width:7},(_,z)=>z>=13);
      let opts;
      if(tx===1){
        const {result,transfer}=prepareFurnishings(structuredClone(plan));
        opts={furnishings:unpackFurnishings(plan,structuredClone(result,{transfer}))};
      }
      const group=buildRoom(plan,0,opts);
      try{
        const wine=kind==='seafood'?'white-wine':'red-wine';
        const food=menuFor(place).find(d=>d.name==='Glass of '+wine.replace('-',' '));
        assert.ok(food);
        assert.ok(!group.getObjectByName('Wine in glass'));
        const stems=new Set();
        const aisle=shopAisle({plan});
        const from=plan.staff.find(s=>s.role==='server')||plan.staff[0];
        for(const guest of plan.seats){
          const [x,z]=roomPoint(plan,guest.a,guest.b);
          const table=diningTable({seat:{x,z}},{plan});
          if(table?.bar)continue;
          const stem=group.userData.stemAt(table,guest);
          assert.ok(stem,kind);
          assert.ok(!stems.has(stem),kind);
          stems.add(stem);
          if(plan.style==='fine'){
            const place=diningPlace(plan,12.42,table,guest,{name:'Spaghetti pomodoro'});
            const fork=group.userData.utensilAt(table,place);
            assert.ok(fork);
            assert.ok(Math.abs(fork.grip.y-12.42-table.h)<.018);
            const [a,b]=stem.fork.span;
            const index=group.getObjectByName('Stemware').parent.geometry.index;
            const before=index.array.slice(a,b);
            assert.ok(before.some(i=>i!==before[0]));
            fork.hold(true);fork.hold(true);
            assert.ok(index.array.subarray(a,b).every(i=>i===before[0]));
            fork.hold(false);fork.hold(false);
            assert.deepEqual(index.array.subarray(a,b),before);
          }
          const edge=servingEdge(aisle,plan,from,table,guest,{a:stem.a,b:stem.b,stem});
          const db=edge.b-stem.b;
          assert.ok(Math.hypot(edge.a-stem.a+plan.skew*db,db)<.835,'reachable '+kind+' stem');
        }
        assert.ok(stems.size>1,kind);
        const stem=[...stems][0],spot={a:stem.a,b:stem.b,y:stem.y,stem,wine};
        const g=group.getObjectByName('Stemware').geometry.index,original=g.array.slice();
        const display=(active,level)=>group.userData.drinkAt(spot,'mug',active,food,level);
        display(true,.25);
        const pour=group.getObjectByName('Wine in glass');
        assert.ok(pour && pour.visible);
        let previous=-1;
        for(let i=1;i<=40;i++){
          display(true,i/20);
          assert.equal(group.getObjectByName('Wine in glass'),pour);
          const pos=pour.geometry.attributes.position;
          const top=pos.getY(pos.count-1);
          assert.ok(top>previous && top<=stem.y+.115);
          assert.ok(Math.abs(top-stem.y-wineLine(i/40))<1e-6);
          previous=top;
        }
        spot.lifted=true;
        display(false);
        assert.ok(!group.getObjectByName('Wine in glass'));
        const [start,end]=stem.shell;
        assert.ok(g.array.subarray(start,end).every(v=>v===g.array[start]));
        assert.ok(g.array.every((v,i)=>i>=start&&i<end||v===original[i]));
        spot.lifted=false;
        display(true,1.5);
        assert.deepEqual(g.array,original);
        display(false);
        assert.ok(!group.getObjectByName('Wine in glass'));
        assert.deepEqual(g.array,original);
      }finally{group.userData.dispose();}
    }
  }
});
