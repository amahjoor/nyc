import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {fingers} from '../dist/finger-ik.js';
import {KEY_SURFACE,TRAVEL,cafeDraft,drafts} from '../dist/cafe-draft.js';
import {fitTyping} from '../dist/cafe-typing.js';
import {handProbe} from './hand-probe.js';
import {tableSip,fitTableSip,coffeeVessel} from '../dist/drink-motion.js';

const desk={x:.014,y:.296,z:.465,index:0,heading:0};
const mark={offset:0,interval:20,duration:3.15};

test('the assigned finger touches the depressed cap on every keystroke',()=>{
  const body=handProbe();
  for(const [id,scale] of [[0,.91],[1,1],[7,1.09],[59,1],[7019,.91],[23064,1.09],[83003,.98]]){
    const person=body(id),transform=new Matrix4().makeScale(scale,scale,scale);
    for(const [page,draft] of drafts.entries())for(const {at,key} of draft.strokes){
      const frame=cafeDraft(desk,mark,at+.012+mark.duration+page*mark.interval);
      const finger=fingers[key.finger]+'_03_'+key.side;
      let contact=Infinity;
      person(at,transform,(rig,pose)=>fitTyping(rig,pose,desk,transform,frame),(name,p)=>{
        p.sub(desk);
        if(name!==finger)return;
        if(Math.abs(p.x-key.x)<key.w/2 && Math.abs(p.z-key.z)<.008)contact=Math.min(contact,p.y);
      });
      assert.ok(Math.abs(contact-KEY_SURFACE+TRAVEL)<.001,id+' missed '+key.name+' at '+contact);
    }
  }
});

test('the other hand rests above the keys during a sip, even after returning mid-phrase',()=>{
  const body=handProbe('seatStool');
  for(const [id,scale,sign] of [[7,1.09,-1],[1,.91,1],[83003,.98,1],[59,1,-1]]){
    const cup={...mark,x:.257*sign,y:desk.y,z:.46,heading:sign>0?0:Math.PI};
    const person=body(id),transform=new Matrix4().makeScale(scale,scale,scale);
    let last;
    for(let i=0;i<266;i++){
      const time=i/60-.5,frame=cafeDraft(desk,cup,time);
      const sip=tableSip(cup,time);
      let low=Infinity;
      const tip=new Vector3();
      person(time,transform,(rig,pose)=>{
        fitTyping(rig,pose,desk,transform,frame,sip && {mark:cup,
          sip:()=>fitTableSip(rig,pose,coffeeVessel('drink-latte'),cup,transform,{time,seed:.43},sip)
        });
      },(name,p)=>{
        p.sub(desk);
        if(Math.abs(p.x)>.152 || p.z<-.106 || p.z>.102)return;
        low=Math.min(low,p.y);
        if(name===(sign===1?'index_03_r':'index_03_l'))tip.copy(p);
      });
      assert.ok(low>.0105,id+' finger at '+low+' during frame '+i);
      if(sip){
        assert.ok(tip.length()>.012 && tip.y<.063);
        if(last)assert.ok(tip.distanceTo(last)<.001);
        last=tip;
      }
    }
  }
});
