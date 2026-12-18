import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {menuFor} from '../dist/menu.js';
import {bakeryStyle} from '../dist/bakehouses.js';
import {noodleHouse} from '../dist/noodle-houses.js';
import {nightRoom} from '../dist/nightlife.js';
import {aliasForPlace, KIND, packPlace, unpackPlace, placeSeed, tenantName} from '../dist/places.js';
import {archiveName, archiveStock} from '../dist/archive-stock.js';
import {ARCHIVE} from '../dist/archive-collection.js';
import {parodyLabel, parodyFabric} from '../dist/business-puns.js';
import {bankIdentity} from '../dist/bank.js';

test('storefronts, map names and saved branch identities agree in both editions',()=>{
  for(const [name, alias] of [['LIFE TIME','Lift Time'],['Planet Fitness','Planet Fatness'],['Bank of America','Bank of A-merry-cash'],['ADIDAS','Daddydas'],['BALENCIAGA','Baloneyagah']]){
    const kind=name==='Bank of America'?'bank':name==='ADIDAS'||name==='BALENCIAGA'?'clothes':'gym';
    const row=[21,47,KIND[kind].index,name,123,800,''];
    const real=unpackPlace(row,'1,2:9',false), pun=unpackPlace(row,real.id,true);
    assert.equal(real.name,name);assert.equal(pun.name,alias);assert.equal(real.id,pun.id);
    assert.equal(aliasForPlace(name,KIND[kind],21,47),pun.name);
    assert.deepEqual(packPlace(pun),row);
    if(kind==='bank') assert.equal(bankIdentity(pun).key,'fictional-bank');
    if(kind==='clothes')assert.deepEqual(archiveStock(pun),archiveStock(real));
  }
  const row=[1,2,KIND.library.index,'NYPL'];
  assert.deepEqual(unpackPlace(row,'L',true),unpackPlace(row,'L',false));
  assert.ok(unpackPlace([1,2,KIND.pizza.index,''],'A',true).name);
});
test('independent place names follow the source at every address, including the Mercer corner',()=>{
  for(const [kind,source,sign] of [
    ['mediterranean','ANTIQUE GARAGE','Antique Garbanzo'],
    ['parking','RL MERCER STREET','RL Merger Street'],
    ['american','ODD SISTER','Odd Sizzter'],
    ['mexican','La Esquina','La Esquinoa'],
    ['chinese','Wo Hop','Wok Hop'],
    ['italian','Rubirosa','Rubirosauce'],
    ['bakery','Tous Les Jours','Tous Les Fours'],
    ['pizza',"Joe's Pizza",'Joe’s Piece-a'],
  ]){
    assert.equal(aliasForPlace(source,KIND[kind],18,224),sign);
    assert.equal(aliasForPlace(source.toLowerCase(),KIND[kind],7300,-105),sign);
  }
  for(const name of ['Oliva Mercato','La Panadería del Sol','永樂麵家','Ҡояш','지수','小店','A.B.','123']){
    const at=(x,z)=>aliasForPlace(name,KIND.bakery,x,z);
    assert.equal(at(15,17),at(212,-3));
    assert.notEqual(at(15,17),name);
    assert.doesNotMatch(at(15,17),/ on [A-Z]/);
  }
});

test('every wardrobe house has a fictional label and every replaced print is local',()=>{
  assert.equal(parodyLabel('Raf Simons × Rick Owens × Nike'),'Rough Simmons × Brick Owns × Sike');
  for(const piece of ARCHIVE)assert.notEqual(archiveName(piece,true),archiveName(piece,false),piece.id);
  const source=new URL('../dist/human/',import.meta.url);
  const {parts}=JSON.parse(readFileSync(new URL('human.json',source)));
  for(const part of parts.filter(p=>p.map?.startsWith('archive/'))){
    const result=parodyFabric(part);
    assert.equal(part.id,result.id);assert.equal(result.normal,null);
    assert.match(result.map,/^fictional\//);
    assert.ok(existsSync(new URL('tex/'+result.map,source)),result.map);
    if(part.id==='supreme-box-logo-hoodie')assert.equal(result.map,'fictional/subordinate.png');
  }
});

test('rewriting the sign keeps the tenant, floor plan seed and kitchen specials intact',()=>{
  for(const [kind,name,choose,style] of [
    ['donuts','DUNKIN',bakeryStyle,'commuter'],['bagels','BLACK SEED BAGELS',bakeryStyle,'hearth'],
    ['japanese','HIROHISA',noodleHouse,'hinoki'],['bar','SMALL WINE BAR',nightRoom,'cellar'],
    ['club','PALLADIUM TIMES SQUARE',nightRoom,'dance'],['coffee','MAMAN'],['chinese','WO HOP'],
    ['parking','RL MERCER STREET'],['bakery',''],['fruitstand',''],
  ]){
    const row=[32,-7,KIND[kind].index,name,14,780,''];
    const original=unpackPlace(row,'test',false),edited=unpackPlace(row,'test',true);
    assert.notEqual(edited.name,original.name);
    assert.equal(tenantName(edited),name);
    assert.equal(placeSeed(edited),placeSeed(original),name);
    assert.deepEqual(menuFor(edited),menuFor(original),name);
    if(choose)for(let i=0;i<17;i++)assert.equal(choose(edited,i*179),style,name);
  }
});

test('chain spelling, shared counters and independent businesses remain distinguishable',()=>{
  const sign=(name,k)=>aliasForPlace(name,KIND[k],465,17);
  for(const [k,a,b] of [
    ['coffee','Prêt à Manger','PRET A MANGER'],['coffee','Gregory’s Coffee','GREGORYS COFFEE'],
    ['burgers','McDonald’s','MCDONALDS'],['pizza','Domino’s','DOMINOS PIZZA'],
    ['sandwiches','CHOP’T','CHOPT CREATIVE SALAD'],['pharmacy','CVS','CVS / PHARMACY'],
  ])assert.equal(sign(a,k),sign(b,k),a);
  for(const [k,name,preserve] of [
    ['bodega','McDonald Ave Deli & Juice Bar',/mcdonald/i],['salon','H&M Pretty Spa',/pretty/i],
    ['pizza','Zara Pizza',/zara/i],['nails','Wendy’s Star Nail',/wendy/i],
    ['bodega','Domino Marketplace',/domino/i],['bar','AT&T Sports Lounge',/lounge/i],
  ])assert.match(sign(name,k),preserve,name);
  assert.doesNotMatch(sign('Bagel Supreme','bagels'),/subordinate/i);
  assert.equal(sign("Dunkin' / Baskin Robbins",'donuts'),sign('Dunkin','donuts')+' & '+sign('Baskin Robbins','icecream'));
  assert.equal(sign('Metro by T-Mobile','phones'),'Metro by '+sign('T-Mobile','phones'));
  assert.notEqual(sign('Best Buy','liquor'),sign('Best Buy','electronics'));
});

test('local chains share authored names across punctuation, accents and licensing categories',()=>{
  for(const [names,sign] of [
    [['Los Tacos No.1','Los Tacos No. 1'],'Los Tacos No. Juan'],
    [['La Pecora Bianca','LA PECORA BIANCA'],'La Pecora Stanca'],
    [['Pollo Campero','POLLO CAMPERO'],'Pollo Campeón'],
    [['Crown Fried Chicken Pizza','CROWN FRIED CHICKEN & PIZZA'],'Crown Fried Chick-Inn & Pizza'],
    [['Häagen-Dazs','HAAGEN DAZS'],'Häagen-Dazzle'],
    [['Wing Stop','Wingstop'],'WingPitstop'],
    [['Barnes & Noble','BARNES&NOBLE'],'Barnes & Novels'],
    [['Chick Fil A','CHICK-FIL-A'],'Chick Delay'],
    [["Lev’s Auto Repair","LEVS AUTO REPAIR"],'Lev’s Auto-Matic Repair'],
    [['Pies ’n’ Thighs','PIES N THIGHS'],'Pies ’n’ Highs'],
    [['Qahwah House','QAHWAH HOUSE'],'Qahwah Haus'],
  ]){
    assert.equal(aliasForPlace(names[0],KIND.coffee,35,9),sign);
    assert.equal(aliasForPlace(names[1],KIND.american,-1780,65),sign);
  }
});

test('trade-only permits get local signs while named tenants keep their names at any address',()=>{
  for(const [kind,raw] of [['fruitstand',''],['pharmacy','STORE'],['salon','Salon'],['laundromat','LAUNDROMAT'],['bar','N/A'],['barber','Barber Shop'],['liquor','Wine&Liquors']]){
    const names=new Set();
    for(let i=1;i<=60;i++){
      const row=[i*11-340,i*3,KIND[kind].index,raw,0,0,''];
      const sign=unpackPlace(row,'p'+i,true);
      assert.equal(sign.name,aliasForPlace(raw,KIND[kind],row[0],row[1]));
      assert.deepEqual(packPlace(sign),row);
      assert.doesNotMatch(sign.name,/N\/A| on .* (Avenue|Street|Hill|Rise)$/i);
      names.add(sign.name);
    }
    assert.ok(names.size>30,kind+' '+names.size);
  }
  for(const [kind,name] of [['laundromat','Lucky Laundromat'],['bar','Crooked Bar'],['salon','Cut Above Salon']]){
    assert.equal(aliasForPlace(name,KIND[kind],4,18),aliasForPlace(name,KIND[kind],200,406),name);
  }
});

test('local wordplay preserves the proprietor, articles, accents and trade context',()=>{
  for(const [name,kind,expected] of [
    ['TAQUERIA LA HACIENDA','mexican','Taco Quería La Hacienda'],
    ['Taquería La Hacienda','mexican','Taco Quería La Hacienda'],
    ['La Casa del Pan','bakery','La Masa del Pan'],
    ['Le Petit Parisien','coffee','L’Appétit Parisien'],
    ['Chez Joséphine','french','Chai Joséphine'],
    ['Spiga Ristorante','italian','Spiga RistorArte'],
    ['Trattoria Azzurra','italian','Attrattoria Azzurra'],
    ['A & J Peluquería','salon','A & J Pelo Quería'],
    ['Mi Carnicería','bodega','Mi Carne Sería'],
    ['Ora La Casa De Las Flores','coffee','Flora La Casa de las Flores'],
    ['Ora La Casa De Las Flores','florist','Flora La Casa de las Flores'],
  ])assert.equal(aliasForPlace(name,KIND[kind],-43,127),expected,name);
  assert.doesNotMatch(aliasForPlace('La Casa de Sue',KIND.barber,0,0),/Masa/i);
  assert.doesNotMatch(aliasForPlace('Staff Cafeteria',KIND.american,0,0),/Teoría/);
});
