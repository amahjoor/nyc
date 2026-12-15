import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {FASHION_LOOKS} from '../dist/fashion.js';
import {fashionForMember,designOf,MEMBERS,memberInfo} from '../dist/human-cast.js';
import {tidyPerson,DEFAULT_PERSON} from '../dist/human-designs.js';
import {createHuman} from '../dist/human.js';
import {fittingStock,fittedLook,purchaseStock} from '../dist/shop-stock.js';

const assets=new URL('../dist/human/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('human.json',assets)));
const collection=JSON.parse(readFileSync(new URL('../data/fashion-pieces.json',import.meta.url)));
const slots=['top','bottom','shoes'];

test('every look can be saved and every new piece has a fitted mesh, skin mask and shipped texture',()=>{
  const parts=new Map(manifest.parts.filter(p=>p.kind==='shoes'||p.kind==='garment').map(p=>[p.id,p]));
  const used=new Set();
  for(const {name,clothes} of FASHION_LOOKS){
    const saved=tidyPerson({...DEFAULT_PERSON,...clothes});
    for(const slot of slots){
      const id=clothes[slot],part=parts.get(id);
      assert.equal(slot==='shoes'?part?.kind:part?.slot,slot,name+' / '+id);
      assert.equal(saved[slot],id);
      used.add(id);
    }
  }
  for(const piece of collection){
    const part=parts.get(piece.id);
    assert.ok(used.has(piece.id));
    assert.ok(part?.hidden?.[1]>0,piece.id+' skin mask');
    assert.equal(part.map,'fashion/'+piece.id+'.webp');
    for(const map of [part.map,part.normal].filter(Boolean))assert.ok(existsSync(new URL('tex/'+map,assets)),map);
  }
});

test('the adult cast wears every preset in the intended setting',()=>{
  const seen=new Set();
  for(let id=0;id<MEMBERS;id++){
    const member=memberInfo(id),look=fashionForMember(id);
    if(member.officer||member.child)assert.equal(look,undefined);
    if(!look)continue;
    assert.equal(member.outfit,look.occasion);
    const design=designOf(id,{dials:[]});
    for(const slot of slots)assert.equal(design[slot],look.clothes[slot]);
    seen.add(look);
  }
  assert.equal(seen.size,FASHION_LOOKS.length);
});

test('the fitting catalog sells each piece and remembers a purchased pair of cargos',()=>{
  const shop={kind:'clothes',name:'GU'}, stock=fittingStock(shop);
  for(const piece of collection)assert.ok(stock.some(item=>item.design?.[piece.slot]===piece.id),piece.id);
  const item=stock.find(item=>item.sku==='waxed-cargos');
  const person=fittedLook(DEFAULT_PERSON,item);
  assert.equal(person.bottom,'waxed-cargos');
  assert.equal(person.top,DEFAULT_PERSON.top);
  const sim={room:{place:shop},cash:item.price,buy(i){if(i.price>this.cash)return false;this.cash-=i.price;return true;}};
  assert.equal(purchaseStock(sim,shop,item).paid,item.price);
  assert.equal(purchaseStock(sim,shop,item).paid,0);
  assert.equal(sim.purchases[item.sku],1);
});

test('the offset tee clears the waistband without moving its neckline',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL(name,assets))).buffer;
  const rig=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const human=createHuman(manifest,binary('body.bin'),binary('parts.bin'),rig);
  const top='garment/offset-long-tee',bottom='garment/balloon-trousers';
  const build=wear=>human.build({sex:1,height:1.73,wear},{detail:'close'}).pieces;
  const boot='shoes/foldover-boots';
  const alone=build([top,boot]),paired=build([top,bottom,boot]);
  const bare=alone.find(p=>p.id==='offset-long-tee').position,layered=paired.find(p=>p.id==='offset-long-tee').position;
  let biggest=0;
  for(let i=0;i<bare.length;i+=3){
    const change=Math.hypot(bare[i]-layered[i],bare[i+2]-layered[i+2]);
    assert.ok(Number.isFinite(change));
    if(bare[i+1]>1.4)assert.equal(change,0);
    biggest=Math.max(biggest,change);
  }
  assert.ok(biggest>.005 && biggest<.12,'hem adjusts to the trousers');
  const covered=paired.find(p=>p.id==='foldover-boots').index.length;
  assert.ok(covered>0 && covered<alone.find(p=>p.id==='foldover-boots').index.length,'the trouser cuffs cover the boot shafts');
});

test('jersey binding follows the fitted neckline, both sleeves and hem without changing distant geometry',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL(name,assets))).buffer;
  const motion=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const human=createHuman(manifest,binary('body.bin'),binary('parts.bin'),motion);
  for(const top of ['offset-long-tee','river-survey-tee','gallery-box-tee','auditorium-tee']){
    const stock=manifest.parts.find(p=>p.id===top);
    const count=stock.corners[1],faces=stock.triangles[1];
    for(const [sex,height,detail] of [[0,1.92,'close'],[1,1.55,'near'],[0,1.78,'far']]){
      const {pieces}=human.build({sex,height,wear:['garment/'+top]},{detail});
      const shirt=pieces.find(p=>p.id===top);
      const {position,normal,index,uv,binding,skinIndex,skinWeight}=shirt;
      if(detail==='far'){
        assert.equal(index.length,faces);
        assert.equal(position.length,3*count);
        assert.equal(binding,undefined);
        continue;
      }
      assert.equal(shirt.shellCount,faces);
      assert.equal(binding.length,position.length/3);
      assert.ok(binding.includes(0) && binding.some(d=>d>0 && d<255));
      const loops=[0,0,0,0];
      for(let j=faces;j<index.length;j+=12){
        const a=index[j+1],b=index[j+2];
        // A raw edge and two points on the turn. No gaps can open
        // between them in motion, even at a UV seam.
        assert.ok(a<count && b>=count && b+1<binding.length);
        assert.equal(binding[a],255);
        for(const i of [b,b+1]){
          assert.equal(binding[i],255);
          for(let k=0;k<4;k++){
            assert.equal(skinIndex[i*4+k],skinIndex[a*4+k]);
            assert.equal(skinWeight[i*4+k],skinWeight[a*4+k]);
          }
          for(let k=0;k<2;k++)assert.equal(uv[i*2+k],uv[a*2+k]);
          assert.ok(Math.abs(Math.hypot(...normal.subarray(i*3,i*3+3))-1)<.001);
          const d=Math.hypot(...[0,1,2].map(k=>position[i*3+k]-position[a*3+k]));
          assert.ok(d>.001 && d<.0035);
        }
        const x=position[a*3]/height,y=position[a*3+1]/height;
        loops[y<.64?0:x<-.11?1:x>.11?2:3]++;
      }
      assert.deepEqual(loops,[46,26,26,28],top);
    }
  }
});

test('an opaque tee covers the waist in motion but a hand at the same height stays intact',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL(name,assets))).buffer;
  const motion=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const human=createHuman(manifest,binary('body.bin'),binary('parts.bin'),motion);
  for(const id of [15,21,36,46]){
    const design=designOf(id,human);
    const make=wear=>human.build({...design,wear},{detail:'close',skinOnly:true,speech:true});
    const {pieces,rig}=make(['garment/'+design.top]);
    const skin=pieces[0],trunk=new Set(['spine_01','spine_02','spine_03']);
    const low=rig.bind[rig.index.get('pelvis')].p[1]+.078*rig.height;
    const exposed=body=>new Set(body.index);
    const visible=exposed(skin);
    const bare=make([]).pieces[0];
    let waist=0,fingers=0;
    for(const i of exposed(bare)){
      const bone=rig.bones[bare.skinIndex[4*i]].name;
      const y=bare.position[3*i+1];
      if(trunk.has(bone) && y>low && y<.7*rig.height){
        waist++;
        assert.ok(!visible.has(i),design.top+' / waist');
      }
      if(/^(hand|index|pinky)_/.test(bone)){
        fingers++;
        assert.ok(visible.has(i),design.top+' / fingertips');
      }
    }
    assert.ok(waist>50 && fingers>100);
  }
});

test('the loose shirt falls over the torso without pulling the back, hem or printed graphics out of shape',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL(name,assets))).buffer;
  const motion=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const top='offset-long-tee';
  const pattern=manifest.parts.find(p=>p.id===top);
  const parts=[...manifest.parts,{...pattern,id:'control'}];
  const human=createHuman({...manifest,parts},binary('body.bin'),binary('parts.bin'),motion);
  for(const id of [15,22,32,52]){
    const design=designOf(id,human);
    const fit=shirt=>human.build({...design,top:shirt,wear:['garment/'+shirt]},{detail:'near'})
      .pieces.find(p=>p.slot==='top');
    const {position:before,index}=fit('control'),after=fit(top).position;
    let moved=0;
    for(let i=0;i<before.length;i+=3){
      assert.equal(before[i],after[i]);
      assert.equal(before[i+1],after[i+1]);
      const change=after[i+2]-before[i+2];
      assert.ok(change>=0 && change<.05);
      if(before[i+2]<0 || before[i+1]<.54*design.height)assert.equal(change,0);
      if(change>.003)moved++;
    }
    assert.ok(moved>12);
    const length=(p,a,b)=>Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2]);
    for(let t=0;t<index.length;t++){
      const a=index[t]*3,b=index[t+(t%3===2?-2:1)]*3;
      const delta=Math.abs(length(before,a,b)-length(after,a,b));
      assert.ok(delta<length(before,a,b)*.41+1e-5);
    }
  }
});

test('the denim hems clear loose shirts and each turned cuff follows its own leg',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL(name,assets))).buffer;
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const human=createHuman(manifest,binary('body.bin'),binary('parts.bin'),meta);
  for(const sex of [0,1])for(const weight of [-.87,.2,.93])for(const detail of ['near','close']){
    const {pieces,rig}=human.build({sex,age:31,weight,height:sex?1.57:1.91,
      wear:['garment/repair-cutoffs','garment/relay-polo']},{detail});
    const lower=pieces.find(p=>p.id==='repair-cutoffs'),upper=pieces.find(p=>p.id==='relay-polo');
    const bottom=p=>Math.min(...p.position.filter((x,i)=>i%3===1));
    const hem=bottom(lower);
    assert.ok(bottom(upper)-hem>.08*rig.height);
    const skin=pieces.find(p=>p.kind==='skin'),hip=rig.bind[rig.index.get('pelvis')].p[1];
    // The detailed skin under the shorts must be masked between the
    // hip and the inset ring at the cuff, even at the seam between legs.
    if(detail==='close')for(const i of skin.index){
      const y=skin.position[3*i+1],joint=rig.bones[skin.skinIndex[4*i]].name;
      if(/^thigh_|^pelvis$/.test(joint))assert.ok(y<hem+.09 || y>hip-.049);
    }
    assert.ok(lower.index.every(i=>i<lower.position.length/3));
    assert.ok(lower.uv.every(x=>x>=0 && x<=1));
    const cuffs=[0,0];
    for(let v=0;v<lower.position.length/3;v++){
      const w=v*4;
      const sum=lower.skinWeight.subarray(w,w+4).reduce((a,b)=>a+b,0);
      assert.ok(Math.abs(sum-1)<.0001);
      if(lower.position[3*v+1]>hem+.008)continue;
      const side=Number(lower.position[v*3]>0);
      assert.equal(lower.skinIndex[w],rig.index.get(side?'thigh_l':'thigh_r'));
      assert.equal(lower.skinWeight[w],1);
      cuffs[side]++;
    }
    assert.ok(cuffs.every(n=>n>=32));
  }
});
