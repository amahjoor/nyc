import {TextureLoader,SRGBColorSpace} from './vendor/three.module.min.js';

// Street trees and every loaded park use the same cutout sheet. Keep it
// alive until the last user goes away, even during a district change.
let current;
export function summerLeaves(onReady){
  if(!current){
    const sheet={ready:{value:false},pending:new Set(),references:0};
    const url=new URL('./assets/materials/canopy.webp',import.meta.url);
    sheet.map=new TextureLoader().load(url.href,()=>{
      if(current!==sheet)return;
      sheet.ready.value=true;
      for(const callback of sheet.pending)callback();
      sheet.pending.clear();
    },undefined,()=>sheet.pending.clear());
    sheet.map.name='Summer leaves';
    sheet.map.colorSpace=SRGBColorSpace;
    sheet.map.anisotropy=2;
    current=sheet;
  }
  const sheet=current;
  sheet.references++;
  if(onReady && !sheet.ready.value)sheet.pending.add(onReady);
  let live=true;
  return {
    map:sheet.map,ready:sheet.ready,
    dispose(){
      if(!live)return;
      live=false;
      sheet.pending.delete(onReady);
      if(--sheet.references===0){
        sheet.map.dispose();
        current=null;
      }
    }
  };
}
