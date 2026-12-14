// Bake soft contact between worn layers in the fitted bind pose, once per
// outfit, in the figure worker. A jacket, hair and the chin all occlude
// their neighbours. Distances are metres. The ambient term is a single
// byte per vertex, with no extra texture or render pass while playing.
const rays=[
  [1,.34,.46],[-1,.34,.46],[.2,.26,1],[-.2,.26,-1],
  [.8,.31,-.72],[-.8,.31,-.72],[.12,1,.27],[-.12,1,-.27],
  [0,-.64,.82],[0,-.64,-.82],
];
const size=288, res=105;

// Draw just the nearest height. The silhouette is populated from both
// sides as many coat collars are single sheets.
export function projectCloth(index,uv,depth,size) {
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const x=uv[a],y=uv[a+1],z=uv[a+2];
    const bx=uv[b],by=uv[b+1],cx=uv[c],cy=uv[c+1];
    let l=Math.ceil(Math.min(x,bx,cx)),r=Math.floor(Math.max(x,bx,cx));
    let bottom=Math.ceil(Math.min(y,by,cy)),top=Math.floor(Math.max(y,by,cy));
    if(l>r || bottom>top)continue;
    l=Math.max(l,0); r=Math.min(r,size-1);
    bottom=Math.max(bottom,0); top=Math.min(top,size-1);
    const det=(bx-x)*(cy-y)-(by-y)*(cx-x);
    if(Math.abs(det)<.0001)continue;
    const ux=(cy-y)/det,uy=(x-cx)/det,vx=(y-by)/det,vy=(bx-x)/det;
    const dz1=uv[b+2]-z,dz2=uv[c+2]-z;
    for(let j=bottom;j<=top;j++){
      let u=(l-x)*ux+(j-y)*uy,v=(l-x)*vx+(j-y)*vy;
      for(let k=l;k<=r;k++,u+=ux,v+=vx){
        if(u<0 || v<0 || u+v>1)continue;
        const at=j*size+k, h=z+dz1*u+dz2*v;
        if(h>depth[at])depth[at]=h;
      }
    }
  }
}

// A few centimetres near a seam matters. Ignore the shadow a raised
// arm in the binding pose would cast on the other side of the body.
function shadow(h,bias) {
  return h>bias && h<.235 ? Math.min(1,(h-bias)*80,(.235-h)*7) : 0;
}

export function contactForClothes(pieces) {
  const layers=pieces.filter(p=>p.kind!=='brows'&&p.kind!=='eyes'&&p.kind!=='teeth'&&p.kind!=='lashes')
    .map(part=>({part,uv:new Float32Array(part.position.length),
      occlusion:new Float32Array(part.position.length/3),total:new Float32Array(part.position.length/3)}));
  const depth=new Float32Array(size*size);
  for(const [x,y,z] of rays){
    const horizontal=Math.hypot(x,z), len=Math.hypot(horizontal,y);
    const dx=x/len,dy=y/len,dz=z/len;
    const ux=z/horizontal,uz=-x/horizontal;
    const vx=uz*dy,vy=horizontal/len,vz=-ux*dy;
    depth.fill(-Infinity);
    for(const {part,uv} of layers){
      const p=part.position;
      for(let i=0;i<p.length;i+=3){
        const xx=p[i],yy=p[i+1]-1,zz=p[i+2];
        uv[i]=size*.5+res*(xx*ux+zz*uz);
        uv[i+1]=size*.5+res*(xx*vx+yy*vy+zz*vz);
        uv[i+2]=xx*dx+yy*dy+zz*dz;
      }
      projectCloth(part.index,uv,depth,size);
    }
    for(const {part,uv,occlusion,total} of layers){
      const n=part.normal;
      for(let j=0,i=0;i<uv.length;i+=3,j++){
        const dot=n[i]*dx+n[i+1]*dy+n[i+2]*dz;
        if(dot<=.11)continue;
        const ix=Math.floor(uv[i]),iy=Math.floor(uv[i+1]);
        if(ix<0||iy<0||ix>=size-1||iy>=size-1)continue;
        // Compare with the local tangent plane at each texel. On a
        // sloping sleeve the four neighbours have different depths
        // even in the absence of any occluder.
        const du=-(n[i]*ux+n[i+2]*uz)/(dot*res);
        const dv=-(n[i]*vx+n[i+1]*vy+n[i+2]*vz)/(dot*res);
        const h=uv[i+2]+du*(ix-uv[i])+dv*(iy-uv[i+1]);
        const pos=ix+size*iy,bias=.004+(1-dot)*.008;
        const blocked=shadow(depth[pos]-h,bias)+shadow(depth[pos+1]-h-du,bias)+
          shadow(depth[pos+size]-h-dv,bias)+shadow(depth[pos+size+1]-h-du-dv,bias);
        const weight=dot*(dy<0?.55:1.);
        occlusion[j]+=weight*blocked*.25;
        total[j]+=weight;
      }
    }
  }
  const shaded=new Map();
  for(const {part,occlusion,total,uv} of layers){
    const n=occlusion.length,idx=part.index;
    const out=new Uint8Array(n);
    // Average along the actual cloth triangles. This also avoids light
    // crossing a narrow air gap between a sleeve and the torso.
    for(let j=0;j<n;j++)occlusion[j]/=Math.max(.35,total[j]);
    const sum=uv.subarray(0,n);
    for(let pass=0;pass<2;pass++){
      sum.fill(0);total.fill(0);
      for(let j=0;j<idx.length;j+=3){
        const a=idx[j],b=idx[j+1],c=idx[j+2];
        const mean=(occlusion[a]+occlusion[b]+occlusion[c])/3;
        sum[a]+=mean;sum[b]+=mean;sum[c]+=mean;
        total[a]++;total[b]++;total[c]++;
      }
      for(let j=0;j<n;j++)occlusion[j]=(occlusion[j]*1.4+sum[j])/(1.4+total[j]);
    }
    for(let j=0;j<n;j++)out[j]=Math.min(255,Math.round(occlusion[j]*300));
    shaded.set(part,out);
  }
  return shaded;
}
