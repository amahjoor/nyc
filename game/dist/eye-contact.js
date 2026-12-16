import {DataUtils} from './vendor/three.module.min.js';

// Coordinates in the original head mesh. The shader normalizes
// (x,y,1) in that frame before rotating both eyes in their sockets.
export function fixate(gaze,iris,x,y,z){
  const ahead=Math.max(.13,z-iris[2]);
  gaze.eyeYaw=Math.max(-.376,Math.min(.376,x/ahead));
  gaze.eyePitch=Math.max(-.329,Math.min(.329,(y-iris[1])/ahead));
}

// For a speaker with free hands the final nod is applied to skin
// matrices after posing. Project the listener into that head frame,
// including the blend of consecutive samples used by the renderer.
export function followEyes(gaze,target,scale,iris,data,from,to,t){
  const read=DataUtils.fromHalfFloat;
  const get=from===to ? i=>read(data[from+i]) :
    i=>read(data[from+i])*(1-t)+read(data[to+i])*t;
  const x=target[0]/scale-get(3),y=target[1]/scale-get(7),z=target[2]/scale-get(11);
  const along=i=>x*get(i)+y*get(i+4)+z*get(i+8);
  const forward=along(2);
  if(forward>iris[2])fixate(gaze,iris,along(0),along(1),forward);
}
