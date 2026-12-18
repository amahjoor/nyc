import * as THREE from './vendor/three.module.min.js';

function outline(w,h,r){
  const shape=new THREE.Shape(),x=-w/2,y=-h/2;
  shape.moveTo(x+r,y);shape.lineTo(x+w-r,y);shape.quadraticCurveTo(x+w,y,x+w,y+r);
  shape.lineTo(x+w,y+h-r);shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);shape.lineTo(x+r,y+h);
  shape.quadraticCurveTo(x,y+h,x,y+h-r);shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);shape.closePath();
  return shape;
}

// The inspection table and the in-world handset share the same rolled rim.
// Use fewer segments on small models that can repeat in a multiplayer scene.
export function rounded(w,h,r,depth,bevel,segments=10){
  return new THREE.ExtrudeGeometry(outline(w,h,r),{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,
    bevelSegments:segments>5?3:2,curveSegments:segments});
}

export function panel(w,h,r){
  const geometry=new THREE.ShapeGeometry(outline(w,h,r),4);
  const {uv,position}=geometry.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5);
  return geometry;
}
