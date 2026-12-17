// Only dispatch data travels between players. Routes, money and the fare
// hold are handled by the player who hailed the cab.
export const CAB_DRIVERS=[
  {name:'Andre Brooks',member:27,rating:'4.96'},
  {name:'Mina Park',member:57,rating:'4.93'},
  {name:'Rafael Cruz',member:67,rating:'4.98'}
];

const label=value=>typeof value==='string' && value.length<=72 && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/u.test(value);
export const validCabPoint=point=>Array.isArray(point) && point.length===3 &&
  Number.isFinite(point[0]) && Math.abs(point[0])<=65000 && Number.isFinite(point[1]) &&
  Math.abs(point[1])<=65000 && label(point[2]) && point[2].trim().length>0;

export function tripRow(trip){
  if(!trip?.key || !trip.car.ownRide || !trip.car.hired)return null;
  const title=(trip.destination?.name||'').slice(0,72);
  return [trip.key,trip.phase,trip.driver.member,Math.round(trip.remaining||0),label(title)?title:'Map pin'];
}

export function validCabRow(row){
  return Array.isArray(row) && row.length===5 && typeof row[0]==='string' && /^[a-z0-9-]{1,32}$/.test(row[0]) &&
    ['approaching','waiting','choosing','traveling'].includes(row[1]) && CAB_DRIVERS.some(d=>d.member===row[2]) &&
    Number.isSafeInteger(row[3]) && row[3]>=0 && row[3]<=300000 && label(row[4]);
}

export function cabRowFor(p,row){
  if(!validCabRow(row) || p.status || p.space!=='street')return null;
  const active=row[1]==='choosing'||row[1]==='traveling',car=active?p.ride:p.cab;
  if(!car || car[1]!=='taxi'|| !(car[13]&32) || active && p.seat?.[0]!==car[0])return null;
  if(row[1]==='choosing' && (!(car[13]&1) || row[4] || Math.abs(car[6])>1))return null;
  return row;
}

export function visibleCab(viewer,owner){
  const row=owner.cabInfo;
  if(!row)return null;
  const id=(owner.ride || owner.cab)?.[0];
  return viewer.seat?.[0]===id?row:[row[0],row[1],row[2],0,''];
}

export function suggestionTarget(sender,key,point,players,now){
  if(!sender.seat || sender.ride || sender.status || sender.space!=='street' || !validCabPoint(point) ||
     now-(sender.lastCabSuggestion??-Infinity)<2000)return null;
  for(const owner of players.values()){
    if(owner===sender || owner.space!==sender.space || owner.status || !owner.ride ||
      owner.ride[0]!==sender.seat[0] || owner.cabInfo?.[0]!==key || owner.cabInfo?.[1]!=='choosing' ||
      Math.hypot(owner.x-sender.x,owner.z-sender.z)>9 || Math.abs(owner.y-sender.y)>4)continue;
    sender.lastCabSuggestion=now;
    return owner;
  }
  return null;
}
