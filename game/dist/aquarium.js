import {displayPose} from './display-motion.js';

const carbon=0x1d2c2e,steel=0x829190;
const scale=[[0xfe8b2b,0xd0461c],[0xfbd553,0xcf6a2a],[0x93e4db,0x2a99d3],
  [0xf2ede1,0xbc5124],[0x4389cf,0xf4c643],[0xe7bc56,0xf36850]];
const fern=[0x61ad40,0x338449,0x23865c,0x7fb948];

function swimmer(m,f,mark,up,type){
  const pose=displayPose(mark,0),[body,fin]=scale[type];
  const deep=type%3===1,stretch=deep?1.35:.88;
  const p=(x,v,y)=>{
    const {x:u,z,c,s,beat}=pose;
    v+=beat*Math.min(0,x-.027)**2;
    return f.point(u+c*x-s*v,z+s*x+c*v,up+pose.lift+y*stretch);
  };
  const ring=(x,r,h=r*1.62)=>Array.from({length:8},(_,i)=>{
    const a=i*Math.PI/4;
    return p(x,r*Math.cos(a),h*Math.sin(a));
  });
  const tail=ring(-.065,.007),hip=ring(-.034,.018),middle=ring(.006,.024);
  m.skin([tail,hip,middle,ring(.037,.021),ring(.061,.011),ring(.072,.003)],body,6);
  m.skin([tail,ring(-.078,.004,.019),ring(-.112,.002,.041)],fin,6);
  m.quad(p(-.047,0,.019),p(.019,0,.029),p(.009,0,.053),p(-.026,0,.055),fin,6);
  m.quad(p(-.046,0,-.02),p(.007,0,-.032),p(-.003,0,-.045),p(-.023,0,-.049),fin,6);
  if(type%2===0){
    for(const x of [.002,-.026]){
      const r=x>0?.025:.021;
      m.skin([ring(x,r),ring(x+.008,r)],type===4?0x192c53:0xffebbc,6,false);
    }
  }
  for(const s of [-1,1]){
    m.quad(p(.021,.016*s,0),p(-.018,.034*s,-.002),p(-.017,.035*s,-.018),p(.01,.017*s,-.013),fin,6);
    m.rod(p(.045,.013*s,.008),p(.045,.022*s,.008),.008,carbon,6,.006,6);
    m.rod(p(.047,.022*s,.009),p(.047,.024*s,.009),.002,0xffebcd,7,.002,4);
  }
}

function plantedBed(m,f,t,up,span){
  const {width:w,point,lathe}=f,n=Math.max(3,Math.floor(w/.293));
  for(let i=0;i<n;i++){
    const x=(i+.5-.5*n)*(w-.133)/n;
    const id=t.more.seed+7*i;
    const r=.061+.013*(id%4);
    lathe(x,-.168,[[up,r],[up+.04,r*.918],[up+.051+r*.54,r*.413]],i%2?0x6e6c5d:0x948874,2,7);
    for(let j=-3;j<=3;j++){
      const phase=id%15+j*1.46;
      const length=span*(.294+.437*(1+Math.sin(phase))*.5);
      const leaf=(k,s)=>{
        const wave=Math.sin(phase+k*5)*k*.033;
        const u=x+wave+j*(.009+k*.021)+s*.029*Math.sin(k*Math.PI);
        return point(u,-.204+.017*Math.cos(phase+3*k),up+k*length);
      };
      for(let a=0;a<4;a++)m.quad(leaf(a/4,-1),leaf(a/4,1),
        leaf((a+1)/4,1),leaf((a+1)/4,-1),fern[(id+j+4)%4],6);
    }
  }
  for(let k=0;k<Math.floor(w*16);k++){
    const u=(k/Math.floor(w*16)-.5)*(w-.19),r=.017+.004*(k%4);
    lathe(u,.028+.166*Math.cos(2.5*k),[[up,r],[up+.015,r*.63]],k%3?0xc9b390:0x867364,2,5);
  }
}

// Opaque habitat, pane reflections and moving fish all follow the same
// facing, including shallow tanks on corner window sills.
export function aquarium(m,f,t,finish,crystal,marks){
  const {width:w,depth:d,box,point}=f,seed=t.more.seed;
  const low=t.h<1,base=low?.248:.788,top=t.h-.086,up=base+.083,span=top-up;
  const edge=d/2-.036,back=.034-d/2;
  box(0,0,w-.086,d-.058,.091,.004,carbon,4);
  box(0,0,w-.029,d-.037,base-.082,.082,finish.wood,1);
  if(!low){
    box(0,edge+.021,.009,.007,.64,.093,carbon,5);
    for(const s of [-1,1])box(s*.074,edge+.033,.023,.035,.175,base-.294,steel,5);
  }
  box(0,0,w,d,.066,base-.042,t.color,5);
  box(0,0,w-.04,d-.047,.059,base+.024,0xc2ae80,4);
  box(0,0,w,d,.086,top,t.color,5);
  box(0,0,w-.089,d-.131,.013,top-.013,0x86dfee,7);
  const glow=seed%2?0x32777e:0x285d78;
  m.quad(point(-w/2,back,up),point(w/2,back,up),point(w/2,back,top),point(-w/2,back,top),
    0x0c2639,7,-1,0,1,glow);
  for(const s of [-1,1]){
    const x=s*(w/2-.026);
    box(x,edge,.045,.049,top-base,base,carbon,5);
    box(x,back,.045,.054,top-base,base,carbon,5);
    crystal.quad(point(x,back,base),point(x,edge,base),point(x,edge,top),point(x,back,top),steel,13);
  }
  crystal.quad(point(-w/2,edge,base),point(w/2,edge,base),point(w/2,edge,top),point(-w/2,edge,top),steel,13);
  box(0,edge,w-.045,.008,.013,top-.043,0x91d1d7,6);
  box(0,edge,w-.041,.012,.033,top-.031,carbon,5);
  plantedBed(m,f,t,up,span);
  const n=Math.min(low?3:6,Math.max(2,Math.floor(w/.268)));
  // Neighbours heading the same way are separated along their lap.
  // Set opposite currents at different depths in the water column.
  const run=w-.525,radius=.078,loop=run*2+Math.PI*2*radius;
  const levels=Math.min(n,low?2:3);
  for(let j=0;j<n;j++){
    const lane=j%levels,phase=.74*(seed%25)+j*2.4;
    const offset=loop*((j<levels?0:.41)+.614*lane+(seed%40)*.025);
    const speed=(.117+.026*((lane+seed)%4))*(lane%2===1?-1:1);
    const mark={a:t.a,b:t.b,face:t.face,run,radius,phase,offset,speed,swim:1.51+.24*(j%4),start:m.mark()};
    const height=up+.14+(span-.28)*lane/(levels-1);
    swimmer(m,f,mark,height,(seed+j)%scale.length);
    mark.end=m.mark();marks.push(mark);
  }
}
