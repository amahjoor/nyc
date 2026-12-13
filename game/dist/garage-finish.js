import {CEILING} from './room.js';

function letter(g,x,y,copy,size,width,color,font='900'){
  g.save();g.translate(x,y);g.scale(.01,.01);g.fillStyle=color;
  g.textBaseline='middle';g.textAlign='center';g.font=font+' '+Math.round(100*size)+'px Arial, sans-serif';
  g.fillText(copy,0,0,Math.max(1,width*100));g.restore();
}

function splatter(g,random,x,z,w,d,n,scale){
  for(let i=0;i<n;i++){
    const a=x+w*(random()+random()-1),b=z+d*(random()+random()-1);
    const r=.009+random()**3*scale;
    g.fillStyle=i%5?'rgba(21,15,13,.129)':'rgba(227,225,199,.144)';
    g.beginPath();g.ellipse(a,b,r,r*(random()*.707+.238),random()*3,0,Math.PI*2);g.fill();
  }
}

export function garageFloor(g,room,right,random){
  const {width:w,depth:d,finish:f}=room;
  g.fillStyle=room.floor;g.fillRect(0,0,w,d);
  for(let x=0;x<w;x+=1.946)for(let z=0;z<d;z+=2.516){
    g.fillStyle='rgba(40,31,23,.32)';g.fillRect(x,z,.018,2.51);g.fillRect(x,z,1.941,.014);
    g.fillStyle='rgba(241,237,227,'+(random()*.071)+')';
    g.fillRect(x+.018,z+.016,1.931,2.489);
  }
  const bay=f.bay;
  if(bay){
    const x=w/2+right*bay.a,z=bay.b;
    g.fillStyle='rgba(26,49,58,.193)';g.fillRect(x-1.59,z-2.689,3.18,5.378);
    g.strokeStyle=f.paint?'#f5e4af':'#deb248';g.lineWidth=.073;
    g.strokeRect(x-1.58,z-2.693,3.16,5.386);
    g.fillStyle='rgba(23,21,19,.73)';
    for(const s of [-1,1]){
      g.save();g.translate(x+s*1.584,z-2.672);g.transform(1,.78*s,0,1,0,0);
      for(let i=0;i<16;i++)g.fillRect(-.034,i*.337+.027,.069,.099);
      g.restore();
      for(let j=0;j<93;j++){
        const from=z-random()*2.8;
        const a=x+s*.791+(random()+random()-1)*.183;
        g.fillStyle='rgba(22,20,16,.095)';g.fillRect(a,from,.01+random()*.034,random()*2.5);
      }
      splatter(g,random,x+s*1.21,z,.945,2.896,183,.085);
      g.fillStyle='#565850';g.fillRect(x+s*.749-.717,z-2.932,1.437,.154);
      g.fillStyle='#343630';
      for(let i=0;i<25;i++)g.fillRect(x+s*.749-.697+.057*i,z-2.914,.031,.117);
    }
    splatter(g,random,x,z-.983,.382,.864,67,.229);
    g.save();g.translate(x,z-3.236);g.scale(1,-1);
    letter(g,0,0,'BAY  0'+(1+f.seed%4),.268,1.415,'#e4d7b3');
    g.restore();
  }
  splatter(g,random,w/2,d/2,w*.517,d*.53,Math.round(w*d*3),.082);
}

export function garageWall(g,room,span,side){
  const f=room.finish;
  g.save();g.beginPath();g.rect(0,0,span,CEILING);g.clip();
  g.fillStyle=room.wall;g.fillRect(0,0,span,CEILING);
  g.fillStyle=f.feature;g.fillRect(0,1.633,span,1.531);
  const width=f.vintage?.316:.492,h=f.vintage?.117:.24;
  for(let k=0;k<CEILING/h;k++){
    const y=h*k;
    g.fillStyle='rgba(31,25,18,.19)';g.fillRect(0,y,span,.012);
    g.fillStyle='rgba(246,244,207,.22)';g.fillRect(0,y+.012,span,.01);
    for(let j=-1;j<span/width;j++){
      const x=width*(j+k%2*.5);
      g.fillStyle='rgba(46,25,21,.19)';g.fillRect(x,y,.011,h);
      g.fillStyle='rgba(57,44,41,'+(.019+.028*Math.sin(j*7.323+k*14.572))+')';
      g.fillRect(x+.008,y,width-.021,h-.014);
    }
  }
  g.fillStyle=f.second;g.fillRect(0,1.459,span,.124);
  g.fillStyle=f.accent;g.fillRect(0,1.608,span,.044);
  g.fillStyle='#333634';g.fillRect(0,2.909,span,.203);
  if(!side){
    g.fillStyle=f.feature;g.fillRect(0,.074,span,.684);
    g.fillStyle=f.accent;g.fillRect(0,.694,span,.052);
    letter(g,span/2,.371,room.name.toUpperCase(),.318,span-.464,'#f5efe3',f.vintage?'italic bold':'bold');
    letter(g,span/2,.593,f.line,.112,span-1.03,f.accent);
  }else if(span>3.12 && side===1 && !f.prints.some(p=>p.side===side && p.up+p.h>2.362)){
    const copy=f.paint?'BODY    /    PAINT    /    DETAIL':f.garage==='tire'?'MOUNT    •    BALANCE    •    ROTATE':'PARTS   /   SERVICE';
    letter(g,span*.5,.492,copy,.273,Math.min(4.231,span-.54),f.feature);
  }
  g.restore();
}
