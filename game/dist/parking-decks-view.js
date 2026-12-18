import * as THREE from './vendor/three.module.min.js';
import {parts} from './site-model.js';
import {deckName,rampProfile} from './garage-decks.js';

const concrete=0xb0aca3,dust=0x686966,steel=0x596065,rail=0xa4a5a0,yellow=0xffbd23;
const black=0x252a2b,paint=0xe1e0ce,pipe=0x8c2e25;
const caution={field:'#ffbf22',ink:'#242421'};
const exit={field:'#065848',ink:'#ffffff'};
const bands=[0x30639e,0x1f7771,0xb74833,0xd5a226,0x604381,0x24769d];
const up=(a,b,y)=>({a,b,y,face:0});

// Draw interrupted slabs, including the long openings over the car ramps.
// The concrete sill and paired rails protect a real view out to the street.
function slabs(kit,f){
  const {m,sign}=kit,{box,rod}=m;
  const {lo,hi,depth,joint,left,right,rise,levels}=f;
  const bay=f.incline||f.lift;
  function floor(a,b,start,end,y){
    if(b<=a || end<=start)return;
    const shade=y===0?dust:0x848580;
    if(y>0){
      box((a+b)/2,(start+end)/2,b-a,end-start,.24,y-.24,shade,1);
    }else{
      const from=z=>Math.min(1,z/f.ramp)*(f.floor-f.street)+f.street-f.floor;
      for(const [u,v] of [[start,Math.min(end,f.ramp)],[Math.max(f.ramp,start),end]]){
        if(u>=v)continue;
        m.quad([a,u,from(u)],[a,v,from(v)],[b,v,from(v)],[b,u,from(u)],shade,1);
      }
    }
  }
  function side(a,b,start,end,y,h,color){
    for(const x of [a,b]){
      const s=x===a?1:-1;
      box(x,(start+end)*.5,.26,end-start,h+.05,y-.04,concrete,2);
      box(x+s*.05,(start+end)*.5,.184,end-start,1.1,y-.03,color);
      box(x+s*.13,(start+end)*.5,.039,end-start,.1,y+.85,paint);
      box(x+s*.14,(start+end)*.5,.047,end-start,.18,y,black);
      if(end-start>2){
        const px=x+s*.32;
        rod([px,start+.16,y+h-.36],[px,end-.12,y+h-.36],.052,pipe);
        for(let z=start+1;z<end;z+=3.65)box(px,z,.045,.05,.35,y+h-.36,steel,5);
        rod([px,end-.46,y],[px,end-.46,y+h-.31],.051,pipe);
      }
    }
  }
  function wall(l,r,z,y,h,color){
    if(r<=l)return;
    const x=(l+r)/2;
    box(x,z,r-l,.218,h+.06,y-.03,concrete,2);
    box(x,z,r-l,.24,.99,y,color);
    box(x,z,r-l,.26,.094,y+.815,paint);
  }
  const old=f.record?.year>0 && f.record.year<1956;
  function frontage(l,r,y,n){
    const w=r-l,mid=(l+r)/2;
    const tint=old?(f.seed%2?0x8b4937:0x96604c):0xb4af9f;
    const count=Math.max(1,Math.round(w/(old?4.85:6.51))),span=w/count;
    const h=f.rise;
    box(mid,-.019,w,.43,.96,y-.17,tint,old?3:1);
    box(mid,-.016,w,.49,.095,y+.78,0xc0b9a7,1);
    box(mid,-.031,w,.52,.32,y+h-.47,tint,old?3:1);
    box(mid,-.037,w,.545,.096,y+h-.51,concrete,1);
    for(let i=0;i<=count;i++){
      const a=l+i*span,edge=i===0||i===count;
      const width=old?.58:.47;
      const x=a+(edge?(i===0?1:-1)*width*.5:0);
      box(x,0,width,.55,h,y-.06,tint,old?3:1);
      if(old){
        box(x,-.275,width+.12,.095,.153,y+h-.66,concrete,1);
        box(x,-.27,width-.14,.065,.19,y+.88,0xa6987e,1);
      }else box(x,-.29,.126,.115,h-.26,y+.08,0x999581,1);
      if(i===count)continue;
      const centre=a+span/2;
      for(const dy of [.95,1.18])box(centre,-.008,span,.078,.059,y+dy,rail,5);
      for(let k=1;k<4;k++)box(a+span*k/4,0,.048,.07,.383,y+.865,steel,5);
      if(!old && (i+n)%3===0){
        for(let k=0;k<8;k++)box(centre,-.034,span-.49,.133,.095,y+1.25+k*.155,steel,5);
      }
    }
    // Keep the level visible from the street and from the driver's seat.
    const a=Math.min(r-.68,Math.max(l+.68,f.lane+1.8));
    const field='#'+bands[n%bands.length].toString(16).padStart(6,'0');
    sign(a,-.258,y+.102,1.05,.545,deckName(n),{field});
    sign(a,.24,y+.116,1.05,.56,deckName(n),{field,face:Math.PI});
  }
  const lamp=parts(),lamps=[];
  lamp.box(0,0,2.14,.266,.102,0,steel,5);
  for(const d of [-.073,.073])lamp.box(0,d,2,.063,.06,-.044,0xe8fff5,8);
  for(const x of [-.92,.92])lamp.box(x,0,.05,.156,.12,.08,steel,5);
  const joists=parts(),repeats=[];
  for(let i=0;i<levels;i++){
    const y=i*rise,h=f.clearHeight,color=bands[i%bands.length];
    if(joint){
      floor(left,right,0,joint,y);
      side(left,right,0,joint,y,h,color);
      wall(lo,left,joint,y,h,color);wall(right,hi,joint,y,h,color);
    }
    side(lo,hi,joint,depth,y,h,color);
    wall(lo,hi,depth,y,h,color);
    if(i)frontage(joint?left:lo,joint?right:hi,y,i);
    floor(lo,hi,joint,bay.start,y);
    floor(lo,bay.l,bay.start,bay.end,y);
    floor(bay.r,hi,bay.start,bay.end,y);
    floor(lo,hi,bay.end,depth,y);
    if(f.incline && i===0)floor(bay.l,bay.r,bay.start,bay.end,0);

    // Structural beams stop at the ramp opening. The edge of an upper
    // ramp is the ceiling for the vehicles below it.
    const beams=(a,b,start,end)=>{
      const w=b-a;if(w<1.4)return;
      for(let z=start+2.7;z<end-.34;z+=5){
        if(i===0)joists.box((a+b)/2,z-.47,w,.28,.189,h-.19,0x9a9992,1);
        const count=Math.max(1,Math.round(w/5.65));
        if(w>2.5)for(let j=0;j<count;j++)lamps.push(up(a+w*(j+.5)/count,z,y+h-.21));
      }
      if(i===0)for(let x=a+1.35;x<b-.8;x+=5.65){
        joists.rod([x,start+.1,h-.09],[x,end-.14,h-.09],.026,rail);
      }
    };
    if(joint)beams(left,right,0,joint);
    beams(lo,hi,joint,bay.start);beams(lo,bay.l,bay.start,bay.end);
    beams(bay.r,hi,bay.start,bay.end);beams(lo,hi,bay.end,depth);
    const text=deckName(i)+(i===0?'   •   EXIT':f.incline?'   •   ↓  DOWN':'   •   LIFT');
    sign((lo+hi)/2,depth-.125,y+1.61,Math.min(hi-lo-1,4.25),.696,text,{field:exit.field});
    if((hi-lo)>16)sign(hi-3.54,depth-.13,y+1.58,2.9,.59,'5 MPH   •   SLOW',caution);
    repeats.push(up(0,0,y));
  }
  floor(lo,hi,joint,depth,levels*rise);
  if(joint)floor(left,right,0,joint,levels*rise);
  kit.instances(lamp,lamps,'Garage · fluorescent strips');
  kit.instances(joists,repeats,'Garage · concrete ribs and conduit');
}

function bays(kit,f){
  const {sign,m}=kit,stops=[],block=parts();
  block.box(0,0,1.69,.158,.118,.004,yellow,1);
  for(const dx of [-.6,.6])block.box(dx,0,.043,.089,.129,.003,black,5);
  const bays=parts();
  for(const s of f.spaces){
    const a=s.a,b=s.b,y=s.level*f.rise;
    const x=s.along/2,z=s.deep/2;
    const stripe=(l,r,u,v)=>m.quad([l,u,y+.012],[l,v,y+.012],[r,v,y+.012],[r,u,y+.012],paint);
    for(const side of [-1,1]){
      if(s.along>s.deep || s.parallel)stripe(a-x,a+x,b+side*z-.053,b+side*z+.053);
      else stripe(a+side*x-.05,a+side*x+.05,b-z,b+z);
    }
    if(s.parallel){
      const dx=1.18*Math.sign(f.lane-a);
      stripe(a+dx-.055,a+dx+.055,b-z,b+z);
    }
    // Point the wheel stop toward the back of the stall, regardless
    // of which side of the central aisle the car backs into.
    const angle=Math.atan2(Math.sin(s.angle)*f.tx+Math.cos(s.angle)*f.tz,
      -Math.sin(s.angle)*f.nx-Math.cos(s.angle)*f.nz);
    const along=s.along>s.deep;
    const side=along?Math.sign(Math.sin(angle)):0;
    const u=side*(x-.49),v=along?0:Math.sign(Math.cos(angle))*(z-.5);
    if(!s.parallel)stops.push({a:a-u,b:b-v,y,face:along?Math.PI/2:0});
    const field='#'+bands[s.level%bands.length].toString(16).padStart(6,'0');
    if(along){
      const edge=a-side*(x+.047);
      sign(edge+side*.04,b,y+.628,1.147,.356,s.label,{field,face:-side*Math.PI/2});
      if(s.level===0)bays.box(edge,b, .102,1.203,1.04,0,0x55595b,1);
    }else if(s.parallel){
      const dir=Math.sign(a-f.lane);
      sign((dir<0?f.lo:f.hi)-dir*.16,b,y+1.25,1.185,.427,s.label,{field,face:dir*Math.PI/2});
    }else sign(a,f.depth-.155,y+.408,1.136,.416,s.label,{field});
  }
  kit.instances(block,stops,'Garage · painted wheel stops');
  if(f.spaces.some(s=>s.along>s.deep))kit.instances(bays,Array.from({length:f.levels},(_,i)=>up(0,0,i*f.rise)),'Garage · bay curbs');
}

function slopingRoad(kit,f){
  const {m,sign}=kit,{l,r,start,end,blend}=f.incline,width=r-l;
  const road=parts(),rows=[];
  const at=b=>rampProfile(f.incline,b).fraction*f.rise;
  const strip=(a,c,u,v,lift,color,tile=0)=>{
    road.quad([a,u,at(u)+lift],[a,v,at(v)+lift],[c,v,at(v)+lift],[c,u,at(u)+lift],color,tile);
  };
  const points=[start,start+blend/2,start+blend,end-blend,end-blend/2,end];
  for(let k=0;k<points.length-1;k++){
    const b=points[k],z=points[k+1];
    strip(l,r,b,z,0,0x646865,1);
    strip(l,r,b,z,-.216,concrete,1);
    for(const [a,s] of [[l,1],[r,-1]]){
      strip(a+s*.16,a+s*.29,b,z,.012,yellow);
      for(const dx of [-.083,.083])
        road.quad([a+dx,b,at(b)-.217],[a+dx,z,at(z)-.217],[a+dx,z,at(z)+.56],[a+dx,b,at(b)+.56],concrete,1);
      strip(a-.084,a+.084,b,z,.56,yellow);
      for(const h of [.828,1.12])road.rod([a,b,at(b)+h],[a,z,at(z)+h],.039,steel,5);
    }
  }
  for(let z=start+.18;z<end;z+=1.6){
    for(const a of [l,r])road.box(a,z,.068,.078,.615,at(z)+.517,steel,5);
    for(let b=0;b<1.46&&z+b<end-.055;b+=.4)strip(l+.34,r-.34,z+b,z+b+.038,.009,0x575957);
  }
  const x=(l+r)/2;
  for(const b of [start+4,(start+end)/2,end-4])for(const side of [-1,1]){
    const line=(u,z)=>[x+side*u,z,at(z)+.027];
    road.quad(line(.09,b-.94),line(.09,b+.39),line(0,b+.39),line(0,b-.94),paint);
    road.quad(line(.55,b+.17),line(0,b+1),line(0,b+.49),line(.33,b+.14),paint);
  }
  for(let i=0;i<f.levels-1;i++){
    const y=i*f.rise;
    rows.push(up(0,0,y));
    const plate=(b,h,face,word,style)=>{
      m.box(x,b,width,.11,.49,h,black);
      sign(x,b+(face?.064:-.064),h+.016,width-.04,.46,word,{face,...style});
    };
    plate(start-.18,y+f.clearHeight-.57,0,'↑   UP TO   '+deckName(i+1),{field:'#154773'});
    plate(end+.18,y+f.rise+f.clearHeight-.57,Math.PI,'↓   DOWN TO   '+deckName(i)+'   •   EXIT',exit);
  }
  for(const [b,y,s] of [[start,(f.levels-1)*f.rise,-1],[end,0,1]]){
    m.box(x,b,width,.183,.855,y,concrete,1);
    for(let a=l+.17;a<r-.11;a+=.34)m.box(a,b+s*.11,.16,.053,.207,y+.623,yellow,5);
    sign(x,b+s*.108,y+.123,2.29,.371,'NO ENTRY',{field:'#ae2724',face:s>0?Math.PI:0});
  }
  kit.instances(road,rows,'Garage · sloped lanes');
}

function vehicleLift(kit,f){
  const {m,sign}=kit,{l,r,start,end}=f.lift;
  const x=(l+r)/2,b=(start+end)/2,w=r-l,d=end-start;
  const doors=[],cab=new THREE.Group(),deck=parts();
  cab.name='Garage · vehicle elevator';kit.group.add(cab);
  deck.box(x,b,w-.04,d,.157,-.157,0x595b5f,5);
  for(const side of [-1,1]){
    deck.box(x+side*(w/2-.21),b,.103,d,.016,0,yellow);
    deck.box(x+side*.844,b,.418,d-.1,.014,0,0x41454a,5);
    deck.box(x+side*(w/2-.09),b,.093,d-.14,.245,.014,0xb5afa4,5);
  }
  for(let u=0;u<w-.23;u+=.24)deck.box(l+u+.15,start+.147,.132,.218,.019,0,black);
  deck.box(x,start+.15,w-.062,.224,.017,0,yellow);
  deck.box(x,b,w-.08,d-.04,.128,f.clearHeight-.166,steel,5);
  for(const side of [-1,1])deck.box(x+side*1.12,b,.132,d*.74,.067,f.clearHeight-.211,0xf1ffe2,8);
  kit.add(deck,cab);
  const shutter=parts();
  shutter.box(0,0,w-.24,.079,1,0,steel,5);
  for(let i=0;i<14;i++)shutter.box(0,-.04,w-.224,.027,.048,.014+i*.071,rail,5);
  shutter.box(0,-.054,w-.204,.037,.057,0,yellow);
  // Each steel landing shutter retracts into its own header, while the
  // illuminated cab and the car travel together in one continuous shaft.
  for(let i=0;i<f.levels;i++){
    const y=f.rise*i,h=f.clearHeight;
    const door=new THREE.Group();kit.group.add(door);
    kit.add(shutter,door);
    door.position.set(x,y,start);
    door.name='Garage · shutter '+deckName(i);doors.push(door);
    for(const [a,dir] of [[l,-1],[r,1]]){
      m.box(a,b,.17,d,h+.24,y,0x686f70,5);
      for(let z=start+.26;z<end-.06;z+=1.32)
        m.box(a-dir*.098,z,.049,.057,h+.239,y,steel,5);
      m.box(a,start,.228,.292,h,y,steel,5);
      m.box(a,start-.155,.198,.048,1.2,y+.1,yellow);
      for(let n=0;n<5;n++)m.box(a,start-.182,.199,.028,.104,y+.14+n*.238,black);
      m.box(a,start-.19,.193,.086,.384,y+1.42,black);
      m.box(a,start-.238,.093,.04,.108,y+1.58,0xf7ce38,7);
      for(const dy of [.9,1.3])m.box(a-dir*.12,b,.06,d-.49,.11,y+dy,rail,5);
    }
    m.box(x,end,w,.17,h+.24,y,0x43484a,5);
    for(let z=0;z<h;z+=.65)m.box(x,end-.108,w,.056,.033,y+z,0x656d6d,5);
    m.box(x,start,w+.09,.37,.415,y+h-.41,black,5);
    sign(x,start-.194,y+h-.378,w-.12,.34,'CAR ELEVATOR    •    '+deckName(i),caution);
    sign(x,end-.152,y+1.48,w-.53,.525,deckName(i)+'    |    STOP HERE',{field:'#28343b'});
    sign(x,end-.151,y+2.067,w-.72,.205,'SET BRAKE   •   STAY IN VEHICLE',caution);
    m.box(x,end-.138,w,.081,.265,y+.548,black);
  }
  return ()=>{
    const q=f.lift;
    cab.position.y=q.height;
    for(let i=0;i<doors.length;i++){
      const open=Math.abs(i*f.rise-q.height)<.005?q.open:0;
      doors[i].scale.y=(f.clearHeight-.4)*(1-open);
      doors[i].position.y=i*f.rise+(f.clearHeight-.4)*open;
      doors[i].visible=open<.999;
    }
  };
}

export function buildDecks(kit,f){
  slabs(kit,f);
  const move=f.lift?vehicleLift(kit,f):undefined;
  if(f.incline)slopingRoad(kit,f);
  bays(kit,f);
  move?.();
  return move;
}
