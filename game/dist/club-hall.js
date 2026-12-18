// The landing and both flights are one mesh in the downstairs room.
// They stay lit and visible through the openings from either side.
const black=0x19171c,bronze=0xba8145,ivory=0xffebb8;
export function clubStairHall(m,r){
  const {level,types,fitness}=r.venue,s=r.stairs,d=r.depth;
  const {lane,mid,portal,gap,start,run,turn,end,rise,count,up,down}=s;
  const {wood=r.finish.feature,accent,seat,dance}=r.finish;
  const next=types[1-level];
  const lamp=fitness?0xe4f2eb:next==='dance'?0xf181db:next==='loft'?0x82e8ed:ivory;
  const b=d-.066;
  for(const sign of [-1,1]){
    const a=portal+sign*(gap/2+.037);
    m.box(a,d+.047,.075,.261,2.449,0,black,5);
    m.box(a,b-.039,.031,.017,2.417,.025,accent,5);
    m.box(a-sign*.049,d+.042,.012,.105,2.368,.006,lamp,7);
  }
  m.box(portal,b,gap+.216,.112,.413,2.376,black,5);
  m.box(portal,b-.06,gap+.146,.013,.348,2.408,wood,1);
  const arrow=level?-1:1;
  for(const sign of [-1,1]){
    const x=portal+sign*.574;
    m.rod([x,b-.08,2.5],[x,b-.08,2.669],.014,lamp,7);
    for(const side of [-1,1])
      m.rod([x+side*.071,b-.08,2.585+arrow*.019],[x,b-.08,2.585+arrow*.09],.014,lamp,7);
  }
  if(fitness){
    // A barbell over the portal, read from either end of the floor.
    m.rod([portal-.371,b-.081,2.584],[portal+.371,b-.081,2.584],.018,lamp,7);
    for(const side of [-1,1])for(let j=0;j<2;j++){
      const h=.173-j*.062;
      m.box(portal+side*(.23+j*.062),b-.081,.046,.028,h,2.584-h/2,lamp,7);
    }
    if(level){
      for(const side of [-1,1]){
        const span=r.width/2-.58;
        m.box(side*(.58+span/2),.11,span,.166,.075,.62,wood);
        m.box(side*(.58+span/2),.11,span,.17,.14,2.3,accent);
      }
      for(let j=-5;j<=5;j++)m.box(j*.096,.137,.05,.08,2.69,.06,wood);
      return;
    }
  }else for(let i=-5;i<=5;i++){
    const h=.046+.159*Math.cos(i*1.742)**2;
    m.box(portal+i*.076,b-.078,.041,.022,h,2.584-h/2,lamp,7);
  }
  if(level){
    // Velvet drapes and a timber seat-height sill facing the avenue.
    const span=r.width/2-.61;
    for(const side of [-1,1]){
      const x=side*(.6+span/2);
      m.box(x,.137,span,.209,.059,.62,wood,1);
      m.box(x,.231,span,.017,.029,.624,bronze,5);
      m.box(x,.154,span,.095,.178,2.336,seat,3);
      m.box(x,.201,span,.026,.018,2.35,accent,5);
      for(const edge of [-1,1])for(let i=0;i<6;i++){
        const a=x+edge*(span/2-i*.057);
        m.box(a,.145+(i%2)*.042,.061,.089,2.243,.118,i%2?seat:wood,3);
        m.box(a,.201+(i%2)*.041,.061,.017,.05,1.036,accent,5);
      }
      if(dance)for(let j=0;j<10;j++)
        m.box(x,.097,span-.08,.044,.057,.731+j*.164,black,5);
    }
    m.box(0,.135,1.087,.093,2.68,.116,wood,1);
    for(let i=-4;i<=4;i++)m.box(i*.111,.19,.027,.047,2.58,.178,accent,5);
    return;
  }

  const wall=0x343038,span=end-d-.055,center=end-span/2;
  const brick=fitness?0x687171:dance?0x644053:0x73483e;
  const light=fitness?0xedf9fd:dance?0xf88cd9:0xffc979;
  const deck=2*lane,high=rise+3.1;
  m.box(mid,center,deck+.15,span,.105,high-.03,black);
  m.box(mid,end+.046,deck+.157,.092,high,0,wall,1);
  for(const side of [-1,1]){
    const x=mid+side*(lane+.027);
    m.box(x,center,.054,span,high,0,brick);
    m.box(x-side*.035,center,.032,span,.14,high-.248,bronze,5);
    m.box(x-side*.036,center,.033,span,.026,high-.295,light,7);
    // Framed bills for upcoming sets climb with the rake of each flight.
    for(let i=0;i<3;i++){
      const z=start+run*(i+.5)/3;
      const y=rise/2+1.131+side*rise/2*((i+.5)/3-1);
      const a=x-side*.045;
      m.box(a,z,.035,.606,.874,y,black,5);
      if(fitness){
        for(let j=-1;j<=1;j++)m.box(a-side*.023,z+j*.127,.016,.066,.25+j*.144,y+.16,accent);
      }else m.picture(a-side*.022,z,y+.041,.527,.79,r.finish.tiles[(i+(side>0?1:0))%4],side);
    }
  }
  const landing=start-d-.051;
  m.box(mid,d+.051+landing/2,deck,landing,.14,-.14,wood,1);
  m.box(mid,d+.051+landing/2,deck,landing,.137,rise-.137,wood,1);
  m.box(mid,end-(end-turn)/2,deck,end-turn,.158,rise/2-.158,wood,1);
  m.box(mid,end-.048,deck,.057,.163,rise/2,black,5);
  // Mask the unwalkable underside and the wall over the outward run.
  m.box(down,start+.015,lane,.052,rise,0,wall);
  m.box(up,start+.015,lane,.052,3.1,rise,wall);
  for(const x of [up,down])for(const y of [0,rise]){
    if((x===up)===(y>0))continue;
    m.box(x,start-.033,lane,.114,.35,y+2.716,black,5);
    m.box(x,start-.093,lane-.145,.026,.067,y+2.738,light,7);
  }
  const tread=run/count,step=rise/(2*count);
  for(const dir of [-1,1]){
    const a=dir>0?up:down,base=dir>0?0:rise;
    for(let i=0;i<count;i++){
      const z=start+(i+.5)*tread,y=base+dir*(i+.5)*step;
      m.box(a,z,lane,tread+.003,step+.074,y-step-.074,wood,1);
      m.box(a,z-dir*(tread/2-.014),lane-.07,.035,.012,y-.005,bronze,5);
      if(i%2===0)m.box(a+dir*(lane/2-.104),z,.11,.04,.013,y-.004,light,7);
    }
    for(const edge of [-1,1]){
      const x=a+edge*(lane/2-.071);
      m.rod([x,start,.921+base],[x,turn,.921+rise/2],.035,bronze);
      for(let i=0;i<=count;i++){
        const z=start+i*tread,y=base+dir*i*step;
        m.rod([x,z,y-.047],[x,z,y+.909],.018,black);
      }
    }
  }
  m.box(mid,turn-run/2,.107,run,high-.05,0,wall,1);
  m.box(mid,turn+.009,.11,.014,high-.77,.3,light,7);
  for(let i=-1;i<=1;i++){
    const x=mid+i*.82;
    m.box(x,end-.078,.59,.119,1.193,rise/2+1.12,black,5);
    if(fitness){
      const y=rise/2+1.189;
      for(const side of [-1,1])m.rod([x+side*.19,end-.148,y+.42],[x,end-.148,y+.61],.022,accent);
      m.box(x,end-.148,.05,.02,.424,y+.18,accent);
    }else m.picture(x,end-.146,rise/2+1.176,.514,1.069,r.finish.tiles[i+1]);
    m.box(x,end-.182,.63,.186,.033,rise/2+2.386,bronze,5);
    m.box(x,end-.178,.56,.079,.015,rise/2+2.375,ivory,7);
  }
}
