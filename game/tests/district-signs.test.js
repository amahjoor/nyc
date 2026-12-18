import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {districtSign, localBlock, localStreetName} from '../dist/district-signs.js';
import {signFor} from '../dist/places.js';
import {signText} from '../dist/street-signs.js';
import {Group} from '../dist/vendor/three.module.min.js';
import {streetSpans,streetDecorations} from '../dist/district-lights.js';
import {buildShopFront} from '../dist/shop-front.js';

const place=(kind,name,x,z)=>({kind,id:name,name,x,z});
const front=place=>buildShopFront({x:place.x,z:place.z,tx:1,tz:0,nx:0,nz:1,width:6,place,name:place.name});
test('the trade and the block both matter where Mulberry, Mott and Canal meet',()=>{
  const kitchen=place('italian','La Nonna',315,561);
  const cakes=place('bakery','Pasticceria',307,565);
  const buns=place('chinese','Nom Wah',292,981);
  const tea=place('american','Gong Cha',233,932);
  assert.equal(localBlock(315,561),'mulberry');
  assert.equal(localBlock(253,874),'mott');
  assert.equal(localBlock(292,981),'doyers');
  assert.equal(signFor(kitchen).style.district,'italy');
  assert.equal(signFor(cakes).tagline,'PASTICCERIA');
  assert.equal(signFor(tea).tagline,'珍珠奶茶');
  assert.equal(signFor(buns).tagline,'手工點心');
  assert.ok(signFor(buns).style.lanterns);
  assert.equal(signFor(place('fishmarket','A',395,553)).tagline,'生猛海鮮');
  assert.equal(signFor(place('italian','B',234,943)).style?.district,undefined);
  assert.equal(districtSign({...buns,x:140,z:-44}),null);
  assert.deepEqual(districtSign({...buns}),districtSign(buns));
  assert.equal(districtSign(place('phones','VERIZON',230,940)),null);
});

test('the same named street stays in English outside the neighborhood',()=>{
  const label=(text,x,z)=>localStreetName(signText(text),x,z);
  assert.equal(label('MOTT ST',253,874),'Mott St  勿街');
  assert.equal(label('CANAL ST',315,743),'Canal St  堅尼街');
  assert.equal(label('DOYERS ST',292,964),'Doyers St  宰也街');
  assert.equal(label('E  BROADWAY',636,1084),'E Broadway  東百老匯');
  assert.equal(label('CANAL ST',-240,774),'Canal St');
  assert.equal(label('MULBERRY ST',309,571),'Mulberry St');
  const font=readFileSync(new URL('../dist/assets/fonts/canal-tc.woff2',import.meta.url));
  assert.equal(font.toString('ascii',0,4),'wOF2');
});

test('lanterns, two readable sides of a hanging sign, and the restaurant lights are modeled',()=>{
  for(const p of [place('chinese','Nom Wah',292,981),place('italian','La Nonna',315,561)]){
    const mesh=front(p);
    const pos=mesh.geometry.getAttribute('position'),tile=mesh.geometry.getAttribute('surfaceTile');
    assert.ok(pos.array.every(Number.isFinite));
    assert.ok(tile.array.includes(4),'fascia');
    if(p.kind==='chinese'){
      assert.ok(tile.array.includes(8),'lanterns');
      assert.equal(tile.array.filter(n=>n===7).length,4*4*2);
    }else assert.ok(tile.array.filter(n=>n===2).length>100,'individual bulbs');
    mesh.userData.dispose();
  }
});

test('decorations hang only between tall frontages and release the street mesh on departure',()=>{
  const group=new Group(),heightAt=()=>2,focus={x:253,z:874};
  const lighting=streetDecorations(group,heightAt);
  const walls={at:(x,z)=>Math.abs(x+.475*(z-874)-253)>7 ? {height:13}:null};
  const spans=streetSpans(walls,heightAt,focus);
  assert.ok(spans.some(span=>span.name==='mott'));
  for(const {left,right} of spans){
    assert.ok(walls.at(...left) && walls.at(...right));
    assert.ok(Math.hypot(right[0]-left[0],right[1]-left[1])<30);
  }
  assert.deepEqual(streetSpans({at:()=>null},heightAt,focus),[]);
  const oneSide={at:(x,z)=>x+.475*(z-874)-253>7 ? {height:13}:null};
  assert.deepEqual(streetSpans(oneSide,heightAt,focus),[]);
  lighting.update(walls,focus);
  const [mesh]=group.children;
  assert.ok(mesh.geometry.getAttribute('position').array.every(Number.isFinite));
  lighting.update(walls,focus);
  assert.equal(group.children[0],mesh,'a streamed block has one stable draw');
  lighting.update(walls,{x:0,z:0});
  assert.equal(group.children.length,0);
  lighting.dispose();
});

test('Chinese companion wordplay follows the actual storefront on the map and hanging blade',async()=>{
  const {unpackPlace,KIND,KINDS}=await import('../dist/places.js');
  const {createPlaceIndex}=await import('../dist/local-search.js');
  const points=[
    ['WO HOP 17','chinese',230,1029,'鑊合飯店','Wok Hop 17'],
    ['MEI LAI WAH','bakery',229,929,'美味華','Mei Lai Wow'],
    ['NOM WAH RESTAURANT','chinese',284,995,'南花茶室','Nom Nom Wah'],
    ['CHINATOWN TAI PAN BAKERY','bakery',280,729,'大包餅店','Chinatown Pie Pan Bakery'],
    ['FAY DA BAKERY','bakery',299,775,'飛撻西餅','Fay Dough Bakery'],
    ['GONG CHA','coffee',232,926,'共茶','Gong Chai'],
  ];
  const data={kinds:KINDS.map(k=>k.label),places:points.map(([name,kind,x,z])=>[name,x,z,KIND[kind].index,1])};
  const search=createPlaceIndex(data,true);
  for(const [name,kind,x,z,line,fiction] of points){
    const row=[x,z,KIND[kind].index,name];
    const rendered=signFor(unpackPlace(row,'point',true));
    assert.equal(rendered.name,fiction);
    assert.equal(rendered.tagline,line);
    assert.equal(rendered.style.district,'china');
    assert.notEqual(signFor(unpackPlace(row,'actual',false)).tagline,line);
    assert.equal(search.search(line.slice(0,2))[0].name,fiction);
    assert.equal(search.search(fiction)[0].x,x);
  }
  assert.equal(createPlaceIndex(data,false).search('鑊合').length,0);
});
