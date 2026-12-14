import { hangingLamp } from './room-lamps.js';
import { fixtureFrame } from './room-model.js';

const metal=0xb6aa98, dark=0x1f1512, cream=0xfbead1, light=0xffe8bf;
const albums={
  trattoria:[1,0,2,3,1,0],osteria:[1,6,2,3],riviera:[0,7,8,5],enoteca:[6,2,1,14],
  zinc:[4,5,6,2],bistro:[5,4,2,6],provence:[6,7,5,0],palais:[4,6,5,14],
  oyster:[10,9,8,11],yacht:[9,8,11,13],fishhouse:[11,8,9,10],wharf:[8,11,10,9],
  chophouse:[12,13,6,9],porter:[13,12,14,6],grill:[12,6,13,9],lounge:[14,12,13,6]
};
function picture(m,f,s,b,half,tile,i){
  const maritime=f.supper==='yacht'||f.supper==='riviera';
  const arch=['zinc','trattoria','oyster','palais'].includes(f.supper);
  const period=['osteria','grill','chophouse'].includes(f.supper);
  const h=period?i%2?.782:1.04:maritime?.838:arch?.884:.922;
  const w=(tile===9||tile===1||tile===5||tile===13)?h*1.37:h;
  const foot=(period?.054*Math.cos(i*2):0)+1.936-h/2;
  const frame={a:s*half,b,w:.14,d:w,face:[-s,0]};
  const {box,rod,point}=fixtureFrame(m,frame);
  // Lower plinth, coved gold fillet and a picture light.
  box(0,.025,w+.147,.047,h+.147,foot-.073,dark,1);
  box(0,.052,w+.128,.027,h+.128,foot-.064,f.accent,5);
  box(0,.065,w+.101,.021,h+.101,foot-.05,f.feature,1);
  box(0,.075,w+.04,.015,h+.04,foot-.02,period?f.accent:cream,period?5:0);
  m.picture(s*(half-.085),b,foot,w,h,tile,s);
  if(period||arch||maritime){
    const up=foot+h+.14;
    rod([0,.02,up],[0,.189,up+.019],.011,f.accent);
    rod([-.211,.189,up+.019],[.211,.189,up+.019],.021,f.accent);
    rod([-.183,.187,up+.004],[.183,.187,up+.004],.011,light,7);
  }
  if(arch){
    const vault=(r,z)=>[r*Math.cos(z),.066,2.498+.325*Math.sin(z)];
    const half=w*.5+.16;
    for(let j=0;j<16;j++){
      const a=j*Math.PI/16,b=a+Math.PI/16;
      rod(vault(half,a),vault(half,b),.027,f.feature,1);
      rod(vault(half-.033,a),vault(half-.033,b),.009,f.accent);
    }
    for(const i of [-1,1]){
      box(half*i,.048,.061,.085,1.393,1.105,f.feature,1);
      box(half*i,.093,.017,.013,1.391,1.105,f.accent,5);
      box(half*i,.069,.127,.097,.055,2.457,f.accent,5);
    }
  }else if(maritime){
    // Rope-rimmed portholes hung to either side of the framed print.
    for(const sign of [-1,1]){
      const u=sign*(w/2+.204);
      const at=(i,r,v)=>point(u+r*Math.sin(i),v,1.952+r*Math.cos(i));
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8,b=a+Math.PI/8;
        m.quad(at(a,.002,.056),at(a,.111,.056),at(b,.111,.056),at(b,.002,.056),j<7?0x334854:0x627578,5);
        m.rod(at(a,.112,.078),at(b,.112,.078),.019,f.accent,5);
      }
    }
  }
}

function ceilingRack(m,f,w,b){
  // Parallel rows of clay pipes on brass hooks, between the ceiling beams.
  const pitch=.148,n=Math.floor((w-.7)/pitch);
  for(const j of [-1,1]){
    const z=b+j*.46;
    m.box(0,z,w-.28,.049,.043,2.922,f.feature,1);
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*pitch;
      const stem=z-.178+(i%3)*.031, pale=i%4?0xeedac0:0xbd8760;
      m.rod([x,z-.028,2.94],[x,z-.027,2.874],.006,f.accent);
      m.rod([x,stem,2.827],[x,z+.229,2.9],.009,pale,6,.005);
      m.lathe(x,stem,[[2.82,.014],[2.832,.022],[2.883,.029]],pale,6,6);
    }
  }
}

export function supperDetails(m,room){
  const {width:w,depth:d,finish:f}=room;
  const pass=room.things.find(t=>t.shape==='passShelf');
  const stop=(pass?.b??d)-.46,wide=w*.5;
  const album=albums[f.supper],steak=room.place.kind==='steakhouse';
  const beams=steak||f.supper==='yacht'||f.supper==='osteria';
  let frame=f.seed>>>11,previous;
  for(const s of [-1,1]){
    const start=Math.max(.06,room.returns.find(p=>p.side===s)?.length||0),span=d-start;
    if(span<.09)continue;
    const rail=(y,h,u,c,tile=1)=>m.box(s*(wide-u*.5),d-span/2,u,span-.007,h,y,c,tile);
    rail(.012,.137,.071,f.feature);
    rail(.138,.019,.068,f.accent,5);
    rail(1.058,.067,.09,f.feature);
    rail(1.119,.016,.096,f.accent,5);
    rail(2.889,.098,.127,f.feature);
    rail(2.982,.046,.182,f.feature);
    rail(3.025,.024,.201,f.accent,5);
    rail(2.892,.019,.136,f.accent,5);
    if(!beams)rail(3.051,.022,.296,light,7);
    const signStart=start+.941;
    const cabinet=room.things.find(t=>['wineHutch','serviceBuffet'].includes(t.shape)&&Math.sign(t.a)===s);
    const end=stop-(s>0 && w>=5.2?2.282:.545);
    for(let b=signStart;b<end;b+=1.989){
      if(cabinet && Math.abs(b-cabinet.b)<cabinet.d*.5+.883)continue;
      const ice=room.things.find(t=>t.shape==='iceBar'&&Math.sign(t.a)===s&&Math.abs(b-t.b)<1.055);
      if(!ice && album[frame%album.length]===previous)frame++;
      const tile=ice?(f.supper==='oyster'?10:8):album[frame%album.length];
      picture(m,f,s,b,wide,tile,frame++);
      previous=tile;
    }
  }
  for(let b=1.5;b<stop-.194;b+=3){
    for(const s of [-1,1])hangingLamp(m,s*w*.24,b,room.light.height,f.lamp,
      f.lamp==='pleat'?cream:f.feature,f.accent);
    if(f.supper==='chophouse')ceilingRack(m,f,w,b);
    if(beams){
      m.box(0,b+1.14,w,.161,.125,2.925,f.feature,1);
      m.box(0,b+1.14,w,.091,.026,2.917,f.accent,5);
    }
  }
  if(beams)for(const s of [-1,1])m.box(s*w*.294,stop*.5,.102,stop,.095,2.966,f.feature,1);
  if(pass){
    const {a,b,w:span,d:deep}=pass;
    const z=b-deep/2-.021;
    const n=Math.ceil(span/.54);
    m.box(a,z,span,.052,.74,.094,f.feature,1);
    for(let i=0;i<n;i++){
      const x=a+((i+.5)/n-.5)*span;
      m.box(x,z-.028,span/n-.049,.015,.628,.151,dark,1);
      m.box(x,z-.036,span/n-.071,.013,.603,.163,f.feature,1);
      m.box(x,z-.042,span/n-.09,.009,.028,.168,f.accent,5);
    }
    m.box(a,z-.016,span,.081,.044,.834,f.accent,5);
    m.box(a,z-.014,span,.083,.015,.829,light,7);
    m.box(0,d-.79,w*.734,.174,.042,2.971,metal,5);
    m.box(0,d-.79,w*.72,.162,.019,2.957,light,7);
  }
}
