import {CEILING} from './room.js';
import {tileField,panels,terrazzo,border} from './shop-surfaces.js';

function legend(g,x,y,str,h,w,ink,book=false){
  // Use whole point sizes in Canvas, including browsers which round the em.
  g.save();g.translate(x,y);g.scale(.01,.01);
  g.font=(book?'600 ':'700 ')+Math.round(h*100)+'px '+(book?'Georgia, serif':'Arial, sans-serif');
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';
  g.fillText(str,0,0,w*100);g.restore();
}

export function hallFloor(g,room,random){
  const {width:w,depth:d,finish:f}=room;
  if(room.place.kind==='school'){
    terrazzo(g,w,d,room.floor,[f.accent,f.second,'#554236','#f3e1c6'],random);
    border(g,w,d,.622,.151,f.accent);
    border(g,w,d,.748,.03,f.second);
    const x=w*.5,y=Math.min(d*.466,3),radius=Math.min(.834,w*.189,d*.141);
    // An inlaid compass rose, with alternating long and short points.
    for(const [n,color] of [[1,f.accent],[.924,f.metal],[.88,f.accent],[.824,room.wall]]){
      g.beginPath();g.arc(x,y,radius*n,0,2*Math.PI);g.fillStyle=color;g.fill();
    }
    g.save();g.translate(x,y);g.scale(radius,radius);
    for(let j=0;j<8;j++){
      for(const p of [-1,1]){
        g.fillStyle=p===1?f.accent:f.second;
        g.beginPath();g.moveTo(0,0);g.lineTo(.118*p,.241);g.lineTo(0,j%2?.547:.801);g.fill();
      }
      g.rotate(Math.PI/4);
    }
    g.restore();
  }else if(f.hall==='carnegie'){
    border(g,w,d,.705,.059,'#5d3d26');border(g,w,d,.644,.023,'#c79a58');
  }else if(f.classic){
    tileField(g,w,d,{base:room.floor,second:'#d3c6ae',grout:'#79736a',diagonal:true,pitch:.466,
      inset:{r:.084,color:f.accent},random});
    border(g,w,d,.346,.153,f.accent);border(g,w,d,.47,.023,f.metal);
  }else if(room.place.kind==='hospital'){
    terrazzo(g,w,d,room.floor,['#f8efd8','#95aaa4','#c2baaa'],random);
    const side=f.deskSide*Math.sign(room.tx*room.nz-room.tz*room.nx);
    const path=g.createLinearGradient(0,0,0,d);
    path.addColorStop(0,f.second);path.addColorStop(1,f.accent);
    g.strokeStyle=path;g.lineWidth=.184;g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,d-3.09);
    g.quadraticCurveTo(w/2,d-2.59,w/2+.653*side,d-2.59);
    if(side)g.lineTo(w/2+side*(w/2-1.669),d-2.59);
    g.stroke();
  }else tileField(g,w,d,{base:room.floor,grout:'#89857c',pitch:.721,run:1.273,stagger:true,random});
  g.fillStyle=f.accent;g.fillRect(w/2-.94,.049,1.88,.924);
  g.strokeStyle='#e7dbc2';g.lineWidth=.014;g.strokeRect(w/2-.86,.133,1.72,.743);
}

// A cork strip with pinned notices, album prints, torn stubs and sign-up cards.
function notice(g,x,w,seed,f){
  g.save();g.translate(x,0);
  g.fillStyle=f.wood;g.fillRect(-w/2,.906,w,1.053);
  g.fillStyle='#ae7c55';g.fillRect(.048-w/2,.947,w-.096,.967);
  const n=Math.max(2,Math.floor((w-.12)/.227));
  for(let i=0;i<n;i++)for(let j=0;j<2;j++){
    const k=(i*9+j*7+seed)%31;
    g.save();g.translate((i+.5-n*.5)*(w-.154)/n,.992+.466*j+.021*(k%4));
    g.rotate((k%7-3)*.044);
    g.fillStyle='rgba(46,20,8,.5)';g.fillRect(-.103,.015,.223,.339);
    g.fillStyle=['#fbe8c2','#c5dded','#efba84','#eee7ca','#b7d5b7'][k%5];g.fillRect(-.108,0,.223,.341);
    g.fillStyle=k%3?f.accent:f.second;
    g.fillRect(-.082,.058,.161,.027);
    if(k%2)g.fillRect(-.066,.112,.138,.092);
    else for(let h=0;h<3;h++)g.fillRect(-.082,.12+h*.032,.117+.019*((k+h)%4),.009);
    g.fillRect(-.082,.233,.142,.011);g.fillRect(-.082,.264,.088,.009);
    g.fillStyle='#a51d16';g.beginPath();g.arc(0,.015,.016,0,2*Math.PI);g.fill();g.restore();
  }
  g.restore();
}

const titles={police:'COMMUNITY  SERVICES',courthouse:'COURT  INFORMATION',hospital:'VISITOR  SERVICES',
  firehouse:'COMPANY  HISTORY',library:'THE  READING  ROOM',museum:'THE  COLLECTION',
  college:'CAMPUS  INFORMATION',school:'MAIN  OFFICE'};

function title(room){
  const kind=room.place.kind, name=room.name?.trim()||'';
  return !name || /^(?:Test|Example|Shop|Store|Place|Fixture|Sample|Studio)\b/i.test(name) ||
    name.toLowerCase()===kind?titles[kind]:name.toUpperCase();
}

export function hallWall(g,room,span,side){
  const {finish:f,place:{kind}}=room;
  const sign=Math.sign(room.tx*room.nz-room.tz*room.nx)||1;
  const along=b=>sign*side>0?room.depth-b:b-(room.depth-span);
  g.fillStyle=room.wall;g.fillRect(0,0,span,CEILING);
  const school=kind==='school',museum=kind==='museum',modern=museum&&f.hall==='modern';
  if(school){
    g.fillStyle='#d8cfac';g.fillRect(0,1.86,span,1.252);
    for(let i=0;i<span/.155;i++)for(let j=0;j<8;j++){
      const accent=(i+j*2+f.shift)%7;
      g.fillStyle=j===7||j===0?f.accent:j===1 && accent<5?(accent===1?f.second:f.metal):
        accent===5?'#d9c9a2':'#f1e7c8';
      g.fillRect(i*.155,1.874+j*.152,.146,.146);
    }
  }else if(f.classic)panels(g,span,2.01,CEILING,f.wood,f.metal);
  else if(!museum){
    g.fillStyle=f.second;g.fillRect(0,2.103,span,.994);
    g.fillStyle='rgba(255,255,255,.17)';g.fillRect(0,2.215,span,.742);
    g.fillStyle=f.accent;g.fillRect(0,2.973,span,.125);
  }else{
    g.fillStyle='#645f58';g.fillRect(0,2.984,span,.117);
  }
  if(side){
    if(school||kind==='hospital'||kind==='firehouse'){
      g.fillStyle=f.accent;g.fillRect(0,.234,span,.163);
      g.fillStyle=f.metal;g.fillRect(0,.411,span,.031);
    }
    for(const n of f.notices)if(n.side===side)notice(g,along(n.b),n.w,f.seed,f);
    if(kind==='library'){
      const topics=['FICTION','BIOGRAPHY','ARTS','HISTORY','NEW  YORK','SCIENCE','POETRY'];
      for(const t of room.things)if(t.shape==='stacks' && t.h>2 && t.face[0]===-side){
        legend(g,along(t.b),.554,topics[(t.more.index+f.shift)%topics.length],.141,t.d-.152,f.accent,true);
      }
    }
    return;
  }
  const band=modern?room.wall:f.accent,ink=modern?f.accent:'#fff3da';
  g.fillStyle=band;g.fillRect(0,.073,span,.626);
  g.fillStyle=f.metal;g.fillRect(0,.664,span,.026);
  if(f.classic)g.fillRect(0,.15,span,.018);
  legend(g,span*.5,.422,title(room),modern?.335:.259,span-.692,ink,f.classic);
  const door=f.doors*sign;
  const x=span/2+(door?(-Math.sign(door)*(span*.5-Math.abs(door)+.88)*.5):span*.335);
  const w=Math.min(2.527,door?span*.5+Math.abs(door)-1.14:span*.303);
  g.fillStyle=f.accent;g.fillRect(x-w*.5,1.078,w,.53);
  g.fillStyle=f.metal;g.fillRect(x-w*.5,1.078,.072,.53);
  legend(g,x+.033,1.345,f.deskSign,.191,w-.163,'#fff5dc',f.classic);
  if(door===0 && span>5.3){
    const u=span*.167;
    g.fillStyle=f.second;g.fillRect(u-w*.43,1.095,w*.86,.49);
    legend(g,u,1.343,kind==='library'?'Quiet Study':kind==='school'?'Visitors':kind==='hospital'?'Reception':'Information',
      .174,w*.731,'#fff4e1',f.classic);
  }
}
