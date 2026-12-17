// A close-range layer over the fitted short haircut. One indexed mesh on
// the head bone. The solid cut underneath remains visible between locks.
import * as THREE from './vendor/three.module.min.js';
import { forelocks, partDirection, fringeSurface } from './fringe.js';
import { paintedShine } from './hair-tone.js';
import { ponytailEdge } from './ponytail-edge.js';
import { mulberry } from './human-looks.js';

const {sin,cos,PI}=Math;
let strands;

// Separate fibres thin and lift away towards the free end of each lock.
// The mip chain gives the same average coverage when the head is small.
export function fibreMap() {
  if(strands)return strands;
  const size=256, data=new Uint8Array(size*size*4), random=mulberry(3177);
  const smooth=THREE.MathUtils.smoothstep;
  const hairs=Array.from({length:122},(_,i)=>({
    x:i/122,phase:random()*6,radius:random()*.006+.0035,shade:random()*.74+.22,
    end:1.03-random()*.25-Math.abs(i/122-.5)*.25,
  }));
  for(let j=0;j<size;j++) {
    const t=j/(size-1);
    for(const h of hairs) {
      const x=h.x+.013*sin(t*5+h.phase)+.039*sin(t*7+h.phase)*t*t;
      const r=h.radius*(1.05-.7*t);
      const strength=smooth(h.end-t,-.08,.14);
      for(let i=Math.max(0,Math.floor((x-r)*size));i<=Math.min(size-1,Math.ceil((x+r)*size));i++) {
        const s=i/(size-1), o=(j*size+i)*4;
        const edge=smooth(Math.min(s,1-s),0,.13);
        const a=(1-smooth(Math.abs(s-x),0,r))*strength*edge;
        const value=Math.round(255*a);
        if(data[o+3]>=value)continue;
        const color=255*h.shade*(.88+.1*sin(t*5+h.phase));
        data[o]=data[o+1]=data[o+2]=color;
        data[o+3]=value;
      }
    }
  }
  strands=new THREE.DataTexture(data,size,size);
  strands.name='Comb fibres';
  strands.generateMipmaps=true;
  strands.magFilter=THREE.LinearFilter;
  strands.minFilter=THREE.LinearMipmapLinearFilter;
  strands.anisotropy=4;
  strands.needsUpdate=true;
  return strands;
}

// Find the lower silhouette of the fitted fringe in head space. Meshes in
// the collection have different UV charts and often many overlapping cards,
// so a single boundary loop or a painted hairline won't follow all of them.
function fringe(cut,marks,buffer,limit,opacity) {
  // On longer styles the lower edge can be fully transparent.
  if(!marks || limit<=0 || !['short01','short02','short03','short04','afro01'].includes(cut.id))return;
  // A short fringe has a transparent border well below the real hairline.
  if(cut.id==='short02' && !opacity)return;
  const [eyeX,eyeY,eyeZ]=marks.eye_l;
  const scale=THREE.MathUtils.clamp(Math.abs(eyeX)/.03,.65,1.4);
  const {position:p,index}=cut;
  const width=.074*scale, bins=72, dx=width*2/bins;
  const line=[];
  for(let i=0;i<index.length;i++){
    let a=index[i], b=index[i%3===2?i-2:i+1];
    if(p[a*3]>p[b*3])[a,b]=[b,a];
    const left=p[a*3],right=p[b*3];
    if(left>=width||right<=-width||left===right)continue;
    const lo=Math.max(0,Math.ceil((left+width)/dx)),hi=Math.min(bins,Math.floor((right+width)/dx));
    for(let k=lo;k<=hi;k++){
      const x=k*dx-width,t=(x-left)/(right-left);
      const z=p[a*3+2]*(1-t)+p[b*3+2]*t;
      const y=p[a*3+1]*(1-t)+p[b*3+1]*t;
      if(z<eyeZ-scale*(.024+.039*(x/width)**2))continue;
      if(opacity && opacity(cut.uv[2*a]*(1-t)+cut.uv[2*b]*t,cut.uv[2*a+1]*(1-t)+cut.uv[2*b+1]*t)<.75)continue;
      if(!line[k]||line[k].y>y)line[k]={x,y,z,bone:t<.5?a:b};
    }
  }

  const {vertices,uv,normals,triangles,weights,joints,roots,colours}=buffer;
  const random=mulberry(1913817+cut.id.length*237);
  const jitter=()=>random()*2-1;
  const curl=cut.id==='afro01';
  const sections=4, n=new THREE.Vector3();
  for(let j=0;j<limit;j++){
    const k=1+Math.floor((j+random())*(bins-1)/limit);
    const edge=line[k];
    if(!edge)continue;
    const h=(edge.y-eyeY)/scale,x=edge.x/scale;
    if(h<.024 || h>.094 || Math.abs(x)>.059)continue;
    if(cut.id==='short04' && (h<.056 || Math.abs(x)>.046))continue;
    const left=line[k-1]||edge,right=line[k+1]||edge;
    const slope=THREE.MathUtils.clamp((right.y-left.y)/(2*dx),-1,1);
    const from=edge.bone;
    const root=edge.x+dx*jitter();
    const sweep=(cut.id==='short03'?.005:.001)+.0026*jitter();
    const length=.011*(.95+.34*jitter());
    const offset=cut.id==='short04'?.0027+.006*(x/.044)**2:0;
    const longer=cut.id==='short02';
    const hang=(longer?.0036:.002)+(longer?.0029:.0017)*jitter()-.0009*Math.abs(slope)-offset;
    const roll=jitter(), wave=jitter(), tone=1.25+random()*1.22;
    const radius=(.00068+.00049*jitter())*scale;
    const first=vertices.length/3;
    for(let row=0;row<=sections;row++){
      const t=row/sections, bend=sin(PI*t);
      const turn=sweep*t+roll*bend*(curl?.003:.0015);
      const y=-hang+t*length;
      const height=1.-t;
      const span=radius*(.19+.93*t);
      const z=.0004+bend*(.001+.0006*wave)-Math.max(y,0)*.09;
      for(const side of [-1,1]){
        vertices.push(root+side*span+turn*scale,edge.y+y*scale+side*span*slope,
          edge.z+z*scale-(side*span+turn*scale)*x*7);
        n.set(x*9+.12*side,.18+roll*.08,1.).normalize();
        normals.push(n.x,n.y,n.z);
        uv.push(.5+side*.34,.06+.82*height);
        if(colours)colours.push(tone,tone,tone);
        if(roots){
          roots.push(from);
          for(let m=0;m<4;m++){
            joints.push(cut.skinIndex[4*from+m]);weights.push(cut.skinWeight[4*from+m]);
          }
        }
      }
      if(row){
        const i=first+row*2;
        triangles.push(i-2,i-1,i,i,i-1,i+1);
      }
    }
  }
}

export function sweptLocks(hair,marks) {
  const positions=[],normals=[],uv=[],colours=[],indices=[];
  const bounds=new THREE.Box3().setFromArray(hair.position);
  const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const rx=size.x*.498, ry=size.y*.512, rz=size.z*.535;
  const random=mulberry(893), jitter=r=>(random()-.5)*r;
  const sections=12;
  function lock(phi,theta,length,arc,volume,width) {
    const first=positions.length/3, phase=random()*6, luster=.72+random()*.58;
    const split=random()>.5;
    for(let k=0;k<=sections;k++) {
      const f=k/sections, ridge=sin(PI*f);
      const a=theta-f*length;
      const bend=phi+arc*ridge+.034*sin(phase+7*f)*ridge;
      const wave=.67+.27*sin(phase+8*f)+.06*cos(17*f);
      const lift=volume*ridge*wave-.046*cos(2*PI*f);
      const taper=width*(1.04-f*f*.62);
      const tone=luster*(.67+.5*ridge);
      for(let i=-1;i<=1;i++) {
        const b=bend+i*taper, c=a+.04*i*ridge;
        const span=1+lift-.043*i*i;
        positions.push(center.x+rx*span*sin(b),center.y+ry*span*cos(b)*cos(c),center.z+rz*span*cos(b)*sin(c));
        const normal=b+.45*i;
        normals.push(sin(normal),cos(normal)*cos(c),cos(normal)*sin(c));
        uv.push(.5+i*(split?.5:-.5),f);
        colours.push(tone,tone,tone);
        if(k>0 && i<1) {
          const n=first+k*3+i+1;
          indices.push(n-3,n-2,n,n,n-2,n+1);
        }
      }
    }
  }
  for(let i=0;i<55;i++) {
    const b=1.05*(2*i/54-1), edge=Math.abs(b);
    lock(b,1.22-.14*edge+jitter(.13),1.67+jitter(.66),-.33*(1-edge)+jitter(.21),
      (.205-.102*edge)*(1+jitter(.62)),.128+jitter(.105));
  }
  for(let i=0;i<65;i++) {
    const b=jitter(2.56);
    lock(b,.52+jitter(.93),1.88+jitter(.85),-.19+jitter(.34),.126+jitter(.086),.132+jitter(.102));
  }
  for(let i=0;i<54;i++) {
    const b=jitter(2.29);
    lock(b,-.71+jitter(.86),1.45+jitter(.73),jitter(.28),.11+jitter(.068),.108+jitter(.044));
  }
  for(const side of [-1,1])for(let i=0;i<26;i++) {
    lock(side*(1.21+jitter(.57)),1.04+jitter(.41),2.24+jitter(.53),-side*.13,.124+jitter(.092),.113);
  }
  fringe(hair,marks,{vertices:positions,uv,normals,triangles:indices,colours},228);
  const geometry=new THREE.BufferGeometry();
  for(const [name,data,n] of [['position',positions,3],['normal',normals,3],['color',colours,3],['uv',uv,2]]){
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
  }
  geometry.setIndex(indices);
  return {geometry,map:fibreMap()};
}

// The cut has a fitted grid for scalp longitude and distance from the
// hairline. Follow that surface around the ear and the temple. Projecting
// straight out from the crown misses the sideburn and floats at the nape.
function clippedRoots(cut,buffer,limit,scale){
  const {grid,position,normal,skinIndex,skinWeight,groom}=cut;
  if(!grid||limit<1)return;
  const {vertices,uv,normals,triangles,weights,joints,roots}=buffer;
  const {rows,columns}=grid;
  const row=rows+1,random=mulberry(17713+cut.id.length),jitter=()=>random()*2-1;
  const vector=()=>new THREE.Vector3();
  const point=vector(),along=vector(),n=vector(),side=vector(),look=vector();
  const a=vector(),b=vector(),c=vector(),d=vector();
  function sample(data,u,v,p){
    const x=(u-Math.floor(u))*columns,y=(1-v)*rows;
    const i=Math.floor(x),j=Math.min(rows-1,Math.floor(y)),first=i*row+j;
    a.fromArray(data,first*3);b.fromArray(data,(first+1)*3);
    c.fromArray(data,(first+row)*3);d.fromArray(data,(first+row+1)*3);
    p.lerpVectors(a.lerp(b,y-j),c.lerp(d,y-j),x-i);
    return first+(x-i>.5?row:0)+(y-j>.5?1:0);
  }
  const curl=groom==='curl',swept=groom==='swept',crop=groom==='crop';
  for(let i=0;i<limit;i++){
    // The short crop hugs the temple closely. Sample the whole cut
    // along the same curved surface used by the fitted hairline.
    const upper=crop && i%2===1;
    const u=(i+random())/limit,theta=2*PI*(u-.5),face=1-THREE.MathUtils.smoothstep(Math.abs(theta),.48,1.13);
    const taper=1-face;
    const grow=.083+taper*(curl?.3:swept?.19:.39);
    const start=upper?.14+random()*.64:grow*(.201+random()**1.4*.456);
    const length=upper?.107+.058*jitter():(.032+taper*.006)*(1+.46*jitter())+(swept?.041*face:0);
    const sweep=upper?-grid.flow*.158*length*(.35+.65*face)+.0047*jitter():
      .0039*jitter()+taper*Math.sign(theta)*.0038-.0055*face;
    const width=scale*(upper?.00051:crop?.000257:curl?.000384:.000357)*(.92+.59*jitter());
    const spin=jitter();
    const base=vertices.length/3;
    const phase=random()*2*PI;
    for(let j=0;j<=3;j++){
      const t=j/3,arc=sin(t*PI),x=u+sweep*t+(curl?.003:.0011)*arc*sin(t*4+phase),z=start+t*length;
      const from=sample(position,x,z,point);
      sample(normal,x,z,n);n.normalize();
      sample(position,x+.0015,z,along);
      along.sub(point).normalize();
      const rise=scale*(upper?-.00043+arc*(.00205+.00067*spin):
        .00013+arc*(curl?.00091:.00066)-.00034*t);
      point.addScaledVector(n,rise);
      for(const s of [-1,1]){
        side.copy(point).addScaledVector(along,s*width*(.041+arc*(1.08-.38*t)));
        look.copy(n).addScaledVector(along,.15*s+spin*.14).normalize();
        vertices.push(side.x,side.y,side.z);
        normals.push(look.x,look.y,look.z);
        uv.push(.5+s*.39,.02+.867*t);
        roots.push(from);
        for(let k=from*4;k<from*4+4;k++){
          joints.push(skinIndex[k]);weights.push(skinWeight[k]);
        }
      }
      if(j){
        const end=base+2*j;
        triangles.push(end-2,end-1,end,end,end-1,end+1);
      }
    }
  }
}

// Two turns of elastic. The opening moves with the head morph, so measure
// it across and along the join on the fitted ponytail, in bind coordinates.
export function ponytailBand(cut){
  if(!cut?.hairline)return null;
  const at=i=>new THREE.Vector3().fromArray(cut.position,3*i);
  const low=at(3384),high=at(3425),left=at(3389),right=at(3400);
  const dy=high.y-low.y,dz=high.z-low.z,radius=Math.hypot(dy,dz)*.5;
  const shape=[[0,-.29],[.86,-.29],[.966,-.24],[1,-.15],[.98,-.07],[.94,-.035],
    [.986,0],[1,.112],[.985,.194],[.904,.25],[0,.25]];
  const band=new THREE.LatheGeometry(shape.map(([x,y])=>new THREE.Vector2(x,y)),20);
  band.scale((right.x-left.x)*.565,radius,radius*1.12);
  band.rotateX(Math.atan2(-dy,dz));
  band.translate((right.x+left.x)*.5,(low.y+high.y)*.5,(low.z+high.z)*.5);
  band.userData.joint=cut.skinIndex[3384*4];
  return band;
}

// Short, tapered hairs curl back from the hairline. Follow its actual
// edge, which rises above the ear and turns sharply at the sideburn.
function tiedHairline(cut,buffer,limit,scale,random){
  const {position,normal,index,skinIndex,skinWeight}=cut;
  const {vertices,uv,normals,triangles,weights,joints,roots}=buffer;
  const a=new THREE.Vector3(),b=a.clone(),base=a.clone(),n=a.clone();
  const tangent=a.clone(),across=a.clone(),p=a.clone(),shade=a.clone();
  const lines=ponytailEdge.length/4,lengths=new Float32Array(lines);
  // Edges refer to triangle corners. A UV split can give two corners
  // at one position different coverage, so sample each face separately.
  function anchor(key,values,out){
    const i=ponytailEdge[key],j=i%3===2?i-2:i+1,t=ponytailEdge[key+1]*.001;
    out.fromArray(values,3*index[i]).lerp(shade.fromArray(values,3*index[j]),t);
    return index[t<.5?i:j];
  }
  let total=0;
  for(let i=0;i<lines;i++){
    anchor(i*4,position,a);anchor(i*4+2,position,b);
    lengths[i]=total+=a.distanceTo(b);
  }
  if(!total)return;
  let edge=0;
  for(let i=0;i<limit;i++){
    const u=total*(i+random())/limit;
    while(edge<lines-1 && lengths[edge]<u)edge++;
    const first=vertices.length/3,key=edge*4;
    const j=anchor(key,position,a),k=anchor(key+2,position,b);
    const fraction=1-(lengths[edge]-u)/Math.max(.000001,a.distanceTo(b));
    const from=fraction<.5?j:k;
    base.lerpVectors(a,b,fraction);across.subVectors(b,a).normalize();
    anchor(key,normal,n);anchor(key+2,normal,b);n.lerp(b,fraction).normalize();
    const reach=scale*(.00078+.00205*random()**2);
    const width=scale*(.00012+.00021*random());
    const sweep=.73*(random()-.5);
    tangent.crossVectors(n,across).addScaledVector(across,sweep).normalize();
    const length=scale*(.0047+.0044*random()),curve=scale*(random()-.5)*.002;
    for(let step=0;step<=3;step++){
      const t=step===1?.172:step===2?.48:step/3,d=(reach+length)*t-reach,arc=sin(step*PI/3);
      const rise=scale*(.00011+.00062*arc-.00143*t*t)-4*d*d;
      for(const side of [-1,1]){
        const spread=curve*arc+side*width*(.032+arc);
        p.copy(base).addScaledVector(n,rise).addScaledVector(tangent,d).addScaledVector(across,spread);
        shade.copy(n).addScaledVector(across,.11*side).normalize();
        vertices.push(p.x,p.y,p.z);normals.push(shade.x,shade.y,shade.z);
        uv.push(.5+.29*side,.763-.68*t);roots.push(from);
        for(let m=4*from;m<4*from+4;m++){joints.push(skinIndex[m]);weights.push(skinWeight[m]);}
      }
      if(step){
        const v=first+step*2;
        triangles.push(v-2,v-1,v,v,v-1,v+1);
      }
    }
  }
}

// Grow cards directly from the fitted, skinned surface. A stratified pass
// through triangle area avoids bunching on the high-resolution fringe. The
// original cut still supplies the silhouette and all long-range detail.
export function surfaceLocks(cut,marks,opacity) {
  const {position,normal,index,id}=cut;
  const [eyeX,eyeY,eyeZ]=marks.eye_l,cz=marks.crown[2];
  const scale=THREE.MathUtils.clamp(Math.abs(eyeX)/.03,.65,1.4);
  const crop=Boolean(cut.groom) || id.startsWith('short') || id.includes('hair_02') || id.includes('messy');
  const curls=id==='afro01'||cut.groom==='curl',braid=id.includes('braid')||id.includes('bun');
  const loose=paintedShine(id),part=partDirection(id);
  const surface=loose&&fringeSurface(cut,marks,opacity);
  const closeCrop=cut.grid && cut.groom==='crop';
  const tied=!!cut.hairline;
  const pieces=closeCrop?0:tied?112:curls?230:braid?135:crop?218:236;
  const steps=curls?7:5;
  const random=mulberry((id.length+id.charCodeAt(1))*3167),jitter=()=>(random()-.5)*2;
  const areas=closeCrop?null:new Float32Array(index.length/3);
  const vec=()=>new THREE.Vector3();
  const a=vec(),b=vec(),c=vec(),root=vec(),N=vec(),T=vec(),B=vec(),p=vec(),n=vec();
  let total=0;
  if(areas)for(let i=0;i<index.length;i+=3){
    a.fromArray(position,3*index[i]);
    b.fromArray(position,3*index[i+1]).sub(a);
    c.fromArray(position,3*index[i+2]).sub(a);
    total+=b.cross(c).length();
    areas[i/3]=total;
  }
  if(areas && !(total>0))return null;
  const out=[],normals=[],uv=[],triangles=[],joints=[],weights=[],roots=[];
  let tri=0;
  for(let j=0;j<pieces;j++){
    const target=total*((j+random())/pieces);
    while(tri<areas.length-1&&areas[tri]<target)tri++;
    const ia=index[3*tri],ib=index[3*tri+1],ic=index[3*tri+2];
    const s=Math.sqrt(random()),u=1-s,v=s*random(),w=s-v;
    const sample=(out,values)=>out.fromArray(values,ia*3).multiplyScalar(u)
      .addScaledVector(b.fromArray(values,ib*3),v).addScaledVector(c.fromArray(values,ic*3),w);
    sample(root,position);
    const h=(root.y-eyeY)/scale,x=root.x/scale,z=(root.z-cz)/scale;
    if(h<(cut.full?-.11:crop?-.003:-.096) || (Math.abs(x)<.074 && h<.047 && root.z>eyeZ-.036*scale))continue;
    sample(N,normal).normalize();
    if(N.lengthSq()<.8)continue;
    a.set(x,Math.max(-.012,h-.023),z).normalize();
    if(N.dot(a)<0)N.negate();
    if(N.dot(a)<.28 || (N.y<-.13 && h>.01))continue;
    N.lerp(a,.45).normalize();
    // Comb over the part, then down around the ear and towards the nape.
    const top=THREE.MathUtils.smoothstep(h,.01,.098);
    const front=THREE.MathUtils.smoothstep(z,.015,.095);
    const sweep=x<.022?-.84:.84;
    T.set(sweep*top+.09*jitter(),-1+top*.72,-.11+top*(front*1.66-.78));
    if(!crop&&front>.6&&h<.084)T.set(sweep*1.18,-.60,-.33);
    if(tied){
      if(h<-.056 || (h<.01 && z<-.076))continue;
      T.set(-x,.038-h,-.095-z);
    }else if(loose){
      if(part && front>.31 && x*part>-.046){
        T.set(part*(.53+front*.68),-.63+top*.21,-.49+front*.24);
      }else if(id.includes('bangs') && front>.57){
        T.set(x*3+.074*jitter(),-.92,.17+top*.83);
      }else{
        T.set(Math.sign(x)*top*.68,-1+top*.58,-.25+top*(front*1.57-.41));
      }
    }
    if(cut.groom==='swept' && front>.24)T.set(x>.025?.66:-.51,.44,-.65);
    if(curls)T.set(jitter(),jitter(),jitter());
    // A full head of curls has ringlets all the way down. The shop's other cuts keep them to the top.
    if(cut.groom && !cut.full && (h<.031 || (cut.groom==='crop' && h<.067)))continue;
    T.addScaledVector(N,-T.dot(N));
    if(T.lengthSq()<.0036)continue;
    T.normalize();
    B.crossVectors(T,N).normalize();
    const length=scale*(cut.full?.027:curls?.015:tied?.022:braid?.020:crop?.029:.041)*(.91+.31*jitter());
    const height=scale*(cut.full?.016:curls?.011:tied?.0049:braid?.0055:.0062)*(.98+.41*jitter());
    const width=scale*(cut.full?.0068:curls?.0019:tied?.00035:loose?.00057:.00105)*(.94+.31*jitter());
    const phase=random()*PI*2,spin=jitter(),start=out.length/3;
    if(surface){
      if(!surface.covered(root.x,root.y,root.z))continue;
      p.copy(root).addScaledVector(T,length*.78);
      if(!surface.covered(p.x,p.y,p.z))continue;
    }
    const coil=curls && cut.groom ? scale*(cut.full?.0105+.003*jitter():.0042+.00125*jitter()) : 0;
    const from=(u>v&&u>w)?ia:v>w?ib:ic;
    for(let k=0;k<=steps;k++){
      const t=k/steps,d=t*length,curve=sin(t*PI);
      const f=curls?t*PI*1.84+phase:t*4+phase;
      const offset=width*curve*((curls?.88:.26)*sin(f)+spin*.6);
      const rise=height*(.85+.25*cos(f))*curve-.003*scale-d*d*(crop?3.4:1.55);
      for(const side of [-1,1]){
        const span=offset+side*width*(.034+.92*curve)*(1.11-.4*t);
        if(coil){
          // Twist a narrow lock about the scalp normal. Sink both ends
          // into the cut so overlapping ringlets have no rectangular caps.
          const a=cos(f),b=sin(f),r=coil*(.277+.73*curve);
          const span=side*width*(.067+.709*curve);
          const w=cos(t*PI*.83+spin*.81);
          const dh=span*sin(t*PI*.83+spin*.81);
          const lift=height*(.91+.11*cos(f))*curve-.0034*scale;
          p.copy(root).addScaledVector(N,lift+dh)
            .addScaledVector(T,a*(r+span*w)).addScaledVector(B,b*(r+span*w));
          n.copy(N).multiplyScalar(.85)
            .addScaledVector(T,a*.34+b*.21*side)
            .addScaledVector(B,b*.34-a*.21*side).normalize();
        }else{
          p.copy(root).addScaledVector(N,rise).addScaledVector(T,d).addScaledVector(B,span);
          n.copy(N).addScaledVector(T,t*.16-.07).addScaledVector(B,side*.19+spin*.13).normalize();
        }
        out.push(p.x,p.y,p.z); normals.push(n.x,n.y,n.z);
        uv.push(.5+.5*side*(j%2?1:-1),t);
        roots.push(from);
        for(let m=0;m<4;m++){
          joints.push(cut.skinIndex[4*from+m]);weights.push(cut.skinWeight[4*from+m]);
        }
      }
      if(k>0){
        const i=start+k*2;
        triangles.push(i-2,i-1,i,i,i-1,i+1);
      }
    }
  }
  const room=3370-triangles.length/3;
  const buffer={vertices:out,uv,normals,triangles,joints,weights,roots};
  if(cut.grid)clippedRoots(cut,buffer,Math.min(Math.floor(room/6),closeCrop?556:318),scale);
  else if(tied)tiedHairline(cut,buffer,Math.min(Math.floor(room/6),455),scale,random);
  else if(loose)forelocks(cut,marks,buffer,Math.min(Math.floor(room/8),231),surface,random);
  else fringe(cut,marks,buffer,Math.min(Math.floor(room/8),162),opacity);
  if(!triangles.length)return null;
  return {kind:'hair',groom:cut.groom,id:'comb-'+id,position:Float32Array.from(out),normal:Float32Array.from(normals),
    uv:Float32Array.from(uv),index:Uint16Array.from(triangles),skinIndex:Uint8Array.from(joints),
    skinWeight:Float32Array.from(weights),roots:Uint32Array.from(roots)};
}

export function fittedLocks(cut,marks) {
  if(cut.id==='short04')return sweptLocks(cut,marks);
  const cards=surfaceLocks(cut,marks);
  if(!cards)return null;
  const geometry=new THREE.BufferGeometry();
  for(const [key,size] of [['position',3],['normal',3],['uv',2]]){
    geometry.setAttribute(key,new THREE.BufferAttribute(cards[key],size));
  }
  geometry.setIndex(new THREE.BufferAttribute(cards.index,1));
  return {geometry,map:fibreMap()};
}
