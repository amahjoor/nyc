import {CUBE,HELIX} from './core-layout.js';
import {ALLOY,STONE,trim,chalk} from './core-materials.js';

const ice=0xacced6;

export function fifthAvenue(kit,room){
  const {m,lights,glass,mark}=kit;
  const {r,half,rise:y,b,count,sweep}=HELIX;
  const inner=r-half,outer=r+half,edge=CUBE/2;
  const p=(a,radius,h)=>[-Math.cos(a)*radius,h,-b-Math.sin(a)*radius];
  const t=2*Math.PI;
  // From the bridge beside the lift, walk down around the central drum.
  // Cut the exact arc out of the plaza. The entrance quadrant is solid.
  const plaza=[],fascia=[];
  for(let i=0;i<=96;i++){
    const a=t*i/96,limit=edge/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));
    const h=i<=72?outer+.038:0;
    if(i===73)plaza.push([p(sweep,0,y),p(sweep,edge,y)]);
    plaza.push([p(a,h,y),p(a,limit,y)]);
    if(i<=72)fascia.push([p(a,h,y+.036),p(a,h,y-.367)]);
  }
  m.loft(plaza,0xd0d0cc,STONE);
  m.loft(fascia,trim,ALLOY);
  const centre=[0,0,-b];
  m.turn([[1.161,.01],[1.161,y+2.51],[1.053,y+2.645],[0,y+2.645]],trim,ALLOY,72,centre);
  for(const h of [.061,2.412,y+.08,y+2.37]){
    m.turn([[1.162,h],[1.199,h+.02],[1.199,h+.041],[1.162,h+.061]],0x666b6f,ALLOY,56,centre);
  }
  for(const h of [0,y])for(const u of [-.51,0,.51]){
    const z=-b+Math.sqrt(1.161**2-u*u);
    m.rod([u,h+.083,z],[u,h+2.39,z],.009,0x53585c);
  }
  for(let i=0;i<count;i++){
    const start=i*sweep/count,end=(i+1)*sweep/count,top=y*(1-(i+1)/count);
    const cut=(a,d)=>[p(a,inner,top+d),p(a,outer,top+d)];
    m.loft([cut(start,0),cut(end,0)],0xcbd4d2,ALLOY);
    m.loft([cut(start,0),cut(start,y/count)],trim,ALLOY);
    m.loft([cut(end,-.079),cut(start,-.079)],chalk,0);
    m.loft([cut(start,.003),cut(start+.016,.003)],0x62696a,0);
    for(const rad of [inner,outer]){
      const point=(a,h)=>p(a,rad,h);
      m.loft([[point(start,top-.094),point(start,top+.009)],[point(end,top-.094),point(end,top+.009)]],trim,ALLOY);
      const post=a=>[point(a,y*(1-a/sweep)-.194),point(a,y*(1-a/sweep)+1.001)];
      glass.loft([post(start),post(end)],ice,2);
      m.rod(post(start)[1],post(end)[1],.039,trim,ALLOY,.039,9);
      if(i%2===0)m.rod(...post(start),.019,trim,ALLOY,.019,6);
    }
  }
  // Perimeter glass rail and a return over the last tread.
  function screen(u,v){
    const a=[u[0],u[1]+1.098,u[2]],b=[v[0],v[1]+1.098,v[2]];
    m.rod(a,b,.03,trim);
    glass.loft([[u,a],[v,b]],ice,1);
  }
  for(let i=0;i<48;i++)screen(p(i*sweep/48,outer+.079,y),p((i+1)*sweep/48,outer+.079,y));
  screen(p(sweep,outer+.079,y),p(sweep,1.16,y));
  screen(p(0,inner,y),p(0,1.16,y));
  for(const s of [-1,1]){
    m.box(s*(room.width/2+edge)*.5,y-.217,-b,room.width/2-edge,.43,CUBE,chalk,STONE);
    glass.box(s*edge,y+edge,-b,.027,CUBE,CUBE,ice);
    for(const a of [-edge/3,edge/3]){
      m.box(s*edge,y+edge,a-b,.034,CUBE,.034,trim,ALLOY);
      for(let j=1;j<=3;j++)
        m.box(s*edge,y+j*2.68,a-b,.064,.107,.158,trim,ALLOY);
    }
    for(const z of [0,-CUBE]){
      m.box(s*edge,y+edge,z,.051,CUBE,.051,trim,ALLOY);
      m.box(s*edge/3,y+edge,z,.04,CUBE,.032,trim,ALLOY);
      m.box(0,y+CUBE,z,CUBE,.045,.082,trim,ALLOY);
      m.box(0,y+.064,z,CUBE,.123,.062,trim,ALLOY);
    }
    for(let i=0;i<3;i++){
      const x=s*(edge+2.14+i*2.39);
      for(const z of [-1.4,-4.019,-6.638,-9.257]){
        const centre=[x,y-.002,z];
        m.turn([[.65,0],[.693,.025],[.79,.017],[.8,0]],trim,ALLOY,28,centre);
        if(i===1 && z< -4.1)m.turn([[.69,0],[.673,.241],[.551,.398],[.322,.475],[0,.496]],trim,ALLOY,32,centre);
        else lights.turn([[.67,.021],[0,.021]],0xfffaeb,0,28,centre);
      }
    }
  }
  for(const i of [-1,0,1]){
    const x=i*edge*2/3;
    glass.box(x,y+CUBE,-b,edge*2/3,.028,CUBE,ice);
    glass.box(x,y+edge,-CUBE,edge*2/3,CUBE,.021,ice);
  }
  for(const u of [-1,1]){
    m.box(u*edge/3,y+CUBE,-b,.045,.089,CUBE,trim,ALLOY);
    m.rod([u*.332,y+CUBE,-1.58],[u*.332,y+7.176,-1.58],.009,trim);
  }
  mark(0,y+6.57,-1.58,2.692);
  // Luminous discs and coved acoustic panels across the sales floor.
  const w=room.width,d=room.depth;
  m.box(0,y-.214,-(d+CUBE)/2,w,.426,d-CUBE,chalk);
  m.box(0,(y-.433)/2,.058,w,y-.43,.11,0xe5dfd2,STONE);
  for(let i=-4;i<=4;i++)for(let j=0;j<11;j++){
    const x=i*2.863,b=1.457+j*2.872;
    if(b<CUBE+1.39 && Math.abs(x)<edge+1.394)continue;
    const center=[x,y-.43,-b];
    m.turn([[1.426,0],[1.21,-.111],[.891,-.135],[.634,-.101],[.53,-.047]],0xfafaef,0,20,center);
    lights.turn([[0,-.047],[.541,-.047]],0xfffcef,0,20,center);
  }
  for(const x of [-5.331,5.331])for(const z of [-10.785,-19.34]){
    m.turn([[.438,0],[.338,.082],[.338,4.31],[.451,4.53],[.734,4.669],[.98,4.76]],trim,ALLOY,32,[x,0,z]);
  }
}
