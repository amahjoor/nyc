import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {CAR_ROWS,PLATFORM_ROWS} from '../dist/subway-seating.js';
import {DOORS,TRAIN_X} from '../dist/subway-service.js';
import {fitSubwaySeats} from '../dist/subway-furniture.js';

test('a fitted place has a solid seat under it, faces the aisle and stays out of the doorway',()=>{
  const station=new THREE.Group(),train=new THREE.Group(),paint=new THREE.MeshStandardMaterial({vertexColors:true});
  fitSubwaySeats(station,train,paint);
  assert.equal(train.children.length,2);
  assert.equal(station.children.length,1);
  for(const [group,rows] of [[station,PLATFORM_ROWS],[train,CAR_ROWS]]){
    group.updateMatrixWorld();
    assert.equal(group.children.reduce((n,part)=>n+part.count,0),rows.length);
    for(const row of rows){
      for(const seat of row.seats){
        const {x,z,seatHeight,heading}=seat;
        assert.ok((TRAIN_X-x)*Math.sin(heading)>0);
        const probe=new THREE.Raycaster(new THREE.Vector3(x,1.2,z),new THREE.Vector3(0,-1,0));
        const surface=probe.intersectObjects(group.children)[0];
        assert.ok(surface && Math.abs(surface.point.y-seatHeight)<.012);
        assert.ok(surface.face.normal.y>.96);
      }
    }
    for(const mesh of group.children){
      const {geometry}=mesh;
      assert.ok(geometry.index.count/3<2400);
      const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
      const {position,normal}=geometry.attributes;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        for(let j=0;j<position.count;j++){
          assert.ok(Math.abs(point.fromBufferAttribute(normal,j).length()-1)<.001);
          const {x,y,z}=point.fromBufferAttribute(position,j).applyMatrix4(matrix);
          assert.ok(y>=-1e-5 && y<2.2);
          if(group===train){
            assert.ok(Math.abs(x-TRAIN_X)>.81 && Math.abs(x-TRAIN_X)<1.4);
            assert.ok(DOORS.every(door=>Math.abs(door-z)>.8));
          }else assert.ok(x>1.84 && x<2.55);
        }
      }
      mesh.dispose();geometry.dispose();
    }
  }
  paint.dispose();
});
