import * as T from './vendor/three.module.min.js';
import {marketPoint} from './street-market.js';

// A small instant print in the same 3:4 format as the camera roll.
// This uses the actual player, the current dog pose, weather and street.
export function pugPostcard({renderer,scene,view,body,stand,y,no}){
  const w=408,h=448;
  const canvas=document.createElement('canvas');
  canvas.width=448;canvas.height=598;
  const c=canvas.getContext('2d');
  if(!c || !renderer.isWebGLRenderer || renderer.getContext().isContextLost())return '';
  const eye=marketPoint(stand,2.56,.62),centre=marketPoint(stand,.957,.54);
  const lens=new T.PerspectiveCamera(46,w/h,.064,420);
  lens.layers.mask=view.layers.mask;
  lens.position.set(eye.x,y+1.46,eye.z);
  lens.lookAt(centre.x,y+1.173,centre.z);
  const target=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace});
  const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
  const shadows=renderer.shadowMap.autoUpdate,show=body?.visible;
  try{
    if(body)body.visible=true;
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene,lens);
    const frame=c.createImageData(w,h),rgba=new Uint8Array(frame.data.length);
    renderer.readRenderTargetPixels(target,0,0,w,h,rgba);
    if(!rgba.some(n=>n>0))return '';
    const line=4*w;
    for(let i=0;i<h;i++)frame.data.set(rgba.subarray(line*(h-1-i),line*(h-i)),line*i);
    c.fillStyle='#faf6e9';c.fillRect(0,0,canvas.width,canvas.height);
    c.putImageData(frame,20,20);
    c.strokeStyle='#d5d1bf';c.strokeRect(19.5,19.5,w+1,h+1);
    c.translate(224,513);c.rotate(-.023);
    c.textAlign='center';c.fillStyle='#262230';c.font='italic bold 35px serif';
    c.fillText('Pumpernickel & Pug',0,0,389);
    c.fillStyle='#ae2d22';c.font='bold 18px monospace';
    c.fillText('LAFAYETTE ST  •  NYC   /   № '+String(no).padStart(2,'0'),0,39);
    return canvas.toDataURL('image/jpeg',.87);
  }catch{
    return '';
  }finally{
    renderer.setRenderTarget(previous,face,mip);
    renderer.shadowMap.autoUpdate=shadows;
    if(body)body.visible=show;
    target.dispose();
  }
}
