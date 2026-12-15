import * as THREE from './vendor/three.module.min.js';
import {CAR_CENTRES,TRAIN_X} from './subway-seating.js';
import {routeBullet} from './subway-signs.js';

// Printed car cards share one texture. Destinations all come from this
// city. The separate line display changes with the scheduled pattern.
const cards=[
  ['East Coffee','Open early.','#163b37','#f9edce','#f18049'],
  ['LIMONE','New York • Cucina','#2859a2','#fff6df','#ffd842'],
  ['Hudson Park','Public Library','#fbdfac','#182734','#d34d35'],
  ['Ars Nova','Live on Barrow Street','#1a1635','#f8ecb7','#ba79dd'],
  ['Sláinte','The Bowery','#6e2733','#f6dbc2','#db9c46'],
  ['Chapter Books','A book for the ride','#bddbec','#173356','#db664d'],
  ['Washington Sq.','Meet at the arch','#ed562e','#ffecca','#131d33'],
  ['Central Park','Take the long way','#f2ecd4','#1a443a','#52967d']
];

function type(c,words,x,y,width,size,ink,font='Arial, sans-serif',align='left'){
  c.fillStyle=ink;c.font='bold '+size+'px '+font;
  c.textAlign=align;c.textBaseline='middle';c.fillText(words,x,y,width);
}

// A one-colour illustration in the upper half of a poster or on the
// leading end of a banner. Keep the strokes wide enough to survive mips.
function emblem(c,i,paper,ink,accent){
  const rect=(x,y,w,h,colour)=>{c.fillStyle=colour;c.fillRect(x,y,w,h);};
  const dot=(x,y,r,colour)=>{
    c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  };
  const arch=(x,y,r,h,colour)=>{
    dot(x,y,r,colour);rect(x-r,y,r*2,h,colour);
  };
  dot(0,0,81,accent);
  switch(i){
    case 0:
      for(let y=-65;y<0;y+=14)rect(-81,y,162,4,paper);
      dot(51,16,24,ink);dot(51,16,15,accent);
      dot(0,4,54,ink);rect(-54,-7,108,17,ink);
      rect(-65,53,130,7,ink);
      break;
    case 1:
      c.rotate(.61);
      c.fillStyle=paper;c.beginPath();c.ellipse(0,0,46,68,0,0,2*Math.PI);c.fill();
      c.fillStyle=accent;c.beginPath();c.ellipse(0,0,42,63,0,0,2*Math.PI);c.fill();
      c.fillStyle=ink;c.beginPath();c.ellipse(24,-52,28,13,-.56,0,2*Math.PI);c.fill();
      break;
    case 2:case 5:
      c.rotate(i===2?-.16:.26);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);c.rotate(-.22);
        rect(1,-36,66,88,ink);rect(4,-42,58,87,paper);
        for(let y=-27;y<42;y+=10)rect(12,y,y===33?21:43,3,ink);
        c.restore();
      }
      break;
    case 3:
      for(let j=-3;j<=3;j++){
        rect(j*19-9,-46,17,93,ink);
        if(![-1,2].includes(j))rect(j*19-14,-46,9,51,paper);
      }
      break;
    case 4:
      for(let j=0;j<4;j++){
        c.rotate(Math.PI*.5);dot(17,39,21,ink);dot(-17,39,21,ink);dot(0,23,24,ink);
      }
      dot(0,0,8,accent);
      break;
    case 6:
      rect(-53,-55,106,121,ink);rect(-63,-61,126,11,ink);rect(-58,-43,116,6,paper);
      arch(0,10,31,61,accent);rect(-65,61,130,7,ink);
      break;
    case 7:
      dot(-38,-3,32,paper);dot(34,-18,31,paper);dot(-4,-39,34,paper);
      rect(-5,-45,10,102,ink);rect(-48,55,96,6,ink);
      break;
  }
}

function poster(c,i,x,y,wide){
  const [name,tag,paper,ink,accent]=cards[i];
  const w=wide?768:384,h=wide?192:576;
  c.save();c.translate(x,y);
  c.fillStyle='#272a2e';c.fillRect(0,0,w,h);
  c.fillStyle='#bbbcb4';c.fillRect(3,3,w-6,h-6);
  c.fillStyle=paper;c.fillRect(8,8,w-16,h-16);
  const serif=i%3!==0?'Georgia, serif':'Arial, sans-serif';
  c.save();
  c.translate(wide?111:192,wide?96:212);
  c.scale(wide?.92:1.73,wide?.92:1.73);
  emblem(c,i,paper,ink,accent);c.restore();
  if(wide){
    type(c,name,225,77,503,79,ink,serif);
    type(c,tag.toUpperCase(),229,143,493,31,ink);
  }else{
    type(c,'N E W   Y O R K',192,38,310,19,ink,undefined,'center');
    type(c,name,192,413,329,61,ink,serif,'center');
    type(c,tag,192,478,304,29,ink,undefined,'center');
    c.fillStyle=accent;c.fillRect(153,524,78,6);
  }
  c.restore();
  return [x+1,y+1,w-2,h-2];
}

function print(width,height,name){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const map=new THREE.CanvasTexture(canvas);
  map.name=name;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  const positions=[],uv=[],index=[];
  // Coordinates run right and up as seen from a passenger's side.
  function card([u,v,w,h],side,x,y,z,length,rise,dip=0){
    const base=positions.length/3;
    const top=Math.cos(dip)*rise,back=Math.sin(dip)*rise;
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      positions.push(TRAIN_X+side*(x-back*(b-.5)),y+top*(b-.5),z+side*length*(a-.5));
      uv.push((u+a*w)/width,1-(v+(1-b)*h)/height);
    }
    index.push(base,base+1,base+2,base,base+2,base+3);
  }
  function mount(parent){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(index);
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map}));
    mesh.name=name;parent.add(mesh);
    return ()=>{geometry.dispose();map.dispose();mesh.material.dispose();};
  }
  return {ctx:canvas.getContext('2d'),card,mount,map};
}

function posters(train){
  const press=print(1536,2048,'Car cards and numbers');
  const {ctx,card}=press;
  const wide=cards.map((_,i)=>poster(ctx,i,(i%2)*768,Math.floor(i/2)*192,true));
  const tall=cards.map((_,i)=>poster(ctx,i,(i%4)*384,768+Math.floor(i/4)*576,false));
  ctx.fillStyle='#131615';ctx.fillRect(0,1920,1536,128);
  type(ctx,'Stand clear of the closing doors',222,1985,392,39,'#fff',undefined,'center');
  const number=CAR_CENTRES.map((_,i)=>{
    type(ctx,String(8391+i),900+256*i,1985,189,86,'#eee',undefined,'center');
    return [783+i*256,1922,231,124];
  });
  for(const [car,centre] of CAR_CENTRES.entries())for(const side of [-1,1]){
    const offset=car*3+(side===1?0:5);
    let n=offset;
    for(let i=-4;i<=4;i++){
      if(i===0)continue;
      card(wide[(n++*3)%8],side,1.087,2.298,centre+i*2.159,2.135,.552,.885);
    }
    for(const [slot,dz] of [-8.3,-3,3,8.3].entries()){
      const art=tall[(slot*3+offset)%8];
      if(slot===1||slot===2){
        card(art,side,1.387,1.526,centre+dz,.51,.788);
      }else{
        card(art,side,1.387,1.526,centre+dz+Math.sign(dz)*1.016,.51,.788);
      }
    }
    // Exterior numbers are read from the opposite side of each panel.
    card(number[car],-side,-1.514,2.32,centre+8.567,.523,.28);
    card(number[car],side,1.386,1.995,centre-9.31,.38,.139);
    for(const dz of [-6,0,6]){
      card([4,1923,438,120],side,1.344,2.078,centre+dz,1.236,.094);
    }
  }
  return press.mount(train);
}

// Switch NEXT to HERE when the train berths. The far platform can
// already be in view while the train is still between stops.
export function paintLineDisplay(ctx,service,index,platforms,moving){
  const black='#15181a',white='#f8f9f2',dim='#bdc4c6';
  ctx.fillStyle=black;ctx.fillRect(0,0,1280,320);
  if(!service)return;
  const {route,pattern}=service;
  routeBullet(ctx,route,74,74,97);
  type(ctx,pattern.headsign,145,69,1080,63,white);
  const next=index+(moving?1:0);
  const stops=pattern.stops.slice(next,next+4);
  const line='#'+route.color;
  const step=306;
  ctx.fillStyle=line;ctx.fillRect(0,159,stops.length<4?48+step*(stops.length-1):1280,12);
  stops.forEach((id,i)=>{
    const x=42+i*step;
    ctx.beginPath();ctx.arc(x,165,16,0,2*Math.PI);
    ctx.fillStyle=i?white:line;ctx.fill();
    if(!i){
      type(ctx,moving?'NEXT':'HERE',x+30,141,183,26,line);
    }
    const words=(platforms?.[id]?.name||id).split(/[-/ ]/);
    const lines=[words.shift(),''];
    for(const word of words){
      const row=lines[1] || (lines[0]+' '+word).length>13 ? 1 : 0;
      lines[row]+=(lines[row]?' ':'')+word;
    }
    lines.forEach((label,k)=>type(ctx,label,x-5,227+k*47,278,42,i?dim:white));
  });
}

export function carPrints(train,platforms){
  const remove=posters(train),screen=print(1280,320,'Scheduled subway stops');
  for(const z of CAR_CENTRES)for(const side of [-1,1]){
    screen.card([0,0,1280,320],side,1.087,2.298,z,2.135,.552,.885);
  }
  const clear=screen.mount(train);
  let last,index=-1,moving=false;
  return {
    update(j){
      const running=j.phase==='running';
      if(j.service===last && j.index===index && running===moving)return;
      last=j.service;index=j.index;moving=running;
      paintLineDisplay(screen.ctx,last,index,platforms,moving);
      screen.map.needsUpdate=true;
    },
    dispose(){remove();clear();}
  };
}
