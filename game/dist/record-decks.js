import {BoxGeometry,MeshStandardMaterial} from './vendor/three.module.min.js';
import {serviceTexture,fittingSheets} from './service-art.js';
// Use one texture and the same 12-inch jacket in the customer's hands
// and the full-size purchase preview. The map belongs to the room library.
export function albumJacket(tile){
  const geometry=new BoxGeometry(.314,.314,.009),uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const u=i<16?.015:uv.getX(i),v=uv.getY(i);
    uv.setXY(i,(tile%4+.017+.966*u)/4,1-(Math.floor(tile/4)+.017+.966*(1-v))/4);
  }
  const material=new MeshStandardMaterial({color:0xffffff,map:serviceTexture(fittingSheets[1])||null,roughness:.55});
  material.userData.sharedMap=true;
  return {geometry,material};
}
