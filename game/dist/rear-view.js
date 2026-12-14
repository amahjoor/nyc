import * as THREE from './vendor/three.module.min.js';
import {doorPanel} from './vehicle-damage.js';
import {fitMirrors} from './car-mirrors.js';
import {createRearScene} from './rear-traffic.js';

const lensTurn=new THREE.Quaternion(),angles=new THREE.Euler();
function pointRearCamera(camera,{mesh},view){
  const {pane,side}=view;
  // Local +Z is forward. Move the door viewpoints just outside the
  // housing to pick up the back flank, and look out over the parcel shelf.
  if(side)pane.localToWorld(camera.position.set(side*.02,0,-.044));
  else {
    const {chassis,detail}=mesh.userData;
    chassis.localToWorld(camera.position.set(0,pane.position.y,detail.bounds.min.z*.68));
  }
  mesh.userData.chassis.getWorldQuaternion(camera.quaternion);
  camera.quaternion.multiply(lensTurn.setFromEuler(angles.set(side?-.066:-.046,-side*.312,0,'YXZ')));
  camera.aspect=side?1.76:3.65;
  camera.fov=side?29:15;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

function missing({car},side){
  return side && (car.missingDoors & doorPanel(side) || (car.doorSide===side && car.doorOpen>.005));
}

export function createRearView(){
  const camera=new THREE.PerspectiveCamera(18,3.5,.055,62);
  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4(),local=new THREE.Matrix4();
  const point=new THREE.Vector3();
  function inView(pane){
    // A sphere around a long, thin mirror extends well past the glass.
    // Reject when a clip plane excludes every corner of the actual pane.
    frustum.setFromProjectionMatrix(local.multiplyMatrices(clip,pane.matrixWorld));
    const positions=pane.geometry.attributes.position;
    for(const plane of frustum.planes){
      let i=0;
      while(i<positions.count && plane.distanceToPoint(point.fromBufferAttribute(positions,i))<0)i++;
      if(i===positions.count)return false;
    }
    return true;
  }
  let fitted=null,owner=null,traffic=null;
  const buffers=new Map();
  function release(){
    fitted?.dispose();fitted=owner=null;
  }
  function dispose(){
    release();
    for(const target of buffers.values())target.dispose();
    buffers.clear();
    traffic?.dispose();traffic=null;
  }
  return {
    render(renderer,eye,data){
      if(!data?.mesh || !data.car){if(fitted)dispose();return 0;}
      const {mesh,quality,time}=data;
      if(owner!==mesh){
        release();fitted=fitMirrors(mesh);owner=mesh;
      }
      const high=quality==='high',low=quality==='lite'||quality==='performance';
      const rolling=Math.abs(data.car.speed||0)>.3;
      const cadence=1/(high?26:low?10:rolling?18:12);
      eye.updateMatrixWorld();fitted.group.updateWorldMatrix(true,true);
      clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
      let count=0;
      for(const view of fitted.views){
        const {pane,side}=view;
        if(missing(data,side)||!inView(pane)){
          pane.visible=false;continue;
        }
        if(pane.visible && time>=view.last){
          // Stagger the door refresh behind the centre on ordinary frames.
          // Turning towards an unseen mirror always gets a current frame.
          const interval=cadence*(side && count && !high?1.65:1);
          if(time-view.last<interval-1e-6)continue;
        }
        const h=high?132:low?60:96,w=Math.round(h*(side?1.76:3.65));
        let target=buffers.get(side);
        if(!target){
          target=new THREE.WebGLRenderTarget(w,h,{depthBuffer:true});
          target.texture.name=pane.name;
          buffers.set(side,target);
        }else target.setSize(w,h);
        traffic??=createRearScene();
        pointRearCamera(camera,data,view);
        traffic.update(camera,data,side);
        // This scene has no shadow lights or post processing of its own.
        const previous=renderer.getRenderTarget(),clear=renderer.autoClear;
        try{
          renderer.autoClear=true;
          renderer.setRenderTarget(target);
          renderer.render(traffic.scene,camera);
        }finally{
          renderer.setRenderTarget(previous);renderer.autoClear=clear;
        }
        pane.material.map=target.texture;
        pane.visible=true;
        view.last=time;count++;
      }
      return count;
    },
    dispose
  };
}
