// Profile heights measured from the emitter. Geometry shares the room's
// fixture batch. Each fitting costs no additional scene light or draw.
const steel=0xabb3b8, gold=0xbe9555, shade=0x2b312c, bronze=0x4c3126;
export function hangingLamp(m,a,b,y,type,finish,trim=gold) {
  const ring=(profile,color,tile=5,n=12)=>m.lathe(a,b,profile.map(([dh,r])=>[y+dh,r]),color,tile,n);
  const glow=0xffedd1;
  m.lathe(a,b,[[y+.14,.009],[3.016,.009],[3.022,.049],[3.047,.068],[3.067,.068]],shade,5,8);
  if(type==='globe'||type==='school'){
    ring([[.151,.048],[.227,.043],[.239,.018]],type==='school'?steel:trim);
    const glass=type==='school'?[[0,.068],[.044,.113],[.058,.15],[.092,.16],[.138,.111],[.165,.061]]:
      [[0,.035],[.026,.081],[.068,.112],[.125,.117],[.184,.096],[.215,.047]];
    ring(glass,glow,7,16);
    ring(type==='school'?[[.058,.152],[.07,.156]]:[[.194,.088],[.21,.061],[.24,.04]],trim);
    if(type==='school')ring([[.096,.159],[.108,.149]],trim);
  }else if(type==='pleat'){
    ring([[.011,.121],[.162,.071]],glow,7);
    const pleats=68;
    const skirt=(h,r)=>Array.from({length:pleats},(_,i)=>{
      const u=i/pleats*Math.PI*2,s=r+(i%2)*.015;
      return [a+s*Math.cos(u),b+s*Math.sin(u),y+h];
    });
    m.skin([skirt(0,.21),skirt(.228,.106)],finish,3,false);
    ring([[.227,.122],[.247,.115]],bronze);
    ring([[-.005,.225],[.008,.225]],trim);
  }else if(type==='drum'){
    ring([[.024,.151],[.198,.151]],glow,7,16);
    ring([[.187,.162],[.223,.162],[.234,.145],[.236,.111]],trim);
    ring([[.004,.14],[.016,.163],[.034,.163]],trim);
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6;
      m.lathe(a+.149*Math.cos(t),b+.149*Math.sin(t),[[y+.026,.006],[y+.204,.006]],finish,5,5);
    }
  }else{
    ring([[.025,.225],[.042,.227],[.093,.145],[.163,.099],[.207,.037],[.276,.03]],finish,5,16);
    ring([[.002,.089],[.019,.205],[.034,.209]],glow,7,16);
    ring([[.147,.112],[.172,.095]],trim);
    ring([[.019,.227],[.032,.232],[.044,.227]],trim,5,16);
  }
}
