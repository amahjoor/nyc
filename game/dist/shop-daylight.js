import {roastShelves} from './roast-shelves.js';
import {hotelLights} from './hotel-lobby.js';
import * as THREE from './vendor/three.module.min.js';

// A small occupancy volume preserves the space under tables and between
// chair legs. One filtered channel, about 250 KB for a 7 × 12 m diner.
export function roomBlockers(room){
  const {width,depth}=room;
  const w=Math.ceil(width*11),d=Math.ceil(depth*11),layers=25;
  const data=new Uint8Array(w*d*layers);
  function fill(x,z,sx,sz,lo,hi){
    const i=(x+width/2)*w/width,j=z*d/depth;
    const dx=Math.max(.46,sx*w/(width*2)),dz=Math.max(.46,sz*d/(depth*2));
    const x0=Math.max(0,Math.round(i-dx)),x1=Math.min(w,Math.max(x0+1,Math.round(i+dx)));
    const z0=Math.max(0,Math.round(j-dz)),z1=Math.min(d,Math.max(z0+1,Math.round(j+dz)));
    const bottom=Math.max(0,Math.floor(10*lo)),top=Math.min(layers,Math.ceil(10*hi));
    for(let slice=bottom;slice<top;slice++){
      const cover=Math.min(1,10*hi-slice,slice+1-10*lo);
      const density=Math.min(255,Math.round(cover*396));
      for(let row=z0;row<z1;row++){
        const start=(slice*d+row)*w;
        if(density===255)data.fill(255,start+x0,start+x1);
        else for(let k=start+x0;k<start+x1;k++)data[k]=Math.max(data[k],density);
      }
    }
  }
  for(const t of room.things){
    if(!t.solid && !['register','espresso','sodaFountain','blenders','deskMonitor','coffeeBrewer'].includes(t.shape))continue;
    const {a,b,w,d,h,y,shape,face}=t,top=y+h;
    const table=shape==='table'||shape==='readingDesk';
    if(shape==='floralIsland'){
      fill(a,b,w-.084,d-.076,.148,.209);
      fill(a,b,w,d,h-.078,h);
      for(const s of [-1,1])for(const q of [-1,1])fill(a+s*(w/2-.073),b+q*(d/2-.113),.085,.092,0,h);
    }else if(shape==='bellCart'){
      // Open above the bags, with a narrow shadow from each upright.
      fill(a,b,w,d,.169,.274);
      fill(a,b,w*.634,d*.79,.27,.882);
      for(const u of [-1,1])for(const v of [-1,1])fill(a+u*.241,b+v*.487,.029,.029,.239,1.552);
    }else if(shape==='floralTable'||shape==='endTable'){
      fill(a,b,w*.32,d*.32,.004,h);
      fill(a,b,w*.9,d*.9,h-.078,h);
      if(shape==='floralTable'){
        fill(a,b,.57,.57,.008,.091);
        fill(a,b,.32,.32,h,h+.73);
      }
    }else if(shape==='palm'){
      fill(a,b,w*.631,d*.631,0,h*.31);
      fill(a,b,w*.684,d*.684,h*.51,h*.926);
    }else if(shape==='lobbyLibrary'||shape==='lobbyTable'||shape==='guestConsole'){
      fill(a,b,w,d,h-.108,h);
      const [da,db]=face;
      for(const u of [-1,1])for(const v of [-1,1]){
        fill(a+u*(w/2-(da?.083:.127)),b+v*(d/2-(db?.083:.127)),.052,.052,0,h);
      }
    }else if(shape==='serviceBay'){
      // The single collision boundary also contains air under the lift.
      const {level,style}=t.more;
      fill(a,b,1.866,4.623,level+.179,level+.979);
      fill(a,b,1.583,2.796,level+.979,level+1.475);
      for(const side of [-1,1]){
        for(const k of [-1,1])fill(a+side*.783,b+k*1.361,.211,.623,level,level+.638);
        if(style==='posts')fill(a+side*1.306,b,.261,.338,0,2.731);
        else fill(a+side*.779,b,.61,4.46,0,level);
      }
    }else if(shape==='stool'||shape==='chair'||table){
      fill(a,b,w,d,top-(shape==='stool'?.087:.064),top);
      if(shape==='chair'||(table&&Math.max(w,d)>1.3)){
        const inset=shape==='readingDesk'?.095:.051;
        for(const u of [-1,1])for(const v of [-1,1])fill(a+u*(w*.5-inset),b+v*(d*.5-inset),.054,.054,y,top);
      }else fill(a,b,.101,.101,y,top);
      if(shape==='chair'&&face){
        const across=face[0];
        fill(a-face[0]*(w*.5-.035),b-face[1]*(d*.5-.035),across?.069:w,across?d:.069,top,top+.37);
      }
    }else{
      fill(a,b,w,d,y,top);
      if(shape==='bench' && face){
        fill(a-face[0]*(w*.5-.075),b-face[1]*(d*.5-.075),face[0]?.15:w,face[0]?d:.15,top,top+.545);
      }
    }
  }
  for(const shelf of roastShelves(room)){
    const top=shelf.y+shelf.h;
    fill(shelf.a,shelf.b,shelf.w,shelf.d,shelf.y,top);
    for(const t of shelf.items)fill(t.a,t.b,t.w,t.d,top,top+t.h);
  }
  const map=new THREE.Data3DTexture(data,w,d,layers);
  map.format=THREE.RedFormat;
  map.name='Shop window shadows';
  // Leave direct sunlight on level zero. The three progressively wider
  // samples for bounce light share the smaller levels of this same map.
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}

const blockers=new WeakMap();
// Share between all submeshes, even fixtures attached after the model
// downloads. Skip allocation entirely for rooms never drawn by the GPU.
export function useRoomShade(room){
  const entry=blockers.get(room) || {owners:0};
  blockers.set(room,entry);
  entry.owners++;
  return ()=>{
    if(--entry.owners===0){
      entry.map?.dispose();
      blockers.delete(room);
    }
  };
}
export function shadeMap(room) {
  const entry=blockers.get(room);
  return entry ? entry.map??=roomBlockers(room) : null;
}


// Under-glass strips only affect the case and the cook's edge of its
// worktop. Signed half-length encodes the run along a wall or across it.
export function displayStrips(room){
  const out=[];
  const line=(x,z,y,r)=>out.push(new THREE.Vector4(x,z,y,r));
  if(room.finish?.hotel)hotelLights(room,line);
  const pies=room.things.filter(t=>t.shape==='pizza');
  if(pies.length){
    const first=pies[0],last=pies.at(-1);
    line(first.a-.226,(first.b+last.b)*.5,first.y+.485,(last.b-first.b+first.d)*.5);
  }
  for(const t of room.things){
    if(out.length===4)break;
    if(t.counter==='display' && room.finish?.cafe==='roast')
      line(t.a,t.b-t.d*.5+.014,t.y-.014,-(t.w-.059)*.5);
    if(t.shape==='linenRack')line(t.a+t.face[0]*.176,t.b,.995,t.d*.412);
    if(t.shape==='workCabinet' && room.finish?.reception==='massage')line(t.a,t.b-.147,1.55,-t.w*.37);
    if(t.shape!=='showcase' && t.shape!=='hotServery' && t.shape!=='orderPass')continue;
    const [a,b]=t.face||[0,-1];
    const across=!!b;
    const offset=(across?t.d:t.w)*.249;
    const drop=t.shape==='orderPass'?.064:.033;
    line(t.a+offset*a,t.b+offset*b,t.y+t.h-drop,across?-t.w*.45:t.d*.45);
  }
  while(out.length<4)line(0,0,0,0);
  return out;
}

export function blindDrop(room){
  return .154+(((room.finish?.seed||0)>>>8)%3)*.054;
}

// Find the first intersection in the shop's own (possibly skewed) frame.
// Project the front glazing and only the surveyed parts of the side walls.
// The sun is the same animated, weather-attenuated source as on the street.
export const ROOM_SUN=/* glsl */`
uniform vec3 roomWindows;
uniform highp sampler3D roomBlockers;
float shopSun(vec3 p,vec3 ray,float broad) {
  if(ray.y<.012 || p.y>2.31)return 0.;
  float halfWidth=roomSize.x*.5;
  float side=sign(ray.x);
  float right=(halfWidth-side*p.x)/max(.0001,abs(ray.x));
  float front=p.z/max(.0001,-ray.z);
  float t=min(right,front);
  if(t<.03 || t>12.)return .0;
  vec3 window=p+t*ray;
  float edge;
  float top=2.27;
  if(right<front){
    float span=side<0.?roomWindows.x:roomWindows.y;
    if(span<.53)return 0.;
    float u=abs(window.z-.5*span);
    edge=min(.5*span-.22-u,u-.038);
    if(span>3.2)top-=roomWindows.z;
    if(span>4.8)edge=min(edge,abs(u-.25*span+.094)-.034);
  }else{
    float u=abs(window.x);
    edge=min(u-.708,halfWidth-.216-u);
    if(halfWidth>3.)edge=min(edge,abs(u-.5*(halfWidth+.48))-.037);
    // The centre is the glazed leaf rather than a shop window.
    edge=max(edge,min(.485-u,window.y-.19));
    if(u<.49)top=2.11;
  }
  float sill=right>=front && abs(window.x)<.49?.21:.64;
  edge=min(edge,min(top-window.y,window.y-sill));
  float blur=.017+t*(.006+broad);
  if(edge<=-blur)return 0.;
  float light=smoothstep(-blur,blur,edge);
  // Test the occupied volume on the way to the window. The first sample
  // is biased off the surface, to avoid shadowing the source furniture.
  float visibility=1.;
  for(int i=0;i<12;i++){
    float q=(float(i)+.55)/12.;
    vec3 test=p+ray*(.063+q*t);
    vec3 uv=vec3(vec2(.5,0.)+test.xz/roomSize,test.y*.4);
    float opaque=textureLod(roomBlockers,uv,0.).r;
    visibility*=1.-smoothstep(.085,.88,opaque);
  }
  return light*(.075+.925*visibility);
}
`;
