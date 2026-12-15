// Print only the packaging. Every carton, tin, bag and lid is a solid
// model. Run with Node, librsvg, Liberation Sans and ImageMagick.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,unlinkSync,rmdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const ink='#20303c',ivory='#fff2ce',yellow='#f7be34';
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const spot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const line=(path,c)=>'<path d="'+path+'" fill="'+c+'"/>';
const title=(s,y,h,c=ivory,x=128,attr='')=>'<text x="'+x+'" y="'+y+'" font-size="'+h+'" fill="'+c+'" '+attr+'>'+s+'</text>';
const barcode=(x,y)=>Array.from({length:15},(_,i)=>rect(x+i*4,y,1+(i*7%3),19,ink)).join('');

function enamel(i){
  const c=['#ad3531','#315d90','#296256','#51506f'][i];
  let svg=rect(0,0,256,256,ivory)+rect(0,0,256,14,c)+rect(0,224,256,32,c);
  svg+=title('BOROUGH',61,45,ink)+title('P A I N T   C O.',85,20,c);
  for(let j=0;j<10;j++){
    const y=14+(7*j%5)*11;
    svg+=rect(j*26,148-y,29,y+11,c)+rect(j*26+4,153-y,3,y-6,ivory);
  }
  return svg+rect(0,145,256,43,c)+title(['INTERIOR','ALL-WEATHER','TRIM ENAMEL','MASONRY'][i],177,29)
    +title(['FLAT','SATIN','GLOSS','MATTE'][i],213,22,ink,69)+barcode(168,196)+title('NEW YORK • 1 GAL',246,14);
}

function parts(i){
  const c=['#c53b1d','#174f94','#44815e','#964534'][i];
  const name=['BOLT','COIL','GRIP','SEAL'][i];
  const kind=['FITTINGS','CABLE','FASTENERS','WEATHERSTRIP'][i];
  let svg=rect(0,0,256,256,c)+line('M0 56 L256 0 V19 L0 75 Z',yellow)
    +line('M0 66 L256 10 V151 L0 207 Z',ink);
  svg+=title(name,139,72,ivory,128,'transform="rotate(-12 128 116)" font-style="italic"');
  return svg+title('NO. '+[14,6,24,1][i],36,24,ivory,56)+rect(0,203,256,53,ivory)
    +title(kind,238,20,ink,89)+barcode(178,219)+spot(203,164,34,yellow)
    +title(['50','20','10','8'][i],174,30,ink,203);
}

function goods(i){
  const c=['#3f806a','#be4631','#2a6daa','#754771'][i],light=['#b4dfb2','#ffbf60','#82d3e7','#f4afbe'][i];
  let svg=rect(0,0,256,256,light)+spot(49,10,98,ivory)+spot(215,258,131,c);
  for(let k=0;k<7;k++)svg+=spot(15+35*k,k%2?212:228,25,c);
  const x=i%2?161:89;
  for(let k=0;k<8;k++)svg+=line('M'+x+' 42 l-18 62 18 -20 18 20 Z',yellow).replace('/>',' transform="rotate('+(k*45)+' '+x+' 42)"/>');
  return svg+spot(x,42,30,ivory)+spot(x,42,17,c)
    +rect(0,91,256,82,c)+title(['Grove','Ruby','Bright','Poppy'][i],151,64,ivory,128,'font-style="italic"')
    +title(['KITCHEN','HOME','CRYSTAL','FRESH'][i],231,26);
}

function pets(i){
  const c=['#38626d','#9f432a','#215590','#a74351'][i];
  let svg=rect(0,0,256,256,c)+spot(128,155,111,ivory);
  svg+=title('PIER PAWS',43,37)+spot(128,161,46,c);
  for(let j=0;j<4;j++)svg+=spot(65+42*j,j===0||j===3?128:94,18,c);
  return svg+rect(0,202,256,54,yellow)+title(['CRUNCH','PUPPY','SALMON','KITTEN'][i],240,32,ink);
}

const tile=256,side=tile*4;
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" font-family="Liberation Sans" font-weight="bold" text-anchor="middle">';
for(const [j,build] of [enamel,parts,goods,pets].entries()){
  for(let i=0;i<4;i++)svg+='<svg x="'+(i*tile)+'" y="'+(j*tile)+'" width="256" height="256" overflow="hidden">'+build(i)+'</svg>';
}
const dir=mkdtempSync(join(tmpdir(),'retail-')),source=join(dir,'labels.svg');
writeFileSync(source,svg+'</svg>');
try{
  const png=execFileSync('rsvg-convert',['-w',String(side*2),source],{maxBuffer:8<<20,timeout:30000});
  const data=execFileSync('magick',['png:-','-resize',side+'x'+side,'-strip','-quality','91','webp:-'],{input:png,timeout:30000});
  writeFileSync(new URL('../dist/assets/shelf-prints.webp',import.meta.url),data);
}finally{
  unlinkSync(source);
  rmdirSync(dir);
}
