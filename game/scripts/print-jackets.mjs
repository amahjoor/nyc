// Rebuild the print sheet with Node, ImageMagick, librsvg and Liberation
// Sans / Serif. No font files, canvas painting or text draws at runtime.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
import {jackets,shelfTags} from '../dist/book-catalog.js';

const relative=path=>new URL('../'+path,import.meta.url);
async function run(command,args,input){
  const child=spawn(command,args,{stdio:['pipe','pipe','inherit']});
  const buffers=[];
  child.stdout.on('data',buf=>buffers.push(buf));
  const done=new Promise((resolve,reject)=>{
    child.on('error',reject);
    child.on('close',code=>code?reject(Error(command+' exited '+code)):resolve());
  });
  child.stdin.on('error',e=>{if(e.code!=='EPIPE')throw e;});
  child.stdin.end(input);
  await done;
  return Buffer.concat(buffers);
}

const source=fileURLToPath(relative('data/prop-references/folio-illustrations.webp'));
const png=await run('magick',[source,'-resize','1248x1248!','-strip','png:-']);
const svg=['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="2048" height="2048">',
  '<defs><image width="1248" height="1248" id="art" xlink:href="data:image/png;base64,'+png.toString('base64')+'"/></defs>'];
const emit=s=>svg.push(s);
const rect=(x,y,w,h,c)=>emit(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`);
const serif='Liberation Serif',sans='Liberation Sans';
function type(text,x,y,px,c,font=serif,attrs=''){
  emit(`<text x="${x}" y="${y}" text-anchor="middle" font-family="${font}" font-weight="bold" font-size="${px}" fill="${c}" ${attrs}>${text}</text>`);
}
function picture(x,y,w,h,id){
  const u=(id%4)*312+6,v=Math.floor((id%16)/4)*312+6;
  emit(`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${u} ${v} 300 300" overflow="hidden" preserveAspectRatio="xMidYMid slice"><use xlink:href="#art"/></svg>`);
}
const paper='#f9efd2',black='#201b1a',ochre='#f0bd62';
const tones=['#98302c','#481731','#162f47','#22565a','#101014','#76262b','#073630','#ae2e1a',
  '#142128','#174b61','#264233','#534065','#215d7c','#813123','#1a3368','#b93432'];
const cloth=['#f4d596','#f6a496','#65a2b2','#e57fa2','#f0dbbf','#c85736','#b6bb9c','#e7ae40',
  '#201b1a','#faf2e3','#f0d7bc','#80918a','#d28540','#bfc78e','#716b91','#f7afa1'];
const pins=['#184237','#d4ae53','#ae4437','#f1ebd2','#32466a','#6d1821'];
rect(0,0,2048,2048,black);
for(const {id,author,lines,title} of jackets){
  const row=Math.floor(id/8),col=id%8;
  const dark=tones[id%16],second=cloth[id%16],end=id>=32;
  const bg=end?pins[(id*5)%pins.length]:id>=16?dark:id<4?paper:dark;
  const light=end?[1,3].includes((id*5)%6):id<4;
  const ink=light?black:paper;
  const width=Math.max(...lines.map(t=>t.length));
  const start=(y,step,px,c,face=serif,upper=false)=>{
    for(const [j,t] of lines.entries()){
      type(upper?t.toUpperCase():t,105,y+step*(j-(lines.length-1)/2),Math.min(px,(upper?221:284)/width),c,face);
    }
  };
  emit(`<g transform="translate(${col*256} ${row*320})">`);
  rect(0,0,205,320,bg);
  if(end){
    rect(8,8,189,304,ink);
    rect(10,10,185,300,bg);
    type('EMPIRE     •     LIBRARY',104,42,11,ink,sans);
    rect(43,59,123,1.6,ink);
    start(137,45,45,ink,id%3?sans:serif,id%3===2);
    rect(72,194,63,2.1,ink);
    type(author.toUpperCase(),105,228,16,ink,sans);
    type('◆',105,291,15,ink,sans);
  }else if(id>=16){
    const frame=id%2===0;
    rect(0,0,205,frame?106:54,id%3===0?paper:second);
    picture(4,frame?99:48,198,frame?148:180,id);
    if(frame){
      start(62,37,38,black,sans,true);
      type(author,104,290,24,ink,serif,'font-style="italic"');
    }else{
      type(author.toUpperCase(),104,33,15,black,sans,'letter-spacing="1.8"');
      start(281,33,34,ink,serif);
    }
  }else if(id<4){
    start(55,39,43,dark);
    rect(14,100,178,163,dark);
    picture(17,103,172,157,id);
    type(author.toUpperCase(),104,297,16,dark,sans,'letter-spacing="1"');
  }else if(id<8){
    picture(0,0,205,199,id);
    rect(0,197,205,4,ochre);
    start(251,35,37,ink,sans,true);
    type(author.toUpperCase(),104,302,14,ochre,sans,'letter-spacing="2.2"');
  }else if(id<12){
    type(title.toUpperCase(),103,31,Math.min(22,245/title.length),ink,sans);
    picture(0,48,205,222,id);
    type(author,104,299,19,ink,serif,'font-style="italic"');
  }else{
    rect(8,8,189,304,paper);
    picture(13,81,179,196,id);
    start(56,32,34,dark,sans);
    type(author,104,299,16,dark,sans);
  }
  // Make each spine a separate printable strip, with room for the
  // embossed spine hinge, gold bands, a colophon and the author's name.
  const reverse=(id*19%7)<3;
  // Keep gold on dark cloth, give pale jackets a contrasting spine.
  const cover=reverse?(bg===paper?dark:paper):bg;
  const letter=reverse?(bg===paper?paper:dark):ink;
  rect(206,0,50,320,cover);
  rect(207,0,5,320,'#00000038');
  rect(249,0,5,320,'#00000045');
  rect(213,0,1,320,'#ffffff39');
  for(const y of [19,22,277,280])rect(207,y,48,1.5,letter);
  type('◆',230,298,13,letter,sans);
  emit('<g transform="translate(230 0) rotate(90)">');
  type(title,116,6,Math.min(23,276/title.length),letter,id%3?serif:sans);
  type(author.split(' ').at(-1).toUpperCase(),237,4,Math.min(13,88/author.split(' ').at(-1).length),letter,sans);
  emit('</g></g>');
}
for(const [i,tag] of shelfTags.entries()){
  const x=(i%8)*256,y=1920+Math.floor(i/8)*64;
  rect(x,y,256,64,'#ece3c6');
  rect(x+6,y+5,244,54,'#352d26');
  rect(x+8,y+7,240,50,'#ffefcb');
  type(tag,x+128,y+42,Math.min(32,380/tag.length),'#2b2420');
}
emit('</svg>');
const sheet=await run('rsvg-convert',[],svg.join('\n'));
const bytes=await run('magick',['png:-','-strip','-define','webp:method=6','-quality','92','webp:-'],sheet);
const path=relative('dist/assets/folio-prints.webp');
if(process.argv.includes('--check')){
  if(!bytes.equals(await readFile(path)))throw Error('Book jacket sheet differs. Check fonts and rebuild.');
}else await writeFile(path,bytes);
console.log(jackets.length+' covers and spines, '+shelfTags.length+' shelf labels, '+bytes.length+' bytes');
