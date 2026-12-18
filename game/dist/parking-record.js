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
