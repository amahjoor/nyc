// Collect passenger-car sales locations from the DMV's new- and used-dealer licenses.
import { readFileSync, writeFileSync } from 'node:fs';
import { projectPoint } from '../dist/streetscape.js';
import { landPolygons, shorelineQuery } from '../dist/water.js';
import { KIND, personalNames, tradeName } from '../dist/places.js';

const dist = new URL('../dist/', import.meta.url);
const option = key => process.argv.includes(key) ? process.argv[process.argv.indexOf(key)+1] : null;
const asOf = option('--as-of') || new Date().toISOString().slice(0,10);
const source = 'https://data.ny.gov/resource/nhjr-rpi2.json';
const query = new URLSearchParams({
  $select:'facility,facility_name,facility_name_overflow,facility_street,facility_city,facility_zip_code,expiration_date,georeference,business_type',
  $where:"business_type in('DLN','DLU') AND facility_county in('BRON','KING','NEWY','QUEE','RICH')",
  $order:'facility,business_type',
});
async function records() {
  if (option('--from')) return JSON.parse(readFileSync(option('--from'),'utf8'));
  const rows = [], size = 2500;
  for (let offset=0; ; offset+=size) {
    query.set('$limit',String(size));query.set('$offset',String(offset));
    const response = await fetch(source+'?'+query,{signal:AbortSignal.timeout(45000)});
    if (!response.ok) throw new Error('DMV registry returned HTTP '+response.status);
    const page = await response.json();rows.push(...page);
    if (page.length<size) return rows;
  }
}
const boroughs = JSON.parse(readFileSync(new URL('boroughs.json',dist))).boroughs
  .map(b=>({code:b.code,contains:shorelineQuery(landPolygons([b]))}));
// These licenses also cover motorcycle and electric-bike retailers.
const twoWheels = /\b(?:motorcycles?|motorrad|e[ -]?bikes?|bicycles?|cycle|scooters?|powersports|harley[ -]davidson|ducati|vespa|yamaha|triumph brooklyn|filipacchi)\b/i;
const atAddress = new Map();
for (const row of await records()) {
  const [month,day,year] = (row.expiration_date||'').split('/');
  const point = row.georeference?.coordinates;
  if (!year || [year,month,day].join('-')<asOf || !point?.every(Number.isFinite)) continue;
  const raw = [row.facility_name,row.facility_name_overflow].filter(Boolean).join(' ');
  if (twoWheels.test(raw)) continue;
  const [x,z] = projectPoint(...point).map(Math.round);
  const borough = boroughs.find(b=>b.contains(x,z))?.code;
  if (!borough || !row.facility_street) continue;
  const name = tradeName(raw,{trading:true});
  const address = row.facility_street+', '+[row.facility_city,row.facility_zip_code].filter(Boolean).join(' ');
  const key = [name,x,z].join('/');
  if (atAddress.get(key)?.type==='DLN') continue;
  atAddress.set(key,{name,kind:'dealer',x,z,borough,address,type:row.business_type,facility:row.facility});
}
const entries = [...atAddress.values()], personal = personalNames(entries);
const places = entries.map(e=>[e.name&&!personal.has(e.name)?e.name:'Auto Sales',e.x,e.z,0,e.borough,e.address,e.type,e.facility])
  .sort((a,b)=>a[0].localeCompare(b[0])||a[1]-b[1]||a[2]-b[2]||a[7].localeCompare(b[7]));
if (!places.length) throw new Error('The registry returned no mapped dealerships.');
writeFileSync(new URL('dealerships.json',dist),JSON.stringify({asOf,source:'https://data.ny.gov/d/nhjr-rpi2',kinds:[KIND.dealer.label],places})+'\n');
console.log(places.length+' licensed passenger-car sales locations');
