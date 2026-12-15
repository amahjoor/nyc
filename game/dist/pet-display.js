import {fixtureFrame} from './room-model.js';
import {displayShelves,rack} from './stock-display.js';
import {animalStation} from './pet-fittings.js';
import {aquarium} from './aquarium.js';

const steel=0xb4bcbe;
const packs=[0x2b646f,0xa3452f,0x2b619b,0xae4157];
function feed(m,f,w,y,i,seed,slot=0){
  const n=Math.max(1,Math.floor(w/.284)),pitch=w/n;
  const bin=(slot+i+Math.floor(seed/17))%5;
  for(let j=0;j<n;j++){
    const u=(j+.5-n/2)*pitch,k=(seed+i+Math.floor(j/3))%4;
    const c=packs[k];
    if(bin===0){
      f.lathe(u,0,[[y,.112],[y+.082,.093]],c,6,8,false);
      f.lathe(u,0,[[y+.082,.094],[y+.096,.085],[y+.061,.063]],steel,5,8);
    }else if(bin===1){
      f.box(u,0,pitch-.023,.189,.222,y,c,11);
      f.print(u,.096,y+.014,.199,.199,12+k);
      f.box(u,.001,pitch-.022,.192,.027,y+.222,0xebd3a5);
    }else{
      const ring=(up,r,v)=>[[-r*.77,-v],[r*.77,-v],[r,0],[r*.77,v],[-r*.77,v],[-r,0]]
        .map(([x,z])=>f.point(u+x,z+.017,y+up));
      const r=Math.min(.147,pitch*.48);
      m.skin([ring(0,r*.829,.054),ring(.047,r,.082),ring(.222,r,.077),ring(.267,r*.91,.01)],c,11);
      f.box(u,.017,r*1.843,.017,.018,y+.266,c,3);
      f.print(u,.1,y+.042,1.48*r,.18,12+k);
    }
    if(j%3===0)f.label(u,.5*f.depth+.012,.142,.029,y-.031,0xffefbd);
  }
}

// Soft braided leads hang from the two ends of the low centre shelves.
function leads(m,f,t,finish){
  for(let i=-1;i<=1;i++){
    const u=i*.187,c=i?finish.feature:finish.second;
    f.rod([u,-.013,1.196],[u,.082,1.196],.012,steel);
    const strap=[];
    for(let j=0;j<=18;j++){
      const theta=2*Math.PI*j/18;
      const ring=(r,z)=>f.point(u+(.055+r)*Math.cos(theta),z,.972+(.239+r)*Math.sin(theta));
      strap.push([ring(0,.031),ring(.014,.031),ring(.014,.063),ring(0,.063)]);
    }
    m.skin(strap,c,3,false);
    const bottom=.226+.115*(i+1);
    f.box(u,.042,.046,.032,.747-bottom,bottom,c,3);
    f.box(u,.054,.053,.025,.063,bottom,steel,5);
    f.rod([u,.041,bottom],[u,.041,bottom-.08],.015,steel);
    f.box(u,.068,.134,.024,.168,.746,0xfff3df);
    f.print(u,.081,.773,.126,.128,12+i+1);
  }
}

export function petFixture(m,t,finish,crystal,marks){
  const f=fixtureFrame(m,t);
  if(t.shape==='tank')aquarium(m,f,t,finish,crystal,marks);
  else if(t.shape==='petStation')animalStation(m,t,finish);
  else if(t.shape==='petStock')displayShelves(f,t,finish,(...args)=>feed(m,...args));
  else if(t.shape==='petRack')rack(m,f,t,finish,(...args)=>feed(m,...args),leads);
  else return false;
  return true;
}
