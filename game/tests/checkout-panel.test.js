import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../dist/vendor/three.module.min.js';
import {operator,reader,keys,accept,screenFrame} from '../dist/checkout-panel.js';
import {roomPoint} from '../dist/room.js';

test('key centres match the printed pixels on the two-sided register in either street direction',()=>{
  const V=p=>new Vector3(...p);
  for(const skew of [0,.212,-.33])for(const side of [1,-1])for(const [da,db] of [[0,1],[-1,0],[1,0],[0,-1]]){
    const room={x:1791,z:-1732,tx:.8*side,tz:.6*side,nx:-.6,nz:.8,skew};
    const till={a:.48,b:1.9,up:.923,da,db},floor=8.9;
    const at=(a,b)=>{const [x,z]=roomPoint(room,a,b);return new Vector3(x,floor+till.up,z);};
    const base=at(till.a,till.b);
    // A register on a side wall sits perpendicular to that skewed
    // edge. Across the room it sits square with the street.
    const up=new Vector3(0,1,0);
    const right=da ? at(till.a,till.b+da*side).sub(base).normalize()
      : at(till.a-db*side,till.b).sub(base).normalize();
    const towards=right.clone().cross(up);
    const frame=screenFrame(room,till,floor);
    for(const panel of [operator,reader]){
      const lo=V(frame.point(panel,0,0));
      const u=V(frame.point(panel,1,0)).sub(lo),v=V(frame.point(panel,0,1)).sub(lo);
      assert.ok(Math.abs(u.dot(right)-panel.side*panel.width)<1e-9);
      assert.ok(Math.abs(v.dot(towards)-(panel.v1-panel.v0))<1e-9);
      if(panel!==operator)continue;
      const [u0,v0]=frame.uv(panel,0,0),[u1,v1]=frame.uv(panel,1,1);
      for(const key of [...keys,accept]){
        const p=V(frame.centre(key)).sub(lo);
        const sx=p.dot(u)/u.lengthSq(),sy=p.dot(v)/v.lengthSq();
        assert.ok(sx>0 && sx<1 && sy>0 && sy<1);
        assert.ok(Math.abs(512*(u0+(u1-u0)*sx)-key.x-key.w/2)<1e-7);
        assert.ok(Math.abs(256*(1-v0-(v1-v0)*sy)-key.y-key.h/2)<1e-7);
        assert.ok(p.addScaledVector(u,-sx).addScaledVector(v,-sy).length()<1e-8);
      }
    }
  }
});
