import * as THREE from './vendor/three.module.min.js';

// Tileable 3D density and fine erosion in one lookup. Build the small volume
// once, then integrate over the moving sky panorama, not every screen pixel.
let density;
export function cloudField() {
  const n=64;
  if(!density) {
    let seed=34155;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const field=new Float32Array(n*n*n);
    // Smooth value noise, periodic on all three axes, stored x-fastest.
    function layer(cells,gain) {
      const values=Float32Array.from({length:cells**3},random);
      const low=new Int32Array(n), high=new Int32Array(n), weight=new Float32Array(n);
      for(let i=0;i<n;i++) {
        const t=i*cells/n, v=t-Math.floor(t);
        low[i]=Math.floor(t);high[i]=(low[i]+1)%cells;weight[i]=v*v*(3-2*v);
      }
      for(let z=0;z<n;z++) for(let y=0;y<n;y++) {
        const a=(low[z]*cells+low[y])*cells, b=(low[z]*cells+high[y])*cells;
        const c=(high[z]*cells+low[y])*cells, d=(high[z]*cells+high[y])*cells;
        const wy=weight[y], wz=weight[z];
        const row=(z*n+y)*n;
        for(let x=0;x<n;x++) {
          const l=low[x], h=high[x], wx=weight[x];
          const i=values[a+l]*(1-wx)+values[a+h]*wx;
          const j=values[b+l]*(1-wx)+values[b+h]*wx;
          const k=values[c+l]*(1-wx)+values[c+h]*wx;
          const m=values[d+l]*(1-wx)+values[d+h]*wx;
          field[row+x]+=gain*((i*(1-wy)+j*wy)*(1-wz)+(k*(1-wy)+m*wy)*wz);
        }
      }
    }
    layer(5,.55);layer(11,.26);layer(22,.13);layer(41,.06);
    density=new Uint8Array(field.length*2);
    for(let i=0;i<field.length;i++) {
      density[i*2]=Math.round(field[i]*255);
      density[i*2+1]=Math.round((field[(i*17)%field.length]*.6+random()*.4)*255);
    }
  }
  const volume=new THREE.Data3DTexture(density,n,n,n);
  volume.format=THREE.RGFormat;
  volume.wrapS=volume.wrapT=volume.wrapR=THREE.RepeatWrapping;
  volume.minFilter=volume.magFilter=THREE.LinearFilter;
  volume.name='Cumulus density'; volume.needsUpdate=true;
  return volume;
}
