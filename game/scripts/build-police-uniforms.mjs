// Bake the field-unit lettering and jacket panels into the UVs of the patrol jacket.
import {readFile,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {UNIFORMS} from '../dist/police-units.js';
const src=await readFile(new URL('../data/patrol-jacket.svg',import.meta.url),'utf8');
const tex=new URL('../dist/human/tex/',import.meta.url);
const marks='<!-- Back yoke';
// Close stdin explicitly. Some rsvg-convert builds wait for EOF on the
// input socket when invoked through Node's synchronous child process API.
function convert(tool,args,input) {
  return new Promise((resolve,reject)=>{
    const child=execFile(tool,args,{encoding:'buffer',timeout:60000,maxBuffer:16*1024*1024},
      (err,out)=>err?reject(err):resolve(out));
    child.stdin.on('error',reject);
    child.stdin.end(input);
  });
}
function raster(art,size) {
  return convert('rsvg-convert',['--width',String(size),'--height',String(size)],art);
}
function tint(hex,factor) {
  const channels=hex.slice(1).match(/../g).map(c=>Math.min(255,Math.round(parseInt(c,16)*factor)));
  return '#'+channels.map(c=>c.toString(16).padStart(2,'0')).join('');
}
const selected=process.argv.slice(2);
for(const id of selected)if(!UNIFORMS[id])throw Error('Unknown wardrobe '+id);
for(const [id,style] of Object.entries(UNIFORMS)){
  if(selected.length && !selected.includes(id))continue;
  let art=id==='patrol' ? src : src.replace('#394b64',tint(style.coat,1.21)).replace('#2d4059',style.coat)
    .replace('#243449',tint(style.coat,.76));
  const panels=[];
  if(style.reflective)panels.push('<path d="M0 202h340m42 0h337m-333 15h329M0 217h340" fill="none" stroke="#d2d4c8" stroke-width="6"/>');
  if(style.vest)panels.push('<path d="M420 99l42-38 39 6 19 25 86 0 12-24 43-6 37 37-18 161-36 24H469l-42-24Z M40 84l65-38 22 35h85l19-35 65 37-10 179-43 19H85l-40-21Z" fill="#243138" stroke="#59636a" stroke-width="3"/><path d="M441 213h231m-233 12h232m-230 13h227M55 210h220m-218 12h216" stroke="#43515a" stroke-width="6" stroke-dasharray="19 4"/>');
  if(id==='marine')panels.push('<path d="M446 60l61 7 24 179-54 14-33-43zM674 60l-59 7-24 179 54 14 33-43z" fill="#e38035" stroke="#824024" stroke-width="3"/><path d="M443 201h238m-232 25h222" stroke="#373c3e" stroke-width="9"/>');
  if(id==='dive')panels.push('<path d="M431 64l40-11 57 196m157-185-40-11-57 195" fill="none" stroke="#101b24" stroke-width="18"/>');
  art=art.replace(marks,panels.join('')+marks).replace(/<text id="unit-lettering"[^>]*>POLICE<\/text>/,tag=>
    tag.replace('>POLICE<','>'+style.label+'<').replace('font-size="31"','font-size="'+Math.min(31,Math.round(200/style.label.length))+'"'));
  if(style.civilian){
    const stripe=id==='medical'?'#ef9942':'#a3cacf';
    const letters=id==='medical'?'EMS':'OCME';
    const crest='<rect x="-19" y="-20" width="38" height="38" rx="6" fill="#152837" stroke="'+stripe+'" stroke-width="2"/>'+
      '<path d="M-15 -8h10l3-6 4 12 3-6h10" fill="none" stroke="#f7f7e6" stroke-width="2"/>'+
      '<text x="0" y="11" text-anchor="middle" font-family="Liberation Sans" font-weight="bold" font-size="10" fill="#f7f6f2">'+letters+'</text>';
    art=art.replace(/<use xlink:href="#(shield|patch)" transform="([^"]+)"\s*\/>/g,(_,mark,t)=>'<g transform="'+t+'">'+crest+'</g>');
    art=art.replace(marks,'<path d="M0 196h340m46 0h332M0 223h340m46 0h332" fill="none" stroke="'+stripe+'" stroke-width="5"/>'+marks);
  }
  if(id==='detective'){
    const start=art.indexOf(marks),end=art.indexOf('<!-- Swatches');
    const suit='<path d="M507 19h106l-52 152Z" fill="#dbd8cb"/><path d="M537 25l23 20 22-19-17 30 10 77-14 22-13-22 8-76Z" fill="#524454"/><path d="M496 20l-18 49 22 7-11 18 72 86-47-159Zm128 0 20 48-23 8 13 19-71 85 45-159Z" fill="#475052" stroke="#262e31" stroke-width="2"/><path d="M561 177v220m-54-204 37-3m63 1 34-3" stroke="#232b2b" stroke-width="3"/><circle cx="560" cy="200" r="4" fill="#25282b"/><use xlink:href="#shield" transform="translate(610 143) scale(.70)"/>';
    art=art.slice(0,start)+suit+art.slice(end);
  }
  const webp=await convert('magick',['png:-','-quality','94','-define','webp:method=6','webp:-'],await raster(art,1536));
  await writeFile(new URL('patrol-'+(id==='patrol'?'jacket':id)+'.webp',tex),webp);
}

if(selected.length)process.exit(0);
// The same cloth responds to light on every wardrobe. Encode its UV-space
// slopes once, flipping image Y to match the mesh's upward V axis.
const size=1024, relief=await readFile(new URL('../data/patrol-cloth-relief.svg',import.meta.url));
const height=await convert('magick',['png:-','-depth','8','gray:-'],await raster(relief,size));
const rgb=Buffer.alloc(size*size*3);
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(height[y*size+Math.max(0,x-1)]-height[y*size+Math.min(size-1,x+1)])*.025;
  const dy=(height[Math.min(size-1,y+1)*size+x]-height[Math.max(0,y-1)*size+x])*.025;
  const length=Math.hypot(dx,dy,1), i=(y*size+x)*3;
  rgb[i]=Math.round(127.5*(1+dx/length));
  rgb[i+1]=Math.round(127.5*(1+dy/length));
  rgb[i+2]=Math.round(127.5*(1+1/length));
}
await writeFile(new URL('patrol-cloth-normal.webp',tex),await convert('magick',[
  '-size',size+'x'+size,'-depth','8','rgb:-','-define','webp:lossless=true','webp:-'],rgb));
