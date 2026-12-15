import test from 'node:test';
import assert from 'node:assert/strict';
import {Triangle,Vector3} from '../dist/vendor/three.module.min.js';
import {buildRoom,planRoom} from '../dist/interiors.js';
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
        assert.ok(setting.face[0]*seat.da+setting.face[1]*seat.db<0,label);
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

test('a pair of chopsticks stays in the hand across changes of plate geometry',()=>{
  const place={id:'takeout',name:'Noodle Garden',kind:'chinese'};
  const plan=planRoom({place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,skew:.19,width:7},(x,z)=>z<=0 && z>=-12);
  const group=buildRoom(plan,0,{streetView:true});
  group.position.y=4.7;
  try{
    const seat=plan.seats.find(s=>tableForSeat(plan,s)),table=tableForSeat(plan,seat);
    for(const name of ['Chicken lo mein','Pork fried rice','Ramen']){
      const item={name};
      const setting=diningPlace(plan,4.7,table,seat,item);
      group.userData.mealAt(table,true,item,2,setting);
      const plate=group.children.find(o=>o.name==='Served plate' && o.visible);
      const tool=group.userData.utensilAt(table,setting);
      assert.ok(tool,name);
      assert.ok(setting.y>4.7+table.h);
      assert.ok(tool.tip.y>setting.y-.04);
      assert.ok(Math.hypot(tool.tip.x-setting.x,tool.tip.z-setting.z)<.19);
      assert.equal(plate.geometry.drawRange.count,Infinity);
      tool.hold(true);
      let prior=Infinity;
      for(const amount of [2,4/3,2/3,0]){
        group.userData.mealRemaining(table,item,amount,setting);
        if(name!=='Ramen' && amount>0)assert.ok(setting.y<prior,'dipping into '+name);
        if(amount===0)assert.equal(setting.y,prior,'last lift stays steady');
        prior=setting.y;
        const {geometry}=plate;
        const p=geometry.attributes.position;
        assert.ok(geometry.drawRange.count<p.count);
        const grip=new Vector3().copy(tool.grip).sub(group.position),tri=new Triangle(),point=new Vector3();
        let gap=Infinity;
        for(let i=geometry.drawRange.count;i<p.count;i+=3){
          tri.a.fromBufferAttribute(p,i);tri.b.fromBufferAttribute(p,i+1);tri.c.fromBufferAttribute(p,i+2);
          if(!tri.getArea())continue;
          gap=Math.min(gap,tri.closestPointToPoint(grip,point).distanceTo(grip));
        }
        assert.ok(gap<.02,name+' grip '+gap);
      }
      tool.hold(false);
      assert.equal(plate.geometry.drawRange.count,Infinity);
      group.userData.mealAt(table,false);
    }
  }finally{group.userData.dispose();}
});

test('saucers and garnishes stay behind when lifted and clear even after an interruption',()=>{
  const place={id:'cafe',name:'Local',kind:'coffee'};
  const plan=planRoom({place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,width:7},(x,z)=>z<=0 && z>=-12);
  const group=buildRoom(plan);
  try{
    for(const name of ['Espresso','Cappuccino','Sake','Tequila shot']){
      const spot={a:0,b:2,y:.75,temporary:true};
      const show=(visible,level)=>group.userData.drinkAt(spot,'mug',visible,{name},level);
      show(true,2);
      const cup=group.children.find(m=>m.name==='Drink at pickup' && m.userData.order===name);
      const steam=group.getObjectByName('Steam over drinks');
      const hot=name==='Espresso'||name==='Cappuccino';
      assert.equal(steam.count,Number(hot));
      const {resting}=cup.userData;
      assert.ok(resting>0 && resting<cup.geometry.attributes.position.count,name);
      spot.lifted=true;show(false);
      assert.equal(steam.count,0);
      assert.equal(cup.geometry.drawRange.count,resting);
      assert.equal(cup.visible,true);
      spot.lifted=false;show(true,2);
      assert.equal(steam.count,Number(hot));
      assert.equal(cup.geometry.drawRange.count,Infinity);
      spot.lifted=true;show(false);
      spot.lifted=false;show(false);
      assert.equal(cup.parent,null);
      assert.equal(steam.visible,false);
    }
  }finally{group.userData.dispose();}
});

test('rice retains the same per-triangle finish when plated in either window orientation',async()=>{
  const {servingGeometry}=await import('../dist/serving-models.js');
  const {portionKey,servingFor}=await import('../dist/food-catalog.js');
  const item={name:'Pork fried rice'};
  for(const tx of [1,-1]){
    const place={id:'takeout',name:'Noodle Garden',kind:'chinese'};
    const plan=planRoom({place,x:0,z:0,tx,tz:0,nx:0,nz:1,skew:.19,width:7},(x,z)=>z<=0 && z>=-12);
    const group=buildRoom(plan,0,{streetView:true});
    try{
      const seat=plan.seats.find(s=>tableForSeat(plan,s)),table=tableForSeat(plan,seat);
      const setting=diningPlace(plan,0,table,seat,item);
      for(const level of [2,4/3,2/3,0]){
        group.userData.mealRemaining(table,item,level,setting);
        const dish=group.getObjectByName('Served plate');
        const relief=servingGeometry(portionKey(servingFor(item.name),level)).attributes.foodRelief.array;
        const tiles=dish.geometry.attributes.surfaceTile.array;
        assert.equal(dish.material.defines.PLATED_MEAL,1);
        assert.equal(tiles.length,relief.length);
        assert.equal(tiles.includes(20),level>0);
        for(let i=0;i<tiles.length;i++)assert.equal(tiles[i],relief[i]?16+relief[i]:6);
      }
    }finally{group.userData.dispose();}
  }
});

test('loose flatware travels with casual plates and clears a glass on a tilted lot',()=>{
  let places=0;
  for(const kind of ['american','coffee','bar','mexican','pizza'])for(const tx of [-1,1]){
    const place={id:kind,name:'Test '+kind,kind,x:0,z:0};
    const plan=planRoom({place,x:0,z:0,tx,tz:0,nx:0,nz:1,skew:tx*.19,width:5.3},(x,z)=>z<=0&&z>=-12);
    const group=buildRoom(plan,0,{streetView:true});
    group.position.y=5.06;
    try{
      for(const seat of plan.seats){
        const table=tableForSeat(plan,seat);
        if(!table)continue;
        const setting=diningPlace(plan,5.06,table,seat,{name:'Caesar salad'});
        const {gx,gz,dx,dz}=setting.flatware;
        const drink=glassPlace({plan,group,floor:5.06},table,seat);
        const x=tx*(drink.a+plan.skew*drink.b)-gx,z=-drink.b-gz;
        const u=Math.max(-.081,Math.min(.15,x*dx+z*dz));
        assert.ok(Math.hypot(x-u*dx,z-u*dz)>.09,kind+' overlaps a glass');
        places++;
      }
      const seat=plan.seats.find(s=>tableForSeat(plan,s)),table=tableForSeat(plan,seat);
      for(const name of ['Caesar salad','Miso soup','Mushroom soup']){
        const item={name},setting=diningPlace(plan,5.06,table,seat,item);
        group.userData.mealAt(table,true,item,2,setting);
        const plate=group.children.find(c=>c.userData.setting===setting);
        const tool=group.userData.utensilAt(table,setting);
        assert.ok(tool && tool.grip.y>5.06+table.h);
        const point=new Vector3().copy(tool.grip).sub(group.position);
        tool.hold(true);
        for(const amount of [2,1,0]){
          group.userData.mealRemaining(table,item,amount,setting);
          const g=plate.geometry,base=g.drawRange.count,p=g.attributes.position;
          assert.ok(base>0 && base<p.count);
          for(const buffer of ['color','uv','surfaceTile'])assert.equal(g.attributes[buffer].count,p.count);
          let min=Infinity,gap=Infinity;
          for(let i=base;i<p.count;i++){
            min=Math.min(min,p.getY(i));
            gap=Math.min(gap,new Vector3().fromBufferAttribute(p,i).distanceTo(point));
          }
          assert.ok(Math.abs(min-table.h-.001)<.0001);
          assert.ok(gap<.024,'missed the resting handle by '+gap);
          tool.hold(false);assert.equal(g.drawRange.count,Infinity);
          tool.hold(true);assert.equal(g.drawRange.count,base);
        }
        tool.hold(false);group.userData.mealAt(table,false);
      }
    }finally{group.userData.dispose();}
  }
  assert.ok(places>40);
});
