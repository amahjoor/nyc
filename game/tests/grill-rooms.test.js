import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {shutIn} from '../dist/service-way.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {counterPath} from '../dist/shop-life.js';
import {blocksShopEntry} from '../dist/room.js';

const fronts=[
  ['sandwiches','Sweetgreen','garden'],['sandwiches','Subway','heros'],['sandwiches','Panini','press'],
  ['kosher','Pastrami Queen','carvers'],['kosher','Knishes','knish'],
  ['chicken','Blue Ribbon Fried Chicken','hotBird'],['chicken','Wings','wings'],['chicken','Crown Fried Chicken','crispy'],
  ['burgers','Shake Shack','smash'],['burgers','Five Guys','driveIn'],['burgers','Shake Bar','malt'],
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
    assert.equal(photos.sheet,16);
    for(const p of photos.prints)assert.ok(p.b-p.h/2>(p.side===1?1.86:0)&&p.b+p.h/2<r.depth,label);
    assert.ok(r.board?.lines.length,label);
    for(const t of r.things.filter(t=>t.shape==='exhaustHood'))assert.ok(t.b-t.d/2>r.board.b,label);

    const desk=r.things.find(t=>t.shape==='checkoutCounter');
    const stock=r.things.filter(t=>['orderPass','pickupSupplies','sodaFountain','shakeMixer','register'].includes(t.shape) && t.y===desk.h);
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
