// Clamp only the GPU copy of frequently repeated assets. A 1536² RGBA
// garment takes 12 MiB with mipmaps, even on a 40-pixel-tall pedestrian.
// Keep the complete source available to the player, wardrobe and close-ups.
export async function streetTexture(image, limit, flipY=false) {
  const {width,height}=image;
  const ratio=limit/Math.max(width,height);
  if(!(ratio>0 && ratio<1) || typeof createImageBitmap!=='function')return image;
  try{
    return await createImageBitmap(image,{
      resizeWidth:Math.max(1,Math.round(width*ratio)),
      resizeHeight:Math.max(1,Math.round(height*ratio)),resizeQuality:'high',
      imageOrientation:flipY?'flipY':'none',premultiplyAlpha:'none',colorSpaceConversion:'none',
    });
  }catch{
    // Some WebKit versions do not accept imageOrientation or resize options.
    return image;
  }
}

// Decoding a large HTMLImageElement and asking for a smaller bitmap can
// synchronously decode it again on the browser's main thread. Give the
// decoder the encoded file and the requested size together instead.
// Wardrobe textures use normalized UVs and square mip chains.
export async function decodeWardrobe(url,edge){
  if(typeof createImageBitmap!=='function')return null;
  try{
    const response=await fetch(url);
    if(!response.ok)return null;
    const file=await response.blob();
    return await createImageBitmap(file,{
      resizeWidth:edge,resizeHeight:edge,resizeQuality:'high',
      imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none',
    });
  } catch {
    return null;
  }
}

// glTF shares one source between the metalness and roughness channels.
// Finish downsizing before adding meshes, so no full-sized transient upload.
export async function fitStreetProps(scene) {
  const sources=new Map(),keep=new Set(),drop=new Set();
  scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]) {
      for(const slot of ['map','normalMap','roughnessMap','metalnessMap','aoMap']) {
        const texture=material?.[slot];
        if(!texture?.image)continue;
        const limit=slot==='map'?768:slot==='normalMap'?512:384;
        let group=sources.get(texture.source);
        if(!group)sources.set(texture.source,group={maps:new Set(),limit});
        group.maps.add(texture);
        group.limit=Math.max(group.limit,limit);
      }
    }
  });
  await Promise.all([...sources.values()].map(async({maps,limit})=>{
    const [first]=maps,old=first.image;
    const resized=await streetTexture(old,limit,first.flipY);
    if(resized===old){keep.add(old);return;}
    for(const map of maps){
      map.image=resized;
      map.flipY=false;
      map.needsUpdate=true;
    }
    drop.add(old);
  }));
  // An ImageBitmap can also be shared by different texture sources.
  // Release it only after the last resize and any fallback have settled.
  for(const bitmap of drop)if(!keep.has(bitmap))bitmap.close?.();
}

export function disposeStreetProps(root) {
  const materials=new Set(),maps=new Set(),images=new Set(),geometry=new Set();
  root.traverse(node=>{
    if(!node.isMesh)return;
    geometry.add(node.geometry);
    for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);
    if(node.isInstancedMesh)node.dispose();
  });
  for(const shape of geometry)shape.dispose();
  for(const material of materials){
    for(const v of Object.values(material))if(v?.isTexture)maps.add(v);
    material.dispose();
  }
  for(const texture of maps){
    if(texture.image)images.add(texture.image);
    texture.dispose();
  }
  for(const image of images)image.close?.();
}
