import {TextureLoader,SRGBColorSpace} from './vendor/three.module.min.js';

// Both a framed advertisement and the face of a carton can point at the
// same image without loading a second texture or adding another sampler.
export const fittingSheets=['service','boutique','pizza','comedor','hot','night','noodle','wash','puff','linen','lunch','olive','spice','bowls'].map(name=>({
  url:new URL('./assets/'+name+'-prints.webp',import.meta.url),columns:4,rows:4,ready:{value:false}
}));
export const sheetOffset=6;

export function serviceTexture(sheet){
  if(!sheet.map && typeof Image!=='undefined'){
    const texture=new TextureLoader().load(sheet.url.href,()=>{sheet.ready.value=true});
    texture.colorSpace=SRGBColorSpace;
    texture.anisotropy=4;
    sheet.map=texture;
  }
  return sheet.map;
}

export function bindServiceArt(shader,id){
  const sheet=fittingSheets[id-sheetOffset];
  if(!sheet)return false;
  shader.uniforms.shopArt={value:serviceTexture(sheet)};
  shader.uniforms.artReady=sheet.ready;
  return true;
}
