import {fixtureFrame} from './room-model.js';

const cream=0xfff1d2,steel=0xb9c3c1,bamboo=0xe4b376,gold=0xcd913e;

function bowl(f,u,v,y,sauce,steelware){
  f.lathe(u,v,[[y,.023],[y+.016,.028],[y+.047,.032],[y+.052,.029],
    [y+.039,.026]],steelware?steel:cream,steelware?5:6,8);
  f.lathe(u,v,[[y+.038,.026],[y+.042,.027]],sauce,10,8);
  f.rod([u,v,y+.033],[u+.017,v-.026,y+.096],.002,steel);
}

// Small tabletop sets sit beside each guest's reach and stay within the
// same patch of table as the old two squeeze bottles and napkin holder.
export function spiceTable(m,t,r){
  const f=fixtureFrame(m,t),kind=r.place.kind,h=t.y,y=h+.014;
  const metal=kind==='indian';
  f.rounded(0,0,.204,.143,.014,h,.012,metal?steel:r.finish.wood,metal?5:1);
  if(metal){
    const sauces=[0x803c19,0x74a422,0xffe6b8];
    for(let i=-1;i<=1;i++)bowl(f,i*.067,.025,y,sauces[i+1],true);
    f.box(0,-.029,.164,.034,.036,y,cream,3);
    f.box(0,-.029,.038,.036,.038,y,steel,5);
    return;
  }
  if(kind==='african'){
    const coffee=r.finish.spice==='coffee';
    bowl(f,-.053,.023,y,0xc44814,false);
    bowl(f,.017,.023,y,coffee?0x983013:0xe7b048,false);
    f.box(0,-.037,.171,.039,.059,y,r.finish.feature,6);
    f.box(0,-.033,.142,.014,.02,y+.059,cream,3);
    f.lathe(.069,.018,[[y,.017],[y+.078,.014],[y+.089,.017]],gold,5,8);
    return;
  }
  // Ceramic chilli jar, soy or fish sauce and a splayed utensil holder.
  const u=-.06;
  f.lathe(u,.003,[[y,.027],[y+.093,.03],[y+.107,.013],[y+.137,.014]],0x43180c,10,10);
  f.lathe(u,.003,[[y+.026,.029],[y+.062,.031]],0xeacea1,3,10);
  f.lathe(u,.003,[[y+.136,.02],[y+.152,.018],[y+.16,.008]],0xb13113,6,10);
  bowl(f,.006,.029,y,0xb01f09,false);
  if(kind==='thai'){
    bowl(f,.006,-.038,y,0xefe3cf,false);
    bowl(f,.073,.023,y,0x94962f,false);
  }else{
    f.lathe(.057,-.023,[[y,.028],[y+.119,.032]],r.finish.feature,6,9);
    f.lathe(.057,-.023,[[y+.109,.033],[y+.115,.033]],gold,5,9);
    for(let k=0;k<9;k++){
      const c=Math.cos(k*2.4),s=Math.sin(k*2.4);
      f.rod([.057+.007*c,-.023+.007*s,y+.045],[.057+.045*c,-.023+.043*s,y+.213+.011*(k%3)],.002,bamboo,1,.004,4);
    }
  }
}
