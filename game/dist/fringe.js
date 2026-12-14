// Orthographic projection in bind space. Find the front layer of hair
// along the forehead, ignoring the back of the head and transparent tips.
// A triangle can span the whole parting or just one strand.
const step=.00135,columns=101,rows=86,center=50,zero=12;
export function fringeSurface(cut,marks,opacity) {
  const {position:p,index,uv}=cut,[eyeX,eyeY,eyeZ]=marks.eye_l;
  const unit=step*Math.max(.65,Math.min(1.4,Math.abs(eyeX)/.03));
  const z=new Float32Array(columns*rows).fill(-Infinity);
  const anchors=new Uint16Array(z.length);
  for(let t=0;t<index.length;t+=3){
    const a=index[t],b=index[t+1],c=index[t+2];
    const az=p[a*3+2],bz=p[b*3+2],cz=p[c*3+2];
    if(Math.max(az,bz,cz)<eyeZ-16*unit)continue;
    const x=p[a*3]/unit+center,y=(p[a*3+1]-eyeY)/unit+zero;
    const bx=p[b*3]/unit+center,by=(p[b*3+1]-eyeY)/unit+zero;
    const cx=p[c*3]/unit+center,cy=(p[c*3+1]-eyeY)/unit+zero;
    const left=Math.max(0,Math.ceil(Math.min(x,bx,cx))),right=Math.min(columns-1,Math.max(x,bx,cx));
    const low=Math.max(0,Math.ceil(Math.min(y,by,cy))),high=Math.min(rows-1,Math.max(y,by,cy));
    if(left>right || low>high)continue;
    const u=bx-x,v=by-y,r=cx-x,s=cy-y,det=u*s-v*r;
    if(Math.abs(det)<1e-5)continue;
    for(let j=low;j<=high;j++)for(let i=left;i<=right;i++){
      const h=((i-x)*s-(j-y)*r)/det,k=((j-y)*u-(i-x)*v)/det;
      if(h<0 || k<0 || h+k>1)continue;
      const w=1-h-k,d=w*az+h*bz+k*cz,at=i+j*columns;
      if(d<=z[at] || d<eyeZ-unit*(1+15*((i-center)/center)**2))continue;
      if(opacity && opacity(w*uv[a*2]+h*uv[b*2]+k*uv[c*2],w*uv[a*2+1]+h*uv[b*2+1]+k*uv[c*2+1])<.53)continue;
      z[at]=d;anchors[at]=w>h&&w>k?a:h>k?b:c;
    }
  }
  const edge=new Array(columns);
  for(let i=0;i<columns;i++){
    for(let j=0;j<rows-5;j++){
      const k=i+j*columns;
      if(z[k]===-Infinity || z[k+columns]===-Infinity || z[k+3*columns]===-Infinity)continue;
      edge[i]={y:j,z:z[k]};
      break;
    }
  }
  // Loose cards also use the projection. Both ends must disappear into
  // the style. Otherwise the middle can look like a scratch on the face.
  function covered(x,y,d) {
    const i=Math.round(x/unit)+center;
    if(i<1||i>=columns-1 || d<eyeZ-unit*14)return true;
    const j=Math.round((y-eyeY)/unit)+zero;
    if(j>=rows)return true;
    if(j<0 || !edge[i] || j<edge[i].y+3)return false;
    return z[i+j*columns]>=d-unit*3;
  }
  return {edge,z,anchors,unit,covered};
}

// Follow the contour from the root to the tip instead of hanging every
// wisp vertically. Surface depth varies a lot across a brushed side part.
export function forelocks(cut,marks,buffer,limit,surface,random) {
  if(limit<1)return;
  const {edge,z,anchors,unit}=surface;
  const {vertices,normals,triangles,uv,roots,joints,weights}=buffer;
  const [,eyeY,eyeZ]=marks.eye_l;
  const sweep=partDirection(cut.id);
  const bangs=cut.id.includes('bangs');
  const jitter=()=>2*random()-1;
  const steps=4;
  const rows=[];
  function sample(x,above) {
    const i=Math.round(x);
    if(i<1||i>=columns-1||!edge[i])return null;
    const e=edge[i];
    let y=0,sum=0,depth=0,from,best=0;
    const j=Math.round(Math.max(0,above));
    for(let k=i-1;k<=i+1;k++){
      const here=edge[k];
      if(!here || Math.abs(here.y-e.y)>3)continue;
      const value=z[k+(here.y+j)*columns];
      if(!Number.isFinite(value)||Math.abs(value-e.z)>unit*11)continue;
      const w=1-Math.abs(x-k)*.57;
      if(w>best){best=w;from=anchors[k+(here.y+j)*columns];}
      y+=here.y*w;sum+=w;depth+=value*w;
    }
    if(!sum)return null;
    return {x:(x-center)*unit,y:eyeY+(y/sum-zero+above-.45)*unit,z:depth/sum,from};
  }
  for(let m=0;m<limit;m++){
    const tip=7+86*(m+random())/limit;
    const end=edge[Math.round(tip)];
    if(!end || end.y-zero<6 || end.y-zero>64)continue;
    if(end.z<eyeZ-3*unit || (sweep && end.z<eyeZ+4*unit))continue;
    const part=tip<center?-1:1;
    const hang=(sweep?1.32:bangs?2.01:1.1)*(.92+.68*jitter());
    const span=sweep?sweep*(15+6*jitter()):part*.76+(bangs?1.49:2.16)*jitter();
    const lift=sweep?3.7+1.8*jitter():9+3*jitter();
    const width=unit*(.32+.19*jitter());
    const wave=jitter(),curl=jitter();
    let good=true;
    for(let k=0;k<=steps;k++){
      const t=k/steps,arc=Math.sin(Math.PI*t);
      const x=tip-span*(1-t)+wave*arc*.71;
      const above=lift*(1-t)-hang*t+arc*curl*.5;
      const pt=sample(x,above);
      if(!pt || pt.y<eyeY+unit*6.7){good=false;break}
      // Vary the depth at which a lock emerges. A shared starting height
      // draws a second, perfectly straight edge under the main cut.
      pt.z+=unit*(.37+arc*(.28+.4*wave)-(2.11+curl)*(1-t)**2.1-.19*t);
      if(k && (Math.abs(pt.z-rows[k-1].z)>unit*9 || Math.abs(pt.y-rows[k-1].y)>unit*10)){
        good=false;break;
      }
      rows[k]=pt;
    }
    if(!good)continue;
    const start=vertices.length/3;
    const from=rows[0].from;
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=rows[k];
      const prev=rows[Math.max(0,k-1)],next=rows[Math.min(steps,k+1)];
      const dx=next.x-prev.x,dy=next.y-prev.y,length=Math.hypot(dx,dy)||1;
      const r=width*(.035+.93*(1-t*t))/length;
      for(const side of [-1,1]){
        const x=side*dy*r,y=-side*dx*r;
        vertices.push(p.x+x,p.y+y,p.z-x*p.x*7-y*.23);
        const nx=p.x*8+side*.095,ny=.12+curl*.13,d=Math.hypot(nx,ny,1);
        normals.push(nx/d,ny/d,1/d);
        uv.push(.5+side*.196,.071+t*.628);
        roots.push(from);
        for(let i=4*from;i<4*from+4;i++){
          joints.push(cut.skinIndex[i]);weights.push(cut.skinWeight[i]);
        }
      }
      if(k){
        const i=start+k*2;
        triangles.push(i-2,i-1,i,i,i-1,i+1);
      }
    }
  }
}

export function partDirection(id) {
  if(id==='littleright_bobcut_hair')return 1;
  return id==='bob01'||id==='bob02'||id.includes('braid')?-1:0;
}
