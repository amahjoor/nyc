import {ALLOY,BRICK,LIMESTONE,iron,trim,chalk} from './core-materials.js';

const brass=0xc8a46a,ink=0x27292a,stone=0xe4dbcc;

// Build around a real arched opening. Each of the strips follows the
// semicircle into the stone reveal, leaving uninterrupted sight lines.
export function fanlight(m,x,y,z,r,top,color,mat,frame=iron){
  const points=[];
  for(let i=0;i<=32;i++){
    const a=Math.PI*i/32;
    const point=(radius,depth)=>[x+Math.cos(a)*radius,y+Math.sin(a)*radius,z+depth];
    const p=point(r,0);
    points.push([p,[p[0],top,z]]);
  }
  m.loft(points,color,mat);
  m.loft(points.map(([p])=>[p,[p[0],p[1],z-.22]]),color,mat);
  m.loft(points.map(([p])=>[[p[0],p[1],z+.037],[x+(p[0]-x)*.958,y+(p[1]-y)*.958,z+.037]]),frame,0);
}

function cornice(m,w,y,color,depth=.54){
  for(const [dy,h,d] of [[-.36,.107,.69],[-.198,.215,.54],[0,.166,.83],[.125,.099,1]]){
    m.box(0,y+dy,.081,w+.15*d,h,d*depth,color,LIMESTONE);
  }
}

function grille(m,x,bottom,z,w,h,n,k,frame=ink,r=.049){
  for(let i=0;i<=n;i++)m.box(x+(i/n-.5)*w,bottom+h/2,z,r,h,.094,frame);
  for(let i=0;i<=k;i++)m.box(x,bottom+h*i/k,z,w,r,.097,frame);
}

function upper(m,glass,x,bottom,w,h,n=4){
  grille(m,x,bottom,.124,w,h,n,3);
  glass.box(x,bottom+h/2,.066,w,h,.014,0x32464f,7);
  m.box(x,bottom-.059,.104,w+.199,.138,.38,stone,LIMESTONE);
}

function foundry(kit,room){
  const {m,glass,lights,mark}=kit,w=room.width,d=room.depth;
  const brick=0x844536,r=2.278,span=5.87,base=2.68,h=6.045;
  for(const sign of [-1,1]){
    const end=span+r,edge=(w/2-end);
    m.box(sign*(w/2-edge/2),h*.5,.092,edge,h,.29,brick,BRICK);
    m.box(sign*span*.5,h*.5,.092,span-2*r,h,.29,brick,BRICK);
    const x=sign*(w*.5-.61);
    m.box(x,2.89,.481,.047,.061,.731,ink);
    m.box(x,2.47,.818,.071,.92,.817,ink);
    for(const a of [-1,1])mark(x+a*.05,2.49,.836,.51,a*Math.PI/2);
    grille(m,sign*span,0,.019,r*2,base,4,1,ink,.067);
  }
  for(const x of [-span,0,span]){
    fanlight(m,x,base,.232,r,h,brick,BRICK);
    m.box(x,base,.102,r*2,.105,.181,ink);
    for(let i=-3;i<=3;i++){
      const u=i*r/4,dy=Math.sqrt(r*r-u*u);
      m.box(x+u,base+dy*.5,.019,.038,dy,.072,ink);
    }
  }
  cornice(m,w,h+.081,brick,.51);
  m.box(0,6.66,.096,w,1.02,.269,brick,BRICK);
  for(const x of [-span,0,span]){
    upper(m,glass,x,7.21,4.49,2.15,8);
    m.box(x,8.29,-.27,4.54,2.21,.081,0x59656a);
    m.box(x,7.208,-.167,4.43,.052,.026,0x9e8a67);
  }
  for(const s of [-1,1]){
    m.box(s*span*.5,8.29,.076,span-4.49,2.21,.31,brick,BRICK);
    m.box(s*9.055,8.29,.076,1.886,2.21,.31,brick,BRICK);
  }
  m.box(0,9.89,.076,w,1.06,.31,brick,BRICK);cornice(m,w,10.43,brick);
  m.box(0,6.94,-d/2,w,.16,d,0xa77145,7);
  for(let z=-2;z>-d;z-=3.7){
    m.box(0,5.61,z,w,.143,.156,ink);
    m.box(0,6.72,z,w,.139,.175,ink);
    for(let j=0;j<16;j++){
      const u=w*(j/16-.5);
      m.rod([u,j%2?6.72:5.63,z],[u+w/16,j%2?5.63:6.72,z],.053,ink,0,.053,6);
    }
    for(let i=-2;i<=2;i++){
      const x=i*3.33;
      m.rod([x,5.63,z],[x,4.33,z],.019,ink,0);
      m.turn([[.29,0],[.21,.126],[.122,.176],[.096,.272],[0,.28]],0x353638,0,15,[x,4.17,z]);
      lights.rod([x,4.159,z],[x,4.174,z],.282,0xfff1da,0,.282,15,true);
    }
  }
  for(const s of [-1,1]){
    const x=s*6.31;
    m.rod([x,5.05,-.25],[x,5.05,-d],.419,trim,ALLOY,.419,22,true);
    for(let i=1;i<d;i+=1.43)m.rod([x,5.05,-i],[x,5.05,-i-.038],.43,iron,ALLOY,.43,18);
  }
  mark(0,3.66,.117,1.29);
}

function postOffice(kit,room){
  const {m,glass,mark,lights,screens}=kit,w=room.width;
  const brick=0xae8268,sand=0xb59c85;
  for(const s of [-1,1]){
    for(const x of [3.08,7.21])m.box(x*s,4.52,.098,1.487,9.04,.33,brick,BRICK);
    m.box(8.492*s,4.5,.088,1.135,9,.34,brick,BRICK);
    m.box(s*4.998,.416,.084,3.25,.84,.28,sand,LIMESTONE);
    m.box(s*4.998,3.697,.095,3.224,1.334,.328,brick,BRICK);
    m.box(s*4.998,.868,.16,3.396,.214,.45,sand,LIMESTONE);
    m.box(s*4.998,3.085,.16,3.36,.199,.407,sand,LIMESTONE);
    grille(m,s*5,.928,.056,3.156,2.041,1,1,ink,.095);
    m.box(s*2.056,1.774,.148,.424,3.552,.386,sand,LIMESTONE);
    m.box(s*2.176,.12,.171,.546,.242,.49,sand,LIMESTONE);
    m.box(s*1.149,4.561,.194,2.73,.189,.414,sand,LIMESTONE,0,-s*.428);
    m.box(s*1.125,2.64,.036,1.499,.068,.148,ink);
  }
  m.box(0,3.492,.099,4.6,1.785,.266,sand,LIMESTONE);
  m.box(0,3.979,.139,5.258,.181,.452,sand,LIMESTONE);
  m.box(0,4.93,.088,w,1.214,.25,brick,BRICK);
  m.loft([[[-2.57,4.017,.26],[0,5.14,.26]],[[2.57,4.017,.26],[0,5.14,.26]]],sand,0);
  screens.caption('PRINCE STREET','#4e3c2b','#b9a28e')(0,3.451,.253,2.83,.534);
  for(const x of [-5,0,5])upper(m,glass,x,5.438,x?3.071:4.81,2.64,x?3:5);
  m.box(0,8.614,.083,w,1.096,.389,brick,BRICK);
  for(let i=-22;i<=22;i++)m.box(i*.4,8.532,.351,.164,.257,.267,sand);
  cornice(m,w,8.989,sand,.757);
  mark(0,2.024,.171,.8);
  const d=room.depth;
  m.box(0,6.979,-d/2,w,.15,d,0xe6e6e4);
  lights.box(0,6.878,-9,5.26,.038,13,0xd0e5f1);
  for(let z=3;z<=15;z+=1.47)m.box(0,6.824,-z,5.34,.101,.062,trim,ALLOY);
  for(let i=-1;i<=1;i++)m.box(i*2.58,6.823,-9,.091,.108,13,trim,ALLOY);
}

export function clockFace(kit,x,y,z,r,angle=0){
  const {m,lights}=kit;
  const s=Math.sin(angle),c=Math.cos(angle);
  const p=(u,v,d)=>[x+c*u+s*d,y+v,z-s*u+c*d];
  lights.rod(p(0,0,-.031),p(0,0,.02),r,0xffeed0,0,r,32,true);
  m.turn([[r*.95,.046],[r,.074],[r*1.1,.035],[r*1.1,-.066]],brass,ALLOY,32,[x,y,z],[s,0,c]);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,u=Math.sin(a)*r,v=Math.cos(a)*r;
    m.rod(p(u*.736,v*.736,.029),p(u*.884,v*.884,.029),r*.032,ink,0,r*.032,5);
  }
  for(const [u,v] of [[-.396,.349],[.657,.218]])m.rod(p(0,0,.041),p(r*u,r*v,.041),.033*r,ink,0,.014*r,5);
}

function bank(kit,room){
  const {m,glass,lights,mark}=kit,w=room.width,d=room.depth;
  const marble=0xd8d4ce,cap=0xeeeae4;
  for(let i=-3;i<=3;i++){
    const x=i*3.25;
    if(i){
      m.box(x,.53,.086,2.32,1.06,.33,marble,LIMESTONE);
      grille(m,x,1.068,.173,2.238,3.936,3,4,ink,.072);
      m.box(x,4.292,.255,2.249,.163,.129,ink);
      m.box(x,5.959,.092,2.35,1.958,.35,marble,LIMESTONE);
      for(let k=-1;k<=1;k++)m.turn([[.153,.043],[.21,.105],[.284,.06],[.306,0]],cap,0,12,[x+k*.677,5.919,.265],[0,0,1]);
    }else{
      m.box(0,4.836,.144,2.55,4.191,.42,marble,LIMESTONE);
      m.box(0,3.545,.203,2.886,.188,.567,cap,LIMESTONE);
      const arch=[];
      for(let i=0;i<=24;i++){
        const a=Math.PI*i/24;
        arch.push([[1.334*Math.cos(a),3.567+.621*Math.sin(a),.477],[1.481*Math.cos(a),3.567+.791*Math.sin(a),.496]]);
      }
      m.loft(arch,cap,0);
      clockFace(kit,0,5.732,.355,.529);mark(0,3.176,.432,.595);
    }
    upper(m,glass,x,6.962,2.315,2.386,3);
    m.box(x,8.166,-.154,2.325,2.461,.072,0x53524c);
    for(const s of [-1,1]){
      m.box(x+s*1.384,4.955,.182,.49,9.934,.486,marble,LIMESTONE);
      for(const [y,h] of [[.411,.82],[.955,.27],[9.538,.35],[9.781,.205]])
        m.box(x+s*1.384,y,.202,.59,h,.651,cap,LIMESTONE);
    }
  }
  for(const s of [-1,1])m.box(s*11.687,4.81,.119,.634,9.62,.54,marble,LIMESTONE);
  m.box(0,9.962,.064,w,1.16,.48,cap,LIMESTONE);
  cornice(m,w,10.468,marble,1.099);
  for(let i=-26;i<=26;i++)m.box(i*.448,10.988,.142,.172,.807,.29,cap,LIMESTONE);
  m.box(0,11.409,.142,w,.244,.432,marble,LIMESTONE);
  m.box(0,6.82,-d/2,w,.209,d,cap);
  for(let i=-5;i<=5;i++)m.box(i*2.218,6.625,-d/2,.178,.244,d,chalk);
  for(let b=0;b<=d;b+=2.12)m.box(0,6.624,-b,w,.242,.179,chalk);
  for(const x of [-7,0,7])for(const z of [-3.89,-8.33]){
    m.rod([x,6.72,z],[x,4.722,z],.028,brass,ALLOY);
    m.turn([[.876,.02],[.975,0],[.97,.222],[.896,.24]],brass,ALLOY,32,[x,4.46,z]);
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10,u=x+.928*Math.sin(a),v=z+.928*Math.cos(a);
      if(i%5===0)m.rod([x,5.62,z],[u,4.59,v],.016,brass);
      lights.rod([u,4.504,v],[u,4.912,v],.069,0xfff2d7,0,.082,8,true);
    }
  }
}

function warehouse(kit,room){
  const {m,lights,screens,mark}=kit,w=room.width;
  const painted=0xe7decc;
  for(let k=0;k<3;k++){
    const h=k*4.28;
    for(let i=-3;i<=3;i++){
      const x=i*5.041;
      if(i||k)grille(m,x,h+.185,.035,4.489,3.116,6,4,0x41433e);
      else mark(0,2.734,.208,.84);
      m.box(x,h+3.792,.093,5.043,.979,.353,painted,LIMESTONE);
      for(let j=-1;j<=1;j++)m.box(x+j*.921,h+3.891,.303,.216,.211,.044,0xb69e83,0,0,.786);
    }
    for(let i=0;i<8;i++)m.box((i-3.5)*5.041,h+2.128,.117,.579,4.282,.448,painted,LIMESTONE);
  }
  cornice(m,w,12.98,painted,.928);
  for(const x of [-5.32,0,5.32]){
    m.box(x,15.272,-.42,.172,5.039,.183,iron);
    m.rod([x,12.84,-4.6],[x,16.26,-.44],.077,iron,0);
  }
  m.box(0,16.773,-.185,15,5.123,.238,iron);
  screens.other(0,16.773,-.047,14.842,4.98);
  m.box(0,12.991,-room.depth/2,w,.194,room.depth,chalk);
  for(let i=-8;i<=8;i++)lights.box(i*1.945,3.625,.302,1.617,.04,.023,0xfff3dc);
}

export const masonry={foundry,post:postOffice,bank,warehouse};
