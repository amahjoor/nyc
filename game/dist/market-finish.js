import {CEILING} from './room.js';
import {tileField,terrazzo,border} from './shop-surfaces.js';

function type(g,x,y,string,em,w,color,classic=false){
  g.save();g.translate(x,y);g.scale(.01,.01);
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;
  g.font=(classic?'bold ':'900 ')+Math.round(em*100)+'px '+(classic?'Georgia':'Arial')+', sans-serif';
  g.fillText(string,0,0,Math.max(1,w*100));g.restore();
}

export function marketPictures(room){
  const f=room.finish,side=-1;
  const prints=[],start=room.returns.find(p=>p.side===side)?.length||0;
  const tiles=f.corner==='deli'?[12,13,14,15]:f.farm?[6,1,4,2]:[0,2,3,6];
  const span=room.depth-start-.403;
  const count=Math.min(4,Math.max(0,Math.floor(span/.713)-3));
  for(let i=0;i<count;i++)prints.push({
    a:-room.width/2,side,b:room.depth-.724-i*.688,h:.54,up:2.291,tile:tiles[(i+f.aisle)%4],offset:.027
  });
  return prints;
}

export function marketFloor(g,room,random){
  const {width:w,depth:d,finish:f}=room;
  if(f.natural){
    terrazzo(g,w,d,room.floor,['#826344','#d7b875','#7c8263','#efe4cf'],random);
    border(g,w,d,.654,.103,f.feature);
  }else{
    const check=f.grocer==='luncheon'||f.grocer==='value';
    tileField(g,w,d,{base:room.floor,grout:'#726b5f',pitch:check?.347:.313,second:check?'#504c49':'#c3bfaa',
      inset:check?null:{color:f.feature,r:.049},diagonal:check,random});
    border(g,w,d,.422,.051,f.second);
    border(g,w,d,.491,.014,f.feature);
  }
  g.fillStyle='#2f3030';g.fillRect(w/2-.904,.075,1.808,1.059);
  g.fillStyle=f.feature;g.fillRect(w/2-.871,.11,1.742,.994);
  g.fillStyle='rgba(6,7,5,.23)';
  for(let j=0;j<24;j++)g.fillRect(w/2-.849,.146+.039*j,1.698,.016);
  g.save();g.translate(w*.5,.566);g.scale(1,-1);
  type(g,0,.012,f.farm?'FRESH MARKET':'WELCOME',.194,1.335,f.ink,f.natural);
  g.restore();
}

function specials(g,x,span,f){
  const w=Math.min(1.563,span-.13);
  if(!f.specials?.length||w<1.105)return;
  const left=Math.max(.012,Math.min(span-w,x-w/2));
  g.fillStyle=f.wood;g.fillRect(left,.879,w,1.176);
  g.fillStyle='#282f28';g.fillRect(left+.037,.92,w-.074,1.093);
  type(g,left+.5*w,1.11,'FROM THE GRILL',.137,w-.216,'#ffe196',true);
  g.fillStyle='#b68642';g.fillRect(left+.078,1.228,w-.156,.019);
  f.specials.slice(0,4).forEach(({name,price},i)=>{
    const y=1.376+i*.168;
    type(g,left+.36*w,y,name,.102,w*.571,'#faefd6');
    type(g,left+.819*w,y,'$'+price.toFixed(2),.116,w*.224,'#faefd6');
  });
}

export function marketWall(g,room,span,side){
  const f=room.finish,classic=f.natural;
  const direction=side*(room.tx*room.nz-room.tz*room.nx);
  const white='#fff7db';
  g.fillStyle=room.wall;g.fillRect(0,0,span,CEILING);
  if(classic){
    g.fillStyle=f.wood;g.fillRect(0,1.96,span,1.14);
    for(let x=0;x<span;x+=.178){
      g.fillStyle='rgba(39,20,10,.43)';g.fillRect(x,1.93,.014,1.133);
      g.fillStyle='rgba(255,255,221,.17)';g.fillRect(x+.012,1.93,.012,1.133);
    }
  }else{
    g.fillStyle='#ddd8bf';g.fillRect(0,.857,span,2.249);
    for(let j=0;j<14;j++)for(let k=-1;k<span/.317;k++){
      const x=(k+j%2*.5)*.317;
      g.fillStyle=((k*11+j)%4===0)?'#d9d6c6':'#ece7d1';g.fillRect(x,.839+.153*j,.308,.146);
    }
    g.fillStyle=f.second;g.fillRect(0,1.962,span,.104);
    g.fillStyle=f.feature;g.fillRect(0,2.075,span,.061);
  }
  g.fillStyle=f.feature;g.fillRect(0,.061,span,.762);
  g.fillStyle=f.accent;g.fillRect(0,.724,span,classic?.012:.048);
  g.fillRect(0,.137,span,.021);
  if(!side){
    if(f.grocer==='overnight'||f.grocer==='luncheon'){
      for(let x=0;x<span;x+=.178)for(let i=0;i<2;i++){
        g.fillStyle=Math.round(x/.178+i)%2?f.second:white;
        g.fillRect(x,.809+i*.086,.176,.091);
      }
    }
    type(g,span/2,.466,room.name.toUpperCase(),classic?.354:.378,span-.614,white,classic);
  }else if(side===1){
    const n=Math.max(1,Math.floor(span/3.124));
    for(let k=0;k<n;k++){
      const x=(k+.5)*span/n;
      type(g,x,.452,k%2?'DAIRY   •   JUICE':f.zones[1],.243,span/n-.439,white,classic);
    }
  }else{
    const prints=marketPictures(room);
    const w=span-prints.length*.688-.411;
    if(w>.615)type(g,direction>0?span-w/2:w/2,.436,f.zones[0],.267,w-.304,white,classic);
    if(room.depth-span<1.98)specials(g,direction>0?room.depth-1.854:1.854-room.depth+span,span,f);
  }
}
