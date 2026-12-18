// Export the same identities used by the map, signs and clothing shops.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { authoredSign } from '../dist/business-puns.js';
import { needsNickname } from '../dist/shop-nicknames.js';
import { signKey } from '../dist/local-business-names.js';
import { unpackPlace, brandKey, KIND } from '../dist/places.js';
import { ARCHIVE } from '../dist/archive-collection.js';
import { archiveName } from '../dist/archive-stock.js';

const dist = new URL('../dist/', import.meta.url);
const out = new URL('../docs/business-puns/', import.meta.url);
await mkdir(out, { recursive: true });
const json = async path => JSON.parse(await readFile(new URL(path, dist), 'utf8'));
// Validate all catalog rows before replacing any of the published tables.
const pending=[];
async function save(name, header, rows) {
  const csv = [header, ...rows].map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\n') + '\n';
  const file = new URL(name + '.csv', out);
  if (process.argv.includes('--check')) {
    if (csv !== await readFile(file, 'utf8')) throw Error(name + ' catalog needs regeneration');
  } else pending.push([file,csv]);
  console.log(name, rows.length);
}
// A city permit and an OSM node can describe the same counter, and
// concessions in a shared building can have the same coordinates.
const trades=new Map(),nicknames=new Map();
function addBranch({registeredName:raw,name,kind,x,z}){
  const identity=signKey(raw);
  if(!name || signKey(name)===identity)throw Error('Missing distinct alias for '+raw+' at '+x+', '+z);
  if(needsNickname(raw)){
    const other=nicknames.get(name)??[];
    if(other.some(([a,b])=>(x!==a||z!==b)&&(x-a)**2+(z-b)**2<=400**2)){
      throw Error('Two unnamed shops share the name '+name+' within 400m of '+x+', '+z);
    }
    other.push([x,z]);
    nicknames.set(name,other);
    return;
  }
  // Unrelated tenants can share a name. The liquor license belongs to
  // a different shop from the electronics chain using these two words.
  const key=identity==='BESTBUY' && kind==='liquor'?'BESTBUY:liquor':identity;
  if(!trades.has(key))trades.set(key,{variants:new Map(),names:new Set(),locations:[],missing:new Set()});
  const {variants,names,locations,missing}=trades.get(key);
  variants.set(raw,(variants.get(raw)??0)+1);
  names.add(name);
  locations.push([x,z]);
  if(!authoredSign(raw,kind,brandKey(raw)))missing.add(raw);
}

async function branchList(){
  const rows=[];
  for(const {variants,names,locations,missing} of trades.values()){
    // Even a single storefront can have permits with different spellings.
    if(names.size!==1)throw Error('Conflicting signs for '+[...variants.keys()].join(' / ')+': '+[...names].join(' / '));
    if(locations.length<4)continue;
    const sites=[];
    for(const [x,z] of locations.sort(([a,b],[c,d])=>a-c||b-d)){
      if(!sites.some(([a,b])=>(x-a)**2+(z-b)**2<15**2))sites.push([x,z]);
    }
    if(sites.length<4)continue;
    const [common,...others]=[...variants.keys()].sort((a,b)=>variants.get(b)-variants.get(a)||compare(a,b));
    if(missing.size)throw Error('Write a sign for '+[...missing].join(' / ')+' ('+sites.length+' sites)');
    rows.push([common,[...names][0],sites.length,locations.length,others.join(' | ')]);
  }
  rows.sort((a,b)=>b[2]-a[2]||compare(a[0],b[0]));
  await save('branches',['registered_name','display_name','mapped_sites','records','other_spellings'],rows);
}
const compare=(a,b)=>a<b?-1:a>b?1:0;
const columns=['id','kind','registered_name','display_name','world_x','world_z'];
for (const [source, prefix] of [['places', ''], ['shops', 'o']]) {
  const index = await json(source + '-index.json'), rows = [];
  for (const cell of Object.keys(index.cells).sort()) {
    const tile = await json(index.cells[cell].url);
    for (const [i, row] of tile.places.entries()) {
      const p = unpackPlace(row, prefix + cell + ':' + i, true);
      if (p.group === 'public') continue;
      addBranch(p);
      rows.push([p.id, p.kind, p.registeredName, p.name, p.x, p.z]);
    }
  }
  await save(source, columns, rows);
}
// Search and the car market read the dedicated directory instead of the
// dealer entries from the place tiles. Verify that path separately as well.
const dealers=(await json('dealerships.json')).places.map(([name,x,z,,,,,facility])=>{
  const p=unpackPlace([x,z,KIND.dealer.index,name],'dealer/'+facility,true);
  addBranch(p);
  return [p.id,p.kind,p.registeredName,p.name,x,z];
});
await save('dealers',columns,dealers);
await branchList();
await save('wardrobe', ['id', 'archive_label', 'display_label'], ARCHIVE.map(p => [p.id, archiveName(p, false), archiveName(p, true)]));
for(const [file,csv] of pending)await writeFile(file,csv);
