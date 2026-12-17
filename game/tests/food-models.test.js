import test from 'node:test';
import {coffeeVessel} from '../dist/drink-motion.js';
import { Box3,Matrix4,Quaternion,Scene,Triangle,Vector3 } from '../dist/vendor/three.module.min.js';
import { carriedItems,createContainerTosses } from '../dist/carried-items.js';
import { dishes } from '../dist/food-dishes.js';
import { kitchen } from '../dist/food-kit.js';
import { orangeBag } from '../dist/food-fruit.js';
import { drink } from '../dist/food-drinks.js';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { KINDS } from '../dist/places.js';
import { menuFor } from '../dist/menu.js';
import { foodId,pantryItem,heldFood } from '../dist/shopping.js';
import { servingFor,portionKey } from '../dist/food-catalog.js';
import { servingGeometry } from '../dist/serving-models.js';
import { packageGeometry } from '../dist/grocery-models.js';

const hash=geo=>createHash('sha256').update(Buffer.from(geo.attributes.position.array.buffer)).update(Buffer.from(geo.attributes.color.array.buffer)).digest('hex');
test('every food and drink in the city menus has buildable full, partial and empty models',()=>{
  const tested=new Set();
  for(const {id:kind} of KINDS)for(const item of menuFor({kind})){
    const edible=['meal','pep','drink'].includes(item.effect) || ['Bottle of wine','Loaf of rye'].includes(item.name);
    if(item.effect==='pantry'){
      assert.equal(heldFood(pantryItem(item.product)),item.product);
      assert.ok(packageGeometry(item.product).attributes.position.count>0);
    }
    if(!edible || ['Pre-roll','Day pass'].includes(item.name))continue;
    const id=foodId({kind},item),food=pantryItem(id),key=item.product||servingFor(item);
    assert.ok(key && food,kind+' '+item.name);assert.equal(heldFood(food),key);
    if(tested.has(key))continue;tested.add(key);
    const shapes=new Set();
    for(const level of [2,1,0]){
      const geo=item.product?packageGeometry(key,false,level):servingGeometry(portionKey(key,level));
      geo.computeBoundingBox();const {min,max}=geo.boundingBox;
      assert.ok([min.x,min.y,min.z,max.x,max.y,max.z].every(Number.isFinite),key);
      assert.ok(max.y-min.y>.002 && max.x-min.x>.015 && max.x-min.x<.50,key);
      shapes.add(hash(geo));
    }
    assert.equal(shapes.size,3,item.name+' has three physically distinct serving states');
  }
  assert.ok(tested.size>90);
  assert.equal(servingFor('Two slices and a soda'),'plate-pizza-combo');
  assert.equal(servingFor('Cover charge'),null);
  assert.equal(heldFood(pantryItem('meal-seafood-dinner')),'plate-grilled-salmon');
  assert.equal(heldFood(pantryItem('meal-kosher-1')),'plate-pastrami');
  assert.equal(heldFood(pantryItem('meal-bbq-lunch-special')),'plate-bbq-ribs');
});

test('orange bag net clears the fruit in both filled states',()=>{
  const triangle=new Triangle(),closest=new Vector3();
  for(const [level,count] of [[2,5],[1,2]]){
    const bench=kitchen('plate-oranges',level);
    orangeBag(bench);
    const oranges=bench.parts.filter(part=>!part.ware && part.top-part.bottom>4);
    const bag=bench.parts.filter(part=>part.ware);
    assert.equal(oranges.length,count);
    for(const orange of oranges){
      const center=new Vector3(orange.cx,(orange.top+orange.bottom)/2,orange.cz);
      let radius=0,clearance=Infinity;
      for(let i=0;i<orange.pos.length;i+=3)radius=Math.max(radius,center.distanceTo(closest.fromArray(orange.pos,i)));
      for(const part of bag)for(let i=0;i<part.count;i+=3){
        const offset=j=>3*(part.idx?part.idx[i+j]:i+j);
        triangle.a.fromArray(part.pos,offset(0));triangle.b.fromArray(part.pos,offset(1));triangle.c.fromArray(part.pos,offset(2));
        if(triangle.getArea()<1e-8)continue;
        clearance=Math.min(clearance,center.distanceTo(triangle.closestPointToPoint(center,closest)));
      }
      assert.ok(clearance>=radius,`bag level ${level} penetrates the orange at ${orange.cx}, ${orange.cz}`);
    }
  }
});

test('each sip lowers wine inside the same glass',()=>{
  const glass=[],surface=[];
  for(const amount of [1,.75,.5,.25,0]){
    const bench=kitchen('drink-red-wine',amount?2:0,amount);
    drink(bench,'red-wine');
    glass.push(bench.parts.filter(part=>part.ware).map(part=>part.pos));
    surface.push(bench.parts.find(part=>!part.ware)?.top||0);
  }
  for(let i=1;i<surface.length;i++){
    assert.deepEqual(glass[i],glass[0]);
    assert.ok(surface[i]<surface[i-1]);
  }
});

test('successive bites cut into the same doughnut without moving what is untouched',()=>{
  let edge=Infinity,back;
  for(const level of [2,4/3,2/3]){
    const {position}=servingGeometry(portionKey('plate-doughnut',level)).attributes;
    let left=Infinity,right=-Infinity;
    for(let i=0;i<position.count;i++){
      if(position.getY(i)<.015)continue;
      left=Math.min(left,position.getX(i));
      right=Math.max(right,position.getX(i));
    }
    back??=left;
    assert.equal(left,back);
    assert.ok(Number.isFinite(right) && right<edge);
    edge=right;
  }
});

test('the same bottle shows four distinct liquid levels and keeps its label',()=>{
  let last=Infinity;
  const label=[];
  for(const level of [2,1.5,1,.5,0]){
    const {position,color,uv}=packageGeometry('grocery-water',false,level).attributes;
    let height=0;
    const printed=[];
    for(let i=0;i<position.count;i++){
      if(Math.abs(color.getW(i)-.68)<.01)height=Math.max(height,position.getY(i));
      if(uv.getX(i)!==uv.getX(0)||uv.getY(i)!==uv.getY(0))printed.push(position.getX(i),position.getY(i),position.getZ(i));
    }
    assert.ok(height<last);
    last=height;label.push(printed);
  }
  assert.ok(label[0].length>0);
  for(const printed of label.slice(1))assert.deepEqual(printed,label[0]);
});

test('a tossed wrapper stops at the shop wall and lands on the counter in that room',()=>{
  const scene=new Scene(),tosses=createContainerTosses(scene,1,()=>0,()=>false);
  const room={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:5,depth:3,floor:10,place:{id:'bakery'},
    things:[{solid:true,a:0,b:2.4,w:2,d:1.2,h:.8}]};
  tosses.toss('plate-togo-doughnut@0',new Vector3(0,11.2,1.6),0,room);
  const wrapper=scene.children[0];
  for(let i=0;i<120;i++)tosses.update(1/60,room);
  assert.ok(wrapper.position.z>2.8 && wrapper.position.z<=3);
  assert.ok(Math.abs(wrapper.position.y-10.8)<.02);
  tosses.update(1/60,null);assert.equal(wrapper.visible,false);
  tosses.update(1/60,room);assert.equal(wrapper.visible,true);
});

test('takeout uses different ware for pastries, entrees and pies while slice orders retain their paper plates',()=>{
  for(const level of [2,1,0]){
    const model=(style,packed)=>hash(servingGeometry(portionKey((packed?'plate-togo-':'plate-')+style,level)));
    for(const style of ['doughnut','pasta','wonton-soup','pizza-margherita'])assert.notEqual(model(style,true),model(style,false),style);
    for(const style of ['pizza','pizza-pepperoni','pizza-white','pizza-sicilian','pizza-combo'])assert.equal(model(style,true),model(style,false),style);
  }
  assert.match(pantryItem('empty-togo-meal-pizza-slice').name,/paper plate/);
  assert.match(pantryItem('empty-togo-meal-pizza-margherita-pie').name,/pizza box/);
});

test('empty hand props stay out of the colour and shadow passes between uses',()=>{
  const held=carriedItems(2);
  const visible=()=>held.group.children.filter(m=>m.visible);
  try{
    assert.ok(held.ensure('folio-1'));
    assert.equal(visible().length,0);
    held.add('fork',new Vector3(),0);
    held.add('fork',new Vector3(1,0,0),0);
    assert.ok(visible().length);
    assert.ok(visible().every(m=>m.name==='fork' && m.count===2));
    held.begin();
    assert.equal(visible().length,0);
    held.add('folio-1',new Vector3(),0);
    assert.ok(visible().length);
    assert.ok(visible().every(m=>m.name==='folio-1' && m.count===1));
    held.begin();
    assert.equal(visible().length,0);
    assert.ok(held.group.children.every(m=>m.count===0));
  }finally{held.dispose();}
});

test('a tumbling paper cup hits the pavement once, spreads a stain and then sleeps',()=>{
  let landing;
  for(const hz of [15,30,60,120]){
    const scene=new Scene(),sounds=[],bounds=new Box3();
    let queries=0;
    const throws=createContainerTosses(scene,1,()=>{queries++;return 5;},()=>false,(_,full)=>sounds.push(full));
    const grip=new Vector3(0,6.2,0);
    throws.dropCup({grip,rotation:new Quaternion(),vx:-1.37,vz:1.264,vy:-.45});
    const cup=scene.getObjectByName('Paper cup');
    assert.ok(Math.abs(cup.position.y+.108*.448-grip.y)<1e-6);
    throws.update(.1,{place:{id:'inside'}});
    throws.update(0,null);
    assert.equal(queries,0);
    for(let i=0;i<hz*2;i++){
      throws.update(1/hz,null);
      assert.ok(bounds.setFromObject(cup,true).min.y>=5);
    }
    assert.deepEqual(sounds,[true]);
    assert.equal(cup.geometry,servingGeometry('cup@0'));
    assert.ok(queries<100);
    const stain=scene.getObjectByName('Spilt coffee');
    assert.ok(stain.count>=10 && stain.frustumCulled);
    assert.ok(Math.abs(stain.boundingSphere.center.y-5)<.01);
    const prior=queries,version=stain.instanceMatrix.version;
    throws.update(.1,null);
    assert.equal(queries,prior);
    assert.equal(stain.instanceMatrix.version,version);
    if(landing)assert.ok(landing.distanceTo(cup.position)<.004);
    landing=cup.position.clone();
    let disposed=false;
    stain.addEventListener('dispose',()=>disposed=true);
    for(let i=0;i<16;i++)throws.toss('cup@0',grip,.5,null);
    assert.ok(disposed);
    assert.equal(scene.children.length,16);
    for(let i=0;i<hz*2;i++)throws.update(1/hz,null);
    assert.equal(scene.getObjectByName('Spilt coffee'),undefined);
    assert.equal(sounds.filter(full=>!full).length,16);
    const empty=scene.getObjectByName('Thrown container');
    assert.equal(empty.userData.item,'cup@0');
    assert.ok(empty.position.z>1.5 && empty.position.y<5.1);
  }
});

test('partial noodle and rice dishes settle lower and draw inward on both sides',()=>{
  for(const key of ['pasta','alfredo','lo-mein','fried-rice']){
    let height=Infinity,width=Infinity;
    for(const amount of [1,2/3,1/3]){
      const k=kitchen('plate-'+key,2,amount);
      dishes[key](k);
      const food=k.parts.filter(p=>!p.ware);
      const top=Math.max(...food.map(p=>p.top));
      const a=Math.min(...food.map(p=>p.minX)),b=Math.max(...food.map(p=>p.maxX));
      assert.ok(a<0 && b>0 && !k.bites);
      assert.ok(top<height && b-a<width,key+' '+amount);
      height=top;width=b-a;
    }
  }
});

test('utensils have one surface per instance with stable normals and two independently held sticks',()=>{
  const held=carriedItems(2);
  try{
    const p=new Vector3();
    held.begin();
    for(const name of ['fork','prepSoupSpoon','prepPorcelain','prepChopstick','prepBroth']){
      held.add(name,p,0);
      if(name==='prepChopstick')held.add(name,p,.1);
      const parts=held.group.children.filter(mesh=>mesh.name===name && mesh.visible);
      assert.equal(parts.length,1,name);
      const {geometry,count}=parts[0];
      assert.equal(count,name==='prepChopstick'?2:1);
      const {normal,position}=geometry.attributes;
      assert.ok(geometry.index.count<3600 && position.count===normal.count);
      geometry.computeBoundingBox();
      const {min,max}=geometry.boundingBox;
      assert.ok(max.y-min.y<.24);
      for(let i=0;i<normal.count;i++)
        assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5);
    }
  }finally{held.dispose();}
});

test('the milk pattern follows the surface and clears the inside of the cup',()=>{
  for(const key of ['latte','matcha']){
    const k=kitchen(key);
    drink(k,key);
    const [liquid,...pattern]=k.parts.filter(p=>!p.ware);
    const top=Math.max(...liquid.pos.filter((_,i)=>i%3===1));
    assert.ok(pattern.length);
    for(const {pos} of pattern)for(let i=0;i<pos.length;i+=3){
      assert.ok(Math.hypot(pos[i],pos[i+2])<3.93);
      assert.ok(pos[i+1]>top-.069 && pos[i+1]<top+.1);
    }
    const half=kitchen(key,1);
    drink(half,key);
    assert.ok(half.parts.filter(p=>!p.ware).every(p=>p.pos.every((n,i)=>i%3!==1 || n<top*.61)));
  }
});

test('hot drinks share steam above the actual rim, leaving no wisp on a saucer or empty cup',()=>{
  for(const centred of [true,false]){
    const batch=carriedItems(5,false,centred),where=new Vector3(-231,8.216,1080);
    try{
      const pick=()=>batch.group.getObjectByName('Steam over drinks');
      for(const key of ['rest-drink-espresso','drink-latte@0','drink-iced-coffee','drink-beer'])batch.add(key,where,0);
      assert.equal(pick(),undefined);
      const mug=coffeeVessel('drink-latte');
      batch.add('drink-latte',where,.62);
      batch.add('drink-latte@1',where,.71);
      assert.equal(pick().count,2);
      const high=new Matrix4(),lower=new Matrix4();
      pick().getMatrixAt(0,high);pick().getMatrixAt(1,lower);
      const y=where.y+mug.height*(centred?1-mug.grip:1);
      assert.ok(Math.abs(high.elements[13]-y)<.005);
      assert.ok(lower.elements[10]<high.elements[10]);
      assert.equal(pick().material.depthWrite,false);
      batch.begin();
      assert.equal(pick().visible,false);
      assert.equal(pick().count,0);
    }finally{batch.dispose();}
  }
});

test('a shared drink pivots at the palm without shifting the local surface',()=>{
  const batch=carriedItems(6,true,true);
  const palm=new Vector3(73.2,1.355,-237.83);
  const axis=new Vector3(1,0,-.4).normalize(),rot=new Quaternion().setFromAxisAngle(axis,.88);
  const scale=new Vector3(.96,.95,1.04);
  try{
    for(const key of ['drink-iced-coffee','drink-thai-tea@1','drink-cappuccino','drink-latte','mug']){
      const cup=coffeeVessel(key),matrix=new Matrix4();
      batch.add(key,palm,0,rot,null,scale);
      const mesh=batch.group.getObjectByName(key);
      const shared=servingGeometry(cup.saucer?key.replace('drink-','drink-hand-'):key);
      assert.ok(mesh.geometry===shared,key);
      mesh.getMatrixAt(0,matrix);
      const at=new Vector3(0,cup.height*cup.grip,0).applyMatrix4(matrix);
      assert.ok(at.distanceTo(palm)<.00002,key);
      const top=new Vector3(0,cup.height,0).applyMatrix4(matrix);
      const rim=new Vector3(0,cup.height*(1-cup.grip),0).multiply(scale).applyQuaternion(rot).add(palm);
      assert.ok(top.distanceTo(rim)<.00002,key);
    }
  }finally{batch.dispose();}
});

test('lifting a cup leaves the saucer and keeps the same contents in the same place',()=>{
  for(const key of ['cappuccino','espresso','tea','hk-milk-tea','iced-coffee','latte']){
    for(const fill of ['','@1','@0']){
      const table=servingGeometry('drink-'+key+fill);
      const hand=servingGeometry('drink-hand-'+key+fill);
      const rest=table.userData.resting??0;
      const a=table.attributes.position.array.subarray(3*rest),b=hand.attributes.position.array;
      assert.equal(a.length,b.length);
      for(let i=0;i<b.length;i++){
        const lift=rest && i%3===1?.003:0;
        assert.ok(Math.abs(a[i]-b[i]-lift)<1e-6,key+fill);
      }
    }
  }
});

test('cocoa rests on the foam and thins out with each sip',()=>{
  let count=Infinity;
  for(const amount of [1,.5,.25,0]){
    const k=kitchen('drink-cappuccino',amount?2:0,amount);
    drink(k,'cappuccino');
    const flecks=k.parts.filter(p=>p.count===6);
    assert.ok(flecks.length<count);
    count=flecks.length;
    for(const f of flecks){
      const h=f.top-k.top(f.cx,f.cz);
      assert.ok(h>0 && h<.041);
    }
  }
  assert.equal(count,0);
});

test('a tapered glass and its contents follow the outside contour down to the foot',()=>{
  for(const [kind,part,foot,start,end,rim] of [
    ['martini',1,7,.4,11.6,5.6],
    ['champagne',1,8,.4,9.5,1.9],
    ['red-wine',1,8,.4,8.6,3],
    ['cocktail',1,7,.4,7.6,3.2]
  ]){
    for(const amount of [1,.5,.125]){
      const k=kitchen(kind,2,amount);
      drink(k,kind);
      for(const {pos} of k.parts.slice(part,part+2)){
        for(let i=0;i<pos.length;i+=3){
          const h=pos[i+1];
          if(h<foot || h>end)continue;
          const outer=start+(rim-start)*(h-foot)/(end-foot);
          assert.ok(Math.hypot(pos[i],pos[i+2])<=outer+.001,kind);
        }
      }
    }
  }
});

test('a takeaway cone keeps its full waffle and sleeve as the scoop disappears',()=>{
  const bounds=key=>{
    const mesh=servingGeometry(key);
    mesh.computeBoundingBox();
    return mesh.boundingBox;
  };
  const empty=bounds('plate-togo-cone@0'),full=bounds('plate-togo-cone');
  assert.ok(empty.max.y>.155 && empty.max.y<.162);
  assert.ok(full.max.y>empty.max.y+.05);
  assert.ok(bounds('plate-cone').max.y<full.max.y-.045);
  const rim=key=>{
    const pos=servingGeometry(key).attributes.position;
    const radii=[];
    for(let i=0;i<pos.count;i++){
      if(pos.getY(i)<.004)radii.push(Math.hypot(pos.getX(i),pos.getZ(i)));
    }
    return Math.max(...radii);
  };
  assert.ok(rim('plate-togo-cone')>.01);
  assert.equal(rim('plate-togo-cone@0'),rim('plate-togo-cone'));
});

test('china strikes the counter, glass hits a wall, and fragments settle in only the originating room',()=>{
  const room={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:5,depth:5,floor:10,place:{id:'bakery'},
    things:[{solid:true,a:0,b:3,w:2,d:1.8,h:.8}]};
  for(const [key,material,z] of [['plate-pasta@0','ceramic',.25],['drink-red-wine@0','glass',4.4],
    ['nyc-mug-4','ceramic',4.6],['mug@0','ceramic',4.6],['plate-pizza@0',null,4.6],['plate-togo-pasta@0',null,4.6]]){
    const scene=new Scene(),hits=[];
    const thrown=createContainerTosses(scene,1,()=>0,()=>false,(at,full,kind)=>hits.push({at,kind}));
    thrown.toss(key,new Vector3(0,11.2,z),0,room);
    for(let i=0;i<120;i++)thrown.update(1/60,room);
    const mesh=scene.children[0];assert.ok(mesh,key);
    if(!material){assert.equal(hits.length,0,key);assert.equal(mesh.name,'Thrown container');continue;}
    assert.equal(hits.length,1,key);
    assert.equal(hits[0].kind,material);
    assert.ok(mesh.isInstancedMesh && mesh.count>=8);
    assert.equal(mesh.name,'Broken '+material);
    assert.ok(mesh.layers.isEnabled(1));
    if(z<1)assert.ok(Math.abs(mesh.position.y-10.8)<.03);
    else assert.ok(mesh.position.z<=5 && mesh.position.y>11);
    for(let i=0;i<mesh.count;i++){
      const m=new Matrix4();mesh.getMatrixAt(i,m);
      const p=new Vector3().setFromMatrixPosition(m).add(mesh.position);
      assert.ok(p.z>=0 && p.z<=5 && p.y>=10 && p.y<10.81,key);
    }
    thrown.update(.05,null);assert.ok(!mesh.visible);
    thrown.update(.05,room);assert.ok(mesh.visible);
    thrown.update(15,null);assert.equal(scene.children.length,0);
  }
});
