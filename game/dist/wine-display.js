import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';

const paper=0xf4e5c8,dark=0x221f1b,gold=0xc49558,pine=0xb08756;
const bodies=[0x270e0f,0x191318,0x2d1915,0x35422a,0x49572b,0x93743a,0x1d3424,0x23291c,0x9a5034,
  0x8d492c,0x63280c,0x532b14,0x1d4448,0x36251f,0x582919,0x381c17];
const labels=[7,6,2,7,3,7,2,6,5,14,3,11,4,6,2,12];
const foils=[0x8d1427,0xd4aa62,0x201a24,0x182b27,0xd5bd97,0x9b772f,0x315142,0xe4cda0];
const ids=[[0,1,2],[3,4,5],[6,7,4],[8,9,0],[10,11,12],[13,14,15]];
const select=(stock,j)=>ids[stock][j%3];

// Five rings and a small capsule. The paper is curved and reads the
// right way round even in a mirrored floor plan. The neck, the gaps in
// the stock and the shoulder silhouette remain geometry at every angle.
export function bottle(m,f,u,v,y,id,near=false,sign=1,label=labels[id]){
  const color=bodies[id],foil=foils[id%8];
  const sparkling=id===6||id===7,heavy=id>9 && id<14;
  const h=(heavy?.244:sparkling?.308:.29)+(id%4)*.009;
  const r=heavy?.049:sparkling?.047:.041;
  const shoulder=heavy?.16:id%3===2?.148:.194;
  const stem=heavy?.023:.016;
  const peak=h-(heavy?.047:.068);
  const n=near?10:6;
  f.lathe(u,v,[[y,r*.875],[y+.014,r],[y+shoulder,r],[y+peak,stem],[y+h-.018,stem]],color,10,n,false);
  f.lathe(u,v,[[y+h-(sparkling?.066:.036),stem+.002],[y+h,stem+.003]],foil,5,6);
  const top=near?.044:.04;
  const surface=(a,t)=>{
    const angle=m.right*(1-2*a)*1.124;
    return f.point(u+sign*Math.sin(angle)*(r+.002),v+sign*Math.cos(angle)*(r+.002),y+top+(shoulder-top-.019)*t);
  };
  const cuts=near?5:3;
  for(let j=0;j<cuts;j++){
    const a=j/cuts,b=(j+1)/cuts;
    m.quad(surface(a,0),surface(b,0),surface(b,1),surface(a,1),paper,0,label,a,b);
  }
}

function bay(m,f,t,room){
  const {box,point,width:w,depth:d}=f;
  const {h,stock,cold}=t;
  const finish=room.finish;
  const high=h>2.24,top=h-.104;
  const c=cold?0x343532:finish.feature,lip=cold?0x989d9e:finish.metal;
  const bright=cold?0xd9eeff:finish.merchant==='pop'?0xfff4d9:0xffd398;
  box(0,-d/2+.043,w,.076,h,.0,dark,1);
  box(0,.012,w-.047,d-.034,.112,.01,dark,4);
  box(0,0,w,d,.211,.077,c,1);
  for(const sign of [-1,1]){
    box(sign*(w*.5-.022),0,.042,d,h-.023,.022,c,1);
    box(sign*(w*.5-.022),d*.5,.015,.006,h-.187,.121,lip,5);
  }
  box(0,0,w,d,.107,top,c,1);
  box(0,d*.5+.002,w,.009,.014,top+.014,lip,5);
  const rows=high?5:4,dy=(top-.256)/rows;
  const depth=d/2-.089;
  for(let j=0;j<rows;j++){
    const y=.27+j*dy;
    const unit=cold || (j+stock)%4!==0;
    // A strip under the shelf over a darker, graduated backing.
    const p=(s,h)=>point(s*(w*.5-.026),-d/2+.086,h);
    m.quad(p(-1,y),p(1,y),p(1,y+dy),p(-1,y+dy),0x332820,0,-1,0,1,
      cold?0xdce9ec:unit?0xb47c44:0x87562e);
    box(0,0,w-.029,d,.038,y-.038,c,1);
    box(0,d/2,w-.065,.011,.012,y-.012,lip,5);
    box(0,d*.15,w-.085,.022,.013,y+dy-.055,bright,7);
    const pitch=finish.merchant==='pop'?.125:high?.142:.156;
    const n=Math.floor((w-.126)/pitch),step=(w-.126)/n;
    const order=t.face[0]?stock:(stock+j)%6;
    const lot=(finish.seed+(stock*57+j)*19)>>>0;
    const skip=lot%3===0?lot%n:-1;
    for(let i=0;i<n;i++){
      if(i===skip)continue;
      const q=lot+Math.floor(i/(2+lot%3));
      const id=select(order,q);
      const u=(i-(n-1)/2)*step;
      bottle(m,f,u,depth-((i+q)%4)*.008,y,id);
      if(i%3===1){
        box(u,d*.5+.009,.085,.008,.041,y-.046,paper,0);
        box(u,d*.5+.014,.048,.004,.009,y-.027,dark);
      }
    }
  }
  if(cold){
    for(const side of [-1,1]){
      box(side*.016,d*.5+.028,.031,.034,h-.241,.126,dark,5);
      box(side*.052,d*.5+.063,.014,.032,.341,.966,0xc9ccd0,5);
    }
  }
}

function casework(m,f,t,finish){
  const {box,point,width:w,depth:d}=f,y=t.h;
  const wood=t.color;
  const hardware=finish.metal;
  box(0,0,w-.112,d-.088,.074,.016,dark,4);
  box(0,0,w-.045,d-.051,y-.15,.073,wood,1);
  box(0,0,w,d,.085,y-.085,wood,1);
  for(const side of [-1,1]){
    const v=side*(d*.5-.025);
    box(0,v,w-.068,.032,.022,y-.121,hardware,5);
    box(0,v,w-.068,.032,.026,.097,hardware,5);
    const n=Math.max(1,Math.round(w/.49));
    for(let i=0;i<=n;i++)box((i/n-.5)*(w-.098),v,.034,.024,y-.218,.108,wood,1);
    if(!t.trough || side<0)continue;
    // The same label family is stamped into boards at the end of a bin.
    const p=(s,h)=>point(-m.right*.115*s,d/2-.002,h);
    m.quad(p(-1,y-.426),p(1,y-.426),p(1,y-.196),p(-1,y-.196),0xd6af79,1,labels[select(t.stock,1)]);
  }
}

function cases(m,f,t,finish){
  const {width:w,depth:d,box}=f,y=t.h;
  casework(m,f,t,finish);
  const twoSided=d>.64;
  const n=Math.max(1,Math.round(w/.497)),span=(w-.08)/n;
  for(const s of twoSided?[1,-1]:[1]){
    const depth=twoSided?d/2-.033:d-.076;
    const v=twoSided?s*d*.25:0;
    for(let i=0;i<n;i++){
      const u=(i-(n-1)/2)*span;
      const id=select((i+t.stock+Number(s>0)*3)%6,i);
      box(u,v,span-.025,depth,.023,y,pine,1);
      box(u,v,span-.058,depth-.04,.015,y+.022,dark,4);
      for(const sign of [-1,1]){
        box(u+sign*(span/2-.021),v,.018,depth,.128,y,pine,1);
        for(let j=0;j<2;j++)
          box(u,v+sign*(depth*.5-.014),span-.038,.018,.054,y+j*.069,pine,1);
      }
      const across=Math.max(1,Math.floor((span-.059)/.113));
      const rows=Math.max(1,Math.min(3,Math.floor((depth-.024)/.122)));
      for(let k=0;k<rows;k++)for(let j=0;j<across;j++){
        if(k===rows-1 && (i+j+id)%7===3)continue;
        const x=u+(j-(across-1)/2)*.113;
        bottle(m,f,x,v+s*((rows-1)/2-k)*.121,y+.037,id,k===0,s);
      }
      const front=v+s*depth/2;
      box(u,front,.152,.014,.098,y+.061,paper);
      box(u,front+s*.008,.091,.003,.013,y+.122,dark);
      box(u,front+s*.008,.055,.003,.013,y+.084,0xa52a30);
    }
  }
}

function desk(m,f,t,finish,room){
  const {box,width:w,depth:d,point}=f;
  const {oak,feature,metal}=finish;
  casework(m,f,t,finish);
  box(0,0,w+.003,d+.003,.036,t.h-.035,finish.merchant==='cobalt'?0xdddace:oak,2);
  const {screen}=t;
  if(screen){
    const u=(screen.a-t.a)*t.face[1]-(screen.b-t.b)*t.face[0];
    const span=Math.max(screen.w,screen.d);
    for(const sign of [-1,1]){
      box(u+sign*(span*.5-.012),d*.5-.028,.029,.034,screen.h,t.h,metal,5);
      box(u+sign*(span*.5-.012),d*.5-.062,.085,.122,.034,t.h,feature,5);
    }
    box(u,d*.5-.028,span,.036,.028,t.h+screen.h-.025,metal,5);
    const side=Math.sign(u);
    const till=room.register;
    for(let i=0;i<3;i++){
      const x=side*(w*.5-.144-i*.138);
      const [a,b]=point(x,.12);
      if(!till||Math.hypot(till.a-a,till.b-b)>.364)
        bottle(m,f,x,.12,t.h,select(i,i),true);
    }
    // Paper carriers folded beside the drawer.
    const x=side*(w*.5-.229);
    for(let i=0;i<4;i++)box(x+i*.006,-.122,.261,.253,.012,t.h+i*.013,0xbf915c,3);
  }
}

export function merchantFixture(m,t,room){
  const f=fixtureFrame(m,t);
  if(t.shape==='wineBay')bay(m,f,t,room);
  else if(t.shape==='wineBin'||t.shape==='wineIsland')cases(m,f,t,room.finish);
  else if(t.shape==='serviceDesk')desk(m,f,t,room.finish,room);
  else return false;
  return true;
}

export function wineLights(m,room){
  const {merchant,oak,metal}=room.finish;
  if(room.light.strip){
    for(const side of [-1,1])
      m.box(side*room.width*.26,room.depth*.5,.091,room.depth-.883,.018,2.93,0xfffbee,7);
    return;
  }
  const beam=merchant==='reserve'||merchant==='cellar';
  if(beam){
    for(let z=.38;z<room.depth;z+=3)m.box(0,z,room.width,.169,.158,2.898,oak,1);
    for(const sign of [-1,1])m.box(sign*room.width*.397,room.depth*.5,.162,room.depth,.146,2.916,oak,1);
  }
  if(merchant==='vine'){
    // Rhythm of an illuminated ribbed ceiling in a low, deep storefront.
    for(let z=.577;z<room.depth;z+=.475)m.box(0,z,room.width,.042,.123,2.929,oak,1);
  }
  for(const sign of [-1,1]){
    for(let b=1.5;b<room.depth-.05;b+=3){
      hangingLamp(m,sign*room.width*.24,b,room.light.height,beam?'drum':'globe',dark,metal);
    }
  }
}
