import {Mesh} from './vendor/three.module.min.js';
import {bikeGeometry,bicyclePaint} from './bicycle-model.js';
import {createBikeParts} from './bikes.js';
import {placeCycle} from './cycling.js';
import {validBicycle} from './lobby-protocol.js';

const turn=2*Math.PI,wrap=turn*10;
const origin={x:0,y:0,z:0,angle:0};
const quantize=v=>Math.round(1000*v)/1000;

export function bicycleRow({bike,bank,scale}){
  const r=bike?.motion;
  if(!r)return null;
  const rear=r.travel/(.345*scale)+r.lift,front=r.frontTravel/(.345*scale)+r.lift;
  // At descent speed the wheel can turn more than half a revolution
  // between packets. Wrap at ten turns so it still spins forwards.
  const row=[bank,r.grade,r.lift,scale,r.phase,rear%wrap,front%wrap,Number(!!bike.personal)].map(quantize);
  return validBicycle(row)?row:null;
}

export function remoteBicycle(parent) {
  const frame=new Mesh(bikeGeometry(true,true),bicyclePaint());
  frame.name='Online bike';frame.castShadow=frame.receiveShadow=true;
  parent.add(frame);
  const parts=createBikeParts(frame,1);
  let personal=true,current;
  function draw(row,f){
    if(!validBicycle(row)){
      // Earlier clients only have the rider's bone pose.
      row=[0,0,0,1,0,0,0,1];
    }
    if(personal!==!!row[7]){
      personal=!!row[7];frame.geometry.dispose();frame.geometry=bikeGeometry(personal,true);
    }
    if(!current)current=row.slice();
    else for(let i=0;i<7;i++){
      let d=row[i]-current[i];
      if(i>=4){
        const span=i===4?turn:wrap;
        d-=span*Math.round(d/span);
        current[i]=(current[i]+f*d)%span;
      }else current[i]+=f*d;
    }
    const [bank,grade,lift,scale,phase,rear,front]=current;
    frame.scale.setScalar(scale);
    placeCycle(frame,origin,scale,bank,grade,lift);
    parts.reset();parts.draw(0,0,0,0,rear,phase,1,0,front);
    return frame;
  }
  return {draw,dispose(){parts.dispose();frame.geometry.dispose();frame.material.dispose();frame.removeFromParent();}};
}
