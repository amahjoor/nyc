// Interpolate bone weights wherever a new detail spans fitted garment
// vertices. Only four bones can influence a single rendered corner.
export function blendWeights(part,weights,indices,values) {
  const bones=new Map();
  for(const [i,w] of weights)for(let k=0;k<4;k++){
    const bone=part.skinIndex[i*4+k],amt=part.skinWeight[i*4+k]*w;
    bones.set(bone,(bones.get(bone)||0)+amt);
  }
  const main=[...bones].sort((a,b)=>b[1]-a[1]).slice(0,4);
  const total=main.reduce((n,b)=>n+b[1],0);
  for(let i=0;i<4;i++){
    indices.push(main[i]?.[0]||0);
    values.push((main[i]?.[1]||0)/total);
  }
}

// Ease the inner edge of an upright collar around the base of the neck.
// A tightly cut funnel can otherwise pass through the throat as the head
// tilts. Open shirts and lapels outside this envelope keep their cut.
export function easeNeckline(upper,rig){
  const neck=rig.bind[rig.index.get('neck_01')].p;
  const breadth=Math.abs(rig.bind[rig.index.get('upperarm_l')].p[0]);
  const s=rig.height/1.76;
  const width=Math.min(.087,Math.max(.066,breadth/s*.431));
  const p=upper.at;
  for(let i=0;i<p.length;i+=3){
    const h=(p[i+1]-neck[1])/s;
    if(h<-.121 || h>.106)continue;
    const x=(p[i]-neck[0])/s,z=(p[i+2]-neck[2])/s-.005;
    const r=Math.hypot(x,z);
    if(r>.137 || r<.002)continue;
    const across=Math.abs(x/r),front=z/r;
    const lower=Math.max(0,-h);
    const radius=width+.007*front+.026*Math.min(1,lower*15)*across;
    const below=Math.max(0,Math.min(1,(h+.121)/.101));
    const above=Math.min(1,(.106-h)/.048);
    const influence=below*below*(3-2*below)*above;
    const push=Math.max(0,radius-r)*influence;
    p[i]+=s*push*x/r;
    p[i+2]+=s*push*front;
    // Fold below the jaw at the throat, retaining the higher back.
    const top=.039-.054*front;
    if(h>top && r<.09)p[i+1]-=s*(h-top)*influence*.83;
  }
}

// The cut patterns are thin shells. On a raised arm you can see straight
// up a sleeve, so give its turned edge thickness. Fit only open seams
// near the elbow or wrist, measured in the actual garment's bind pose.
const cuffEdges=new WeakMap();
function edgesOf(part){
  if(cuffEdges.has(part))return cuffEdges.get(part);
  const {corners,triangles}=part,open=new Map();
  for(let j=0;j<triangles.length;j++){
    const a=triangles[j],b=triangles[j+(j%3===2?-2:1)],u=corners[a],v=corners[b];
    const key=Math.min(u,v)*part.points+Math.max(u,v);
    if(!open.delete(key))open.set(key,[a,b]);
  }
  const result=Array.from(open.values());cuffEdges.set(part,result);return result;
}

// The four prints below share an open cotton T-shirt pattern. Unlike
// the ribbed knits it has no return at the neck, sleeves or bottom hem.
// Work on the fitted shirt, so close-ups retain the actual asymmetric cut.
const jersey=new Set(['offset-long-tee','gallery-box-tee','river-survey-tee','auditorium-tee']);
// On these closed shirts the stock coverage stops above the waist.
// Complete only the trunk. A passing forearm, the scoop neck and the
// small overlap along the four different hemlines still need full skin.
export function coverJersey(hidden,body,indices,rig,part){
  if(!jersey.has(part.id))return;
  const pelvis=rig.index.get('pelvis');
  const clearance=part.id==='offset-long-tee'?0:part.id==='auditorium-tee'?.027:.046;
  const low=rig.bind[pelvis].p[1]+clearance*rig.height;
  const high=rig.bind[rig.index.get('clavicle_l')].p[1]-.06*rig.height;
  const trunk=[pelvis,...['spine_01','spine_02','spine_03'].map(name=>rig.index.get(name))];
  for(let i=0;i<hidden.length;i++){
    const y=body[3*i+1];
    if(y>=low && y<=high && trunk.includes(indices[4*i]))hidden[i]=1;
  }
}

// Let the front panel bridge hollows between high points and fall
// from them under its own weight. Work in the fitted pose once, before
// normals, seams and bag straps are calculated. Never pull a vertex
// through the fitted surface or make the lower layer any tighter.
export function hangJersey(upper,part,rig){
  if(!jersey.has(part.id))return;
  const p=upper.at,h=rig.height;
  const chest=rig.bind[rig.index.get('spine_03')].p[1]/h;
  const points=[];
  for(let i=0;i<p.length;i+=3){
    const x=p[i]/h,y=p[i+1]/h-chest,z=p[i+2]/h;
    if(Math.abs(x)<.119 && y>-.107 && y<.11 && z>.018)points.push({i,x,y,z});
  }
  const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
  const pull=new Float32Array(part.points);
  for(const {i,x,y,z} of points){
    let support=z;
    for(const q of points){
      if(q.z<=support)continue;
      const dx=q.x-x,dy=q.y-y;
      // A fold can hang down from a projection but not reach far back
      // up it. Keep the sharper contour where fabric turns at the side.
      const out=Math.max(0,Math.abs(x)-Math.abs(q.x));
      const fall=dy<0?-dy*.83:dy*(.13+dy);
      support=Math.max(support,q.z-fall-.047*Math.abs(dx)-.7*dx*dx-13*out*out);
    }
    const slack=support-z;
    if(slack<=0)continue;
    const side=ease((.113-Math.abs(x))/.052)*ease((z-.018)/.059);
    const anchored=ease((y+.107)/.075)*ease((.11-y)/.059);
    pull[i/3]=h*Math.min(.032,slack)*.89*ease(slack/.009)*side*anchored;
  }
  // Limit changes between neighbours to keep printed graphics from
  // stretching over a fold. Adjoining UV islands use the same point.
  const {triangles,corners}=part;
  for(let pass=0;pass<4;pass++){
    let changed=false;
    for(let t=0;t<triangles.length;t++){
      const a=corners[triangles[t]],b=corners[triangles[t+(t%3===2?-2:1)]];
      if(pull[a]===pull[b])continue;
      const i=3*a,j=3*b;
      const limit=.4*Math.sqrt((p[i]-p[j])**2+(p[i+1]-p[j+1])**2+(p[i+2]-p[j+2])**2);
      if(Math.abs(pull[a]-pull[b])<=limit+1e-6)continue;
      if(pull[a]>pull[b])pull[a]=pull[b]+limit;
      else pull[b]=pull[a]+limit;
      changed=true;
    }
    if(!changed)break;
  }
  for(const {i} of points)p[i+2]+=pull[i/3];
}

export function bindJersey(piece,part,rig){
  if(!jersey.has(part.id))return;
  const edges=edgesOf(part),corners=part.corners,count=corners.length;
  const p=piece.position,n=piece.normal,scale=rig.height/1.76;
  // Blend the edge direction across UV chart splits by physical point.
  // Duplicate the roll by chart, preserving UVs and the four joint weights.
  const tangent=new Float32Array(part.points*3),rim=new Map();
  const width=.096*scale,nearest=new Float32Array(count).fill(width*width);
  for(const [a,b] of edges){
    const i=3*a,j=3*b;
    const x=p[i],y=p[i+1],z=p[i+2],dx=p[j]-x,dy=p[j+1]-y,dz=p[j+2]-z;
    const length=Math.hypot(dx,dy,dz);
    if(length<1e-6)continue;
    for(const k of [a,b]){
      if(!rim.has(k))rim.set(k,count+2*rim.size);
      const t=3*corners[k];
      tangent[t]+=dx/length;tangent[t+1]+=dy/length;tangent[t+2]+=dz/length;
    }
    // Distance to the segment, not just the end points. A sleeve can
    // face the chest across a small air gap, so exclude opposing panels.
    const reach=length+width;
    for(let k=0,v=0;k<count;k++,v+=3){
      const u=p[v]-x;
      if(Math.abs(u)>reach)continue;
      const h=p[v+1]-y;
      if(Math.abs(h)>reach)continue;
      const w=p[v+2]-z;
      if(Math.abs(w)>reach || n[i]*n[v]+n[i+1]*n[v+1]+n[i+2]*n[v+2]<-.25)continue;
      const t=Math.min(1,Math.max(0,(u*dx+h*dy+w*dz)/(length*length)));
      const d=(u-t*dx)**2+(h-t*dy)**2+(w-t*dz)**2;
      if(d<nearest[k])nearest[k]=d;
    }
  }
  const total=count+2*rim.size;
  // A zero byte means plain cloth, including on distant meshes.
  const binding=piece.binding=new Uint8Array(total);
  for(let k=0;k<count;k++)binding[k]=Math.round(255*Math.max(0,1-Math.sqrt(nearest[k])/width));
  for(const [key,size] of [['position',3],['normal',3],['uv',2],['skinIndex',4],['skinWeight',4]]){
    const src=piece[key],dst=piece[key]=new src.constructor(total*size);
    dst.set(src);
    for(const [k,a] of rim){
      const source=src.subarray(k*size,(k+1)*size);
      dst.set(source,a*size);dst.set(source,(a+1)*size);
    }
  }
  for(const [k,a] of rim){
    const i=3*k,t=3*corners[k],dx=tangent[t],dy=tangent[t+1],dz=tangent[t+2];
    const x=dy*n[i+2]-dz*n[i+1],y=dz*n[i]-dx*n[i+2],z=dx*n[i+1]-dy*n[i];
    const length=Math.hypot(x,y,z)||1;
    binding[a]=binding[a+1]=255;
    for(let j=0;j<3;j++){
      const h=a*3+j,out=(j===0?x:j===1?y:z)/length,up=n[i+j];
      piece.position[h]+=scale*(.00136*out-.00132*up);
      piece.position[h+3]-=scale*.00276*up;
      piece.normal[h]=out;
      piece.normal[h+3]=-up;
    }
  }
  piece.shellCount=piece.index.length;
  const index=Array.from(piece.index);
  for(const [a,b] of edges){
    const A=rim.get(a),B=rim.get(b);
    if(A!==undefined && B!==undefined)index.push(b,a,A,A,B,b,B,A,A+1,A+1,B+1,B);
  }
  piece.index=Uint16Array.from(index);
}

export function turnCuffs(piece,part,rig){
  const s=rig.height/1.76,at=name=>rig.bind[rig.index.get(name)].p;
  const arms=['r','l'].map(side=>['upperarm_','lowerarm_','hand_'].map(k=>at(k+side)));
  const {position:p}=piece;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const ends=new Map(),seams=[];
  function end(i){
    if(ends.has(i))return ends.get(i);
    const point=p.subarray(i*3,i*3+3);
    if(Math.abs(point[0])<.163*s || point[1]<.946*s)return;
    const [top,mid,tip]=arms[point[0]>0?1:0];
    const long=point[0]*Math.sign(top[0])>Math.abs(mid[0])-.024*s;
    const base=long?mid:top,axis=sub(long?tip:mid,base),delta=sub(point,base);
    const length=Math.hypot(...axis);
    const t=dot(axis,delta)/(length*length);
    if(t<.17 || t>1.32)return;
    const radial=delta.map((v,k)=>v-t*axis[k]),r=Math.hypot(...radial);
    if(r<.018*s || r>.116*s)return;
    const e={out:radial.map(v=>v/r),along:axis.map(v=>v/length),size:Math.min(r*.235,.011*s)};
    ends.set(i,e);return e;
  }
  for(const [a,b] of edgesOf(part))if(end(a)&&end(b))seams.push([a,b]);
  if(seams.length<6 || seams.length>188)return;
  const n=p.length/3;
  let next=n;
  for(const e of ends.values()){e.start=next;next+=2;}
  for(const [key,width] of [['position',3],['normal',3],['uv',2],['skinIndex',4],['skinWeight',4]]){
    const src=piece[key],arr=new src.constructor(next*width);
    arr.set(src);
    for(const [i,{start,along,out,size}] of ends)for(let j=0;j<2;j++){
      const a=(start+j)*width;
      for(let k=0;k<width;k++){
        let x=src[i*width+k];
        if(key==='position')x+=size*(j?-.93*out[k]-.1*along[k]:-.19*out[k]+.33*along[k]);
        if(key==='normal')x=.8*along[k]+(j?-.6:.6)*out[k];
        arr[a+k]=x;
      }
    }
    piece[key]=arr;
  }
  const faces=Array.from(piece.index);
  for(const [a,b] of seams){
    const A=ends.get(a).start,B=ends.get(b).start;
    faces.push(b,a,A,A,B,b,B,A,A+1,A+1,B+1,B);
  }
  piece.index=next>65535?Uint32Array.from(faces):Uint16Array.from(faces);
}

// On a suit the shirt moves under the jacket at the shoulder seam. Keep
// the collar, shirt front and cuffs at their original depth.
export function setInLining(piece,rig){
  const p=piece.position,n=piece.normal,s=rig.height/1.76;
  for(let i=0;i<p.length;i+=3){
    const w=Math.min(1,Math.max(0,(Math.abs(p[i])/s-.07)/.06));
    const h=Math.min(1,Math.max(0,(p[i+1]/s-.76)/.12));
    const recess=.009*s*w*h;
    for(let k=0;k<3;k++)p[i+k]-=n[i+k]*recess;
  }
}

// Fit an untucked hem to the actual trousers or skirt underneath it. At hip
// level the two layers also need to follow the same bones when a leg lifts.
const ROWS=21, SECTORS=48;
const directions=Array.from({length:SECTORS},(_,i)=>[Math.sin(i*2*Math.PI/SECTORS),Math.cos(i*2*Math.PI/SECTORS)]);

function sampleWaist(lower,part,base,step,center){
  const surface=new Array(ROWS*SECTORS), p=lower.at;
  for(let i=0;i<part.triangles.length;i+=3){
    const vertices=[0,1,2].map(j=>part.corners[part.triangles[i+j]]);
    const heights=vertices.map(v=>p[3*v+1]);
    const start=Math.max(0,Math.ceil((Math.min(...heights)-base)/step));
    const end=Math.min(ROWS-1,Math.floor((Math.max(...heights)-base)/step));
    for(let row=start;row<=end;row++){
      const y=base+step*row,hits=[];
      for(let j=0;j<3;j++){
        const a=vertices[j]*3,b=vertices[(j+1)%3]*3;
        if((p[a+1]>y)===(p[b+1]>y))continue;
        const t=(y-p[a+1])/(p[b+1]-p[a+1]);
        const weights=[0,0,0];weights[j]=1-t;weights[(j+1)%3]=t;
        hits.push({x:p[a]+t*(p[b]-p[a]),z:p[a+2]-center+t*(p[b+2]-p[a+2]),weights});
      }
      if(hits.length!==2)continue;
      const [a,b]=hits,ex=b.x-a.x,ez=b.z-a.z;
      for(let k=0;k<SECTORS;k++){
        const [dx,dz]=directions[k],det=dx*ez-dz*ex;
        if(Math.abs(det)<1e-8)continue;
        const t=(a.x*dz-a.z*dx)/det,radius=(a.x*ez-a.z*ex)/det,cell=row*SECTORS+k;
        if(t<0 || t>1 || radius<=(surface[cell]?.radius||0))continue;
        surface[cell]={radius,vertices,weights:a.weights.map((w,j)=>w+t*(b.weights[j]-w))};
      }
    }
  }
  return surface;
}

// A rigid stepped skirt hangs from its waistband, not from each shin.
// Softer, flared hems share some motion between the legs. Without that
// coupling adjacent points near the centre split as the feet pass.
export function fitSkirt(lower,id,rig) {
  const rigid=id==='chalayan-coffee-table-skirt';
  if(!rigid && !['bias-full-skirt','cdg-asymmetric-skirt','cdg-padded-body-skirt','vw-mini-crini-skirt'].includes(id))return;
  const pelvis=rig.index.get('pelvis'),hip=rig.bind[pelvis].p[1],scale=rig.height/1.76;
  const {at,bone,pull}=lower;
  for(let i=0,j=0;i<at.length;i+=3,j+=4){
    const y=(hip-at[i+1])/scale;
    if(rigid){
      if(y<-.061)continue;
      bone[j]=pelvis;pull[j]=1;
      for(let k=1;k<4;k++){bone[j+k]=pelvis;pull[j+k]=0;}
      continue;
    }
    if(y<=.08)continue;
    const s=Math.min(1,(y-.08)/.24),across=Math.min(1,Math.abs(at[i])/(.225*scale));
    const common=s*s*(3-2*s)*(.58-.27*across);
    const weights=new Map([[pelvis,common*.68]]);
    for(let k=0;k<4;k++){
      const joint=bone[j+k],w=pull[j+k];
      if(!w)continue;
      const name=rig.bones[joint].name, alternate=rig.index.get(name.replace(/_([lr])$/,(_,side)=>side==='l'?'_r':'_l'))??joint;
      weights.set(joint,(weights.get(joint)||0)+w*(1-common));
      weights.set(alternate,(weights.get(alternate)||0)+w*common*.32);
    }
    const best=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=best.reduce((sum,k)=>sum+k[1],0);
    for(let k=0;k<4;k++){
      bone[j+k]=best[k]?.[0]??pelvis;
      pull[j+k]=(best[k]?.[1]||0)/total;
    }
  }
}

// Interpolate the lower garment's skinning at the contact triangle. Preserve
// the shoulder and spine weights higher up the shirt.
function followCloth(upper,vertex,lower,cell,mix){
  const total=new Map(),u=vertex*4;
  const add=(bone,weight)=>{if(weight>0)total.set(bone,(total.get(bone)||0)+weight);};
  for(let k=0;k<4;k++)add(upper.bone[u+k],upper.pull[u+k]*(1-mix));
  for(let j=0;j<3;j++){
    const v=cell.vertices[j]*4;
    for(let k=0;k<4;k++)add(lower.bone[v+k],lower.pull[v+k]*mix*cell.weights[j]);
  }
  const ranked=[...total].sort((a,b)=>b[1]-a[1]).slice(0,4);
  const sum=ranked.reduce((s,e)=>s+e[1],0);
  for(let k=0;k<4;k++){
    upper.bone[u+k]=ranked[k]?.[0]||0;
    upper.pull[u+k]=(ranked[k]?.[1]||0)/sum;
  }
}

export function easeOverWaist(upper,lower,part,rig,clearance=.016){
  const scale=rig.height/1.76,step=.018*scale,pelvis=rig.bind[rig.index.get('pelvis')].p;
  let waist=-Infinity;
  for(let i=1;i<lower.at.length;i+=3)waist=Math.max(waist,lower.at[i]);
  const base=waist-step*(ROWS-1)-.001*scale;
  const surface=sampleWaist(lower,part,base,step,pelvis[2]);
  for(let i=0;i<upper.at.length;i+=3){
    const x=upper.at[i],y=upper.at[i+1],z=upper.at[i+2]-pelvis[2],radius=Math.hypot(x,z);
    if(y<base || y>waist+.080*scale || radius<.02*scale)continue;
    if(/arm|hand|thumb|finger/.test(rig.bones[upper.bone[i/3*4]].name))continue;
    const row=Math.min(ROWS-1,Math.round((y-base)/step)),angle=(Math.atan2(x,z)/(Math.PI*2)+1)*SECTORS;
    const sector=Math.round(angle)%SECTORS;
    let outer=0,closest;
    for(let j=Math.max(0,row-2);j<=Math.min(ROWS-1,row+1);j++){
      const a=surface[j*SECTORS+Math.floor(angle)%SECTORS]?.radius||0;
      const b=surface[j*SECTORS+Math.ceil(angle)%SECTORS]?.radius||0;
      outer=Math.max(outer,a+(b-a)*(angle%1));
      const point=surface[j*SECTORS+sector];
      if(point && (!closest||Math.abs(j-row)<closest.distance))closest={point,distance:Math.abs(j-row)};
    }
    // The bottom of a long coat must bridge the gap between two trouser
    // legs. Ease it off the moving side panels where the cloth loses the
    // support of the seat, preserving both tails of a vented jacket.
    if(z<-.052*scale && !rig.drape){
      const t=Math.max(0,1-Math.abs(x)/(.121*scale));
      const low=Math.min(1,Math.max(0,((pelvis[1]-y)/scale-.023)/.092));
      upper.at[i+2]-=.032*scale*t*t*(3-2*t)*low;
    }
    if(!outer)continue;
    const falloff=Math.max(0,1-Math.max(0,y-waist)/(.080*scale));
    const ease=Math.min(.105*scale,Math.max(0,outer+clearance*scale-radius))*falloff;
    upper.at[i]+=x/radius*ease;
    upper.at[i+2]+=z/radius*ease;
    const mix=Math.min(1,(pelvis[1]+.085*scale-y)/(.08*scale));
    if(mix>0 && closest)followCloth(upper,i/3,lower,closest.point,mix);
  }
}

// Remove the part of a boot shaft enclosed by a full trouser leg. Leave a
// small overlap below each cuff so the ankle stays covered during a step.
export function coveredShaft(boot,trousers,height){
  const hem=[Infinity,Infinity];
  for(let i=0;i<trousers.at.length;i+=3){
    const side=Number(trousers.at[i]>0);
    hem[side]=Math.min(hem[side],trousers.at[i+1]);
  }
  const hidden=new Uint8Array(boot.at.length/3), overlap=.048*height/1.76;
  for(let v=0;v<hidden.length;v++){
    const side=Number(boot.at[v*3]>0);
    if(boot.at[v*3+1]>hem[side]+overlap)hidden[v]=1;
  }
  return hidden;
}

const DENIM_LENGTH=.552;

// Keep a little skin inside each turn-up. Restrict the mask to the
// pelvis and upper legs so a hanging hand is never cut at the same height.
export function coverCutoffs(hidden,body,indices,rig){
  const pelvis=rig.index.get('pelvis'),l=rig.index.get('thigh_l'),r=rig.index.get('thigh_r');
  const hip=rig.bind[l].p[1],knee=rig.bind[rig.index.get('calf_l')].p[1];
  const edge=hip+(DENIM_LENGTH-.09)*(knee-hip);
  for(let i=0;i<hidden.length;i++){
    const y=body[3*i+1],bone=indices[4*i];
    if(y>edge && y<=hip && (bone===pelvis || bone===l || bone===r))hidden[i]=1;
  }
}

// The short denim block ends immediately below the hip. Under a loose
// polo the entire outside edge can disappear. Cut two separate legs to
// the wearer's mid-thigh and turn the sewn edge back into a narrow cuff.
// Use the full body, even when dressing a lower-resolution street figure.
export function finishCutoffs(piece,part,rig,body,corners){
  const seams=edgesOf(part).filter(([a,b])=>piece.uv[2*a+1]<.28 && piece.uv[2*b+1]<.28);
  if(!seams.length)return;
  const scale=rig.height/1.76;
  const {position:p,normal,uv,skinIndex,skinWeight}=piece;
  const vertices=Array.from(p),normals=Array.from(normal),tex=Array.from(uv);
  const bones=Array.from(skinIndex),weights=Array.from(skinWeight),indices=Array.from(piece.index);
  // Leave the waistband and pocket alone. Reserve the bottom of the
  // existing map, including the original stitching, for the new panels.
  for(let i=1;i<tex.length;i+=2)if(tex[i]<.55)tex[i]=.55+(tex[i]-.55)*.53;
  const legs=[-1,1].map(sign=>{
    const side=sign>0?'l':'r',bone=rig.index.get('thigh_'+side);
    const hip=rig.bind[bone].p,knee=rig.bind[rig.index.get('calf_'+side)].p;
    const height=hip[1]+DENIM_LENGTH*(knee[1]-hip[1]);
    const sample=[];
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const v of corners){
      const x=body[3*v],y=body[3*v+1],z=body[3*v+2];
      if(Math.abs(y-height)>.044*scale || sign*x<=0 || sign*x>.248*scale)continue;
      sample.push(x,z);
      x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
    }
    return {bone,height,sample,x:(x0+x1)*.5,z:(z0+z1)*.5};
  });
  if(legs.some(l=>!l.sample.length))return;
  const steps=[[.38,.36,.002,0],[.86,.299,0,0],[.93,.284,.004,-.18],
    [1,.275,.005,-.38],[1.006,.278,-.001,-1],[.95,.29,-.009,-.15]];
  const starts=new Map();
  function extend(i){
    if(starts.has(i))return starts.get(i);
    const start=vertices.length/3;
    starts.set(i,start);
    const leg=legs[p[3*i]>0?1:0];
    const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
    const u=x-leg.x,v=z-leg.z,len=Math.max(.001,Math.hypot(u,v));
    const dx=u/len,dz=v/len;
    let radius=.061*scale;
    for(let k=0;k<leg.sample.length;k+=2){
      radius=Math.max(radius,(leg.sample[k]-leg.x)*dx+(leg.sample[k+1]-leg.z)*dz);
    }
    radius+=.011*scale;
    for(const [j,[t,vTex,fold,ny]] of steps.entries()){
      const r=len+(radius-len)*t+fold*scale;
      vertices.push(leg.x+r*dx,y+(leg.height-y)*t,leg.z+r*dz);
      const sign=j===steps.length-1?-1:1,k=sign*Math.sqrt(1-ny*ny);
      normals.push(k*dx,ny,k*dz);
      tex.push(uv[2*i],vTex);
      // Ease into independent upper-leg weights below the original seam.
      const mix=j===0?.22:0;
      bones.push(leg.bone,skinIndex[4*i],skinIndex[4*i+1],skinIndex[4*i+2]);
      const a=mix*skinWeight[4*i],b=mix*skinWeight[4*i+1],c=mix*skinWeight[4*i+2];
      weights.push(1-a-b-c,a,b,c);
    }
    return start;
  }
  for(const [a,b] of seams){
    const left=extend(a),right=extend(b);
    for(let k=0;k<steps.length;k++){
      const u=left+k,v=right+k;
      indices.push(k?v-1:b,k?u-1:a,u,u,v,k?v-1:b);
    }
  }
  piece.position=Float32Array.from(vertices);
  piece.normal=Float32Array.from(normals);
  piece.uv=Float32Array.from(tex);
  piece.skinIndex=Uint8Array.from(bones);
  piece.skinWeight=Float32Array.from(weights);
  piece.index=Uint16Array.from(indices);
}
