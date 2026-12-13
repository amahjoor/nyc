// A close-range layer over the fitted short haircut. One indexed mesh on
// the head bone. The solid cut underneath remains visible between locks.
import * as THREE from './vendor/three.module.min.js';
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

// Grow cards directly from the fitted, skinned surface. A stratified pass
// through triangle area avoids bunching on the high-resolution fringe. The
// original cut still supplies the silhouette and all long-range detail.
export function surfaceLocks(cut,marks,opacity) {
  const {position,normal,index,id}=cut;
  const [eyeX,eyeY,eyeZ]=marks.eye_l,cz=marks.crown[2];
  const scale=THREE.MathUtils.clamp(Math.abs(eyeX)/.03,.65,1.4);
  const crop=Boolean(cut.groom) || id.startsWith('short') || id.includes('hair_02') || id.includes('messy');
  const curls=id==='afro01'||cut.groom==='curl',braid=id.includes('braid')||id.includes('bun');
  const pieces=curls?230:braid?135:crop?218:236;
  const steps=curls?7:5;
  const random=mulberry((id.length+id.charCodeAt(1))*3167),jitter=()=>(random()-.5)*2;
  const areas=new Float32Array(index.length/3);
  const vec=()=>new THREE.Vector3();
  const a=vec(),b=vec(),c=vec(),root=vec(),N=vec(),T=vec(),B=vec(),p=vec(),n=vec();
  let total=0;
  for(let i=0;i<index.length;i+=3){
    a.fromArray(position,3*index[i]);
    b.fromArray(position,3*index[i+1]).sub(a);
    c.fromArray(position,3*index[i+2]).sub(a);
    total+=b.cross(c).length();
    areas[i/3]=total;
  }
  if(!(total>0))return null;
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
    if(h<(crop?-.003:-.096) || (Math.abs(x)<.074 && h<.047 && root.z>eyeZ-.036*scale))continue;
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
    if(cut.groom==='swept' && front>.24)T.set(x>.025?.66:-.51,.44,-.65);
    if(curls)T.set(jitter(),jitter(),jitter());
    if(cut.groom && (h<.031 || (cut.groom==='crop' && h<.067)))continue;
    T.addScaledVector(N,-T.dot(N));
    if(T.lengthSq()<.0036)continue;
    T.normalize();
    B.crossVectors(T,N).normalize();
    const length=scale*(curls?.015:cut.groom==='crop'?.013:braid?.020:crop?.029:.041)*(.91+.31*jitter());
    const height=scale*(curls?.011:cut.groom==='crop'?.0045:braid?.0055:.0062)*(.98+.41*jitter());
    const width=scale*(curls?.0019:.00105)*(.94+.31*jitter());
    const phase=random()*PI*2,spin=jitter(),start=out.length/3;
    const coil=curls && cut.groom ? scale*(.0042+.00125*jitter()) : 0;
    const from=(u>v&&u>w)?ia:v>w?ib:ic;
    for(let k=0;k<=steps;k++){
      const t=k/steps,d=t*length,curve=sin(t*PI);
      const f=curls?t*PI*2.1+phase:t*4+phase;
      const offset=width*curve*((curls?.88:.26)*sin(f)+spin*.6);
      const rise=height*(.85+.25*cos(f))*curve-.003*scale-d*d*(crop?3.4:1.55);
      for(const side of [-1,1]){
        const span=offset+side*width*(.034+.92*curve)*(1.11-.4*t);
        if(coil){
          // Loop around the scalp normal and turn back into the mass.
          const a=cos(f),b=sin(f),r=coil*(.416+.82*curve)+side*width*1.52;
          p.copy(root).addScaledVector(N,rise*1.34).addScaledVector(T,a*r).addScaledVector(B,b*r);
          n.copy(N).multiplyScalar(.64).addScaledVector(T,a).addScaledVector(B,b).normalize();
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
  const room=Math.floor((3370-triangles.length/3)/8);
  fringe(cut,marks,{vertices:out,uv,normals,triangles,joints,weights,roots},Math.min(room,162),opacity);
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
