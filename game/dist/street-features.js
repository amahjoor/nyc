import {Quaternion,Vector3} from './vendor/three.module.min.js';
import {mulberry} from './human-looks.js';
import {beardCoverage} from './face-hair.js';
import {HEAD_UV,PORTRAIT} from './face-detail.js';

// Rasterize the groomed cheek and jaw coverage in portrait space. The
// silhouette follows the head mesh, including phonemes and expressions.
// This work happens once in the cast worker, never on the render loop.
export function faceHairMask(skin,marks,style,coverage=beardCoverage(skin,marks,style)){
  const {index,uv}=skin;
  const [,,w,h]=PORTRAIT,[left,bottom,right,top]=HEAD_UV;
  const mask=new Float32Array(w*h);
  const U=i=>w*(uv[i*2]-left)/(right-left),V=i=>h*(top-uv[i*2+1])/(top-bottom);
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2];
    if(!(coverage[a]||coverage[b]||coverage[c]))continue;
    const x=U(a),y=V(a),bx=U(b)-x,by=V(b)-y,cx=U(c)-x,cy=V(c)-y;
    const det=bx*cy-by*cx;
    if(Math.abs(det)<.00001)continue;
    const x0=Math.max(0,Math.floor(x+Math.min(0,bx,cx))),x1=Math.min(w,Math.ceil(x+Math.max(0,bx,cx)));
    const y0=Math.max(0,Math.floor(y+Math.min(0,by,cy))),y1=Math.min(h,Math.ceil(y+Math.max(0,by,cy)));
    for(let v=y0;v<y1;v++)for(let u=x0;u<x1;u++){
      const dx=u+.5-x,dy=v+.5-y;
      const s=(dx*cy-dy*cx)/det,t=(dy*bx-dx*by)/det,r=1-s-t;
      if(Math.min(r,s,t)>=-.0004)mask[u+v*w]=r*coverage[a]+s*coverage[b]+t*coverage[c];
    }
  }
  return mask;
}

export function paintWhiskers(ctx,pieces,marks,look){
  if(!look.beard || look.beard==='none')return;
  const skin=pieces.find(p=>p.kind==='skin');
  if(!skin)return;
  const coverage=beardCoverage(skin,marks,look.beard);
  const mask=faceHairMask(skin,marks,look.beard,coverage);
  const coat=ctx.getImageData(...PORTRAIT),pixels=coat.data;
  const tone=parseInt((look.beardColour||look.hair||'#302520').slice(1),16);
  const hair=[tone>>16,tone>>8&255,tone&255].map(c=>c*.76+6);
  const stubble=look.beard==='stubble' || look.fineBeard;
  const random=mulberry(583),grain=new Float32Array(mask.length);
  // The jaw points across the rotated UV chart. Comb in the direction
  // of growth while leaving gaps in both the roots and cheek line.
  for(let i=0;i<mask.length;i++){
    if(mask[i]<.004)continue;
    grain[i]=random();
    const sample=grain[i]*.49+(grain[i-1]||0)*.32+(grain[i-2]||0)*.19;
    const speck=stubble?.72*grain[i]**1.6:.59+.39*grain[i];
    const strength=Math.min(.995,mask[i]*speck+(.32*grain[i]-.174)*(1-mask[i]));
    const root=.39+1.16*sample;
    if(strength<=0)continue;
    for(let k=0;k<3;k++){
      const j=4*i+k;
      const shade=hair[k]*root;
      pixels[j]+=strength*(shade-pixels[j]);
    }
  }
  ctx.putImageData(coat,PORTRAIT[0],PORTRAIT[1]);
  if(stubble)return;
  for(let i=0;i<12;i++){
    const shade=hair.map(value=>Math.min(255,Math.floor((value+4)*(.55+i*.081)+(i===11?16:0))));
    ctx.fillStyle='rgb('+shade.join(',')+')';
    ctx.fillRect(256+(i%4)*16,464+Math.floor(i/4)*16,16,16);
  }
  return whiskerTips(skin,marks,look.beard,coverage);
}

// Add a few tapered clumps at the hairline, lower lip and under the chin.
// Stratify by exposed triangle area. A blade inherits all four joints and
// the mouth row at its root so the tip follows the jaw during speech.
export function whiskerTips(skin,marks,style,coverage=beardCoverage(skin,marks,style)){
  if(style==='stubble'||style==='none'||!style)return;
  const {position:p,normal:n,index:faces}=skin;
  const random=mulberry(51666),v=()=>new Vector3();
  const a=v(),b=v(),c=v(),root=v(),axis=v(),side=v(),tip=v(),normal=v();
  const size=marks.eye_l[1]-marks.chin[1];
  const density=style==='goatee'?362:style==='moustache'?196:994;
  const weighted=[],tri=[];
  let total=0;
  for(let i=0;i<faces.length;i+=3){
    const x=faces[i],y=faces[i+1],z=faces[i+2];
    const amount=(coverage[x]+coverage[y]+coverage[z])/3;
    if(amount<.13)continue;
    a.fromArray(p,x*3);b.fromArray(p,y*3).sub(a);c.fromArray(p,z*3).sub(a);
    total+=b.cross(c).length()*Math.sqrt(amount);
    weighted.push(total);tri.push(i);
  }
  if(total<1e-6)return;
  const position=[],normals=[],index=[],uv=[],skinIndex=[],skinWeight=[],mouth=[];
  let j=0;
  for(let strand=0;strand<density;strand++){
    const goal=(strand+random())*total/density;
    while(j<tri.length-1 && weighted[j]<goal)j++;
    const start=tri[j],x=faces[start],y=faces[start+1],z=faces[start+2];
    const s=Math.sqrt(random()),u=1-s,l=random()*s,t=s-l;
    const cover=u*coverage[x]+l*coverage[y]+t*coverage[z];
    if(cover<.17)continue;
    const from=u>l&&u>t?x:l>t?y:z;
    const interpolate=(out,data)=>out.fromArray(data,x*3).multiplyScalar(u)
      .addScaledVector(b.fromArray(data,y*3),l).addScaledVector(c.fromArray(data,z*3),t);
    interpolate(root,p);interpolate(normal,n).normalize();
    // The neck shares a row of the cheek UV island under the jaw.
    if(normal.lengthSq()<.9 || normal.y<-.46 || root.y<marks.chin[1] ||
      root.z<marks.jaw[2]+.076*size)continue;
    const upper=root.y>(marks.lips?.[1]??marks.chin[1]+size*.4) && Math.abs(root.x)<.031;
    const long=upper?.033:.057,swirl=.55*Math.sin(207*root.y+143*root.x);
    axis.set((upper?.93*Math.sign(root.x):-root.x*5)+swirl+random()-.5,-1,.22+random()*.32);
    axis.addScaledVector(normal,-.7*axis.dot(normal)).normalize();
    side.crossVectors(axis,normal).normalize();
    const w=size*(.0023+random()*.00265);
    const chin=Math.min(1,Math.max(.27,(root.y-marks.chin[1])/size*10));
    root.addScaledVector(normal,.00016);
    tip.copy(root).addScaledVector(axis,size*long*(.51+random()*.64)*(.48+.52*cover)*chin)
      .addScaledVector(normal,size*(upper?.008:.016)*(.33+random())*cover*chin);
    const tint=Math.floor(random()**1.33*12),base=position.length/3;
    for(const k of [-1,1,0]){
      a.copy(k===0?tip:root).addScaledVector(side,k*w);
      position.push(a.x,a.y,a.z);
      a.copy(normal).addScaledVector(side,k*.32).normalize();
      normals.push(a.x,a.y,a.z);
      uv.push((264+(tint%4)*16)/512,(472+Math.floor(tint/4)*16)/512);
      mouth.push(skin.mouth?.[from]||0);
      for(let d=0;d<4;d++){
        skinIndex.push(skin.skinIndex[4*from+d]);skinWeight.push(skin.skinWeight[4*from+d]);
      }
    }
    index.push(base,base+1,base+2);
  }
  return {kind:'whiskers',id:'tips',position:Float32Array.from(position),normal:Float32Array.from(normals),
    uv:Float32Array.from(uv),index:Uint16Array.from(index),mouth:Uint16Array.from(mouth),
    skinIndex:Uint8Array.from(skinIndex),skinWeight:Float32Array.from(skinWeight)};
}

// Small rigid parts ride the actual head joint. Four solid swatches fit
// into a 64-pixel spare corner of the crowd atlas. No extra draws and no
// transparent surfaces in a crowd's depth pass.
const colours=['#292527','#9b7053','#dcab5a','#d4d6d5'];
export function putMetal(ctx){
  for(let i=0;i<4;i++){
    ctx.fillStyle=colours[i];ctx.fillRect(448+(i%2)*32,448+(i>>1)*32,32,32);
  }
}

export function fittedMetal(skin,marks,rig,look){
  const glasses=look.glasses && look.glasses!=='none';
  if(!glasses && !look.earring)return null;
  const head=rig.index.get('Head');
  const position=[],normal=[],index=[],uv=[],skinIndex=[],skinWeight=[];
  const vertex=(point,n,paint)=>{
    const i=position.length/3;
    position.push(point.x,point.y,point.z);normal.push(n.x,n.y,n.z);
    uv.push((464+(paint%2)*32)/512,(464+(paint>>1)*32)/512);
    skinIndex.push(head,0,0,0);skinWeight.push(1,0,0,0);
    return i;
  };
  function tube(path,radius,paint,closed=false,sides=5){
    const len=path.length,start=position.length/3;
    const forward=new Vector3(),across=new Vector3(0,0,1),up=new Vector3(),n=new Vector3(),p=new Vector3();
    for(let i=0;i<len;i++){
      const prev=closed?(i+len-1)%len:Math.max(0,i-1),next=closed?(i+1)%len:Math.min(i+1,len-1);
      forward.subVectors(path[next],path[prev]).normalize();
      if(Math.abs(forward.dot(across))>.98)across.set(0,1,0);
      up.crossVectors(forward,across).normalize();across.crossVectors(up,forward).normalize();
      for(let j=0;j<sides;j++){
        const theta=2*j*Math.PI/sides;
        n.copy(up).multiplyScalar(Math.sin(theta)).addScaledVector(across,Math.cos(theta));
        vertex(p.copy(path[i]).addScaledVector(n,radius),n,paint);
        if(next===i)continue;
        const a=start+i*sides,b=start+next*sides,k=(j+1)%sides;
        index.push(a+j,a+k,b+k,a+j,b+k,b+j);
      }
    }
  }
  if(glasses){
    const round=look.glasses==='round',tint=round?1:0;
    const [left,right]=[marks.eye_l,marks.eye_r].map(p=>new Vector3(...p));
    const gap=left.distanceTo(right),middle=left.clone().lerp(right,.5);
    const w=gap*.438,h=gap*(round?.381:.286),r=round?.00137:.00213;
    const P=skin.position;
    let front=middle.z;
    for(let i=0;i<P.length;i+=3)
      if(Math.abs(P[i])<gap && Math.abs(P[i+1]-middle.y)<h)front=Math.max(front,P[i+2]);
    front+=.0031;
    for(const sign of [-1,1]){
      const eye=sign>0?left:right,ear=sign>0?marks.ear_l:marks.ear_r;
      const point=(x,y,z)=>new Vector3(eye.x+sign*x,eye.y+y,front+z);
      const at=t=>{
        const shape=v=>Math.sign(v)*Math.pow(Math.abs(v),round?.89:.58);
        const x=shape(Math.cos(t)),y=shape(Math.sin(t));
        return point(x*w,y*h-.003,-.009*(x+1)*.5);
      };
      tube(Array.from({length:24},(_,i)=>at(i*Math.PI/12)),r,tint,true);
      const hinge=at(.33);
      const arm=point(w+.01,.004,-.043);
      tube([hinge,point(w+.004,.004,-.014),arm,
        new Vector3(ear[0]*.97,ear[1]+gap*.765,ear[2]+.014),
        new Vector3(ear[0]*.91,ear[1]+gap*.475,ear[2]-.024)],r*.91,tint);
      tube([at(.245),at(.397)],r*1.16,round?2:3);
      tube([at(1.04),at(1.22),at(1.4)],r*1.015,round?2:1);
    }
    tube([new Vector3(right.x+w,middle.y+.002,front),
      new Vector3(middle.x,middle.y+.005,front+.0025),new Vector3(left.x-w,middle.y+.002,front)],r,tint);
  }
  if(look.earring)for(const ear of [marks.ear_l,marks.ear_r]){
    const sign=Math.sign(ear[0]),p=new Vector3(...ear);
    p.x+=sign*.0018;p.y+=.0031;
    tube([p.clone().add(new Vector3(-sign*.004,0,-.002)),p.clone().add(new Vector3(sign*.003,0,.002))],
      look.earring==='stud'?.0036:.0027,2,false,7);
    const radius=look.earring==='hoop'?.014:.0022;
    const rotation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),sign*.61);
    const path=Array.from({length:16},(_,i)=>{
      const a=i*Math.PI/8;
      return new Vector3(Math.sin(a)*radius,(Math.cos(a)-1)*radius,0).applyQuaternion(rotation).add(p);
    });
    tube(path,.00125,look.earring==='stud'?3:2,true,6);
  }
  return {kind:'metal',id:'frames',position:Float32Array.from(position),normal:Float32Array.from(normal),
    index:Uint16Array.from(index),skinIndex:Uint8Array.from(skinIndex),skinWeight:Float32Array.from(skinWeight),
    uv:Float32Array.from(uv)};
}
