import {menuFor} from './menu.js';

function glazedTiles(g,room,span){
  const f=room.finish;
  g.fillStyle=room.wall;g.fillRect(0,0,span,3.1);
  g.fillStyle=f.second;g.fillRect(0,2.082,span,1.018);
  const h=f.vintage?.154:f.plant?.297:.211;
  g.strokeStyle=f.plant?'#87918e':'rgba(52,59,53,.34)';
  g.lineWidth=.008;
  for(let j=0;j<Math.ceil(2.808/h);j++){
    const y=.293+h*j;
    const pitch=h*(f.plant?1:1.998);
    for(let a=j%2?-pitch*.5:0;a<span;a+=pitch)g.strokeRect(a,y,pitch,h);
  }
  g.fillStyle=f.feature;
  for(const y of [.111,1.978,2.96])g.fillRect(0,y,span,.096);
  g.fillStyle=f.accent;g.fillRect(0,.243,span,.031);
}

export function provisionSide(g,room,span){
  glazedTiles(g,room,span);
  const f=room.finish;
  if(f.vintage||f.sea)for(let x=.069;x<span;x+=.192){
    g.save();g.translate(x,2.026);g.rotate(Math.PI/4);
    g.fillStyle=f.ink;g.fillRect(-.035,-.035,.07,.07);g.restore();
  }
}

export function provisionWall(g,room,label){
  const {width:w,finish:f}=room;
  glazedTiles(g,room,w);
  const right=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const x=w/2+right*f.header,span=Math.min(f.band+.119,w-.139);
  g.fillStyle=f.feature;g.fillRect(x-span/2,.189,span,1.076);
  g.lineWidth=.013;g.strokeStyle=f.ink;g.strokeRect(x-span/2+.04,.23,span-.08,.995);
  if(f.vintage){g.lineWidth=.009;g.strokeRect(x-span/2+.066,.259,span-.132,.937);}
  const type=f.vintage?'Georgia, serif':'Arial, sans-serif';
  const band=f.sea?'FRESH SEAFOOD':'BUTCHER & PROVISIONS';
  label(g,band,x,.384,span-.243,.121,'Arial, sans-serif',f.ink);
  label(g,f.title,x,.657,span-.21,.344,type,f.ink);
  const dishes=menuFor(room.place).filter(item=>item.effect==='meal');
  const items=span>3.57?dishes:dishes.slice(0,2);
  const text=items.map(i=>i.name+'  $'+i.price).join('    •    ');
  label(g,text,x,1.013,span-.255,.17,'Georgia, serif',f.ink);
}

export function provisionFloor(g,room,right,random){
  const {width:w,depth:d,finish:f}=room;
  const x=w/2+right*f.desk.a;
  if(f.sea){
    const wide=f.along?.159:f.band,deep=f.along?d-3:.159;
    const a=f.along?x-f.side*right*.729:x;
    const b=f.along?1.509:f.desk.b-.715;
    g.fillStyle='#46585a';g.fillRect(a-wide/2,b,wide,deep);
    g.fillStyle='#b3bcbc';
    if(f.along)for(let y=.017;y<deep-.025;y+=.056)g.fillRect(a-.073,b+y,.144,.024);
    else for(let u=.023;u<wide-.025;u+=.054)g.fillRect(a-wide/2+u,b+.01,.024,.136);
  }
  if(f.vintage){
    // A scattering of sawdust catches in the scuffed traffic lane.
    const amount=Math.round(92*w*d);
    const colors=['#ddb274','#bd8956','#846438','#c79e66'];
    for(let i=0;i<amount;i++){
      const a=random()*w,b=random()*d;
      g.fillStyle=colors[i%4];
      g.fillRect(a,b,.008+random()*.019,.009+random()*.006);
    }
  }
  const a=x+(f.along?right*f.side*.88:0);
  const b=f.desk.b+(f.along?0:.861);
  g.save();g.translate(a,b);
  if(f.along)g.rotate(Math.PI*.5);
  g.fillStyle='#252a29';g.fillRect(-.632,-.31,1.264,.62);
  g.fillStyle='#484c46';
  for(let i=0;i<12;i++)g.fillRect(-.608,-.289+.05*i,1.216,.023);
  g.restore();
}
