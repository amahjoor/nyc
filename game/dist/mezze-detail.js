import {fixtureFrame} from './room-model.js';
import {signLine} from './sign-line.js';

const cream=0xfff3d3,brass=0xc79949,steel=0xb4bbb9,dark=0x2d2a1c;
const tau=Math.PI*2;

// A strip of glazed tile just below the chair rail, with scalloped
// mouldings around the framed prints. Both stop at the window return.
export function tileRoom(m,r){
  const f=r.finish,sea=f.quick==='aegean';
  stockroom(m,r);
  if(!['aegean','mezze','doner','cedar'].includes(f.quick))return;
  for(const side of [-1,1]){
    const lo=Math.max(.068,r.returns.find(t=>t.side===side)?.length||0)+.017;
    const span=r.depth-lo-.075,n=Math.ceil(span/.38);
    if(span<.05)continue;
    const a=(r.width/2-.033)*side;
    for(let i=0;i<n;i++)m.picture(a,lo+span*(i+.5)/n,.842,span/n,.26,15,side);
    m.box(a,lo+span/2,.012,span,.022,.82,f.accent,5);
    m.box(a,lo+span/2,.012,span,.016,1.099,f.accent,5);
  }
  for(const {side,a,b,h,up} of f.prints){
    const rad=h*.5+.068,base=up+h+.101;
    const cast=sea?cream:f.feature;
    const at=(angle,radius)=>[a-side*.059,b+Math.cos(angle)*radius,base+Math.sin(angle)*radius];
    for(const sign of [-1,1]){
      const z=b+sign*rad;
      m.box(a-side*.047,z,.082,.071,base-1.172,1.172,cast,6);
      m.box(a-side*.086,z,.016,.018,base-1.172,1.172,f.accent,5);
      m.box(a-side*.055,z,.112,.101,.053,base-.056,cast,6);
      m.box(a-side*.058,z,.114,.138,.032,1.182,cast,6);
    }
    for(let i=0;i<18;i++){
      const t=i*Math.PI/18,u=t+Math.PI/18;
      const block=angle=>[at(angle,rad-.035),at(angle,rad+.035)].flatMap(([x,z,y],k)=>{
        const row=[[x-side*.031,z,y],[x+side*.043,z,y]];
        return k===0?row:row.reverse();
      });
      m.skin([block(t),block(u)],sea && i%2?f.feature:cast,6);
      m.rod(at(t,rad+.037),at(u,rad+.037),.008,brass,5);
    }
  }
}

// The working shelf sits above the packing bench or the last clear
// section of worktop. Leave the fryer hood and open cooler doors free.
function stockroom(m,r){
  const f=r.finish;
  for(const t of r.things){
    const bags=t.shape==='packingBench';
    if((!bags && t.shape!=='prepTable')||t.face[1]!==-1)continue;
    const w=t.w-.105,z=r.depth-.162,y=bags?1.968:1.676;
    const blocked=r.things.some(s=>s.shape==='exhaustHood' && Math.abs(s.a-t.a)<(s.w+w)/2);
    if(blocked)continue;
    m.box(t.a,z,w,.27,.028,y-.028,steel,5);
    m.box(t.a,z-.135,w,.018,.045,y-.036,f.accent,5);
    m.box(t.a,z-.081,w-.052,.049,.013,y-.041,cream,7);
    for(const side of [-1,1]){
      const a=t.a+side*(w*.5-.043);
      m.box(a,z+.101,.031,.054,.183,y-.207,steel,5);
      m.rod([a,z+.11,y-.204],[a,z-.085,y-.036],.011,steel,5);
    }
    if(bags){
      const n=Math.floor(w/.161);
      for(let i=0;i<n;i++){
        const u=t.a+(i+.5-n/2)*.157,h=.181+.078*(i%2),c=i%2?0xc29151:cream;
        m.box(u,z,.141,.189,h,y,c,3);
        m.box(u,z-.095,.103,.007,.043,y+.09,f.feature,3);
        m.box(u,z-.099,.083,.006,.012,y+.105,cream,3);
        m.box(u,z,.144,.194,.019,y+h,0xd7ac70,3);
      }
    }else{
      for(let i=-3;i<=3;i++){
        const x=t.a+.134*i,h=y+.176+.077*(Math.abs(i)%2);
        const tint=[0xb2401c,0xcc8b17,0x78752e,0x5b321a][(i+3+f.seed)%4];
        m.lathe(x,z,[[y,.047],[y+.016,.056],[h-.044,.056],[h-.027,.043],[h,.043]],tint,6,10);
        m.lathe(x,z,[[h-.025,.049],[h,.047]],brass,5,10);
        m.box(x,z-.052,.072,.011,.043,y+.059,cream,3);
        for(let j=0;j<2;j++)m.box(x,z-.058,.049,.003,.007,y+.068+.013*j,dark,3);
      }
    }
  }
}

// A mint lemonade urn, floating slices, a sprung tap and a nested
// stack of paper cups. The shell shares the service case glass.
export function lemonade(m,t,r,glass){
  const f=fixtureFrame(m,t),pane=fixtureFrame(glass,t),{lathe,box,rod}=f;
  const u=.078,v=-.04,y=t.y,top=y+.465;
  f.rounded(0,0,.526,.49,.019,y,.018,dark,5);
  lathe(u,v,[[y+.017,.159],[y+.037,.162],[y+.059,.122],[y+.127,.121],
    [y+.14,.168],[y+.164,.169]],steel,5,18);
  lathe(u,v,[[y+.065,.124],[y+.11,.125]],r.finish.feature,6,18);
  lathe(u,v,[[y+.158,.146],[y+.207,.154],[top-.048,.154]],0xecc049,6,22);
  const rind=0xffdb31;
  for(let i=0;i<9;i++){
    const a=i*tau/9,c=Math.cos(a),s=Math.sin(a);
    const p=d=>[u+d*c,v+d*s,y+.224+i%3*.069];
    rod(p(.139),p(.154),.035,rind,6,.035,9);
    rod(p(.154),p(.156),.031,0xfff0bc,6,.031,9);
    rod(p(.156),p(.157),.026,0xf8d855,6,.026,9);
    const x=u+c*.128,z=v+s*.128;
    rod([x,z,top-.061],[x+.026*s,z+.023*c,top-.044],.011,0x649031,10,.005,5);
  }
  pane.lathe(u,v,[[y+.159,.15],[y+.209,.161],[top-.053,.161],[top-.015,.146],[top,.146]],0xb6d4cc,0,22,false);
  lathe(u,v,[[top-.013,.155],[top+.009,.157],[top+.017,.143],[top+.046,.043]],steel,5,18);
  lathe(u,v,[[top+.046,.016],[top+.069,.028],[top+.082,.02]],brass,5,12);
  const tap=y+.206;
  rod([u,.107,tap],[u,.187,tap],.014,brass,5);
  lathe(u,.186,[[tap-.038,.013],[tap+.027,.016]],steel,5,8);
  rod([u,.185,tap+.013],[u,.221,tap+.079],.007,dark,5,.013);
  for(let i=-2;i<=2;i++)box(u+i*.021,.184,.012,.086,.009,y+.019,steel,5);
  const a=-.171,b=.059;
  lathe(a,b,[[y+.019,.049],[y+.126,.062],[y+.198,.061]],cream,3,12);
  for(let i=0;i<=6;i++)lathe(a,b,[[y+.124+i*.012,.064],[y+.13+i*.012,.064]],steel,6,12);
  f.box(a,b+.055,.079,.009,.039,y+.059,r.finish.feature,3);
  signLine(m,f,'MINT',a,b+.062,y+.067,.068,.022,cream);
}
