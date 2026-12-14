import {placeName} from './places.js';

// The rug, reception facing and collection of photographs belong together.
// Actual room dimensions come from the footprint at this particular door.
const houses={
  deco:{rug:0,stone:4,art:[8,12,15,13],wall:'#dac399',wood:'#352720',metal:'#e0b25a',
    floor:'#c7b496',ceiling:'#eadfc8',accent:'#203444',second:'#983e27',feature:'#202528'},
  mercantile:{rug:1,stone:5,art:[9,13,11,15],wall:'#d5c2a9',wood:'#56311c',metal:'#cb9450',
    floor:'#8d5e3e',ceiling:'#e1ceae',accent:'#643223',second:'#37534f',feature:'#432a21'},
  gallery:{rug:2,stone:6,art:[14,10,9,12],wall:'#f0e5d8',wood:'#af7747',metal:'#a27844',
    floor:'#d5c9b7',ceiling:'#eadfd7',accent:'#b55533',second:'#3b515a',feature:'#f7e5c7'},
  warehouse:{rug:3,stone:7,art:[11,15,13,9],wall:'#aa6247',wood:'#8e572f',metal:'#c49458',
    floor:'#966442',ceiling:'#c9b6a3',accent:'#236068',second:'#c06a32',feature:'#213c36'},
};

function profile(name,seed){
  if(/\b(EDISON|PLAZA|WALDORF|CARLYLE|PIERRE|ESSEX HOUSE|ST REGIS|PENINSULA|CHRYSLER)\b/.test(name))return 'deco';
  if(/\b(SOHO GRAND|BOWERY|LUDLOW|CHELSEA HOTEL|TRIBECA|GRAMERCY|JANE|MARLTON)\b/.test(name))return 'mercantile';
  if(/\b(WYTHE|WILLIAMSBURG|ACE|HOXTON|BROOKLYN|DUMBO|FACTORY|BRICK)\b/.test(name))return 'warehouse';
  if(/\b(MOXY|ROOFTOP|CITIZENM|POD|NOMO|HYATT|ANDAZ|STANDARD|GALLERY|MODERN|ALOFT)\b/.test(name))return 'gallery';
  return Object.keys(houses)[(seed>>>4)%4];
}

// Both the fixture batch and the illumination pass use the occupied end of
// the desk. A registration kit or mirrored plan can change that end.
export function clearDeskEnd(room,desk){
  const kit=room.shopScenes.find(e=>e.id==='reception-desk');
  return kit&&kit.a<desk.a?-1:1;
}

export function hotelLights(room,light){
  if(room.liftCab)return;
  if(room.guestRoom){
    const {side,desk,bath,width}=room;
    // The picture light and mirror occupy the two wall channels. Keep
    // both bedside lights aligned with their lamps on every floor.
    light(-side*(width/2-.182),desk.b,desk.b,1);
    if(bath)light(side*(width/2-.168),bath.start+.573,bath.start+.573,1);
    else light(0,0,0,0);
    for(const t of room.things)if(t.shape==='nightstand')light(t.a,t.b,t.h+.338,1.73);
    return;
  }
  for(const side of [-1,1]){
    const row=room.finish.lamps.filter(l=>l.side===side);
    const start=row[0]?.b||0,end=row.at(-1)?.b||0;
    light(side*(room.width/2-.204),start,end,row.length>1?(end-start)/(row.length-1):0);
  }
  const desk=room.things.find(t=>t.counter==='checkIn');
  const sign=clearDeskEnd(room,desk);
  light(desk.a-sign*(desk.w/2-.226),desk.b+.091,desk.h+.348,1.46);
  const table=room.things.find(t=>t.shape==='lobbyLibrary'||t.shape==='guestConsole');
  if(table){
    const [da,db]=table.face;
    const u=-.372*(db?table.w:table.d);
    light(table.a+db*u-da*.031,table.b-da*u-db*.031,table.h+.346,1.12);
  }
}

function exhibits(r,side){
  const f=r.finish,from=(r.returns.find(e=>e.side===side)?.length||.06)+.16;
  const end=r.depth-(side===f.side?2.47:1.05),span=end-from;
  if(span<1.02)return;
  const count=Math.max(1,Math.min(3,Math.round(span/3.18))),pitch=span/count;
  const h=Math.min(pitch*.54,f.hotel==='gallery'?1.3:1.053);
  for(let i=0;i<count;i++){
    const b=from+pitch*(i+.5);
    const tile=f.art[(i+(side===f.side?2:0))%4];
    f.prints.push({a:side*r.half,side,b,tile,h,up:1.892-h/2,offset:.019});
  }
  if(pitch>1.93)for(let i=0;i<=count;i++){
    const b=from+pitch*i+.15-.30*i/count;
    f.lamps.push({side,b});
  }
}

// A courtyard grouping leaves a passage at both ends. Where the lot tapers
// to a vestibule, turn the sofa to run along the wall instead.
function lounge(r,side,start,end,main){
  const f=r.finish,length=end-start,mid=(start+end)/2;
  const color=main?f.accent:f.second;
  const max=r.half-1.18;
  if(length>=3.38&&max>=1.78){
    const w=Math.min(2.52,max),a=side*(r.half-.146-w/2);
    const spread=Math.min(length*.5-.411,1.495);
    for(const q of [-1,1]){
      const b=mid+spread*q;
      if(w>=2.153&&q===(f.reverse?1:-1)){
        for(const across of [-1,1])r.seat(a+across*w*.26,b,0,-q,0,main?f.second:f.accent,.89,.813,.453,'lounge');
      }else r.seat(a,b,0,-q,0,color,w,.813,.453,'lounge');
    }
    r.add(a,mid,w*.56,.674,.383,f.wood,0,true,'lobbyTable',[0,-1]);
    f.rugs.push({a,b:mid,w:w+.252,d:spread*2+.75,tile:f.rug});
    return;
  }
  if(length<.839)return;
  const size=Math.min(1.95,length-.044),d=Math.min(.812,r.half-1.14);
  const a=side*(r.half-.122-d/2);
  r.seat(a,mid,-side,0,0,color,d,size,.458,'lounge');
  const wide=max>=2.38&&size>1.638;
  if(wide)r.add(a-side*1.244,mid,.62,1.12,.39,f.wood,0,true,'lobbyTable',[-side,0]);
  if(size>1.037)f.rugs.push({a:side*(r.half-(wide?1.237:.793)),b:mid,w:wide?2.26:1.38,d:size+.118,tile:f.rug});
  if(length-size>1.203)for(const q of [-1,1])
    r.add(a,mid+q*(size/2+.312),.468,.468,.593,f.wood,0,true,'endTable',[-side,0]);
}

export function hotelLobby(r){
  const {width:w,half,depth:d,seed}=r;
  const title=placeName(r.place),hotel=profile(title.toUpperCase(),seed),house=houses[hotel];
  const side=seed&1?-1:1,reverse=!!(seed&2);
  const timber=hotel==='mercantile'||hotel==='warehouse';
  r.wall=house.wall;
  r.floor=house.floor;
  r.light={color:hotel==='gallery'?0xfff5e7:0xffdfb7,power:hotel==='gallery'?61:50,ceiling:house.ceiling,recessed:true};
  const width=Math.min(w*.493,3.17+(seed>>>8)%4*.193);
  const a=side*(half-width/2-.196),b=d-1.547;
  const f=r.finish={...house,hotel,title,side,reverse,desk:a,span:width,sheet:21,brick:hotel==='warehouse',rugs:[],lamps:[],prints:[],
    ink:hotel==='gallery'?'#3c322b':'#fff0cf',floor:timber?'wood':'stone',entry:'stone',entryDepth:d>5.68?1.08:0};
  const desk=r.add(a,b,width,.803,1.064,house.wood);
  desk.counter='checkIn';
  r.staff(a,b+.831,0,-1);

  const n=w>6.91?2:1,pitch=Math.min(1.84,(half-.155)/n);
  f.lifts=Array.from({length:n},(_,i)=>({a:-side*(half-.121-pitch*(i+.5)),w:pitch-.106}));
  // The key wall sits above the clerk’s workspace, clear of the aisle.
  r.add(a,d-.106,width-.203,.168,.791,house.wood,1.027,false,'pigeonholes',[0,-1]);
  for(const edge of [-1,1])exhibits(r,edge);
  const end=d-1.565;
  const start=d>5?.941:.711;
  const double=end-start>7.237;
  if(double&&w>8.35){
    // A visitor can walk straight through the centre with luggage. The
    // display is offset to the side opposite the upholstered seating.
    const r0=.611;
    r.add(side*1.128,d*.359,r0*2,r0*2,.841,house.wood,0,true,'floralTable');
  }
  if(double){
    const split=start+(end-start)*(reverse?.49:.546);
    lounge(r,-side,start,split-.235,true);
    lounge(r,-side,split+.235,end,false);
  }else lounge(r,-side,start,end,true);

  // No furniture projects into the check-in queue or across the lift.
  const last=b-1.186;
  if(last>=2.138){
    const cartB=reverse?1.574:last-.598;
    r.add(side*(half-.501),cartB,.723,1.157,1.911,house.metal,0,true,'bellCart',[-side,0]);
    const near=reverse?cartB+.742:.891,far=reverse?last:cartB-.753;
    if(far-near>2.587){
      const center=(near+far)/2;
      const consoleWidth=Math.min(far-near-.49,2.238);
      if(far-near>4.758&&w>5.659){
        const table=r.add(side*(half-1.062),center,1.575,.835,.793,house.wood,0,true,'lobbyLibrary',[0,-1]);
        for(const q of [-1,1]){
          r.seat(table.a-side*.138,center+q*.815,0,-q,0,house.second,.674,.658,.463,'lounge');
          r.seats.at(-1).reading=table;
        }
        for(const q of [-1,1])r.add(side*(half-.541),center+q*((far-near)/2-.432),.771,.771,1.734,house.metal,0,true,'palm');
      }else r.add(side*(half-.395),center,.578,consoleWidth,.794,house.wood,0,true,'guestConsole',[-side,0]);
    }else if(far-near>.887)r.add(side*(half-.55),(near+far)/2,.815,.815,1.783,house.metal,0,true,'palm');
  }else if(half>2.714){
    r.add(side*(half-.542),1.04,.804,.804,1.781,house.metal,0,true,'palm');
  }
}
