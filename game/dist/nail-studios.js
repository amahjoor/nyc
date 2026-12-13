// Different leases can support an island, a row of double-sided tables,
// or just two chairs in a small single-bay shop.
const studios=[
  // wall, floor, millwork, fabric, top, trim, signage, prints
  ['ink','#ebe5d7','#bea07b','#564031','#425777','#ede6d8','#a68048','#fcf2de',[1,12,2]],
  ['rose','#ecd8ce','#decfc3','#913940','#c57579','#f4ecdc','#ca9651','#faeddc',[0,4,3]],
  ['mineral','#e5e6d9','#cbc1a9','#345d56','#78938a','#ebe5d3','#c2965d','#e7d7b0',[2,5,6]],
  ['graphite','#a0998f','#5d5b58','#322f32','#9e6548','#e4dccf','#b0aaa1','#f5dfbf',[3,14,1]],
  ['petal','#edd7bf','#c19371','#c49a6d','#f1dbcc','#f5ead9','#be8036','#442b29',[6,13,0]],
];
const porcelain='#f7f2eb';
export const polishColors=['#fbcfbb','#e4ada3','#dc727b','#c94659','#9f3253','#7c1c32','#d73136','#ef6834',
  '#f5ba38','#9eb88b','#2c7162','#267d9b','#433862','#8561ac','#daa4ce','#c7907b','#faf5e9','#564043'];

export function planNails(r){
  const {width:w,half,depth:d,seed}=r;
  const [studio,wall,floor,feature,upholstery,stone,metal,ink,art]=studios[seed%studios.length];
  const dark=studio==='graphite',oak=studio==='ink'||studio==='petal';
  const side=(seed>>>10)&1?-1:1;
  const long=d>=6.6,wide=w>=5.55;
  const rearSpa=long && (studio==='petal'||studio==='rose'||!wide);
  const island=long && wide && (studio==='graphite'||studio==='mineral');
  const across=w>=5.02 && studio!=='rose';
  r.finish={studio,feature,upholstery,stone,metal,ink,art,floor:oak?'wood':'tile',side,rearSpa,island};
  r.wall=wall;r.floor=floor;
  r.light={color:dark?0xffe8ce:oak?0xffefd9:0xfff2ee,power:dark?53:68,
    height:dark?2.28:2.39,recessed:true,ceiling:dark?'#544d49':'#f0e9dc'};

  // The long side of the desk is parallel to the glazing's return.
  const deskB=half<2.49?2.23:1.24, deskA=side*(half-1.04);
  r.add(deskA,deskB,.56,1.31,.976,feature,0,true,'serviceDesk',[-side,0]).more={seed};
  r.staff(side*(half-.405),deskB,-side,0);

  // The models and seating simulation refer to the same footrest and
  // cushion. The basin is a separate obstacle so the aisle stays accurate.
  function soak(a,b,da,db){
    r.seat(a,b,da,db,.036,upholstery,da?.78:.94,da?.94:.78,.486,'lounge');
    const seat=r.seats.at(-1);
    seat.fixture.spa=true;
    r.add(a+da*.817,b+db*.817,da?.718:.75,da?.75:.718,.286,porcelain,0,true,'footBath',[da,db]);
  }
  const end=rearSpa?d-2.23:d-.435;
  if(rearSpa){
    const n=Math.min(5,Math.floor((w-.21)/1.164)),pitch=Math.min(1.57,(w-.21)/n);
    for(let i=0;i<n;i++)soak((i-(n-1)/2)*pitch,d-.58,0,-1);
  }else if(wide && d-deskB>=2.92){
    const n=Math.min(6,Math.floor((d-deskB-1.21)/1.44)),pitch=Math.min(1.84,(d-deskB-1.21)/n);
    for(let i=0;i<n;i++)soak(side*(half-.61),d-.24-(i+.5)*pitch,-side,0);
  }

  function bench(a,b,da,db,index){
    const table=r.add(a,b,da?.507:1.102,da?1.102:.507,.746,stone,0,true,'maniTable',[da,db]);
    table.tone=(index*4+(seed>>>5))%polishColors.length;
    for(const sign of [-1,1]){
      const tech=sign===-1,span=tech?.455:.554,depth=tech?.425:.497;
      r.seat(a+sign*da*.551,b+sign*db*.551,-da*sign,-db*sign,0,
        tech?feature:upholstery,da?depth:span,da?span:depth,.457,'chair');
      const seat=r.seats.at(-1);
      seat.station=table;
      seat.fixture.manicure=tech?'artist':'guest';
    }
  }
  const start=half<2.63||island?1.58:.49;
  const span=end-start,step=across?(island?1.17:1.81):2.276;
  const count=Math.max(1,Math.min(6,Math.floor((span+.27)/step)));
  const pitch=Math.min(span/count,step+.21);
  const axis=island?Math.max(-half+1.3,-.91):-half+(across?1.062:.786);
  for(let i=0;i<count;i++){
    const b=start+(i+.5)*pitch;
    if(!across && b+.81>d-.18)break;
    if(across)bench(axis*side,b,side,0,i);
    else bench(axis*side,b,0,i%2?-1:1,i);
  }
  const cabinetWidth=Math.min(2.5,w-.48);
  // The display sits on the opaque back wall, never across a window.
  r.add(0,d-.111,cabinetWidth,.196,.854,feature,rearSpa?1.688:1.108,false,'colorLibrary',[0,-1]);
  if(!rearSpa)r.add(0,d-.213,cabinetWidth+.08,.386,.844,feature,0,true,'linenCabinet',[0,-1]);
  if(r.seats.length===2){
    // In single-table shops there is still a chair for the next visitor.
    const b=deskB>2?.705:Math.min(2.68,d-.512);
    r.seat(side*(half-.416),b,-side,0,0,upholstery,.655,.767,.455,'lounge');
    r.seats.at(-1).fixture.waiting=true;
  }
  if(rearSpa && wide){
    const limit=d-2.33;
    for(let b=deskB+1.97;b<limit-.46;b+=1.29){
      r.seat(side*(half-.385),b,-side,0,0,upholstery,.627,1.274,.45,'lounge');
      r.seats.at(-1).fixture.waiting=true;
    }
  }
}

export function studioPrints(room){
  const {width,depth,finish:f}=room,prints=[];
  for(const side of [-f.side,f.side]){
    const start=room.returns.find(e=>e.side===side)?.length||0;
    const length=depth-start;
    const n=Math.min(3,Math.floor(length/2.42));
    const pitch=length/n;
    for(let i=0;i<n;i++){
      const tile=side!==f.side?f.art[i]:[f.art[1]===6?5:6,(f.seed>>>2)%4,12+(f.seed>>>7)%4][i];
      const h=Math.min(i===1?1.026:.913,pitch*.51);
      prints.push({side,a:side*width/2,b:start+(i+.5)*pitch,h,up:1.485,tile,offset:.01});
    }
  }
  return prints;
}
