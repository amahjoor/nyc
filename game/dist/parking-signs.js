// Garage notices use the same rates and operating mode as the ticket
// machine. Capacity is the posted whole facility figure. Never pass a
// simulated availability count off as the licence or a live reservation.
const steel=0x4c5052,dark=0x1d2025;
const cream='#f0e8cf',night='#161b1f';

export function garageNotices(f){
  const r=f.record;
  return [
    (f.place.name||'Public Parking').toUpperCase(),
    r?.address||'PUBLIC PARKING',
    f.service==='valet'?'VALET SERVICE':'SELF PARK',
    'OPEN 24 HOURS   •   7 DAYS',
    r?.cars?'CAPACITY   '+r.cars+' VEHICLES':'PARK IN MARKED STALLS',
    r?.bikes?'BICYCLES   '+r.bikes+' SPACES':'KEEP AISLES CLEAR',
    'RETAIN YOUR TICKET',
    'NO SMOKING   •   NO IDLING'
  ];
}

// Double-sided projecting case. Some older buildings have narrow
// vertical enamel signs while others use a wide, backlit wayfinding blade.
export function parkingSigns({m,sign},f,palette){
  const {left:l,right:r}=f;
  const low=f.street-f.floor;
  const {box}=m;
  const top=f.clearance+low-.03;
  const tall=f.building.height>5.86 && (f.service==='valet' || f.seed%3===0);
  const a=l+.046,depth=tall?.89:1.39,H=tall?2.82:1.12;
  const z=-.4-depth/2;
  const field=tall?night:palette.field,ink='#fffbec';
  box(a,z,.217,depth,H,top,dark,5);
  for(const h of [top+.135,top+H-.153]){
    box(a,-.25,.104,.607,.081,h,steel,5);
    box(a,-.115,.33,.106,.292,h-.093,dark,5);
  }
  for(const side of [-1,1]){
    const face=-side*Math.PI/2,x=a+side*.111;
    const plate=(up,h,text,bg=field,fg=ink,large=false)=>
      sign(x,z,top+up,depth-.068,h,text,{face,field:bg,ink:fg,large});
    if(tall){
      for(let i=0;i<4;i++)plate(2.045-i*.52,.513,'PARK'[i],field,ink,true);
      plate(2.556,.226,'24 HRS','#bd301d');
      plate(.048,.413,side<0?'↘':'↙','#e9ab1d',night,true);
    }else{
      plate(.241,.85,side<0?'P ↘':'↙ P',field,ink,true);
      plate(.035,.203,f.levels>1?f.levels+' LEVELS':'OPEN  24 / 7',ink,field);
    }
  }
  // A wall by the entrance where there is room, otherwise the first
  // bay of the return wall. Keep the walk-through path clear of legs.
  const broad=!f.joint && f.hi-r>1.76;
  const x=r+(broad?.99:-.209),b=broad?-.468:1.54;
  const w=1.307;
  box(x,b,broad?w+.065:.075,broad?.075:w+.065,1.286,low+.848,dark,5);
  garageNotices(f).forEach((s,i)=>{
    const band=i===2||i===7;
    sign(x-(broad?0:.044),b-(broad?.044:0),low+1.953-i*.153,w,.149,s,{
      face:broad?0:Math.PI/2,field:band?'#a0291f':cream,ink:band?cream:night,bold:i<3?900:700
    });
  });
  // A separate clearance marker above the machine can be read on exit.
  if(f.levels>1){
    const a=(l+r)/2;
    const y=f.clearHeight-.491;
    box(a,3.85,r-l-.48,.095,.362,y,dark,5);
    sign(a,3.791,y+.02,r-l-.57,.324,f.incline?'↑    RAMP TO P2    •    5 MPH':'↑    VEHICLE ELEVATOR   •   '+f.levels+' LEVELS',
      {field:'#224467'});
    sign(a,3.91,y+.02,r-l-.57,.324,'↓    EXIT    •    STOP TO PAY',{face:Math.PI,field:'#126049'});
  }
}
