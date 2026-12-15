import {bindServiceArt,librarySheet} from './service-art.js';
import * as THREE from './vendor/three.module.min.js';
import { roomPoint } from './room.js';
import { lightRoomSurface } from './room-finish.js';
import { bindCitySurface } from './city-materials.js';

// The spare UVs of a wooden worktop carry its local coordinates. This
// keeps contact with the objects above it attached at every screen size.
// -1 is unprinted, nonnegative UVs sample the printed art atlas.
const worktopInk = /* glsl */`
if(printUV.x< -2.) {
  float shade=1.;
  vec3 spill=vec3(1.);
  if(printUV.x< -12.) {
    // A sample points down +Y in this local frame, even when the
    // shelf runs obliquely to the street. Heel and toe have separate weight.
    vec2 q=printUV+vec2(16.,0.);
    float toe=length((q-vec2(0.,.047))*vec2(14.,8.9));
    float heel=length((q+vec2(0.,.076))*vec2(16.3,12.));
    shade*=.27+.73*smoothstep(.49,1.23,min(toe,heel));
  }else if(printUV.x> -6.) {
    vec2 q=printUV+vec2(4.,0.);
    // Two soles and three stacks of folded garments.
    vec2 under=vec2(q.x-.52,abs(q.y)-.14);
    under.y+=.238*under.x;
    float sole=length(under*vec2(6.71,13.4));
    shade*=.34+.66*smoothstep(.48,1.1,sole);
    float column=clamp(floor((q.x+.725)/.35),0.,2.);
    vec2 gap=abs(q-vec2(column*.35-.55,0.))-vec2(.122,.183);
    shade*=.42+.58*smoothstep(.0,.069,length(max(gap,0.)));
  }else {
    // Orient both place settings in the same frame, with the lamp at +X.
    vec2 q=printUV+vec2(8.,0.);
    vec2 seat=q*sign(q.y);
    float plate=length(seat-vec2(0.,.223));
    float stem=length(seat-vec2(.187,.101));
    float base=length(q-vec2(.315,0.));
    float knife=length(vec2(abs(q.x)-.149,max(0.,abs(abs(q.y)-.224)-.091)));
    shade*=.36+.64*smoothstep(.073,.158,plate);
    shade*=.47+.53*smoothstep(.027,.062,stem);
    shade*=.37+.63*smoothstep(.038,.084,base);
    shade*=.58+.42*smoothstep(.004,.022,knife);
    spill+=vec3(1.43,.84,.29)/(.64+30.*base*base);
  }
  diffuseColor.rgb*=shade*spill;
}
`;

// Library walls keep the historical city photographs. The shelves and
// desk books use a different print sheet in the furniture draw.
const furnishingSheet=room=>room.place?.kind==='library'?librarySheet:room.finish?.sheet;

// Small items share one indexed draw. Coordinates are (across, depth, up)
// in metres in the plan's frame, including shops on skewed corner lots.
export function roomModel(room,y,sheet=furnishingSheet(room)) {
  const positions=[], colors=[], tiles=[], ink=[], indices=[], tone=new THREE.Color();
  const right=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const swatches=new Map();
  // A mechanical assembly must keep its right angles on skewed lots.
  // Carry the centre with the wall but leave its internal basis orthogonal.
  let pivot;
  function rigid(b,build){
    const outer=pivot;
    pivot=b;
    try{return build();}finally{pivot=outer;}
  }
  function vertex(point,color,tile,print=-1,u=0,v=0) {
    const [a,b,h]=point, [x,z]=roomPoint(room,pivot===undefined?a:a-(room.skew||0)*(b-pivot),b);
    positions.push(x,y+h,z);
    let rgb=swatches.get(color);
    if(!rgb) {
      tone.set(color);
      rgb=[tone.r,tone.g,tone.b].map(c=>Math.round(c*255));
      swatches.set(color,rgb);
    }
    colors.push(...rgb);tiles.push(tile);
    if(print==='full')ink.push(u,v);
    else if(print<0)ink.push(-1,-1);
    else ink.push(((print%4)+.016+.968*u)/4,1-(Math.floor(print/4)+.016+.968*(1-v))/4);
    return tiles.length-1;
  }

  // Points in print order, bottom left to top left around the sheet.
  function quad(a,b,c,d,color,tile=0,print=-1,u0=0,u1=1,upper=color) {
    const i=vertex(a,color,tile,print,u0,0);
    vertex(b,color,tile,print,u1,0);vertex(c,upper,tile,print,u1,1);vertex(d,upper,tile,print,u0,1);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  // A book cover or spine can occupy any rectangle of the atlas.
  function art(a,b,c,d,[l,v,r,t],color=0xffffff){
    const i=vertex(a,color,0,'full',l,v);
    vertex(b,color,0,'full',r,v);vertex(c,color,0,'full',r,t);vertex(d,color,0,'full',l,t);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function picture(a,b,h,w,height,print,side=0) {
    const dx=side?0:w*.5*right, dz=side?-side*w*.5*right:0;
    quad([a-dx,b-dz,h],[a+dx,b+dz,h],[a+dx,b+dz,h+height],[a-dx,b-dz,h+height],0xffffff,0,print);
  }
  // Join a series of rings. All faces in a profile share a finish, and
  // normal derivatives in the material keep machined edges sharp.
  function skin(rings,color,tile,cap=true) {
    const n=rings[0].length;
    let start=tiles.length;
    for(const ring of rings)for(const point of ring)vertex(point,color,tile);
    if(cap)for(let i=2;i<n;i++)indices.push(start,start+i-1,start+i);
    for(let r=1;r<rings.length;r++,start+=n){
      for(let j=0;j<n;j++) {
        const i=start+j,k=start+(j+1)%n;
        indices.push(i,k,k+n,i,k+n,i+n);
      }
    }
    if(cap)for(let i=2;i<n;i++)indices.push(start,start+i,start+i-1);
  }
  function box(a,b,w,d,h,up,color,tile=0) {
    const ring=z=>[[a-w/2,b-d/2,z],[a+w/2,b-d/2,z],[a+w/2,b+d/2,z],[a-w/2,b+d/2,z]];
    skin([ring(up),ring(up+h)],color,tile);
  }
  function lathe(a,b,profile,color,tile=0,n=12,cap=true) {
    const rings=profile.map(([up,r])=>Array.from({length:n},(_,i)=>{
      const angle=i*Math.PI*2/n;
      return [a+r*Math.cos(angle),b+r*Math.sin(angle),up];
    }));
    // Mark turned metal and porcelain in the unused high bits of the
    // surface byte. Split end faces so a wide flat lid cannot bend the
    // normals of a narrow cylinder. Boxes retain sharp machined corners.
    const turned=(tile===5||tile===6)&&n>=8&&profile.some(([,r])=>r>.017);
    if(!turned)return skin(rings,color,tile,cap);
    skin(rings,color,tile+32,false);
    if(!cap)return;
    for(const end of [false,true]){
      const start=tiles.length,edge=end?rings.at(-1):rings[0];
      for(const p of edge)vertex(p,color,tile);
      for(let i=2;i<n;i++)indices.push(start,start+i-Number(!end),start+i-Number(end));
    }
  }
  function rod(p,q,r,color,tile=5,end=r,n=6) {
    const x=q[0]-p[0], z=q[1]-p[1], h=q[2]-p[2], len=Math.hypot(x,z,h);
    if(len<.0001)return;
    const run=Math.hypot(x,z), u=run>0?z/run:1, v=run>0?-x/run:0;
    const rings=[[],[]];
    for(let i=0;i<n;i++) {
      const angle=i*2*Math.PI/n, c=Math.cos(angle), s=Math.sin(angle)/len;
      const da=c*u-h*v*s,db=c*v+h*u*s,dh=(x*v-z*u)*s;
      rings[0].push([p[0]+r*da,p[1]+r*db,p[2]+r*dh]);
      rings[1].push([q[0]+end*da,q[1]+end*db,q[2]+end*dh]);
    }
    skin(rings,color,tile);
  }
  function rounded(a,b,w,d,h,up,r,color,tile=1,marks=null) {
    const edge=Math.min(.012,h*.3,r*.5);
    const rings=[[up,edge],[up+edge,0],[up+h-edge,0],[up+h,edge]].map(([z,inset])=>{
      const ring=[];
      for(let i=0;i<4;i++)for(let k=0;k<3;k++){
        const phi=(i+k*.5)*Math.PI*.5;
        ring.push([a+(i===0||i===3?1:-1)*(w*.5-r)+Math.cos(phi)*(r-inset),
          b+(i<2?1:-1)*(d*.5-r)+Math.sin(phi)*(r-inset),z]);
      }
      return ring;
    });
    const start=ink.length;
    skin(rings,color,tile);
    if(marks) {
      let at=start;
      const direction=marks==='along'?Math.sign(a||1):1;
      for(const ring of rings)for(const [x,z] of ring){
        const u=(x-a)*direction,v=(z-b)*direction;
        ink[at++]=(marks==='apparel'?-4:-8)+(marks==='across'?v:u);
        ink[at++]=marks==='across'?u:v;
      }
    }
  }
  // Add an indexed model in its own frame to the same material and draw as
  // the room. Keep shared vertices across painted curves, split at seams.
  function indexed({position,uv,print=-1},index,point,finish) {
    const first=tiles.length;
    for(let i=0;i<position.length;i+=3){
      const [color,tile]=finish(i);
      const j=i/3*2;
      vertex(point(position[i],position[i+1],position[i+2]),color,tile,print,uv?.[j],uv?.[j+1]);
    }
    for(const i of index)indices.push(first+i);
  }
  function buildGeometry() {
    if(!indices.length)return null;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
    geometry.setAttribute('surfaceTile',new THREE.Uint8BufferAttribute(tiles,1));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(ink,2));
    geometry.setIndex(indices);
    return geometry;
  }
  function mesh(mask,crystal=false) {
    const geometry=buildGeometry();
    return roomSurface(room,y,geometry,mask,crystal,sheet);
  }
  return {right,rigid,mark:()=>positions.length,indexMark:()=>indices.length,indexed,quad,art,picture,box,skin,rounded,lathe,rod,buildGeometry,mesh};
}

// A workshop can prepare geometry before the window material and the
// light for the current visit exist.
export function roomSurface(room,y,geometry,mask,crystal=false,sheet=furnishingSheet(room)) {
  if(!geometry)return null;
  if(!geometry.attributes.normal)geometry.computeVertexNormals();
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});
  material.customProgramCacheKey=()=> (mask?'shop-detail-window':'shop-detail')+(crystal?'-crystal':'');
  if(crystal){
    material.transparent=true;
    material.forceSinglePass=true;
    material.depthWrite=false;
    if(mask)material.onBeforeCompile=mask;
  }else material.onBeforeCompile=(shader,renderer)=>{
    mask?.(shader,renderer);
    if(!bindServiceArt(shader,sheet))bindCitySurface(shader,renderer,'shop-prints','shopArt','artReady');
    shader.vertexShader='varying vec2 printUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nprintUV=uv;');
    shader.fragmentShader='varying vec2 printUV; uniform sampler2D shopArt; uniform bool artReady;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>','#include <map_fragment>\nif(artReady && printUV.x>=0.)diffuseColor.rgb*=texture2D(shopArt,printUV).rgb;'+worktopInk);
  };
  lightRoomSurface(material,room,y,false,false,true,crystal);
  const result=new THREE.Mesh(geometry,material);
  result.name=crystal?'Stemware':'Joinery, furniture and merchandise';
  return result;
}

export function fixtureFrame(m,{a,b,face=[0,-1],w,d}){
  const [da,db]=face;
  const point=(u,v,y)=>[a+db*u+da*v,b-da*u+db*v,y];
  const box=(u,v,width,depth,h,y,color,tile=0)=>{
    const [x,z]=point(u,v,y);
    m.box(x,z,db?width:depth,db?depth:width,h,y,color,tile);
  };
  const rounded=(u,v,width,depth,...params)=>{
    const [x,z]=point(u,v,0);
    m.rounded(x,z,db?width:depth,db?depth:width,...params);
  };
  const rod=(p,q,...params)=>m.rod(point(...p),point(...q),...params);
  const lathe=(u,v,...params)=>{
    const [x,z]=point(u,v,0);
    m.lathe(x,z,...params);
  };
  // Ink sits on the front of a pack, sign or fixture. A single quad
  // avoids six separate faces per label in densely stocked rooms.
  const label=(u,v,w,h,up,color,tile=0)=>{
    m.quad(point(u-w/2,v,up),point(u+w/2,v,up),point(u+w/2,v,up+h),point(u-w/2,v,up+h),color,tile);
  };
  const print=(u,v,up,width,height,tile)=>{
    const lo=u+.5*width*m.right,hi=u-.5*width*m.right;
    m.quad(point(lo,v,up),point(hi,v,up),point(hi,v,up+height),point(lo,v,up+height),0xffffff,0,tile);
  };
  // A short printed arc follows a round jar in either winding. The edges
  // rise with the points of the can and keep the same UV origin as print.
  const wrap=(u,v,up,r,h,tile)=>{
    const at=(i,y)=>{
      const a=(2-i)*.48*m.right;
      return point(u+Math.sin(a)*r,v+Math.cos(a)*r,y);
    };
    for(let i=0;i<4;i++)
      m.quad(at(i,up),at(i+1,up),at(i+1,up+h),at(i,up+h),0xffffff,0,tile,i/4,(i+1)/4);
  };
  return {point,box,rounded,rod,lathe,print,wrap,label,width:db?w:d,depth:db?d:w};
}
