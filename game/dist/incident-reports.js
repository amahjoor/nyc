// A report fixes the scene independently of where a chase goes next.
// Keep the people themselves so a moving patient, or someone already helped,
// can be recognised when a crew actually gets there.
export function needsTransport(person) {
  return Boolean(person && !person.gone && !person.transported && !person.onlinePeer && !person.driverCar &&
    (person.dead || (person.reaction?.fall && person.reaction.rest===Infinity)));
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function recordIncident(police,report) {
  const {kind,at,collision,belowStreet,impactTarget,siteView}=report;
  if(belowStreet)return;
  const patient=needsTransport(impactTarget) ? impactTarget : null;
  let units;
  if(kind==='killing' || kind==='officerDown')units=collision ? ['collision'] : ['scene','homicide'];
  else if(kind==='robbery')units=[siteView?.plan?.place?.kind==='bank' ? 'major' : 'robbery'];
  else if(kind==='carjack')units=['auto'];
  else if(patient && (kind==='assault' || kind==='runDown' || kind==='hitOfficer'))units=[];
  else return;

  const address=siteView?.plan || at, y=siteView?.floor ?? at.y;
  const {cases,sim}=police;
  const roomId=siteView?.plan?.place?.id;
  // Two registers can be closer than the length of one truck. Separate
  // neighbours and floors even if calls would merge on the open street.
  let file=cases.find(c=>c.units[0]===units[0] && c.roomId===roomId &&
    distance(c,address)<16 && (y==null || c.y==null || Math.abs(c.y-y)<2.5));
  if(!file){
    if(cases.length>=12)cases.shift();
    file={id:'case-'+ ++police._serial,x:address.x,z:address.z,y,units,roomId,
      view:siteView||null,point:{...at},patients:[],opened:sim.elapsed};
    cases.push(file);
  }
  file.reported=sim.elapsed;
  if(patient && !file.patients.includes(patient) && file.patients.length<12){
    // A later update on the same person may supersede a medical call.
    for(const c of cases){
      const at=c.patients.indexOf(patient);
      if(at>=0)c.patients.splice(at,1);
    }
    file.patients.push(patient);
  }
  return file;
}
