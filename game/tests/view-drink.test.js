import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHuman} from '../dist/human.js';
import {MeshStandardMaterial,Vector3,Group} from '../dist/vendor/three.module.min.js';
import {setHandSource,viewHand} from '../dist/view-hand.js';
import {coffeeVessel,vesselGrip,sleeveWrist} from '../dist/drink-motion.js';
import {holdViewDrink} from '../dist/view-drink.js';
import {packedDrink,paperRadius,paperSleeve} from '../dist/drink-profile.js';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
  binary('human/parts.bin'),JSON.parse(read('motion.json')));
const material=new MeshStandardMaterial();
function player(height){
  const body=human.build({height},{detail:'close'});
  setHandSource(body,body.pieces.map(p=>({name:p.kind+'/'+p.id,material})));
  return body.rig;
}

// Use the skinned palm and fingertips, not the bone origins inside them.
function contacts(hand,cup,id){
  const p=packedDrink(id),mesh=hand.group.children[0];
  const skin=mesh.geometry.attributes.skinIndex,pt=new Vector3(),nearest={};
  const names=mesh.skeleton.bones.map(b=>b.name.split('_')[0]);
  for(let i=0;i<skin.count;i++){
    const digit=names[skin.getX(i)];
    if(digit==='lowerarm')continue;
    mesh.getVertexPosition(i,pt);
    mesh.localToWorld(pt);cup.worldToLocal(pt);
    const y=pt.y*100;
    const band=p.paper && y>(p.h-.96)*.283 && y<(p.h-.96)*.692;
    const r=p.paper?paperRadius(p,y)+(band?paperSleeve:0):3.2+.1*(y-.25);
    const d=Math.max(Math.hypot(pt.x,pt.z)-.01*r,-pt.y,pt.y-(p.paper?.01*p.h:.13));
    nearest[digit]=Math.min(nearest[digit]??Infinity,d);
  }
  for(const digit of ['thumb','index','middle','ring','pinky','hand']){
    const gap=nearest[digit];
    assert.ok(gap>-.003,[id,digit,gap].join(' '));
    // The pinky can curl underneath the short espresso cup.
    if(digit!=='hand' && (digit!=='pinky'||id!=='espresso'))
      assert.ok(gap<.003,[id,digit,gap].join(' '));
  }
}

test('the hand surface fits tapered hot and cold drinks on either side across builds',()=>{
  for(const height of [1.45,1.56,1.76,1.93,2.1]){
    const rig=player(height);
    for(const side of ['l','r']){
      const hand=viewHand(side),cup=new Group();cup.add(hand.group);
      for(const id of ['iced-coffee','coffee','espresso']){
        const v=coffeeVessel('drink-togo-'+id);
        const fingers=vesselGrip(rig,v,side);
        hand.pose(fingers,'hand_'+side);
        hand.group.quaternion.fromArray(sleeveWrist(side==='l'?1:-1));
        hand.group.position.fromArray(fingers.offset).negate().applyQuaternion(hand.group.quaternion);
        hand.group.position.y+=v.height*v.grip;
        cup.updateMatrixWorld(true);
        contacts(hand,cup,id);
      }
      hand.dispose();
    }
  }
});

test('first person keeps the grip fixed, turning the straw, lid or rim to the same contact point',()=>{
  const hand=viewHand('l'),cup=new Group(),place=holdViewDrink(cup,hand);
  cup.add(hand.group);
  const target=new Vector3(0,-.037,-.134);
  for(const h of [1.7,1.91]){
    const rig=player(h);
    for(const key of ['drink-togo-latte','drink-togo-iced-coffee','drink-beer','drink-espresso','mug','drink-water']){
      const v=coffeeVessel(key);
      let grip,angle;
      for(const t of [0,.3,.65,1,.7,0]){
        assert.ok(place(v,t));
        cup.updateMatrixWorld(true);
        assert.equal(hand.rig,rig);
        grip??=hand.group.position.clone();angle??=hand.group.quaternion.clone();
        assert.ok(hand.group.position.distanceTo(grip)<.00001);
        assert.ok(hand.group.quaternion.angleTo(angle)<.00001);
        if(t===1){
          const edge=v.straw?new Vector3(...v.straw):new Vector3(0,v.height,-v.radius);
          assert.ok(cup.localToWorld(edge).distanceTo(target)<.001,key);
          if(v.straw)assert.ok(cup.rotation.x<.23,'the lid stays nearly level');
          if(key.startsWith('drink-togo-'))contacts(hand,cup,key.slice(11));
        }
      }
      assert.equal(place(null,0),false);
      hand.pose('pinch','index_03_l');
    }
  }
  hand.dispose();
});
