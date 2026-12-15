import test from 'node:test';
import assert from 'node:assert/strict';
import {eatCourse,positionUtensil} from '../dist/diner-course.js';
import {phoneBreak,seatedCheck} from '../dist/seated-phone.js';

test('a pause between bites leaves one utensil on the half-finished plate and no server attached',()=>{
  let readers=0,before=0,none=0;
  const modes=new Set();
  for(let i=0;i<142;i++){
    let held=false,level=2;
    const transitions=[],levels=[];
    const person={look:{member:i%31,height:1.54+i*.0026},sitting:true,seat:{}};
    const utensil={grip:{x:.12},tip:{x:.29},hold(active){
      if(active!==held)transitions.push(active);
      held=active;
    }};
    const setting={utensil:'fork'},table={},item={name:'Spaghetti pomodoro'};
    const view={lastServiceTime:180,random:()=>.4,group:{userData:{
      utensilAt:()=>utensil,mealRemaining(t,food,count,where){
        assert.equal(t,table);assert.equal(food,item);assert.equal(where,setting);
        level=count;levels.push(count);
      },
    }}};
    const v=person.visit={person,view,table,item,number:Math.floor(i/8),mode:'restaurant'};
    const early=phoneBreak(v),late=phoneBreak(v,true);
    if(early)before++;
    assert.ok(!early || !late);
    let paused=false;
    for(const task of eatCourse(v,setting,null)){
      v.task=task;
      if(task.phase==='checking messages'){
        assert.equal(held,false);assert.equal(level,1);assert.equal(person.carry,null);
        assert.ok(!paused && !v.employee);
        assert.equal(task.time,late.duration);
        assert.ok(Math.abs(v.recess.end-v.recess.start-task.time)<1e-8);
        paused=true;readers++;
      }
      const dt=1/[24,30,60][i%3];
      do{
        const check=seatedCheck(person,person.look,0);
        if(task.transfer){
          positionUtensil(task);
          assert.equal(held,task.weight===1);
          if(!held)assert.equal(task.pickup.blend,1);
        }else if(task.meal){
          assert.ok(held);assert.equal(person.carry,'fork');
          assert.equal(task.meal.level,level);
        }else if(check?.lift===1)modes.add(check.mode);
        if(task.meal)assert.equal(check,undefined);
        task.time-=dt;view.lastServiceTime+=dt;
      }while(task.time>=0);
      if(task.transfer)positionUtensil(task);
    }
    assert.deepEqual(levels,[1,0]);
    assert.equal(paused,Boolean(late));
    assert.deepEqual(transitions,paused?[true,false,true,false]:[true,false]);
    assert.ok(!held && !person.carry && !v.utensil && !v.recess && !v.phoneBreak);
    if(!early && !late)none++;
  }
  assert.ok(readers>25 && before>40 && none>5);
  assert.deepEqual(modes,new Set(['read','text','scroll']));
});
