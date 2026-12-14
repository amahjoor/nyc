import { supperCabinet } from './supper-cabinets.js';
import { fixtureFrame } from './room-model.js';
import { clubSeat } from './upholstery.js';

const iron=0x302820, mahogany=0x553429, gilt=0xb89052, cream=0xf6ecdc;
const tau=2*Math.PI;

function bentwood(m,t,f){
  const {lathe,rod,point}=fixtureFrame(m,t),{h}=t;
  const radius=Math.min(t.w,t.d)*.48;
  lathe(0,0,[[h-.064,radius-.009],[h-.057,radius],[h-.022,radius]],f.feature,1,18);
  lathe(0,0,[[h-.035,radius+.001],[h-.026,radius+.001]],f.accent,5,18);
  lathe(0,0,[[h-.024,radius-.021],[h-.005,radius-.026],[h,radius-.059]],t.color,3,18);
  // Steam-bent back and foot rail, in the facing frame of this chair.
  for(const s of [-1,1])for(const v of [-1,1]){
    const p=(z,r)=>[s*radius*r,v*radius*r,z];
    rod(p(.008,.842),p(.068,.809),.012,gilt,5,.014);
    rod(p(.068,.809),p(h-.05,.635),.014,f.feature,1,.019);
  }
  function curve(n,at,r,finish,material){
    let last=point(...at(0));
    for(let i=1;i<=n;i++){
      const p=point(...at(i/n));
      m.rod(last,p,r,finish,material);
      last=p;
    }
  }
  curve(16,k=>[.193*Math.cos(k*tau),.193*Math.sin(k*tau),.238],.011,f.feature,1);
  const back=(k,w,top)=>[w*Math.cos(Math.PI*k),-.12-.131*Math.sin(Math.PI*k),h-.028+top*Math.sin(Math.PI*k)**.63];
  curve(16,k=>back(k,radius*.73,.492),.017,f.feature,1);
  curve(12,k=>back(k,radius*.45,.359),.013,f.feature,1);
  curve(6,k=>back(.32+k*.36,radius*.723,.492),.018,f.accent,5);
}

function bench(m,t,f){
  const {box,rounded,rod,width:w,depth:d}=fixtureFrame(m,t),{h,color}=t;
  const back=-d/2+.061;
  box(0,0,w-.04,d-.041,h-.128,0,f.feature,1);
  box(0,d/2-.018,w-.042,.013,.028,.078,f.accent,5);
  rounded(0,.014,w,d-.009,.127,h-.127,.041,color,12);
  rod([-w*.5+.038,d*.5+.012,h-.042],[w*.5-.038,d*.5+.012,h-.042],.005,gilt,3);
  box(0,back,w,.09,.739,h-.096,f.feature,1);
  const channels=Math.max(6,Math.round(w/.119)),pitch=(w-.036)/channels;
  for(let i=0;i<channels;i++){
    const u=(i+.5-channels/2)*pitch;
    rounded(u,back+.059,pitch-.004,.091,.592,h-.025,.041,color,12);
    if(f.supper==='chophouse'||f.supper==='zinc'){
      for(let j=0;j<3;j++)rod([u,back+.102,h+.085+j*.144],[u,back+.111,h+.085+j*.144],.009,mahogany,12);
    }
  }
  rounded(0,back+.016,w+.01,.157,.053,h+.563,.03,f.feature,1);
  box(0,back+.094,w,.01,.012,h+.59,f.accent,5);
}

// The hem hangs lower at the corners. Interpolate its folds in the same
// frame as the tabletop, including the returns at each end of a runner.
function drape(m,t,f){
  const {a,b,h,w,d}=t, across=t.format==='salon'||t.format==='single';
  const check=f.linen==='checked', runner=f.linen==='runner';
  const u=runner?(across?w:.368):w, v=runner?(across?.368:d):d;
  const fabric=runner?0xefe5c9:cream;
  const p=(x,z,y=0)=>[a+x,b+z,h+y+.0013];
  m.quad(p(-u/2,-v/2),p(u/2,-v/2),p(u/2,v/2),p(-u/2,v/2),fabric,3,check?15:-1);
  for(const end of [false,true]){
    if(runner && end!==across)continue;
    const span=end?v:u, edge=(end?u:v)*.5;
    for(const side of [-1,1]){
      const n=runner?8:24;
      const point=(i,k)=>{
        const x=i/n-.5;
        const drop=runner?.193:.215+Math.pow(Math.abs(x*2),5)*.132;
        const offset=Math.cos(x*Math.PI)*(Math.sin(x*35+side)*.011+Math.sin(x*51)*.009);
        const z=side*(edge+.003+k*(.025+offset)),along=x*(span+.056*k);
        return p(end?z:along,end?along:z,-k*drop);
      };
      for(let i=0;i<n;i++){
        const upper=point(i,0), next=point(i+1,0);
        const low=point(i,1), last=point(i+1,1);
        if(check){
          // A continuous square weave across the hanging skirt. Sample a
          // strip in each direction to retain the scale of the top checks.
          const pattern=(k,p)=>{
            const x=k/n, z=(h-p[2])/(2*edge);
            return end?[side>0?1-z:z,x]:[x,side>0?1-z:z];
          };
          const uv=[...pattern(i,low),...pattern(i+1,last),...pattern(i+1,next),...pattern(i,upper)];
          m.indexed({position:[...low,...last,...next,...upper],print:15,uv},[0,1,2,0,2,3],
            (x,z,y)=>[x,z,y],i=>[i<6?0xdac3b1:0xf3e8d5,3]);
        }else m.quad(low,last,next,upper,0xded3bf,3,-1,0,1,fabric);
        m.quad(low,last,point(i+1,.955),point(i,.955),runner?f.accent:0xb4a995,3);
      }
    }
  }
}

function table(m,t,f){
  const {a,b,w,d,h,format}=t, covered=f.linen==='checked'||f.linen==='ivory';
  const across=format==='salon'||format==='single',marble=f.linen==='marble';
  const r=Math.min(w,d)*.299;
  m.rounded(a,b,w-.045,d-.045,.046,h-.075,.027,f.feature,1);
  m.rounded(a,b,w,d,.039,h-.039,covered?.012:.037,marble?0xeddfc6:covered?cream:0x834e2f,
    marble?2:covered?3:1,format==='single'?null:across?'across':'along');
  if(marble)m.rounded(a,b,w+.005,d+.005,.009,h-.029,.036,gilt,5);
  if(covered||f.linen==='runner')drape(m,t,f);
  if(f.supper==='trattoria'||f.supper==='grill'||f.supper==='osteria'){
    for(const s of [-1,1])for(const q of [-1,1]){
      const foot=a+s*(w/2-.083),z=b+q*(d/2-.081);
      m.lathe(foot,z,[[0,.024],[.035,.029],[.077,.02],[.159,.033],[.213,.025],[.57,.04],[h-.049,.036]],mahogany,1,8);
    }
  }else{
    m.lathe(a,b,[[0,r],[.024,r],[.046,.119],[.104,.069],[.128,.042],[h-.184,.038],[h-.102,.089],[h-.074,r*.78]],iron,5);
    for(const y of [.051,.114,h-.19])m.lathe(a,b,[[y,y<.06?.107:.058],[y+.02,y<.06?.091:.056]],gilt,5);
  }
}

export function supperFurniture(m,t,room){
  const f=room.finish;
  if(t.shape==='table')table(m,t,f);
  else if(t.shape==='bench')bench(m,t,f);
  else if(t.shape==='chair'){
    if(room.place.kind==='steakhouse'||f.supper==='palais'||f.supper==='yacht')clubSeat(m,t);
    else bentwood(m,t,f);
  }else return supperCabinet(m,t,f);
  return true;
}
