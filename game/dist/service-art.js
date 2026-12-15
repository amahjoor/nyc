import {TextureLoader,SRGBColorSpace} from './vendor/three.module.min.js';

// Both a framed advertisement and the face of a carton can point at the
// same image without loading a second texture or adding another sampler.
export const fittingSheets=['service','boutique','pizza','comedor','hot','night','noodle','wash','puff','linen','lunch','olive','spice','bowls','care','hotel','flower','counter','folio','stride','footwear','nyc','shelf','playbill','library'].map(name=>({
  url:new URL('./assets/'+name+'-prints.webp',import.meta.url),columns:4,rows:4,ready:{value:false}
}));
export const sheetOffset=6;
export const shelfSheet=28,playbillSheet=29,librarySheet=30;

export function serviceTexture(sheet){
  if(!sheet.map && typeof Image!=='undefined'){
    let texture;
    sheet.loaded=new Promise(resolve=>{
      texture=new TextureLoader().load(sheet.url.href,()=>{
        if(sheet.ready)sheet.ready.value=true;
        resolve(true);
      },undefined,()=>resolve(false));
    });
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
