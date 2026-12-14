import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {clearPlate,passApproach,passOf,plateUp} from '../dist/kitchen-line.js';
import {roomPoint} from '../dist/room.js';

const trades=['mediterranean','burgers','bbq','kosher','chicken','sandwiches','mexican','latin','caribbean','chinese','asian','thai','indian','african'];
test('every lunch plate lands on a clear, reachable worktop, including in a kitchen without a packing bench',()=>{
  const supports=new Set();
  for(const kind of trades)for(const [width,d] of [[4,4],[4.7,7],[5.21,8],[6.52,10],[9,13]]){
    const plan=planRoom({x:0,z:0,nx:0,nz:1,tx:-1,tz:0,skew:.41,width,place:{kind,name:'Test',x:0,z:0}},(_,z)=>z>=-d);
    const view={plan},visit={view},pass=passOf(view),support=pass.support,label=kind+' '+width;
    const spot=plan.staff.find(s=>s.role==='server')||plan.staff.find(s=>s.checkout);
    const [x,z]=roomPoint(plan,spot.a,spot.b);
    const packed=plan.things.find(t=>t.shape==='packingBench');
    assert.equal(support,packed||plan.things.find(t=>t.shape==='checkoutCounter'),label);
    supports.add(support.shape);
    const plates=pass.slots.map((_,i)=>plateUp(visit,{name:'Lunch'},i>0));
    assert.equal(plateUp(visit,{}),null);
    for(const p of plates){
      assert.equal(p.h,packed ? .93 : support.h,label);
      assert.ok(Math.abs(p.a-support.a)+.15<=support.w/2 && Math.abs(p.b-support.b)+.15<=support.d/2,label);
      assert.ok(passApproach(view,p,{x,z,spot}),label);
      for(const t of plan.things){
        if(t===support || t.y>p.h+.1 || t.y+t.h<=p.h+.01)continue;
        assert.ok(Math.abs(t.a-p.a)>=t.w/2+.15 || Math.abs(t.b-p.b)>=t.d/2+.15,label+' '+t.shape);
      }
      clearPlate(visit,p);
    }
    assert.ok(pass.slots.every(Number.isInteger));
  }
  assert.equal(supports.size,2);
});

test('small counters keep the stations their house dish needs',()=>{
  const kitchens=[
    ['asian','Poke Bowl','cold','board','steam'],['asian','Sushi','sushi'],['asian','Ramen','range'],
    ['asian','Pho House','range'],['asian','Banh Mi','oven'],['asian','Momo','steam','wok'],
    ['indian','Dosa','flat'],['indian','Hyderabadi Biryani','steam'],['indian','Samosa','fry'],
    ['thai','Night market','grill','range'],['thai','Zaab Zaab','board'],['thai','Kati','wok'],
    ['african','Suya','grill','board'],['african','Awash','steam','board']
  ];
  for(const [kind,name,...jobs] of kitchens)for(const width of [4,5.4,7.6]){
    const r=planRoom({x:0,z:0,nx:0,nz:1,tx:1,tz:0,skew:0,width,place:{kind,name,x:0,z:0}},(_,z)=>z>=-width);
    const keys=r.kitchen.stations.map(s=>s.kind);
    for(const job of jobs)assert.ok(keys.includes(job),[name,width,job,keys].join(' '));
  }
});
