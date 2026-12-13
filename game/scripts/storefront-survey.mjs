#!/usr/bin/env node
// Rank the businesses actually used by the city, then hold dimensions
// constant so a corner lot cannot masquerade as a new layout.
import {readFileSync,writeFileSync} from 'node:fs';
import {KINDS,unpackPlace} from '../dist/places.js';
import {roomKind,roomStyle,planRoom} from '../dist/interiors.js';

const dist=new URL('../dist/',import.meta.url);
const read=path=>JSON.parse(readFileSync(new URL(path,dist),'utf8'));
const report=new URL('../docs/storefronts.md',import.meta.url);
const buckets=new Map(KINDS.map(k=>[k.id,{...k,list:[],source:0}]));
const revisions=[];
for(const collection of ['places','shops']){
  const index=read(collection+'-index.json');
  revisions.push(collection+' '+index.generated);
  for(const [cell,record] of Object.entries(index.cells)){
    const rows=read(record.url).places;
    for(const [i,row] of rows.entries()){
      const original=KINDS[row[2]].id;
      const place=unpackPlace(row,collection+'/'+cell+':'+i,false);
      if(!place)throw Error('Unknown place at '+cell+' '+i);
      buckets.get(original).source++;
      buckets.get(place.kind).list.push(place);
    }
  }
}

function signature(room){
  const shape=[],dressing=[];
  for(const t of room.things){
    const item=[t.shape||t.counter||'box',...([t.a,t.b,t.w,t.d,t.h].map(v=>Math.round(4*v))),...(t.face||[])];
    if(t.solid)shape.push(item.join('/'));
    dressing.push([t.shape||'box',t.color,t.more?.items,t.more?.kind].join('/'));
  }
  const f=room.finish;
  return {shape:shape.sort().join('|'),dressing:JSON.stringify([room.wall,room.floor,f.floor,f.feature,f.accent,
    room.light?.ceiling,room.light?.color,f.family,f.cafe,f.opening,f.house,dressing.sort()])};
}

function sample(bucket){
  const {list}=bucket,style=roomStyle(list[0]);
  if(!style)return {n:0,forms:0,schemes:0};
  const shapes=new Set(),finish=new Set();
  const n=Math.min(32,list.length);
  for(let i=0;i<n;i++){
    const place=list[Math.floor((i+.5)*list.length/n)];
    const room=planRoom({place,x:0,z:0,tx:1,tz:0,nx:0,nz:1,width:7});
    if(!room)throw Error('Could not plan '+place.id);
    const {shape,dressing}=signature(room);
    shapes.add(shape);finish.add(dressing);
  }
  return {n,forms:shapes.size,schemes:finish.size};
}

const ranked=[...buckets.values()].filter(b=>b.list.length).sort((a,b)=>b.list.length-a.list.length||a.id.localeCompare(b.id));
const sum=rows=>rows.reduce((n,b)=>n+b.list.length,0),rooms=ranked.filter(b=>roomKind(b.list[0]));
for(const row of ranked)Object.assign(row,sample(row));
const varied=rooms.filter(r=>r.forms>1), shared=rooms.filter(r=>r.forms===1);
const layoutCount=new Set(rooms.map(b=>roomStyle(b.list[0]))).size;
const num=x=>x.toLocaleString('en-US');

const text = [
  '# City storefront survey','',
  'Run `node scripts/storefront-survey.mjs` from `game/` to refresh this table or append `--check` to verify it. The inputs are the bundled '+revisions.join(' and ')+' indexes and their cells.','',
  'The game loads '+num(sum(ranked))+' place records across '+ranked.length+' trades. '+num(sum(rooms))+' in '+rooms.length+' trades can request an interior from '+layoutCount+' base styles. The game still needs enough wall and floor space at the door. These counts include public buildings and multiple records in one building. They do not describe every business currently open in New York.','',
  'For each eligible trade the survey plans up to 32 real addresses at even intervals in the source files. Each sits in the same 7 × 12 m rectangular shell. '+varied.length+' trades produced multiple arrangements. '+shared.length+' produced one.','',
  '- **Source** counts records as imported. **Game** ranks them after the game resolves trades from business names.',
  '- **Plans** counts arrangements of solid fixtures, including seating direction and size. Positions and dimensions are rounded to 25 cm. Identical objects can trade places without affecting the count.',
  '- **Finishes** counts combinations of fixture colors, stock, floor, walls and light. The address, shop name, signs, random seed and people are excluded. A different count alone does not establish that rooms feel different in play.',
  '- A dash marks trades without a shop room. Checks for door placement, navigation and service run separately.','',
  '| Rank | Trade | Game | Source | Base style | Sample | Plans | Finishes |',
  '| ---: | --- | ---: | ---: | --- | ---: | ---: | ---: |',
  ...ranked.map((b,i)=>'| '+[i+1,b.id,num(b.list.length),num(b.source),roomStyle(b.list[0])||'–',b.n||'–',b.forms||'–',b.schemes||'–'].join(' | ')+' |'),'',
].join('\n');
if(process.argv.includes('--check')){
  if(readFileSync(report,'utf8')!==text)throw Error('Storefront survey has changed. Refresh it with node scripts/storefront-survey.mjs');
}else writeFileSync(report,text);
console.log(text.split('\n').slice(4,7).join('\n'));
