import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {diningPlace,servingEdge,tableForSeat} from '../dist/dining-place.js';
import {glassPlace} from '../dist/tableware.js';
import {shopAisle} from '../dist/room-walk.js';
import {checkPlace} from '../dist/check-place.js';

test('a guest, their server, the meal, drink and open check fit together even at a narrow ledge',()=>{
  const distance=(p,q)=>Math.hypot(p.a-q.a,p.b-q.b);
  let places=0,bars=0,shelves=0;
  for(const kind of ['italian','coffee','bar','juice','pizza','african','diner','icecream']){
    for(const width of [4,5.3,7]){
      const place={id:kind,name:'Test '+kind,kind,x:0,z:0};
      const plan=planRoom({place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,width},(x,z)=>z<=0&&z>=-12);
      if(!plan)continue;
      const view={plan},aisle=shopAisle(view);
      for(const seat of plan.seats){
        const table=tableForSeat(plan,seat);
        if(!table)continue;
        const label=kind+' '+width+' '+seat.a+' '+seat.b;
        const setting=diningPlace(plan,0,table,seat,{name:'Steak'});
        const spot=glassPlace(view,table,seat);
        const items=[{state:'table',drink:true,spot},{state:'eating',drink:false,setting}];
        const check=checkPlace({room:plan,table,items,view},seat);
        assert.ok(distance(spot,setting)>.225,label);
        for(const target of [spot,setting,check]){
          const edge=servingEdge(aisle,plan,{a:0,b:.5},table,seat,target);
          assert.ok(edge&&distance(edge,target)<.89,'server '+label);
          assert.ok(distance(target,seat)<.85,'guest '+label);
          assert.ok(Math.abs(table.a-target.a)<table.w/2 && Math.abs(table.b-target.b)<table.d/2,label);
        }
        const across=Math.abs(Math.sin(check.heading))>.5;
        const dx=Math.abs(spot.a-check.a)-(across?check.d:check.w)/2;
        const dz=Math.abs(spot.b-check.b)-(across?check.w:check.d)/2;
        assert.ok(Math.hypot(Math.max(0,dx),Math.max(0,dz))>.05,'check '+label);
        if(table.bar)bars++;
        if(table.shelf)shelves++;
        places++;
      }
    }
  }
  assert.ok(places>80 && bars && shelves);
});
