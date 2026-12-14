import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {shutIn} from '../dist/service-way.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {steamTrays} from '../dist/lunch-line.js';
import {counterPath} from '../dist/shop-life.js';
import {CHECKOUT_WIDTH,CHECKOUT_DEPTH,checkoutAxes} from '../dist/checkout-model.js';
import {comedorStyle} from '../dist/comedor.js';

const fixtures=[
  ['mexican','Cafe Habana','habana'],['mexican','El Gallo Taqueria','pastor'],
  ['mexican','Oaxaca','milpa'],['mexican','Mezcal','maguey'],
  ['latin','El Castillo de Jagua','fritura'],['latin','Pollos a la Brasa','fonda'],['latin','Tia Pol','patio'],
  ['caribbean','Golden Krust Caribbean Bakery','roti'],['caribbean',"Peppa's",'grill']
];
function kitchen(kind,name,width=7,deep=14,hand=1){
  const front={x:0,z:0,width,tx:hand,tz:0,nx:0,nz:1,skew:hand*.31,returns:[{length:2.3,side:1}],
    place:{kind,name,id:'service',x:1,z:0}};
  return planRoom(front,(_,z)=>z>=-deep);
}

test('lunch counters fit the service line, corner glass, jar lids and till on either hand',()=>{
  assert.notEqual(comedorStyle({kind:'latin',name:'Patacon Pisao'},0),'pastor');
  for(const [kind,name,house] of fixtures)for(const hand of [-1,1])for(const [width,d] of [[4,4],[4.34,7],[5.4,7],[7,12],[8.9,14]]){
    const r=kitchen(kind,name,width,d,hand),f=r.finish;
    assert.equal(f.comedor,house);
    const label=[name,hand,width,d].join(' ');
    assert.ok(r.seats.length>0,label);
    assert.ok(counterPath(r) && !shutIn(r).length,label);
    for(const p of wallPhotos(r).prints){
      const from=p.side===1?2.3:0;
      assert.ok(p.b-p.h/2>from && p.b+p.h/2<r.depth,label);
    }
    const {a,b,da,db}=r.register;
    const axes=checkoutAxes(r,da,db);
    const reach=(Math.abs(axes.ub)*CHECKOUT_WIDTH+Math.abs(axes.vb)*CHECKOUT_DEPTH)/2;
    for(const jar of r.things.filter(t=>t.shape==='aguaFresca')){
      assert.ok(Math.abs(b-jar.b)>jar.d/2+reach || Math.abs(a-jar.a)>.5,label);
      assert.ok(r.things.some(t=>t.shape==='checkoutCounter' && jar.y===t.h &&
        Math.abs(t.b-jar.b)+jar.d/2<t.d/2),label);
    }
    for(const t of r.things.filter(t=>t.shape==='hotServery')){
      const trays=steamTrays(r,t);
      assert.ok(trays.length>=2);
      for(const {card,name,dishes} of trays){
        assert.ok(name && dishes.length===2 && Math.abs(card[0]-t.a)<t.w/2+.01 &&
          Math.abs(card[1]-t.b)<t.d/2+.01,label);
        assert.ok(card[2]>t.y && card[2]<t.y+t.h);
      }
    }
  }
});

test('one plated food batch stays put below the rotating fans in a skewed room',()=>{
  for(const hand of [-1,1]){
    const room=kitchen('caribbean',"Peppa's",7,14,hand);
    const group=buildRoom(room);
    try{
      const fill=group.getObjectByName('Hot food in steam pans');
      assert.ok(fill && fill.geometry.attributes.uv.array.every(x=>x>=0 && x<=1));
      const p=group.getObjectByName('Joinery, furniture and merchandise').geometry.attributes.position.array;
      const before=p.slice(),staticFood=fill.geometry.attributes.position.array.slice();
      group.userData.turnFixtures(.242);
      let changed=0;
      for(let i=0;i<p.length;i+=3){
        if(before[i]===p[i] && before[i+2]===p[i+2])continue;
        changed++;
        assert.ok(p[i+1]>2.7 && p[i+1]<2.82);
        assert.equal(p[i+1],before[i+1]);
      }
      assert.ok(changed>40 && changed<600,changed+' fan vertices');
      assert.deepEqual(fill.geometry.attributes.position.array,staticFood);
    }finally{group.userData.dispose();}
  }
});
