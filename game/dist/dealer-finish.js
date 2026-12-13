import {CEILING} from './room.js';
import {border,panels,terrazzo} from './shop-surfaces.js';

function nameplate(g,x,y,w,h,text,ink,serif=false){
  g.save();g.translate(x,y);g.scale(.01,.01);
  g.textAlign='center';g.textBaseline='middle';
  g.font=(serif?'500 ':'bold ')+Math.round(h*100)+'px '+(serif?'Georgia, serif':'Arial, sans-serif');
  g.fillStyle=ink;
  g.fillText(text,0,0,w*100);g.restore();
}

export function dealerWall(g,room,span,side){
  const f=room.finish;
  g.save();g.beginPath();g.rect(0,0,span,CEILING);g.clip();
  g.fillStyle=room.wall;g.fillRect(0,0,span,CEILING);
  if(f.fine){
    // Thin gilded bands around recessed wall panels.
    const n=Math.max(1,Math.round(span/1.748)),pitch=span/n;
    for(let i=0;i<n;i++){
      g.strokeStyle='rgba(25,22,13,.19)';g.lineWidth=.046;
      g.strokeRect(i*pitch+.075,.269,pitch-.149,1.76);
      g.strokeStyle='rgba(255,237,185,.75)';g.lineWidth=.016;
      g.strokeRect(i*pitch+.092,.289,pitch-.173,1.737);
    }
    panels(g,span,2.193,CEILING,f.wood,f.accent,.91);
    g.fillStyle=f.accent;g.fillRect(0,.147,span,.021);
  }else if(f.cool){
    g.fillStyle=f.feature;g.fillRect(0,0,span,.364);
    g.fillStyle=f.accent;g.fillRect(0,.354,span,.06);
    g.fillStyle='rgba(47,38,22,.136)';
    for(let i=0;i<span;i+=1.103)g.fillRect(i,.426,.018,2.624);
    g.fillStyle=f.feature;g.fillRect(0,2.314,span,.765);
  }else{
    panels(g,span,1.994,CEILING,f.wood,f.accent);
    for(let i=0;i<9;i++){
      g.fillStyle='rgba(69,49,28,.22)';g.fillRect(0,.729+i*.146,span,.015);
      g.fillStyle='rgba(255,249,201,.32)';g.fillRect(0,.743+i*.146,span,.013);
    }
    if(side && f.sound){
      const copy=['jazz','vinyl'].includes(f.dealer)?['ROCK   •   SOUL','JAZZ   /   FUNK']:['ELECTRIC   &   BASS','ACOUSTIC'];
      nameplate(g,.5*span,.419,Math.min(4.29,span-.251),.231,copy[+(side>0)],f.feature);
    }
  }
  if(!side){
    g.fillStyle=f.feature;g.fillRect(0,0,span,f.fine||f.cool?2.217:.881);
    g.fillStyle=f.accent;g.fillRect(0,.801,span,.028);
    if(f.fine){
      for(let k=0;k<span/.128;k++){
        g.fillStyle='rgba(17,14,12,.151)';g.fillRect(k*.128,0,.019,2.228);
        g.fillStyle='rgba(251,219,166,.125)';g.fillRect(k*.128+.019,0,.013,2.228);
      }
    }
    const y=f.fine?1.129:.351;
    nameplate(g,span*.5,y,span-(f.fine?1.97:.756),f.fine?.379:.332,room.name.toUpperCase(),f.ink,f.fine);
    nameplate(g,span*.5,y+.277,span-1.886,.116,f.line,f.fine?'#ffe5b2':f.ink);
  }
  g.restore();
}

export function dealerFloor(g,room,random){
  const {finish:f,width:w,depth:d}=room;
  if(f.fine){
    if(f.floor==='stone' && f.layout%2)
      terrazzo(g,w,d,room.floor,['#d4bfa3','#efe3d2','#8c7766','#eee1be','#6f5944'],random);
    border(g,w,d,.177,.025,f.feature);
    border(g,w,d,.25,.016,f.accent);
    if(w>=5.1 && d>=6){
      const width=Math.min(2.11,w-3.531),length=Math.min(3.611,d-3.351);
      const a=.5*(w-width),b=.5*(d-length);
      g.fillStyle=f.feature;g.fillRect(a,b,width,length);
      g.strokeStyle=f.accent;g.lineWidth=.022;
      for(const inset of [.083,.144])g.strokeRect(a+inset,b+inset,width-2*inset,length-2*inset);
      for(let j=0;j<width/.084;j++)for(let i=0;i<length/.214;i++){
        g.fillStyle='rgba(255,220,179,.19)';
        g.fillRect(a+.084*j,b+.214*i,.032,.058);
      }
    }
  }else{
    g.fillStyle=f.feature;g.fillRect(w*.5-.881,.109,1.762,.863);
    for(let i=0;i<20;i++){
      g.fillStyle='rgba(255,242,205,.127)';
      g.fillRect(w*.5-.845,.15+i*.039,1.69,.019);
    }
    g.fillStyle=f.accent;g.fillRect(w*.5-.881,.934,1.762,.038);
  }
}
