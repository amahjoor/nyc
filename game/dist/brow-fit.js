// Match a fitted eyebrow to the front face in bind space. Project into
// the portrait before generating mip levels. Alpha-test would otherwise
// turn a soft, dark line into dots as soon as the camera pulls back.
function projectBrow(skin,brow,region,limits) {
  const [l,b,r,t]=limits,[,,width,height]=region;
  const src=brow.position,p=skin.position,idx=skin.index,uv=skin.uv;
  const result=new Float32Array(src.length/3*2);
  let minZ=Infinity,minY=Infinity,maxY=-Infinity;
  for(let i=0;i<src.length;i+=3){
    minZ=Math.min(minZ,src[i+2]);
    minY=Math.min(minY,src[i+1]);
    maxY=Math.max(maxY,src[i+1]);
  }
  const candidates=[];
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,d=idx[i+1]*3,c=idx[i+2]*3;
    if(Math.max(p[a+2],p[d+2],p[c+2])<minZ-.015)continue;
    if(Math.max(p[a+1],p[d+1],p[c+1])<minY-.003 || Math.min(p[a+1],p[d+1],p[c+1])>maxY+.003)continue;
    const ax=p[a],ay=p[a+1],dx=p[d]-ax,dy=p[d+1]-ay,cx=p[c]-ax,cy=p[c+1]-ay;
    const det=dx*cy-dy*cx;
    if(det<1.e-9)continue;
    candidates.push({ax,ay,dx,dy,cx,cy,det,a,d,c});
  }
  for(let i=0,j=0;i<src.length;i+=3,j+=2){
    let best=Infinity;
    for(const {ax,ay,dx,dy,cx,cy,det,a,d,c} of candidates){
      const x=src[i]-ax,y=src[i+1]-ay;
      const u=(x*cy-y*cx)/det,v=(y*dx-x*dy)/det,w=1.-u-v;
      const edge=-Math.min(u,v,w,0);
      if(edge>.6)continue;
      const cost=edge+Math.abs(w*p[a+2]+u*p[d+2]+v*p[c+2]-src[i+2]);
      if(cost>=best)continue;
      best=cost;
      const q=2*a/3,h=2*d/3,k=2*c/3;
      result[j]=width*(w*uv[q]+u*uv[h]+v*uv[k]-l)/(r-l);
      result[j+1]=height*(t-w*uv[q+1]-u*uv[h+1]-v*uv[k+1])/(t-b);
    }
    if(!Number.isFinite(best))return null;
  }
  return result;
}

export function browMask(skin,brow,region,limits,picture){
  const [,,width,height]=region,sub=4;
  const xy=projectBrow(skin,brow,region,limits);
  if(!xy)return null;
  const alpha=new Float32Array(width*height),indices=brow.index,uv=brow.uv;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*2,b=indices[i+1]*2,c=indices[i+2]*2;
    const x=xy[a],y=xy[a+1],dx=xy[b]-x,dy=xy[b+1]-y,cx=xy[c]-x,cy=xy[c+1]-y;
    const det=dx*cy-dy*cx;
    if(Math.abs(det)<1.e-6)continue;
    const x0=Math.max(0,Math.floor(Math.min(x,xy[b],xy[c])*sub));
    const x1=Math.min(width*sub,Math.ceil(Math.max(x,xy[b],xy[c])*sub));
    const y0=Math.max(0,Math.floor(Math.min(y,xy[b+1],xy[c+1])*sub));
    const y1=Math.min(height*sub,Math.ceil(Math.max(y,xy[b+1],xy[c+1])*sub));
    for(let j=y0;j<y1;j++)for(let k=x0;k<x1;k++){
      const ax=(k+.5)/sub-x,ay=(j+.5)/sub-y;
      const u=(ax*cy-ay*cx)/det,v=(ay*dx-ax*dy)/det,w=1-u-v;
      if(Math.min(u,v,w)<0)continue;
      const s=Math.floor((w*uv[a]+u*uv[b]+v*uv[c])*picture.width);
      const t=Math.floor((1-w*uv[a+1]-u*uv[b+1]-v*uv[c+1])*picture.height);
      const x2=Math.floor(k/sub),y2=Math.floor(j/sub);
      alpha[x2+y2*width]+=(picture.data[4*(s+picture.width*t)+3]||0)/(255*sub*sub);
    }
  }
  return alpha;
}
