// A house blend carries the name on the awning. The original botanical
// engraving (tile zero) belongs to East Coffee on Mercer Street.
export function houseBlend(room){
  if(room.finish?.cafe!=='roast' || !room.board || !room.name || room.name.toUpperCase()==='EAST COFFEE')return null;
  return {edition:roastEdition(room.name),labels:[]};
}

// Keep the cast-iron Mercer Street photo local. Choose the other prints
// from the city's standard contact sheet. Zero is the house label here.
export function roastGallery(room){
  if(room.place?.id==='mercer-coffee')return [12,0,15,13];
  const seed=room.finish.seed>>>0;
  const city=[15,9,11,8][(seed>>>6)%4];
  return seed&1?[city,0,13,14]:[0,city,13,14];
}

const inks=[
  // Paper, lettering, sky, light, distant blocks, foreground and rim.
  ['#f8db94','#fff1c1','#572742','#ff722d','#9e3744','#201d2b','#daa851'],
  ['#fbdfa0','#faeabe','#163d48','#e99143','#245862','#102435','#879d7f'],
  ['#f6deb0','#fff1c1','#943422','#e79546','#bf6332','#392229','#e9a762'],
  ['#f3dfa1','#f9eec6','#263763','#c77866','#544568','#181c39','#a59270'],
  ['#f9e2b4','#f4e8c2','#285445','#a2aa70','#417760','#132f2e','#cda763'],
];
function pressSeed(name){
  let seed=1027;
  for(const c of name)seed=(Math.imul(seed,31)+c.codePointAt(0))>>>0;
  return seed;
}
function randomSource(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Split at a space near the middle so a long address still reads as a name.
export function roastEdition(name){
  const title=name.trim().toUpperCase().replace(/\s+/g,' ');
  const seed=pressSeed(title);
  const dusk=/\b(DUSK|TWILIGHT|EVENING|SUNSET)\b/.test(title);
  const rail=/\b(RAIL|TRAIN|PLATFORM|BRIDGE|TRACK)\b/.test(title);
  const split=title.split(' ');
  let end=1;
  for(let i=2;i<split.length;i++){
    if(Math.abs(split.slice(0,i).join(' ').length-title.length*.47)<
       Math.abs(split.slice(0,end).join(' ').length-title.length*.47))end=i;
  }
  const line=split.slice(0,end).join(' '),small=split.slice(end).join(' ')||'COFFEE';
  const plate=dusk?0:rail?1:/CUP|MUG|CAFF[EÈ]/.test(title)?2:seed%3;
  const colors=inks[dusk?0:rail?1:title==='EAST COFFEE'?4:1+(seed>>>3)%4];
  return {line,small,seed,plate,colors};
}

let grain;
function grainPaper(ctx){
  if(!grain){
    const tile=document.createElement('canvas');
    tile.width=tile.height=128;
    const c=tile.getContext('2d'),im=c.createImageData(128,128),roll=randomSource(244);
    for(let i=0;i<im.data.length;i+=4){
      const speck=roll(),v=speck>.5?255:0;
      im.data[i]=im.data[i+1]=im.data[i+2]=v;
      im.data[i+3]=speck>.997||speck<.003?92:roll()*23;
    }
    c.putImageData(im,0,0);
    grain=tile;
  }
  ctx.fillStyle=ctx.createPattern(grain,'repeat');
  ctx.fillRect(0,0,512,512);
}

// A small screen print for both the front of the bag and the framed
// advertisement. Every copy at a shop samples this one square of paper.
export function drawRoastPrint(c,edition,x,y,size){
  const {line,small,plate,colors,seed}=edition;
  const [paper,cream,sky,light,blocks,ink,gold]=colors;
  const roll=randomSource(seed);
  c.save();c.translate(x,y);c.scale(size/512,size/512);
  c.beginPath();c.rect(0,0,512,512);c.clip();
  const box=(x,y,w,h,col=ink)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
  const oval=(x,y,a,b,col)=>{
    c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fillStyle=col;c.fill();
  };
  const path=(d,col=ink,w=0)=>{
    const p=new Path2D(d);
    if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p);}
    else{c.fillStyle=col;c.fill(p);}
  };
  const horizon=c.createLinearGradient(0,40,0,410);
  horizon.addColorStop(0,ink);horizon.addColorStop(.36,sky);
  horizon.addColorStop(.91,light);horizon.addColorStop(1,paper);
  box(0,0,512,512,horizon);
  const sun=plate===0?298:plate===1?147:255;
  oval(sun,330,123,123,paper);
  for(let i=0;i<10;i++){
    const x=roll()*485-57,v=220+roll()*119;
    box(x,v,31+roll()*120,1+roll()*3,light);
    box(x+27,v-5,23+roll()*29,2,paper);
  }
  function skyline(base,color,pitch){
    for(let x=-15;x<512;){
      const w=22+Math.floor(roll()*13),roof=base-Math.floor(roll()*77);
      box(x,roof,w+1,512-roof,color);
      if(roll()>.61){
        box(x+6,roof-16,w-12,16,color);
        box(x+w*.5,roof-37,1.7,31,color);
      }
      for(let y=roof+6;y<460;y+=pitch)for(let u=x+4;u<x+w-1;u+=pitch*.78)
        if(roll()>.74)box(u,y,2.4,4,paper);
      x+=w;
    }
  }
  skyline(400,blocks,11);
  skyline(453,ink,14);
  if(plate===0){
    // Board tank and catwalk against the last light. Offset the bands
    // in the highlights to follow the curvature of the cedar staves.
    box(0,410,241,102);box(22,388,71,24);box(51,348,12,55);box(48,344,19,8);
    path('M131 356L134 251L193 222L258 249L259 354Z');
    path('M121 253L191 212L271 252Z');
    path('M199 220L268 251L246 249Z',light);
    path('M208 261L257 255L256 344L208 351Z',blocks);
    for(let u=213;u<258;u+=6)box(u,258,2,93,ink);
    for(let j=0;j<4;j++){
      const a=258+j*27;
      path('M126 '+a+'q66 13 135 -3',ink,6);
    }
    box(260,253,3,97,paper);box(113,354,163,11);
    path('M128 412L145 365M145 365L228 417M250 414L230 357M230 361L148 419',ink,9);
    path('M0 280Q94 391 141 309M256 320Q401 386 512 251',ink,3);
    for(let i=0;i<8;i++)box(21+i*25,428,9,23,i%3?blocks:paper);
  }else if(plate===1){
    // Steel viaduct and a passing train.
    path('M0 268L512 358L512 389L0 352Z');
    for(let i=0;i<7;i++){
      const u=i*79,v=272+u*.175;
      box(u,v,66,31);box(u+7,v+5,21,13,paper);box(u+34,v+10,21,13,gold);
    }
    path('M0 323L512 375M0 337L512 384',light,3);
    for(const u of [61,258,407]){
      const v=343+u*.072;
      path('M'+u+' '+v+'v140m0 -82l-62 -64m62 64l62 -51',ink,18);
      box(u+4,v,4,151,blocks);
    }
  }else{
    // An enamel cup against the city.
    oval(258,447,186,23,blocks);oval(250,440,168,15,cream);
    path('M350 338C462 282 463 399 328 395',paper,17);
    path('M133 314Q155 446 239 442L284 442Q349 435 375 314Z',cream);
    path('M143 357Q247 396 365 356L354 382Q252 410 154 383Z',blocks);
    oval(254,315,121,26,paper);oval(254,318,110,19,ink);
    path('M255 302C194 269 294 259 231 194C346 248 230 261 255 302Z',cream);
  }
  c.textAlign='center';c.textBaseline='alphabetic';
  c.font='900 112px "Bitter", Georgia, serif';
  c.fillStyle=blocks;c.fillText(line,260,125,430);
  c.fillStyle=cream;c.fillText(line,256,120,430);
  c.font='700 38px "Barlow Condensed", Arial, sans-serif';
  const sub=Array.from(small).join('\u2009');
  const wide=Math.min(c.measureText(sub).width,334)*.5;
  box(38,161,203-wide,3,gold);box(271+wide,161,203-wide,3,gold);
  c.fillText(sub,256,174,334);
  box(0,465,512,47);c.fillStyle=paper;
  c.font='700 22px "Barlow Condensed",Arial,sans-serif';
  c.fillText('H O U S E    B L E N D     •     N E W   Y O R K',256,492,434);
  c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(11,11,490,490);
  grainPaper(c);c.restore();
}
