// Dressing for the free stretch of a pastry counter. Longitudinal
// distances start at the centre and increase toward the till. The
// kitchen's board and both collection points stay clear for hands.
import {Color} from './vendor/three.module.min.js';
import {fixtureFrame} from './room-model.js';

const inox=0xb6b8af,cream=0xfff2d8,bronze=0xb48a51,brown=0x6d3724,ink=0x392724;
const tau=2*Math.PI;
export function counterDisplay(room){
  const {bar,ice,bagels}=room.finish;
  const {a,b,face:[da,db]}=bar;
  const board=room.kitchen?.stations.find(s=>s.kind==='board');
  const pickup=room.kitchen?.pickup;
  if(!board || !pickup?.length)return [];
  const along=t=>(t.a-a)*db-(t.b-b)*da;
  const start=along(board)+.331;
  let edge=Math.min(...pickup.map(along))-.351;
  const row=[];
  function place(kind,width,depth,v){
    if(edge-width<start)return;
    row.push({kind,u:edge-width/2,v,width,depth});
    edge-=width+.129;
  }
  // Small shops have just the supplies that fit. A longer marble
  // counter leaves room for a full sample display near the cold well.
  if(ice)place('cones',.413,.248,-.126);
  else place('stand',.34,.34,-.101);
  place('supplies',.384,.214,-.138);
  if(ice)place('toppings',.637,.283,-.086);
  else if(bagels)place('bagels',.478,.237,-.11);
  else place('stand',.34,.34,-.147);
  return row;
}

// Tiny contact gradients use the same marble surface and illumination
// as the counter, so only the occlusion darkens the lower edge.
function marbleContact(m,{point},top,paint){
  const dark=new Color(paint).multiplyScalar(.32);
  return function foot(u,v,w,d,r,fade){
    function at(i,spread){
      const a=(Math.floor(i/4)+(i%4)/3)*Math.PI*.5;
      return point(u+(i<4||i>=12?1:-1)*(w/2-r)+Math.cos(a)*(r+spread),
        v+(i<8?1:-1)*(d/2-r)+Math.sin(a)*(r+spread),top+.0007);
    }
    for(let i=0;i<16;i++){
      const j=(i+1)%16;
      m.quad(at(i,-.006),at(j,-.006),at(j,fade),at(i,fade),dark,2,-1,0,1,paint);
    }
  };
}

function contact(m,frame,top,{kind,width,depth},paint){
  const foot=marbleContact(m,frame,top,paint);
  if(kind==='supplies'){
    for(const [u,v] of [[-.13,-.022],[.003,.017],[.129,0]])foot(u,v,.114,.114,.056,.017);
  }else if(kind==='stand')foot(0,0,.173,.173,.086,.026);
  else foot(0,0,width-.008,depth-.012,.038,.022);
}

function coneRack(m,frame,h,f,seed){
  const {lathe,rod,rounded,point}=frame;
  const trim=f.fountain?inox:bronze;
  // The tips pass through three wire collars above a glazed drip tray.
  rounded(0,0,.402,.23,.009,h,.04,ink);
  rounded(0,0,.405,.238,.025,h+.007,.035,trim,5);
  rounded(0,0,.387,.217,.009,h+.025,.029,f.feature,6);
  for(const sign of [-1,1]){
    rod([sign*.181,0,h+.032],[sign*.181,0,h+.142],.007,trim,5);
    lathe(sign*.181,0,[[h+.034,.023],[h+.05,.012],[h+.063,.007]],trim,5);
    for(const v of [-.044,.044])rod([sign*.181,0,h+.138],[sign*.181,v,h+.138],.004,trim,5);
  }
  for(const v of [-.044,.044])rod([-.181,v,h+.138],[.181,v,h+.138],.004,trim,5);
  for(let i=0;i<3;i++){
    const x=(i-1)*.115;
    lathe(x,0,[[h+.135,.043],[h+.141,.043],[h+.141,.025],[h+.136,.025]],trim,5,14,false);
    const base=h+.049,n=2+((seed+5*i)%3);
    const color=[0xe8a95b,0x9d512d,0xd98a47][(seed+i)%3];
    lathe(x,0,[[base,.002],[base+.154,.042]],color,9,18,false);
    // Crossed ribbons follow the taper. The bottom of the waffle is
    // out of sight behind the stand, so stop the lattice short there.
    const p=(angle,y)=>point(x+(.0026+.261*y)*Math.cos(angle),(.0026+.261*y)*Math.sin(angle),base+y);
    for(let j=0;j<10;j++)for(const sign of [-1,1]){
      const at=(k,d)=>p(tau*j/10+sign*k*.38+d,.055+k*.012);
      for(let k=0;k<8;k++)m.quad(at(k,0),at(k,.098),at(k+1,.098),at(k+1,0),0xffca72,9);
    }
    for(let j=0;j<n;j++){
      const y=base+.152+j*.028;
      lathe(x,0,[[y-.026,.035],[y,.042],[y+.004,.044],[y+.008,.043],[y+.008,.038]],j%2?0xf0b45e:color,9,14,false);
      if(j===n-1){
        lathe(x,0,[[y+.008,.038],[y-.012,.031],[y-.057,.019],[y-.087,.002]],brown,9,14,false);
      }
    }
    // A folded liner in the stack nearest the till.
    if(i===2){
      lathe(x,0,[[base+.031,.012],[base+.124,.037],[base+.131,.038]],cream,6,14,false);
      lathe(x,0,[[base+.108,.0338],[base+.117,.0362]],f.feature,6,14,false);
    }
  }
}

function supplies(m,frame,h,f,seed){
  const {lathe,rod,point}=frame;
  // Different stack heights leave a few paper rims showing above
  // each holder. The top cup has an inner wall and a recessed floor.
  for(let i=0;i<2;i++){
    const x=-.13+.133*i,z=i===1?.017:-.022;
    const n=3+(seed+i*5)%8;
    lathe(x,z,[[h,.059],[h+.006,.061],[h+.012,.055],[h+.101,.055],[h+.104,.054]],inox,5);
    lathe(x,z,[[h+.021,.0555],[h+.082,.0555]],i?f.seat:f.feature,6,12,false);
    for(let j=0;j<n;j++){
      const lip=h+.122+j*.009;
      lathe(x,z,[[lip-(j?.009:.022),.043],[lip,.045],[lip+.004,.048],[lip+.007,.046],[lip+.007,.043]],cream,6,12,false);
    }
    const y=h+.12+n*.009;
    lathe(x,z,[[y,.043],[y-.085,.032],[y-.087,.001]],0xcaab85,6,12,false);
  }
  const x=.129;
  lathe(x,0,[[h,.053],[h+.012,.056],[h+.131,.057],[h+.134,.054]],f.feature,6);
  lathe(x,0,[[h+.126,.058],[h+.135,.058],[h+.135,.05],[h+.118,.05]],bronze,5,12,false);
  lathe(x,0,[[h+.135,.051],[h+.137,.05]],ink,0);
  for(let j=0;j<13;j++){
    const a=j*2.4+seed%6,r=.032*Math.sqrt((j+1)/13);
    const stick=k=>[x+Math.sin(a)*r*k,Math.cos(a)*r*k,h+.057+.089*k];
    const length=1.74+.33*Math.sin(j*2.63);
    const paint=f.ice?[0xf59f81,0xfde9ab,0x82d7c4,0xec7369][j%4]:0xd6aa7b;
    rod(stick(.75),stick(length),.0031,paint,6,.004,5);
    if(f.ice){
      const rim=(k,r)=>Array.from({length:8},(_,i)=>{
        const [u,v,y]=stick(length+k),angle=tau*i/8;
        const wide=Math.cos(angle)*r,thin=Math.sin(angle)*r*.27;
        return point(u+wide*Math.cos(a)+thin*Math.sin(a),v-wide*Math.sin(a)+thin*Math.cos(a),y);
      });
      m.skin([rim(-.073,.0038),rim(.031,.009),rim(.13,.0082),rim(.167,.0039)],paint,6);
    }
  }
}

function toppings(frame,h,seed){
  const {rounded,lathe,rod}=frame;
  rounded(0,0,.636,.28,.019,h,.041,inox,5);
  rounded(0,0,.62,.264,.016,h+.013,.039,ink,5);
  for(let i=0;i<3;i++){
    const x=.204*(i-1),y=h+.119;
    lathe(x,0,[[h+.028,.068],[h+.039,.075],[y,.094],[y+.006,.098],[y+.011,.092]],inox,5);
    const c=[0x60301f,0xac2937,0xb1843d][i];
    lathe(x,0,[[y+.009,.09],[y+.03,.058],[y+.042,.018]],c,9);
    for(let j=0;j<32;j++){
      const a=j*2.4+seed%6,r=.078*Math.sqrt((j+.5)/32),up=y+.042-r*.36;
      const u=x+r*Math.cos(a),v=r*Math.sin(a);
      const chip=i===1?0xc82437:j%4?c:i?0x578044:0xf7d696;
      rod([u,v,up-.004],[u+.002,v-.003,up+.009],.012,chip,i===1?8:9,.007,i===1?6:4);
    }
    rod([x,.018,y],[x+.039,.12,y+.117],.0066,inox,5,.008);
  }
}

const specials={
  cupcakes:['Berry mini','Cocoa mini'],buns:['Pineapple bun','Egg tart'],dulce:['Concha','Chocolate concha'],
  cookies:['Chocolate cookie','Black and white cookie'],pasticceria:['Cannoli','Cheesecake'],
  hearth:['Everything bagel','Bialy'],kettle:['Everything bagel','Bagel'],appetizing:['Bialy','Bagel'],
  bread:['Challah','Croissant'],viennoiserie:['Croissant','Muffin']
};
function sampleStand(frame,glass,h,f,seed,bake){
  const {lathe,point}=frame;
  const up=h+.107;
  const c=f.modern?inox:bronze;
  lathe(0,0,[[h,.084],[h+.007,.086],[h+.021,.048],[h+.036,.024],[up-.038,.02],[up-.016,.074]],c,5);
  lathe(0,0,[[up-.016,.154],[up-.011,.168],[up,.166]],cream,6,18);
  lathe(0,0,[[up-.013,.1685],[up-.008,.169]],f.feature,6,18,false);
  const sample=(specials[f.bakery]||['Sprinkle doughnut','Chocolate doughnut'])[seed%2];
  for(let i=0;i<3;i++){
    const a=i*tau/3+seed%5,x=Math.cos(a)*.074,z=Math.sin(a)*.074;
    const c=.83*Math.cos(a),s=.83*Math.sin(a);
    bake((u,v,y)=>point(x+c*v+s*u,z+s*v-c*u,up+.001+.83*y),sample);
  }
  // Draw the cover with the other glassware. Hardware stays in the
  // same opaque batch as the pedestal, including the lift knob.
  glass?.lathe(0,0,[[up,.16],[up+.008,.158],[up+.102,.154],[up+.131,.145],
    [up+.159,.122],[up+.176,.084],[up+.184,.022]],0xe8f8fe,6,20,false);
  lathe(0,0,[[up,.163],[up+.004,.164],[up+.007,.162],[up+.007,.155]],c,5,20,false);
  if(glass)lathe(0,0,[[up+.18,.026],[up+.19,.023],[up+.195,.011],[up+.209,.021],[up+.224,.015]],c,5);
}

function bagelRack(frame,h,bake){
  const {lathe,point,rounded}=frame;
  rounded(0,0,.468,.222,.025,h,.037,brown,1);
  for(let i=0;i<3;i++){
    const x=(i-1)*.151;
    lathe(x,0,[[h+.024,.012],[h+.258,.008],[h+.265,.003]],bronze,5,8);
    for(let j=0;j<[3,4,2][i];j++){
      const a=j*1.719+i,c=Math.cos(a),s=Math.sin(a);
      bake((u,v,y)=>point(x+c*u-s*v,s*u+c*v,h+.022+j*.044+y),i===1?'Everything bagel':'Bagel');
    }
  }
}

export function dressCounter(m,crystal,room,t,bake){
  const f=room.finish,counter=fixtureFrame(m,t);
  for(const [i,display] of counterDisplay(room).entries()){
    const {kind,u,v}=display;
    const [a,b]=counter.point(u,v,0);
    const origin={...t,a,b};
    const frame=fixtureFrame(m,origin),seed=((room.seed>>>6)+i)>>>0;
    // Only the slab follows the skew of the lot. Each display keeps
    // a circular profile even in a shop with a diagonal frontage.
    m.rigid(b,()=>{
      contact(m,frame,t.h,display,f.top);
      if(kind==='cones')coneRack(m,frame,t.h,f,seed);
      if(kind==='supplies')supplies(m,frame,t.h,f,seed);
      if(kind==='toppings')toppings(frame,t.h,seed);
      if(kind==='bagels')bagelRack(frame,t.h,bake);
      if(kind==='stand'){
        const draw=()=>sampleStand(frame,crystal && fixtureFrame(crystal,origin),t.h,f,seed,bake);
        if(crystal)crystal.rigid(b,draw);
        else draw();
      }
    });
  }
}

// The dispenser and two narrow shakers share the footprint reserved
// in tableware. The folded sheet bends across the opening in the lid.
export function bakeryTableSupplies(m,t,f){
  const frame=fixtureFrame(m,{...t,a:t.a+.172,b:t.b+.084,face:[0,1]});
  const y=t.h,trim=f.copper?bronze:inox;
  const {rounded,lathe,box,point,rod}=frame;
  const foot=marbleContact(m,frame,y,f.top);
  foot(0,0,.114,.093,.016,.02);
  rounded(0,0,.113,.09,.013,y,.012,ink);
  rounded(0,0,.12,.097,.016,y+.009,.015,trim,5);
  rounded(0,0,.115,.093,.117,y+.019,.015,f.feature,6);
  rounded(0,0,.12,.097,.026,y+.128,.016,trim,5);
  rounded(0,0,.108,.083,.009,y+.149,.014,trim,5);
  rounded(0,0,.079,.022,.003,y+.157,.01,ink);
  // Two paper edges. The lower one is tucked under the first fold.
  for(const side of [-1,1]){
    const sheet=(v,h,curl)=>[[-.035,0],[.034,.002],[.034,.004],[-.035,.002]]
      .map(([u,d])=>point(u,side*v+d,y+h+curl*u));
    m.skin([sheet(.002,.159,0),sheet(.003,.183,.044),sheet(.006,.196,.087),
      sheet(.014,.201,.111),sheet(.021,side>0?.197:.183,.157)],side>0?0xe3cfab:0xfff7e3,0);
    // A recessed frame on both faces with polished rails.
    const z=side*.0465;
    box(0,z,.071,.002,.069,y+.041,trim,5);
    box(0,z*1.031,.064,.002,.062,y+.0445,f.seat,6);
    const disc=v=>[0,side*v,y+.076];
    rod(disc(.048),disc(.05),.024,trim,5,.024,16);
    rod(disc(.05),disc(.051),.02,f.feature,6,.02,16);
    for(const offset of [-1,0,1]){
      const s=.052*side;
      const h=.076+offset*.006;
      rod([-.012,s,y+h],[.011,s,y+h],.0011,cream,5,.0011,4);
    }
  }

  for(const side of [-1,1])m.rigid(t.b+.084+side*.043,()=>{
    const a=-.127,b=side*.043;
    const sugar=!f.bagels && side===1;
    const fill=side===1?0xf8ecd2:f.bagels?0x473934:f.ice?0x74432a:0xab6737;
    foot(a,b,.058,.058,.028,.01);
    lathe(a,b,[[y,.023],[y+.004,.03],[y+.009,.03],[y+.014,.028]],0xc4c1ac,6);
    const upper=y+(sugar?.094:.079);
    lathe(a,b,[[y+.013,.027],[upper-.016,.027],[upper-.008,.025],[upper,.021]],fill,9);
    for(let i=0;i<10;i++){
      const angle=tau*i/10;
      const u=a+.026*Math.cos(angle),v=b+.026*Math.sin(angle);
      rod([u,v,y+.012],[u,v,upper-.015],.003,0xd4cdb9,6,.0017,4);
    }
    lathe(a,b,[[upper-.003,.022],[upper+.003,.025],[upper+.008,.025],
      [upper+.011,.022],[upper+.015,.017]],inox,5,14);
    lathe(a,b,[[upper,.0253],[upper+.002,.0253]],ink,5,14,false);
    if(sugar){
      const rim=upper+.016;
      lathe(a,b,[[rim-.001,.011],[rim+.004,.01],[rim+.008,.006]],trim,5);
      rod([a,b,rim+.007],[a-.007,b+.005,rim+.025],.005,inox,5,.005,7);
      rod([a-.007,b+.005,rim+.025],[a-.007,b+.005,rim+.026],.0033,ink,5,.0033,7);
    }else for(let i=0;i<6;i++){
      const u=a+.009*Math.cos(tau*i/6),v=b+.009*Math.sin(tau*i/6);
      lathe(u,v,[[upper+.015,.0015],[upper+.0157,.0015]],ink,0,5);
    }
  });
}
