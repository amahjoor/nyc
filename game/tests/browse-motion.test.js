import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {handProbe} from './hand-probe.js';
import {fitBrowsing} from '../dist/browse-motion.js';

test('both hands trace the label at the shelf face without passing through it on approach',()=>{
  const build=handProbe('idle');
  for(const [id,scale] of [[83003,1.035],[22072,.95],[7019,1],[1,1.05]]){
    const sample=build(id);
    const frame=new Matrix4().makeRotationY(id).setPosition(-34.52,8.91,105.47);
    const inverse=frame.clone().invert();
    const matrix=frame.clone().scale(new Vector3(scale,scale,scale));
    for(const side of [-1,1])for(const [y,z] of [[.886,.61],[1.365,.71],[1.451,.53]]){
      const shelf=new Vector3(0,y,z).applyMatrix4(frame);
      for(let i=0;i<=24;i++){
        const time=i/8;
        let clearance=Infinity,gap=Infinity;
        sample(time,matrix,(rig,pose)=>{
          fitBrowsing(rig,pose,{...shelf,time,duration:3,side},matrix,time);
        },(name,p)=>{
          p.applyMatrix4(inverse);
          clearance=Math.min(clearance,z-p.z);
          if(name.startsWith('index_') && name.endsWith(side>0?'l':'r')){
            gap=Math.min(gap,Math.hypot(y-p.y,z-.042-p.z));
          }
        });
        const label=id+' at '+time+'s, height '+y;
        assert.ok(clearance>.02,label+' through display '+clearance);
        if(time>=1.125 && time<=1.75)assert.ok(gap<.012,label+' off label '+gap);
      }
    }
  }
});

test('hands stay down while watching a display behind glass',()=>{
  const sample=handProbe('idle')(7019),matrix=new Matrix4();
  for(let time=.25;time<5;time+=.5){
    let far=-Infinity;
    sample(time,matrix,(rig,pose)=>{
      fitBrowsing(rig,pose,{x:0,y:1.3,z:.57,time,duration:5,side:-1,watch:true},matrix,time);
    },(_,p)=>{far=Math.max(far,p.z);});
    assert.ok(far<.42);
  }
});
