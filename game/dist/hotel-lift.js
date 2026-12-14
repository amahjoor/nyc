import * as THREE from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';
import {useRoomShade} from './shop-daylight.js';
import {roomPoint} from './room.js';
import {hotelTower} from './hotel-plan.js';

const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg','def'];
const sides=[-1,1],dark=0x211d18,lit=0xffdda8;

// A seven-segment indicator, in the same draw as the brass surround.
// Only this part of the vertex colour buffer changes on the way up.
function indicator(m,x,y,up,h){
  m.box(x,.134,.692,.045,.229,y-.115,h.metal,5);
  m.box(x,.163,.66,.022,.196,y-.098,dark,4);
  const sx=x+.212*m.right,dir=up?1:-1;
  for(const s of sides)m.rod([sx+s*.042,.178,y],[sx,.178,y+dir*.046],.009,lit,7);
  m.rod([sx,.178,y-dir*.047],[sx,.178,y+dir*.046],.008,lit,7);
  const shapes=[
    [0,.064,.067,.012],[.034,.032,.012,.052],[.034,-.032,.012,.052],
    [0,-.064,.067,.012],[-.034,-.032,.012,.052],[-.034,.032,.012,.052],[0,0,.066,.012],
  ];
  const start=m.mark()/3;
  for(let row=0;row<3;row++)for(const [dx,dy,w,d] of shapes){
    const a=x-(.057+(row-1)*.117+dx)*m.right;
    m.quad([a-w/2,.176,y+dy-d/2],[a+w/2,.176,y+dy-d/2],
      [a+w/2,.176,y+dy+d/2],[a-w/2,.176,y+dy+d/2],lit,7);
  }
  const count=m.mark()/3-start;
  let last=null;
  return (model,value)=>{
    if(last===value)return;
    last=value;
    const color=model.geometry.getAttribute('color');
    const text=String(value===1?'L':value).padStart(3);
    for(let k=0;k<3;k++){
      const segments=text[k]===' '?'':digits[text[k]==='L'?10:+text[k]];
      for(let i=0;i<7;i++){
        const on=segments.includes('abcdefg'[i]);
        for(let v=0;v<4;v++)color.setXYZ(start+(k*7+i)*4+v,on?1:.012,on?.514:.004,on?.107:0);
      }
    }
    color.clearUpdateRanges();
    color.addUpdateRange(start*3,count*3);
    color.needsUpdate=true;
  };
}

function callButtons(m,x,metal,keys,level){
  const cols=Math.min(keys,Math.max(2,Math.ceil(Math.sqrt(keys/2.9))));
  const rows=Math.ceil(keys/cols),pitch=Math.min(.068,.251/cols,1.062/rows);
  const radius=pitch*.382,dy=Math.min(.106,1.055/rows);
  const height=(rows-1)*dy;
  const right=m.right;
  const base=1.186-height*.333;
  m.box(x,.094,.281,.091,height+.391,base-.244,metal,5);
  m.box(x,.141,.257,.026,height+.348,base-.221,dark,4);
  for(let i=0;i<keys;i++){
    const a=x+right*((cols-1)/2-i%cols)*pitch,y=base+Math.floor(i/cols)*dy;
    const selected=i+1===level;
    m.rod([a,.15,y],[a,.17,y],radius,selected?lit:metal,selected?7:5,radius,12);
    m.rod([a,.168,y],[a,.18,y],radius*.776,selected?0x99481c:0x392d26,5,radius*.768,12);
    const label=i?String(i+1):'L';
    const unit=radius*(label.length>2?.145:.211);
    for(let j=0;j<label.length;j++){
      const u=a+right*((label.length-1)/2-j)*unit*2.92;
      for(const code of digits[i?+label[j]:10]){
        const [dx,b,w,h]={a:[0,2,2,.311],b:[1,1,.311,2],c:[1,-1,.311,2],d:[0,-2,2,.311],
          e:[-1,-1,.311,2],f:[-1,1,.311,2],g:[0,0,2,.311]}[code];
        const p=(s,q)=>[u-right*(dx+s*w/2)*unit,.1806,y+(b+q*h/2)*unit];
        m.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),lit,selected?7:0);
      }
    }
  }
  for(const s of sides){
    const a=x+s*.063,y=base-.122;
    m.rod([a,.15,y],[a,.171,y],.036,metal,5,.036,12);
    for(const q of sides)for(const k of sides){
      m.rod([a+q*(.013+s*.008),.172,y],[a+q*(.013-s*.008),.172,y+k*.017],.0028,dark,0);
    }
  }
}

function cabin(m,r,level,up,keys){
  const {width:w,depth:d,ceiling:c,finish:h}=r;
  const metal=h.metal,oak=h.wood;
  const deco=h.hotel==='deco',loft=h.hotel==='warehouse',modern=h.hotel==='gallery';
  const wall=modern?0xf0d5b5:loft?0x505858:h.accent;
  m.box(0,d/2,w+.02,d,.09,-.09,0x52433a,2);
  m.box(0,d/2,w-.13,d-.13,.017,-.014,metal,5);
  m.box(0,d/2,w-.188,d-.183,.018,-.013,0xc9ad8a,2);
  m.box(0,d/2,w,d,.069,c,oak,1);
  m.box(0,d+.029,w,.076,c,0,wall,1);
  m.box(0,-.017,w,.121,c,0,oak,1);
  for(const s of sides){
    m.box(s*w/2,d/2,.121,d,c,0,oak,1);
    for(const y of [.024,.163,1.113,2.318,c-.091]){
      m.box(s*(w/2-.071),d/2,.039,d,.019,y,metal,5);
      m.box(0,d-.036,w,.042,.022,y,metal,5);
    }
    m.box(s*.597,d/2,.137,d-.58,.029,c-.025,metal,5);
    m.box(s*.597,d/2,.108,d-.63,.019,c-.043,lit,7);
    for(let j=0;j<4;j++){
      const z=(j+.5)*d/4;
      for(const [y,height] of [[.223,.826],[1.169,1.113]]){
        m.box(s*(w/2-.067),z,.045,d*.25-.057,height,y,wall,loft?5:3);
        for(const q of sides)m.box(s*(w/2-.091),z+q*(d*.125-.044),.016,.013,height-.028,y+.014,metal,5);
      }
      m.rod([s*(w/2-.061),z,.939],[s*(w/2-.165),z,.939],.017,metal);
    }
    m.rod([s*(w/2-.161),.391,.945],[s*(w/2-.161),d-.184,.945],.035,metal);
    m.box(s*.329,.068,.647,.063,2.114,.014,deco?0x936639:0x777576,5);
    m.box(s*.682,.091,.081,.117,2.178,.011,metal,5);
    for(const q of sides)m.box(s*.329+q*.286,.103,.013,.009,2.011,.07,metal,5);
    for(const y of [.067,.935,2.05])m.box(s*.329,.103,.588,.012,.016,y,metal,5);
    if(deco)for(let k=0;k<4;k++){
      m.rod([s*.094,.111,1.014],[s*(.228+k*.107),.111,1.903-k*.058],.007,metal,5,.012);
    }
  }
  m.box(0,.086,w,.043,.087,2.128,oak,1);
  m.box(0,.106,1.377,.039,.023,2.195,metal,5);
  m.box(0,.118,1.398,.146,.014,.014,metal,5);
  callButtons(m,-.937*m.right,metal,keys,level);
  return indicator(m,0,2.328,up,h);
}

// Only the occupied cabin is built. Its own walls enclose the view so
// moving between floors does not rebuild the street's cutaways each frame.
export function liftCab(lobby,room,up){
  const {plan:r}=lobby,{level}=room;
  const [x,z]=roomPoint(r,r.finish.lifts[0].a,r.depth-3.21);
  const start=up?lobby.floor:room.floor,end=up?room.floor:lobby.floor;
  const plan={x,z,nx:r.nx,nz:r.nz,tx:r.tx,tz:r.tz,skew:0,light:r.light,finish:r.finish,place:r.place,
    width:2.416,depth:3.21,ceiling:2.608,kind:'guest',style:'lift',returns:[],things:[],staff:[],seats:[],
    name:r.name+' · Elevator',entry:{a:0,b:1.476},guestRoom:true,liftCab:true};
  const group=new THREE.Group(),model=roomModel(plan,0);
  const display=cabin(model,plan,up?level:1,up,hotelTower(lobby).last),release=useRoomShade(plan);
  const shell=model.mesh();
  shell.name='Elevator car and indicator';
  shell.layers.set(1);
  group.name=plan.name;
  group.add(shell);
  group.position.y=start;
  const duration=1.112+.259*Math.sqrt(level-1);
  let elapsed=0;
  display(shell,up?1:level);
  return {group,plan,privateRoom:true,guestRoom:true,liftCab:true,actors:[],occupied:new Set(),lobby,
    floor:start,up,level:up?1:level,destination:room,
    step(dt,skip=false){
      elapsed=skip?duration:Math.min(duration,elapsed+Math.max(0,dt));
      const t=elapsed/duration;
      // Smooth start and stop, including a short settle before the chime.
      const u=Math.max(0,Math.min(1,(t-.094)/.806));
      const travel=u*u*(3-2*u);
      this.floor=group.position.y=start+(end-start)*travel;
      this.level=1+Math.round((level-1)*(up?travel:1-travel));
      display(shell,this.level);
      return t===1;
    },
    dispose(){
      group.removeFromParent();release();
      shell.material.dispose();shell.geometry.dispose();
    }};
}
