import * as THREE from './vendor/three.module.min.js';

// Keep a hall's high-contrast wayfinding on one shared sheet. Each face
// has its own basis, so the backs read correctly on the way out, too.
export function stationSigns(width=2048,height=1024) {
  const canvas=globalThis.document?.createElement?.('canvas');
  if(canvas){canvas.width=width;canvas.height=height;}
  const ctx=canvas?.getContext?.('2d');
  const vertices=[],uv=[],indices=[];
  let left=0,top=0,row=0;
  function label(w,h,paint) {
    if(left+w+4>width){top+=row;row=left=0;}
    if(top+h+4>height || w+4>width)throw new Error('Station sign atlas overflow');
    const l=left+2,t=top+2;
    left+=w+4;row=Math.max(row,h+4);
    if(ctx) {
      ctx.save();ctx.translate(l,t);
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      paint(ctx,w,h);
      ctx.restore();
    }
    return (x,y,z,across,tall,angle=0,pitch=0) => {
      const c=Math.cos(angle),s=Math.sin(angle),i=vertices.length/3;
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]) {
        const u=(a-.5)*across,v=(b-.5)*tall,d=v*Math.sin(pitch);
        vertices.push(x+u*c+d*s,y+v*Math.cos(pitch),z-u*s+d*c);
        uv.push((l+1+a*(w-2))/width,1-(t+1+(1-b)*(h-2))/height);
      }
      indices.push(i,i+1,i+2,i,i+2,i+3);
    };
  }
  function build() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
    const map=ctx?new THREE.CanvasTexture(canvas):null;
    if(map){map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;}
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map,toneMapped:false}));
    mesh.name='Station signs';
    return mesh;
  }
  return {label,build};
}

export function disposeStation(root) {
  const materials=new Set(),geometries=new Set();
  root.traverse(o=>{
    if(o.geometry)geometries.add(o.geometry);
    if(o.material)materials.add(o.material);
    if(o.isInstancedMesh)o.dispose();
  });
  for(const material of materials){material.map?.dispose();material.dispose();}
  for(const g of geometries)g.dispose();
  root.removeFromParent();
}
