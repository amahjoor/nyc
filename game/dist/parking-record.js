import {parkingSurvey} from './parking-survey.js';

// Service is documented separately from floor counts and licensed capacity.
// Track exceptions by BIN so a translated or parody name cannot change them.
const attendants=new Set([1002969,1008677,1008770,1002604]);
export function parkingRecord(place){
  const row=parkingSurvey[place.x+','+place.z];
  if(!row)return;
  const [bin,cars,bikes,floors,year,address]=row;
  if(bin && bin!==place.bin)return;
  if(bin===1078977 && cars===2055){
    // The Battery Parking Garage is a public eight-level structure.
    // Its site is missing a separate G1 parcel in the tax-lot file.
    return {bin,cars,bikes,floors:8,year:1968,address,service:'self'};
  }
  return {bin,cars,bikes,floors,year,address,service:attendants.has(bin)?'valet':null};
}

// Pins follow the entrance records used by the storefronts. Names work
// under either business-name setting and never replace the operator sign.
export const garageStops=[
  ['Battery Parking Garage',-1060,1844,'70 Greenwich St','battery park self park'],
  ['Wooster Parking Garage',-184,312,'349 Canal St','canal street wooster'],
  ['Thompson Parking Garage',204,-628,'221 Thompson St','thompson street village'],
  ['Elizabeth Parking Garage',401,733,'44 Elizabeth St','elizabeth street chinatown'],
  ['Lafayette Parking Garage',731,-526,'403 Lafayette St','lafayette street noho']
].map(([name,x,z,address,area])=>{
  const [bin]=parkingSurvey[x+','+z];
  const record=parkingRecord({x,z,bin});
  const service=record.service==='self'?'Self park':'Valet';
  return {name,x,z,kind:'place',what:'parking',categoryName:'Parking',
    detail:address+' · '+service+' · '+record.floors+' levels',
    keywords:[area,address,record.address,service,'car park 24 hours'].join(' ')};
});
