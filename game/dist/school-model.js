import {RAIL} from './school-rails.js';
import {schoolLevels} from './school-plan.js';
import {siteKit,parts} from './site-model.js';
import * as THREE from './vendor/three.module.min.js';
import {schoolFacade,schoolPalette,glaze,entranceDoors} from './school-exterior.js';
import {schoolDoors,schoolDoorMotion} from './school-doors.js';
import {schoolLobby,schoolClassrooms,assemblyRooms} from './school-details.js';
import {furnishSchool} from './school-furniture.js';
import {schoolLighting} from './school-light.js';
import {roomLocal} from './room.js';

const steel=0x687476,dark=0x29333a,white=0xf3f0e4,oak=0xb48458;
const out={ink:'#ffffff',field:'#8d241a'};

function* floors(kit,f,c,lights){
  const {m,sign}=kit,{box,rod}=m;
  const {lo,hi,depth,lobby:L,stair:S,cross:H,rise}=f;
  const center=(lo+hi)*.5;
  const floorMat=c.primary?0xdbd5be:0xd3cfc2;
  const slab=(l,r,a,b,y,tone,tile)=>{
    if(r-l<.01||b-a<.01)return;
    box((l+r)/2,(a+b)/2,r-l,b-a,.204,y-.207,tone,tile);
    box((l+r)/2,(a+b)/2,r-l,b-a,.047,y-.245,white);
  };
  for(const level of f.floors){
    yield;
    const {k,y}=level,accent=c.accent[k];
    if(!k){
      slab(lo,L.l,0,f.ramp,y,floorMat,9);
      slab(L.r,hi,0,f.ramp,y,floorMat,9);
      const ramp=(l,r,s,e,offset,color,tile=0)=>{
        const h=b=>(f.street-f.floor)*(1-b/f.ramp)+offset;
        m.quad([l,s,h(s)],[l,e,h(e)],[r,e,h(e)],[r,s,h(s)],color,tile);
      };
      ramp(L.l,L.r,-.071,f.ramp,0,0xe4d6bd,10);
      for(const side of [-1,1]){
        const edge=side>0?L.r:L.l;
        ramp(edge-.34*side,edge-.115*side,0,f.ramp,.004,accent);
      }
      ramp(-1.53,1.53,.285,1.86,.005,0x39444a,5);
      for(let b=.31;b<1.82;b+=.084)ramp(-1.5,1.5,b,b+.025,.008,0x252e31);
      slab(lo,hi,f.ramp,depth,y,floorMat,9);
    }else{
      const voidRoom=level.rooms.find(r=>r.atrium);
      slab(lo,hi,0,S.start,y,floorMat,9);
      for(const [l,r] of [[lo,S.l],[S.r,hi]]){
        const skip=voidRoom && voidRoom.l>=l-.001 && voidRoom.r<=r+.001;
        if(skip){
          slab(l,voidRoom.l,S.start,depth,y,floorMat,9);
          slab(voidRoom.r,r,S.start,depth,y,floorMat,9);
        }else slab(l,r,S.start,depth,y,floorMat,9);
      }
      slab(S.l,S.r,S.end,depth,y,floorMat,9);
    }
    const mid=(H.start+H.end)/2;
    // Corridor runners, direction marks and continuous cove above the lockers.
    box(center,mid,f.width-.22,H.end-H.start,.008,y-.004,0xc9c3b6,10);
    for(const sign of [-1,1]){
      const z=mid+(H.end-H.start)*sign/2;
      box(center,z-.63*sign,f.width-.2,.123,.006,y+.005,accent);
      box(center,z-.737*sign,f.width-.2,.027,.006,y+.005,0xeae2cf);
      box(center,z-.22*sign,f.width-.2,.47,.21,y+rise-.442,white);
    }
    const field=c.field;
    const endWall=(a,side)=>{
      box(a,depth/2,.373,depth,rise+.01,y-.01,c.hall,2);
      box(a+side*.174,depth/2,.046,depth,.186,y,dark);
      sign(a+side*.211,mid,y+1.26,1.56,.65,'FLOOR  '+(k+1),{face:-side*Math.PI/2,field});
    };
    endWall(lo,1);endWall(hi,-1);
    box(center,depth,f.width,.381,rise+.04,y-.02,c.hall,2);
    box(center,depth-.19,f.width,.033,.165,y,dark);
    // Suspended lamps illuminate the same footprint in the school light map.
    function fixture(x,z,length,across,drop=.388){
      const w=across?length:.352,d=across?.352:length;
      box(x,z,w,d,.102,y+rise-drop,0xbcbcb5,5);
      box(x,z,w-.081,d-.081,.037,y+rise-drop-.016,0xfffbe6,8);
      lights.push({k,x,z});
    }
    const count=Math.max(2,Math.round(f.width/3.643));
    for(let i=0;i<count;i++)fixture(lo+(i+.5)*f.width/count,mid,2.13,true);
    for(const room of level.rooms){
      const {span,l,start,end,atrium,type}=room;
      if(!atrium && room.height>rise || type==='gallery')continue;
      const n=Math.max(1,Math.round(span/3.48)),rows=Math.max(1,Math.round((end-start)/3.82));
      for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
        const x=l+(i+.5)*span/n,z=start+(j+.5)*(end-start)/rows;
        fixture(x,z,1.51,false);
        if(atrium)lights.push({k:k-1,x,z});
      }
    }
    // Slatted oak canopy along the entry axis.
    const width=L.r-L.l,sill=(L.r+L.l)/2,length=L.end-.24;
    box(sill,length/2+.24,width,length,.06,y+rise-.312,dark);
    for(let i=L.l+.075;i<L.r-.03;i+=.154)box(i,length/2+.24,.107,length,.103,y+rise-.419,oak,4);
    for(let j=1.86;j<L.end-.38;j+=3.12)fixture(sill,j,Math.min(3.5,width-.46),true,.505);
    if(k===0){
      sign(0,.322,2.506+f.street-f.floor,1.2,.308,'E X I T',{...out,face:Math.PI});
      box(0,.228,1.25,.155,.341,2.487+f.street-f.floor,white,7);
    }
  }
  slab(lo,hi,0,depth,f.ceiling,floorMat,1);
}

function stairs(kit,f,c,lights){
  if(f.levels<2)return;
  const {box,rod}=kit.m,{sign}=kit;
  const {stair:s,rise}=f;
  const height=rise*.5,ris=height/s.count;
  const wall=0x8c887f;
  for(let k=0;k<f.levels-1;k++){
    const y=k*rise,accent=c.accent[k];
    const mid=y+height;
    box(s.mid,(s.turn+s.end)/2,s.r-s.l,s.end-s.turn,.191,mid-.191,0xc4c0b2,10);
    box(s.mid,s.end-.134,s.r-s.l-.23,.124,2.88,mid,accent);
    sign(s.mid,s.end-.202,mid+.997,1.67,1.3,String(k+2),{field:c.field,ink:c.ink,large:true});
    sign(s.mid,s.end-.204,mid+.586,2.14,.33,'UP TO FLOOR   '+(k+2),{field:c.field});
    box(s.mid,s.end-.391,1.496,.16,.092,mid+2.441,0xfff2c7,8);
    lights.push({k,x:s.mid,z:s.turn});
    for(const d of [-1,1]){
      const x=s.mid+d*s.half*.5,at=v=>y+(d<0?ris*v:rise-ris*v);
      for(let j=0;j<s.count;j++){
        const z=s.start+(j+.5)*s.run,h=at(d<0?j+1:j);
        box(x,z,s.half-.027,s.run+.005,.213,h-.213,wall,10);
        box(x,z-d*-.397*s.run,s.half-.03,.042,.04,h-.023,j===0||j===s.count-1?0xf4bb3e:0x424745);
      }
      for(const u of [-1,1]){
        const a=x+u*(s.half/2-RAIL.offset);
        rod([a,s.start,at(0)+RAIL.height],[a,s.turn,at(s.count)+RAIL.height],RAIL.radius,oak);
        rod([a,s.start,at(0)+.43],[a,s.turn,at(s.count)+.43],.021,steel);
        for(let j=0;j<=s.count;j++){
          const z=s.start+j*s.run;
          rod([a,z,at(j)-.11],[a,z,at(j)+RAIL.height],j%4===0?.03:.016,steel);
        }
      }
    }
  }
  for(const [x,k] of [[s.mid+s.half*.5,0],[s.mid-s.half*.5,f.levels-1]]){
    const height=k*rise;
    box(x,s.start,s.half,.172,rise-.12,height,c.accent[k],2);
    sign(x,s.start-.093,height+1.61,s.half-.31,.638,'STAIR  A',{field:c.field});
    sign(x,s.start-.093,height+1.173,s.half-.35,.366,'FLOOR   '+(k+1),{field:c.field});
  }
}

function partitions(kit,f,level,c,glass){
  const {box}=kit.m,{sign}=kit;
  const {k,y}=level,top=f.rise-.17;
  for(const w of level.walls){
    const {l,r,z,vertical,door,purpose,face}=w;
    const trim=c.accent[k];
    const panel=(a,b,up,h,tone,d=.163,offset=0,tile=0)=>{
      if(b-a<.006 || h<.006)return;
      const mid=(a+b)*.5;
      if(vertical)box(z+offset,mid,d,b-a,h,up+y,tone,tile);
      else box(mid,z+offset,b-a,d,h,up+y,tone,tile);
    };
    const pane=(l,r,up,h)=>{
      const at=(i,t)=>vertical?[z,i,y+t]:[i,z,y+t];
      glass.quad(at(l,up),at(l,up+h),at(r,up+h),at(r,up),0xffffff);
    };
    function fill(a,b){
      const glazed=purpose==='glazed'||purpose==='gallery';
      const high=purpose==='corridor' && b-a>1.35;
      const clear=glazed?1.123:high?2.359:top;
      panel(a,b,0,clear,c.hall,.163,0,2);
      panel(a,b,.017,.154,dark,.178);
      panel(a,b,.856,.09,trim,.178);
      if(clear<top){
        const h=top-clear-.37;
        panel(a,b,clear+h,.39,c.hall);
        panel(a,b,clear,.091,steel,.211);
        panel(a,b,clear+h-.07,.084,steel,.211);
        const n=Math.max(1,Math.ceil((b-a)/1.39));
        for(let i=0;i<=n;i++){
          const x=a+(b-a)*i/n;
          panel(x-.028,x+.028,clear,h,steel,.164);
        }
        pane(a,b,clear,h);
      }
    }
    if(!door){fill(l,r);continue;}
    const a=door.door-door.width/2,b=door.door+door.width/2;
    fill(l,a);fill(b,r);
    panel(a,b,2.458,top-2.457,c.hall,.174,0,2);
    panel(a-.113,b+.113,2.342,.146,trim,.247);
    for(const u of [a,b])panel(u-.077,u+.077,0,2.409,trim,.247);
    const x=vertical?z:door.door,b0=vertical?door.door:z;
    const dx=-Math.round(Math.sin(face)),dz=-Math.round(Math.cos(face));
    sign(x+dx*.127,b0+dz*.127,y+2.563,Math.min(r-l-.11,2.56),.355,
      door.id+'   '+door.name.toUpperCase(),{field:c.field,face});
  }
}

// One draw of each door width per material for the whole campus. The
// solid leaf, window and lever travel together about the jamb.
function roomDoors(kit,leaves){
  const types=new Map();
  for(const leaf of leaves){
    if(leaf.entry)continue;
    if(!types.has(leaf.length))types.set(leaf.length,[]);
    types.get(leaf.length).push(leaf);
  }
  for(const [length,list] of types){
    const m=parts(),window=parts(),w=length-.012,x=length/2;
    m.box(x,0,w,.074,1.016,.024,oak,4);
    m.box(x,0,w,.074,.231,2.024,oak,4);
    for(const a of [.095,length-.095])m.box(a,0,.178,.074,1.021,1.019,oak,4);
    m.box(x,0,w,.081,.241,.083,steel,5);
    for(const a of [.185,length-.185])m.box(a,0,.026,.087,.997,1.038,dark,5);
    for(const h of [1.043,2.015])m.box(x,0,w-.344,.088,.033,h,dark,5);
    window.quad([.185,0,1.04],[length-.185,0,1.04],[length-.185,0,2.02],[.185,0,2.02],0xffffff);
    for(const side of [-1,1]){
      const a=length-.087;
      m.box(a,side*.044,.099,.021,.263,.817,steel,5);
      m.rod([a,side*.042,.951],[a,side*.109,.951],.022,steel);
      m.rod([a,side*.107,.951],[a-.157,side*.107,.951],.017,dark);
      for(const h of [.204,1.087,2.014])m.rod([.006,side*.038,h],[.006,side*.038,h+.13],.016,steel);
    }
    const solid=kit.instances(m,list,'School doors');
    const glass=glaze(kit,window,kit.group,list.length);
    const pivot=new THREE.Object3D();
    for(const [i,leaf] of list.entries()){
      leaf.update=()=>{
        pivot.position.set(leaf.a,leaf.y,leaf.b);
        pivot.rotation.y=leaf.face+leaf.turn*leaf.angle;
        pivot.updateMatrix();
        solid.setMatrixAt(i,pivot.matrix);glass.setMatrixAt(i,pivot.matrix);
        solid.instanceMatrix.needsUpdate=glass.instanceMatrix.needsUpdate=true;
      };
      leaf.update();
    }
    for(const mesh of [solid,glass]){
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius+=length*2;
    }
  }
}

// Spread a whole campus over several frames. The street and its old
// collision boundary stay intact until the last part is ready. Calling
// return() on a cancelled job also frees any partially built resources.
export function* prepareSchool(f){
  if(!f.floors)yield* schoolLevels(f);
  const c=schoolPalette(f);
  const lights=[],windows=[],coating={};
  const kit=siteKit(f,coating),glass=parts();
  let result;
  try{
    yield* schoolFacade(kit,f,c,glass,windows);
    const leaves=schoolDoors(f);
    entranceDoors(kit,c,leaves);
    roomDoors(kit,leaves);
    const open=schoolDoorMotion(f,leaves);
    yield* floors(kit,f,c,lights);
    stairs(kit,f,c,lights);
    yield;
    schoolLobby(kit,f,c);
    assemblyRooms(kit,f,c);
    yield;
    for(const level of f.floors){
      partitions(kit,f,level,c,glass);
      yield* schoolClassrooms(kit,f,c,level);
    }
    Object.assign(coating,yield* schoolLighting(f,lights,windows));
    yield;
    glaze(kit,glass);
    const view=kit.finish();
    yield;
    const select=yield* furnishSchool(f,kit,c);
    result=schoolView(f,view,open,select);
    return result;
  }finally{
    if(!result)kit.dispose();
  }
}

function schoolView(f,view,open,select){
  let last;
  return {...view,update(sim,focus=sim.player,access=true,peers){
    const eye=roomLocal(f,focus.x,focus.z);
    select(eye.a,eye.b,(focus.y??f.floor)-f.floor);
    const dt=Math.max(0,Math.min(.25,sim.elapsed-(last??sim.elapsed)));
    last=sim.elapsed;
    open(sim,dt,access,peers);
  }};
}
