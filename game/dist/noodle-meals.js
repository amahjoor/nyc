import {fixtureFrame} from './room-model.js';
import {platterTop} from './platter-top.js';

const dark=0x252628,black=0x151818,steel=0xacafb1,ceramic=0xe4dfce;
const rice=0xf2ecd6,egg=0xd9911f,nori=0x293325,scallion=0x82933e;

function nigiri(m,f,u,v,y,tuna){
  f.rounded(u,v,.088,.047,.025,y,.016,rice,8);
  // A strip of fish bends over the rice instead of lying flat.
  const ring=(i,s)=>{
    const w=i/6;
    return f.point(u+(w-.5)*.104,v+s*(.021+.006*Math.sin(Math.PI*w)),
      y+.019+.023*Math.sin(Math.PI*w)**.58);
  };
  for(let i=0;i<6;i++){
    const c=tuna?0xad2234:0xff8151;
    for(const side of [-1,1]){
      const a=ring(i,side),b=ring(i+1,side);
      m.quad(a,b,[b[0],b[1],b[2]-.011],[a[0],a[1],a[2]-.011],c,11);
    }
    m.quad(ring(i,-1),ring(i+1,-1),ring(i+1,1),ring(i,1),tuna?0xcb4852:0xffffff,11,12,i/6,(i+1)/6);
  }
}

export function sushiPrep(m,t,p){
  const f=fixtureFrame(m,t),y=t.y;
  // Leave the centre bare for a live roll. The working origin in
  // kitchen-line matches the top of the hinoki board.
  f.rounded(0,.031,.409,.336,.02,y,.018,0xe7c699,1);
  f.lathe(-.321,0,[[y,.096],[y+.109,.119],[y+.112,.108],[y+.067,.081]],0xdaae71,1,16);
  for(const dy of [.021,.089])f.lathe(-.321,0,[[y+dy,.105+.155*dy],[y+dy+.009,.108+.155*dy]],p.accent,5,16);
  f.lathe(-.321,0,[[y+.074,.089],[y+.101,.098],[y+.107,.066],[y+.112,.033]],rice,8,13);
  f.rod([-.334,.013,y+.104],[-.363,.086,y+.237],.021,0xc59465,1,.011,9);
  f.box(.328,-.104,.178,.166,.036,y,nori,3);
  f.box(.331,-.11,.173,.169,.004,y+.036,0x263b2a,3);
  for(let i=0;i<3;i++){
    const v=.021+.061*i;
    f.rounded(.316,v,.141,.046,.027,y,.011,i===0?egg:i===1?0xed7349:scallion,11);
  }
}

function maki(f,u,v,y,k){
  const ring=(radius,base,cap,c,tile,n=10)=>f.lathe(u,v,[[y+base,radius],[y+cap,radius]],c,tile,n);
  ring(.027,0,.042,nori,3);
  ring(.023,.041,.044,rice,8);
  ring(.015,.044,.045,k%2?0xb85131:egg,11,7);
  f.box(u+.012,v,.007,.011,.004,y+.043,scallion,8);
  if(k%3)f.box(u-.008,v,.006,.014,.003,y+.043,0xe88747,11);
}

function smallBowl(m,f,x,z,y,n){
  const rad=.059;
  f.lathe(x,z,[[y,.033],[y+.009,.043],[y+.037,rad],[y+.042,rad-.002],
    [y+.042,rad-.007],[y+.023,.041]],n?ceramic:steel,n?6:5,12);
  if(n===1){
    platterTop(m,f,x,z,y+.039,.052,15,11);
    for(let i=0;i<5;i++){
      const a=i*2.1;
      f.rounded(x+Math.cos(a)*.031,z+.017*Math.sin(a),.018,.014,.008,y+.039,.003,i%2?0xa5371d:0xe48339,11);
    }
  }else{
    f.lathe(x,z,[[y+.026,.047],[y+.035,.05]],n?0x522112:scallion,11,10);
    for(let i=0;i<3;i++)f.box(x-.023+.021*i,z+.012*(i%2),.017,.037,.01,y+.036,n?0xd38a26:0xcbd477,11);
  }
}

function ramen(m,f,u,v,y,seed){
  const c=seed%2?0x372522:0xe4ddce;
  f.lathe(u,v,[[y,.05],[y+.016,.05],[y+.028,.076],[y+.083,.112],[y+.09,.113],
    [y+.09,.106],[y+.071,.099]],c,6,18);
  f.lathe(u,v,[[y+.081,.112],[y+.086,.114]],seed%2?0x9d3921:0x303e56,6,18);
  platterTop(m,f,u,v,y+.079,.104,13);
  // A rolled slice of pork, a half egg, nori and sliced scallions.
  f.lathe(u+.047,v+.011,[[y+.077,.037],[y+.088,.038],[y+.09,.033]],0xbb6c48,11,10);
  f.lathe(u+.047,v+.011,[[y+.089,.028],[y+.092,.024]],0xe9b588,8,10);
  f.lathe(u-.046,v+.016,[[y+.076,.022],[y+.089,.03],[y+.097,.028]],rice,6,12);
  f.lathe(u-.045,v+.014,[[y+.096,.019],[y+.103,.016]],egg,11,10);
  f.box(u+.01,v-.077,.071,.005,.066,y+.08,nori,3);
  for(let i=0;i<5;i++)f.lathe(u+(i-2)*.015,v+.05+.011*(i%2),[[y+.079,.007],[y+.091,.007]],scallion,8,7);
}

export function coldCase(m,t,p){
  const f=fixtureFrame(m,t),{width:w,depth:d,box}=f;
  const y=t.y+.052,z=d/2-.027;
  box(0,0,w,d,.045,t.y,dark,5);
  box(0,0,w-.017,d-.027,.011,t.y+.043,steel,5);
  for(const s of [-1,1]){
    box(s*(w/2-.017),0,.023,d-.016,t.h-.045,t.y+.045,p.wood,1);
    box(0,s*z,w,.018,.022,t.y+t.h-.021,steel,5);
    box(0,s*z,w-.066,.008,.008,t.y+t.h-.029,0xffe5ab,7);
  }
  const count=Math.max(1,Math.floor(w/.258)),pitch=(w-.062)/count;
  for(let j=0;j<count;j++){
    const x=(j+.5-count*.5)*pitch;
    const below=y+.011;
    const size=Math.min(.308,pitch-.014);
    f.rounded(x,0,size,d-.085,.013,y,.023,p.tea||p.red?ceramic:j%2?dark:0x698277,6);
    // Folded shiso leaves behind the rolls. The ginger and wasabi sit on
    // the free corners of the stone slab, outside the four fish portions.
    if(!p.tea&&!p.red&&!p.korean&&size>.205){
      const y=below+.001;
      const leaf=(u,v,h)=>f.point(x+u,v,y+h);
      for(const side of [-1,1]){
        const a=leaf(-.047,-.053,0),b=leaf(-.021,-.113,.024);
        const c=leaf(-.017+.031*side,-.091,.008),d=leaf(-.004,-.122,.029);
        m.quad(a,c,d,b,side<0?0x37572e:0x588640,8);
      }
      f.lathe(x+.074,.088,[[y,.016],[y+.011,.016],[y+.023,.007]],0xabc65a,8,8);
      for(let n=0;n<4;n++){
        const u=x-.048+.016*n;
        f.lathe(u,.091+.007*(n%2),[[y,.013],[y+.014,.011],[y+.019,.015]],n%2?0xfba896:0xffd1b9,8,7);
      }
    }
    if(p.noodles||p.noodle==='izakaya'&&j%3===1)ramen(m,f,x,0,below,j);
    else if(p.tea){
      for(const q of [-1,0,1])for(const k of [-1,1]){
        const u=x+q*.071,v=k*.044;
        const c=[0x819652,0xf1c7c6,0xe5d5be,0x9b693a][(j+k+q+3)%4];
        f.lathe(u,v,[[below,.023],[below+.018,.031],[below+.042,.024],[below+.047,.012]],c,8,10);
      }
    }else if(p.grill){
      for(const s of [-1,1]){
        const z=s*.049;
        f.rounded(x,z,.191,.078,.021,below,.018,0x8b3124,11);
        m.quad(f.point(x-.084,z-.036,below+.022),f.point(x+.084,z-.036,below+.022),
          f.point(x+.084,z+.036,below+.022),f.point(x-.084,z+.036,below+.022),0xf7cea6,11,14);
      }
    }else if(p.korean || j%3===2){
      for(const k of [-1,1])for(let n=-1;n<=1;n++)maki(f,x+k*.039,n*.063,below,n+j+1);
    }else for(const k of [-1,1])for(const l of [-1,1])nigiri(m,f,x+k*.053,l*.042,below,(j+k)%3===0 || l===1&&j%2===0);
  }
}

function barbecue(m,f,r,y){
  const {lathe,rod}=f;
  lathe(0,0,[[y,r-.003],[y+.004,r],[y+.012,r],[y+.018,r-.016],[y+.011,r-.029]],steel,5,28);
  lathe(0,0,[[y+.012,r-.031],[y+.014,r-.034]],black,4,28);
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6;
    lathe((r-.047)*Math.cos(a),(r-.047)*Math.sin(a),[[y+.014,.017],[y+.016,.013]],
      k%2?0xda6618:0xaf3c1b,7,8);
  }
  for(let j=-8;j<=8;j++){
    const z=j*(r-.028)/8.75,span=Math.sqrt((r-.027)**2-z*z);
    rod([-span,z,y+.019],[span,z,y+.019],.004,steel,5,.004,5);
  }
  // Small strips at the edge of the grate keep the centre available
  // for an actual serving.
  for(const s of [-1,1]){
    const u=s*(r-.071),b=.018*s,h=y+.024;
    f.rounded(u,b,.054,.143,.012,h,.016,0x683726,11);
    m.quad(f.point(u-.024,b-.063,h+.013),f.point(u+.023,b-.063,h+.013),
      f.point(u+.023,b+.063,h+.013),f.point(u-.024,b+.063,h+.013),0xffffff,11,14);
  }
}

function hood(m,t,p){
  const {a,b}=t,height=p.noodle==='galbi'?1.892:2.026;
  const shade=p.noodle==='galbi'?0xc17241:0x393536;
  const ring=(shape,c,tile=5,n=18,cap=true)=>m.lathe(a,b,shape.map(([h,r])=>[height+h,r]),c,tile,n,cap);
  ring([[0,.241],[.023,.257],[.087,.209],[.171,.097],[.24,.089],[.568,.067]],shade,5,22,false);
  ring([[.003,.22],[.058,.198],[.15,.081]],black,4,22,false);
  ring([[0,.239],[.015,.247]],p.accent,5,22);
  ring([[-.003,.19],[.019,.196]],0xffd292,7,22);
  ring([[.002,.163],[.033,.154]],dark,4);
  m.lathe(a,b,[[height+.418,.091],[2.941,.093],[3.039,.163],[3.076,.174]],shade,5,16);
  for(const y of [height+.253,height+.429,2.829])
    m.lathe(a,b,[[y,.098],[y+.028,.099]],p.accent,5,16);
  m.rod([a+.117,b,height+.169],[a+.177,b,height+.267],.011,steel);
  m.rod([a+.177,b,height+.267],[a+.081,b,height+.355],.013,steel);
}

export function noodleTable(m,t,p){
  const {a,b,w,d,h:y}=t,grill=p.grill && w>.929;
  const f=fixtureFrame(m,{...t,face:[0,1]});
  const trim=p.formal?p.accent:p.wood,side=Math.sign(a)||1;
  if(grill){
    m.rounded(a,b,w*.563,d*.642,.674,.034,.067,p.wood,1);
    for(const s of [-1,1])m.box(a,b+s*d*.324,w*.472,.017,.557,.104,dark,5);
    m.rounded(a,b,w*.618,d*.67,.079,0,.054,black,4);
    hood(m,t,p);
  }else{
    for(const s of [-1,1]){
      m.box(a+s*(w*.5-.144),b,.081,d-.18,y-.073,.019,p.wood,1);
      m.box(a+s*(w*.5-.144),b,.128,d-.119,.031,0,dark,4);
    }
    m.box(a,b,w-.228,.059,.099,.219,p.wood,1);
  }
  m.rounded(a,b,w-.021,d-.024,.062,y-.087,.039,trim,p.formal?5:1);
  m.rounded(a,b,w,d,.038,y-.038,.037,p.top,p.grill||p.tea?2:1);
  if(grill)barbecue(m,f,.235,y);
  // Reserve the centre and drink placement used by table-service.
  const x=side*(w*.5-.102);
  for(const s of [-1,1]){
    const z=s*(d*.5-.066);
    const sign=s*side,metal=p.korean?steel:p.wood;
    if(t.setting!=='wall'){
      m.rounded(a+side*.012,b+z,.25,.077,.003,y,.009,p.formal?0xd4b991:0xf4ead5,3);
      m.box(a+sign*.084,b+z,.022,.047,.016,y+.001,ceramic,6);
      for(const i of [-1,1])m.rod([a+sign*.116,b+z+i*.007,y+.021],[a-sign*.106,b+z+i*.011,y+.009],.0023,metal,p.korean?5:1,.0046);
    }else{
      for(const i of [-1,1])m.rod([a+.134,b+z+i*.009,y+.005],[a-.103,b+z+i*.006,y+.004],.004,p.wood,1,.002);
    }
  }
  if(p.korean){
    const q=grill?.218:.129;
    for(let i=-1;i<=1;i++)smallBowl(m,f,x,i*q,y,i+1);
    if(grill){
      smallBowl(m,f,-x,-.28,y,1);
      m.lathe(a+x-side*.153,b-.256,[[y,.029],[y+.092,.034]],steel,5,12);
      m.lathe(a+x-side*.153,b+.174,[[y,.036],[y+.18,.042],[y+.213,.017],[y+.286,.013]],0x19512e,10,12);
      m.lathe(a+x-side*.153,b+.174,[[y+.063,.043],[y+.132,.043]],0xd6e9cc,3,12,false);
    }
  }else{
    f.rounded(x,0,.135,.301,.015,y,.023,dark,11);
    f.lathe(x,-.086,[[y+.016,.034],[y+.041,.041],[y+.121,.023],[y+.136,.022]],0x441f0c,10,12);
    f.lathe(x,-.086,[[y+.126,.022],[y+.139,.033],[y+.149,.029]],0xb93122,11,10);
    f.rod([x,-.09,y+.14],[x+side*.047,-.095,y+.142],.009,0xb73122,11,.006);
    f.lathe(x,0,[[y+.015,.024],[y+.082,.028]],0xc55916,10,10);
    f.lathe(x,0,[[y+.082,.029],[y+.104,.027]],steel,5,10);
    f.lathe(x,.093,[[y+.016,.042],[y+.127,.046],[y+.13,.041],[y+.104,.039]],p.seat,6,12);
    for(let i=0;i<11;i++){
      const q=i*2.4,r=.007+.002*i;
      f.rod([x+.012*Math.sin(q),.093+.014*Math.cos(q),y+.106],
        [x+.066*Math.sin(q),.093+.055*Math.cos(q),y+.243+r*2],.003,p.wood,1,.004,5);
    }
    const c=p.tea?0x607e33:p.seat;
    f.lathe(-x,-.052,[[y,.033],[y+.051,.043],[y+.079,.044],[y+.079,.039],[y+.057,.036]],ceramic,6,12);
    f.lathe(-x,-.052,[[y+.059,.036],[y+.063,.037]],c,11,12);
  }
}
