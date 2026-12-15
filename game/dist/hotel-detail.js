const glow=0xffe0a2,iron=0x302827;
const signs=[-1,1];

function elevator(m,room,{a,w}){
  const {depth:d,finish:f}=room;
  const b=d-.04,metal=f.metal;
  const art=f.hotel==='deco',plain=f.hotel==='gallery',loft=f.hotel==='warehouse';
  const leaf=(w-.259)*.5;
  m.box(a,b,w,.044,2.485,0,iron,1);
  for(const s of signs){
    const x=a+s*(leaf/2+.008),start=b-.036;
    const bronze=plain?0xbcb4a2:loft?0x60605b:0xbf955f;
    m.box(x,start,leaf-.009,.036,2.272,.013,bronze,5);
    // Shallow scoring in the bronze catches light from the corridor.
    for(let j=-4;j<=4;j++)m.box(x+j*.091*leaf,start-.019,.003,.002,2.218,.032,loft?0x4d4946:0xb19a79,5);
    const jamb=a+s*(w/2-.053);
    m.box(jamb,b-.068,.116,.151,2.483,0,loft?iron:f.wood,1);
    m.box(jamb-s*.051,b-.139,.025,.029,2.426,.022,metal,5);
    if(plain)continue;
    for(const y of [.09,2.16,1.112])m.box(x,start-.025,leaf-.086,.019,.023,y,metal,5);
    for(const q of signs)m.box(x+q*(leaf*.5-.048),start-.024,.017,.021,2.087,.091,metal,5);
    if(art||loft){
      for(let i=0;i<(loft?1:4);i++){
        const tip=a+s*(.087+i*(leaf-.15)/3),y=1.906-.115*i;
        m.rod([a+s*.069,start-.041,1.135],[loft?x+s*(leaf*.5-.058):tip,start-.041,loft?2.15:y],.012,metal,5,.022,4);
        m.rod([a+s*.069,start-.041,1.096],[loft?x+s*(leaf*.5-.058):tip,start-.041,loft?.111:2.23-y],.012,metal,5,.022,4);
      }
    }
  }
  m.box(a,b-.077,w+.039,.169,.137,2.347,f.wood,1);
  for(const y of [2.303,2.464])m.box(a,b-.102,w+.068,.183,.026,y,metal,5);
  m.box(a,b-.092,w-.185,.187,.016,0,metal,5);
  const p=a+f.side*(w/2-.052);
  m.box(p,b-.159,.109,.038,.283,.96,metal,5);
  for(const y of [1.052,1.16]){
    m.rod([p,b-.176,y],[p,b-.191,y],.032,iron,5,.033,12);
    m.rod([p,b-.19,y],[p,b-.198,y],.022,y>1.1?glow:metal,y>1.1?7:5,.022,12);
  }
  // Enamel floor dial with a pivoted needle and engraved graduations.
  const dial=b-.177;
  m.rod([a,dial+.041,2.551],[a,dial,2.551],.222,metal,5,.211,32);
  m.rod([a,dial,2.551],[a,dial-.012,2.551],.196,iron,5,.196,32);
  for(let i=-5;i<=5;i++){
    const theta=i*.41,at=r=>[a+r*Math.sin(theta),dial-.019,2.551+r*Math.cos(theta)];
    m.rod(at(.137),at(.174),.006,i===-5?glow:metal,i===-5?7:5,.007,4);
    if(i===-5)m.rod(at(-.043),at(.119),.011,glow,7,.003,5);
  }
  m.rod([a,dial-.019,2.551],[a,dial-.029,2.551],.028,metal,5,.026,12);
}

function lampArm(m,room,{side,b}){
  const {finish:f,width:w}=room;
  const a=side*(w/2-.038),x=a-side*.166;
  m.box(a,b,.044,.103,.368,1.822,f.wood,1);
  m.rod([a,b,1.914],[x,b,1.914],.019,f.metal);
  if(f.hotel==='gallery'||f.hotel==='warehouse'){
    m.lathe(x,b,[[1.895,.04],[1.959,.025],[1.972,.096]],f.metal,5);
    m.lathe(x,b,[[1.961,.062],[2.049,.136],[2.13,.129],[2.192,.073],[2.214,.021]],glow,7,14);
  }else{
    m.lathe(x,b,[[1.807,.016],[1.891,.057],[1.964,.077]],f.metal,5,10);
    m.lathe(x,b,[[1.957,.073],[2.252,.098]],glow,7,10);
    m.lathe(x,b,[[2.244,.102],[2.261,.102],[2.281,.038]],f.metal,5,10);
    for(const s of signs)m.rod([x+side*.051,b+s*.052,1.942],[x+side*.071,b+s*.07,2.26],.006,f.metal);
  }
}

function chandelier(m,f,a,b,r){
  const deco=f.hotel==='deco',loft=f.hotel==='warehouse',wood=f.hotel==='mercantile';
  const trim=loft?iron:f.metal;
  m.lathe(a,b,[[2.927,.042],[3.004,.086],[3.036,.175],[3.069,.179]],trim,5);
  m.lathe(a,b,[[2.397,.036],[2.941,.019]],trim,5,8);
  if(deco){
    for(let j=0;j<3;j++){
      const radius=r*(1-j*.256),y=2.694-j*.172;
      const n=24-j*6;
      m.lathe(a,b,[[y-.145,radius*.923],[y+.031,radius*.946]],0xfbd590,7,n);
      for(let i=0;i<n;i++){
        const x=a+Math.cos(i*Math.PI*2/n)*radius,z=b+Math.sin(i*Math.PI*2/n)*radius;
        m.lathe(x,z,[[y-.197,.018],[y-.132,.042],[y+.077,.034]],i%3===0?0xb2824b:0xffdcac,i%3===0?5:7,6);
        if(i%6===0&&!j)m.rod([a,b,2.969],[x,z,y],.008,trim);
      }
      m.lathe(a,b,[[y-.013,radius+.057],[y+.052,radius+.062]],trim,5,n,false);
    }
  }else{
    const n=wood?10:7;
    for(let i=0;i<n;i++){
      const angle=i*Math.PI*2/n;
      const x=a+r*Math.cos(angle),z=b+r*Math.sin(angle);
      const y=wood?2.413:loft?2.386+i%3*.113:2.524+Math.sin(angle)*.146;
      if(loft)m.rod([a,b,2.994],[x,z,y+.176],.008,iron);
      else{
        m.rod([a,b,2.603],[x,z,y-.081],.015,trim);
        m.lathe(x,z,[[y-.121,.029],[y-.064,.042]],trim,5);
      }
      if(wood)m.lathe(x,z,[[y-.069,.063],[y+.121,.092]],0xffd790,7,10);
      else m.lathe(x,z,[[y-.097,.032],[y-.066,.092],[y+.017,.11],[y+.088,.067],[y+.103,.023]],0xfff0c8,7);
      if(loft)m.lathe(x,z,[[y+.034,.146],[y+.128,.057],[y+.183,.034]],iron,5,12);
    }
    m.lathe(a,b,[[2.243,.022],[2.333,.106],[2.494,.068],[2.61,.094]],trim,5,14);
  }
}

// A moulded cap, base and fluted shaft sit against the painted panelling.
// Gaps at the glazed returns remain open to the street.
function column(m,side,x,z,metal){
  const body=0x3c3a35;
  m.lathe(x,z,[[0,.139],[.136,.139],[.164,.102],[.226,.111],[.264,.085],
    [2.57,.091],[2.598,.11],[2.627,.105],[2.742,.154],[2.815,.163]],body,5,16);
  for(let i=-4;i<=4;i++){
    const a=x-side*.084*Math.cos(.348*i),b=z+.084*Math.sin(.348*i);
    m.rod([a,b,.263],[a,b,2.58],.011,0x68574b,5,.012,5);
    m.rod([a,b,2.61],[x+1.789*(a-x),z+1.71*(b-z),2.741],.013,metal,5,.024);
  }
  for(const y of [.152,2.554,2.789])m.lathe(x,z,[[y,y>2.7?.17:.111],[y+.027,y>2.7?.17:.112]],metal,5,16,false);
  m.box(x,z,.326,.347,.249,2.81,body,5);
}

function cornice(m,room){
  const {width:w,depth:d,finish:f}=room;
  const loft=f.hotel==='warehouse';
  const wood=loft?iron:f.wood;
  for(const side of signs){
    const start=room.returns.find(q=>q.side===side)?.length||.06;
    if(start>=d-.116)continue;
    const x=side*(w*.5-.044),z=(d+start)/2;
    for(const y of [.036,1.068,2.779,2.849]){
      m.box(x,z,.078,d-start,.062,y,y===2.779?f.metal:wood,y===2.779?5:1);
    }
    for(const y of [2.907,3.003])m.box(x-side*.033,z,.148,d-start,.067,y,wood,1);
  }
  m.box(0,d-.081,w-.053,.151,.102,2.893,wood,1);
  m.box(0,d-.104,w-.053,.176,.028,2.982,glow,7);
  const count=Math.max(1,Math.round(d/4.1)),spacing=d/count;
  for(let i=0;i<count;i++){
    const z=spacing*(i+.5);
    chandelier(m,f,0,z,Math.min(.587,w*.113));
    if(!i)continue;
    const b=spacing*i;
    m.box(0,b,w-.054,.186,.183,2.883,wood,1);
    m.box(0,b,w-.045,.268,.038,2.852,loft?iron:f.metal,5);
    if(loft)for(let j=-4;j<=4;j++)for(const side of signs){
      const x=w*j*.106;
      m.rod([x,b,2.948],[x,b+side*.113,2.948],.021,0x474744,5);
    }
    if(f.hotel==='mercantile')for(const side of signs){
      const glass=room.returns.find(q=>q.side===side)?.length||0;
      const clear=b>glass+.173&&room.things.every(t=>!t.solid||Math.abs(t.b-b)>t.d/2+.168||side*t.a+t.w/2<w/2-.315)&&f.lamps.every(p=>p.side!==side||Math.abs(p.b-b)>.317)
        &&f.prints.every(p=>p.side!==side||Math.abs(p.b-b)>p.h/2+.182);
      if(clear)column(m,side,side*(w*.5-.171),b,f.metal);
    }
  }
}

export function layRugs(m,rugs){
  for(const {a,b,w,d,tile} of rugs){
    m.box(a,b,w+.013,d+.02,.009,.002,0x472815,3);
    const u=w/2,v=d/2;
    m.quad([a-u,b-v,.012],[a+u,b-v,.012],[a+u,b+v,.012],[a-u,b+v,.012],0xffffff,3,tile);
  }
}

export function hotelDetails(m,room){
  const {finish:f}=room;
  layRugs(m,f.rugs);
  for(const lift of f.lifts)elevator(m,room,lift);
  for(const lamp of f.lamps)lampArm(m,room,lamp);
  cornice(m,room);
}
