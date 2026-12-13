// Counter items leave an open space in the centre of each setting for the
// working meal and pickup. Every object sits on the actual table height.
const silver=0xb5bab7, dark=0x231e1e, ivory=0xf7f2dd, steel=5, china=6;
export function napkins(m,a,b,y){
  m.rounded(a,b,.115,.145,.013,y,.015,dark);
  m.rounded(a,b,.109,.143,.14,y+.013,.021,silver,steel);
  for(const s of [-1,1]){
    const x=a+s*.056;
    m.box(x,b,.006,.111,.089,y+.047,dark);
    m.box(x+s*.003,b,.007,.104,.079,y+.054,ivory);
    m.box(x+s*.007,b,.005,.084,.04,y+.086,silver,steel);
    m.quad([x,b-.039,y+.082],[x,b+.039,y+.082],
      [x+s*.032,b+.039,y+.051],[x+s*.016,b-.039,y+.045],0xffffea,china);
  }
}

// Creased label band, shoulder, ribbed cap and spout.
export function squeezeBottle(m,a,b,y,body=0xb91e11,lid=ivory){
  m.lathe(a,b,[[y,.024],[y+.006,.029],[y+.128,.029],[y+.14,.028],
    [y+.159,.019],[y+.171,.017]],body,11,10);
  m.lathe(a,b,[[y+.163,.023],[y+.184,.022],[y+.185,.008],[y+.217,.003]],lid,china,10);
  m.lathe(a,b,[[y+.052,.0293],[y+.119,.0293]],ivory,0,10,false);
  m.lathe(a,b,[[y+.069,.03],[y+.111,.03]],body,0,10,false);
  m.lathe(a,b,[[y+.08,.0304],[y+.094,.0304]],0xfac888,0,10,false);
}
export function shakers(m,a,b,y){
  for(const s of [-1,1]){
    const z=b+s*.026;
    m.lathe(a,z,[[y,.021],[y+.007,.023],[y+.05,.021],[y+.065,.015]],
      s>0?0xecebe6:0x40322a,6,8);
    m.lathe(a,z,[[y+.057,.019],[y+.071,.02],[y+.08,.014],[y+.082,.009]],silver,steel,8);
    for(let i=-1;i<=1;i++)m.box(a+i*.005,z,.003,.003,.0015,y+.081,dark);
  }
}
export function sugar(m,a,b,y) {
  m.lathe(a,b,[[y,.029],[y+.015,.036],[y+.083,.034],[y+.116,.023]],0xf5e8cf,6,10);
  m.lathe(a,b,[[y+.101,.03],[y+.117,.03],[y+.127,.021],[y+.13,.009]],silver,steel,10);
  m.rod([a,b,y+.13],[a+.01,b,y+.153],.008,silver,steel,.006);
}

function roll(m,a,b,y){
  m.rod([a,b-.085,y+.017],[a,b+.046,y+.017],.015,ivory,3,.017);
  m.rod([a,b-.031,y+.017],[a,b+.004,y+.017],.0173,0xaf3022,3);
  m.rod([a,b+.044,y+.017],[a,b+.09,y+.017],.006,silver,steel,.009);
  for(let i=-1;i<=1;i++)m.rod([a+i*.005,b+.091,y+.017],[a+i*.006,b+.123,y+.021],.0018,silver);
}

export function luncheonSetting(m,t,f) {
  const {a,b,y,more:{mode,seed}}=t;
  const sign=Math.sign(a||1);
  const rail=mode==='counter',paired=mode==='across'||mode==='pair';
  const x=a+(rail?.135:mode==='booth'?.456:paired?.29:.26)*sign, z=b+(rail?.253:.026);
  if(mode==='across'){
    // A folded menu and salt on the short end of a two-top.
    shakers(m,a-.133,b+.286,y);
    m.box(a+.061,b+.283,.193,.113,.007,y,f.feature);
    m.box(a+.062,b+.283,.184,.103,.003,y+.007,ivory);
    for(let j=0;j<6;j++)m.box(a+.062,b+.26+j*.009,.104-(j%3)*.029,.003,.001,y+.01,dark);
    return;
  }
  if(mode==='pair'){
    shakers(m,x,z,y);
    roll(m,a-sign*.25,b-.102,y);
    return;
  }
  m.rounded(x,z,.155,.302,.013,y,.022,0x38231c);
  m.rounded(x,z,.151,.304,.007,y+.009,.02,silver,steel);
  napkins(m,x,z+.054,y+.016);
  shakers(m,x+.04*sign,z-.079,y+.016);
  if(seed%3===2 || f.diner==='sunrise')sugar(m,x-.027*sign,z-.08,y+.016);
  else squeezeBottle(m,x-.027*sign,z-.081,y+.016);
  if(!rail && seed%3===0)squeezeBottle(m,x,z-.198,y,0xe4961a);
  if(rail)roll(m,a-sign*.087,b-.264,y);
  else for(const s of [-1,1])roll(m,a+sign*s*.241,b+s*.137,y);
}
