// Reprint the library's cloth covers, foil spines and catalog stickers.
// Needs librsvg, ImageMagick with WebP, Liberation Sans and Liberation Serif.
import {run} from './print-run.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {plateForBook} from '../dist/library-covers.js';
import {bindings,spines} from '../dist/library-shelves.js';
import {jackets} from '../dist/book-catalog.js';

const editions=JSON.parse(readFileSync(new URL('../dist/assets/library/catalog.json',import.meta.url))).editions;
const books=bindings.map(({id,title})=>{
  const book=editions.find(e=>e.id===id);
  if(book?.title!==title)throw Error('Edition changed for '+id);
  return book;
});
const guides=['Greenwich Village','Queens','The Bowery','Lower East Side','Brooklyn','Harlem','Midtown','The Bronx']
  .map(title=>({title,author:'City Guides'}));
const stock=[...books,...jackets,...guides];
if(stock.length!==spines.length)throw Error('Unexpected number of spines');
const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024">',
  '<defs><linearGradient id="back">'+
  '<stop stop-opacity=".44"/><stop offset=".09" stop-opacity=".13"/><stop offset=".3" stop-color="white" stop-opacity=".09"/>'+
  '<stop offset=".7" stop-opacity=".04"/><stop offset=".96" stop-opacity=".3"/><stop offset="1" stop-opacity=".52"/>'+
  '</linearGradient></defs>'];
const emit=s=>svg.push(s);
const rect=(x,y,w,h,c,extra='')=>emit(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${extra}/>`);
const paper='#f8eed8',black='#171713',gold='#f3d398';
function type(value,x,y,size,fill,serif=true,attrs=''){
  const text=value.replaceAll('&','&amp;').replaceAll('<','&lt;');
  emit(`<text font-family="Liberation ${serif?'Serif':'Sans'}" font-weight="bold" font-size="${size}" fill="${fill}" x="${x}" y="${y}" text-anchor="middle" ${attrs}>${text}</text>`);
}

const breaks={
  washington:['Washington','Square'],gatsby:['The Great','Gatsby'],innocence:['The Age of','Innocence'],
  time:['The Time','Machine'],alice:['Alice’s Adventures','in Wonderland'],
  jekyll:['The Strange Case of','Dr. Jekyll and','Mr. Hyde'],
  holmes:['The Adventures of','Sherlock Holmes'],douglass:['Narrative of the Life','of Frederick Douglass']
};
function cover({id,title,author},i){
  const {cloth,foil,tint,svg}=plateForBook(id);
  emit(`<g transform="translate(${i*256} 0)">`);
  rect(0,0,256,400,cloth);
  for(let j=0;j<400;j+=3)rect(2,j,250,1,tint,'opacity=".14"');
  for(let k=0;k<254;k+=4)rect(k,0,1,400,black,'opacity=".09"');
  rect(7,0,17,400,'url(#back)');
  for(const offset of [0,5]){
    rect(31+offset,20+offset,208-2*offset,360-offset*2,'none',`stroke="${foil}" stroke-width="${offset?1:2}"`);
    if(!offset)for(const x of [42,228])for(const y of [32,368])
      emit(`<path d="M${x} ${y-4} l3 4 -3 4 -3 -4Z" fill="${foil}"/>`);
  }
  const lines=breaks[id];
  if(lines.join(' ')!==title)throw Error(title);
  const size=Math.min(32,354/Math.max(...lines.map(line=>line.length)));
  lines.forEach((line,k)=>type(line,135,82+size*(.35+(k-(lines.length-1)*.5)*1.08),size,foil));
  emit(`<g transform="translate(46 149) scale(1.48)" fill="none" stroke="${foil}" stroke-width="1.36" stroke-linejoin="round">${svg}</g>`);
  for(const y of [135,309])rect(86,y,98,1.5,foil);
  type(author,135,342,Math.min(18,340/author.length),foil);
  emit('</g>');
}
books.forEach(cover);
const covers=['#8f3e28','#1b454b','#203452','#5b2228','#724b29','#304431','#30243e','#8a7140',
  '#dcbb88','#dfd8c1','#ce9954','#e5d19d','#a45634','#297276','#29526a','#a83826'];
const short=['Washington Sq.','The Great Gatsby','Age of Innocence','The Time Machine',
  'Alice in Wonderland','Jekyll & Hyde','Sherlock Holmes','Life of Douglass'];
function spine({title,author,id},i){
  const edition=i<8?plateForBook(id):null,series=i>=56;
  const index=(7*i+Math.floor(i/11)*3)%covers.length;
  const bg=edition?.cloth??(series?'#254447':covers[index]);
  const text=edition?.foil??(index>=8&&index<=11&&!series?black:i%3?gold:paper);
  const panel=i%5===0&&!series&&!edition;
  emit(`<g transform="translate(${i%32*64} ${400+Math.floor(i/32)*312})">`);
  rect(0,0,64,312,bg);
  if(panel)rect(6,7,52,208,text);
  const ink=panel?bg:text;
  for(const y of [14,18,221,291])rect(7,y,50,y===14?2.5:1.5,ink);
  if(series)type((i-55).toString(),32,46,21,text);
  else{
    emit(`<circle cx="32" cy="35" r="10" stroke="${ink}" fill="none"/>`);
    type(author.at(0).toUpperCase(),32,40,14,ink);
  }
  emit('<g transform="translate(32 132) rotate(90)">');
  const caption=short[i]||title;
  type(caption,0,series?2:0,Math.min(19,278/caption.length),ink,series||i%3!==0);
  type((series?'City Guides':author.split(' ').at(-1)).toUpperCase(),0,16,11,ink,false,'letter-spacing="1"');
  emit('</g>');
  const y=227+i%6;
  rect(4,y,56,51,paper);
  type(i>=56?'917':i===7?'BIO':i%4===0?'813':'FIC',32,y+16,15,black,false);
  type((series?title:author.split(' ').at(-1)).slice(0,3).toUpperCase(),32,y+30,13,black,false);
  for(let x=13;x<51;x+=3)rect(x,y+34,1+((x*i+17)%3===1?1:0),11,black);
  rect(1,0,62,312,'url(#back)');
  emit('</g>');
}
stock.forEach(spine);
emit('</svg>');
const png=await run('rsvg-convert',[],svg.join('\n'));
const data=await run('magick',['png:-','-strip','-define','webp:method=6','-quality','94','webp:-'],png);
const target=new URL('../dist/assets/library-prints.webp',import.meta.url);
if(process.argv.includes('--check')){
  if(!readFileSync(target).equals(data))throw Error('Library prints differ. Check fonts and rebuild.');
}else writeFileSync(target,data);
console.log(books.length+' bindings and '+stock.length+' spines, '+data.length+' bytes');
