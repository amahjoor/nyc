import {fixtureFrame,roomModel} from './room-model.js';

const signs=[-1,1],ivory=0xfff7e9;

// A pillow cover stitched around two stuffed panels. The indentation at
// each corner and the welting follow the same curve as the cloth.
function pillow(m,f,u,v,height,width,loft,lean,roll,color,welt,display=false){
  const co=Math.cos(lean),sn=Math.sin(lean);
  const cr=Math.cos(roll),sr=Math.sin(roll);
  const point=(x,y,z)=>f.point(u+cr*x-sr*y,v+co*z-sn*(cr*y+sr*x),height+sn*z+co*(cr*y+sr*x));
  const square=t=>Math.sign(t)*Math.pow(Math.abs(t),.39);
  const rings=[],bands=display?4:6,n=display?20:36;
  for(let j=-bands;j<=bands;j++){
    const angle=j*Math.PI/(2*bands);
    const ring=[];
    for(let i=0;i<n;i++){
      const theta=i*Math.PI*2/n;
      const sc=square(Math.cos(angle));
      const x=square(Math.cos(theta)),y=square(Math.sin(theta));
      const corner=Math.pow(Math.abs(x*y),5);
      const ripple=.0032*Math.sin(theta*14.+j*.3);
      const z=(loft*(1-.22*corner)*Math.sin(angle)+ripple)*.5;
      ring.push(point(x*sc*width*.5,y*sc*.258,z));
    }
    rings.push(ring);
  }
  m.skin(rings,color,display?3:35);
  for(let i=0;i<n;i++)m.rod(rings[bands][i],rings[bands][(i+1)%n],.0035,welt,3,.0035,4);
}

// A gridded cloth can hang down the sides of the mattress, dip at the
// seams and fold back at the pillows without a row of solid white boxes.
function linen(m,f,start,stop,width,height,tuck,depth,hue,seed,fold=0,display=false){
  const count=display?28:48,rows=Math.max(display?8:13,Math.round((display?17:30)*(stop-start)));
  const indices=[],position=[];
  for(let j=0;j<=rows;j++){
    const t=j/rows,z=start+t*(stop-start);
    for(let i=0;i<=count;i++){
      const s=(i/count-.5)*2;
      const edge=Math.abs(s),side=Math.sign(s);
      const x=width*.5*Math.min(.975,edge/.774)*side;
      const drape=Math.max(0,(edge-.75)*4);
      const end=Math.max(0,1-(stop-z)/.103);
      const roll=Math.sin(Math.PI*Math.min(1,(t*.57+.012)*15));
      const seam=Math.abs(z-start-.119);
      const rumple=.46*Math.sin(z*26+x*8+seed)+.25*Math.sin(z*14-x*32)+.27*Math.cos(x*18+z*8.3);
      let y=height+.012*rumple+fold*roll-.011*Math.exp(-seam*106);
      y-=drape*drape*depth+tuck*end*end*(1-.6*drape);
      const sway=side*drape*(.05*Math.sin(drape*2.2)+.031+.015*Math.sin(z*32.41+seed));
      const fade=stop-start<.1?(1-(z-.488)/.424):1-t;
      const v=z+.029*Math.cos(x*7+seed)*fade-tuck*end*end*.55;
      position.push(x+sway,v,y);
      if(i&&j){
        const p=j*(count+1)+i;
        indices.push(p-count-2,p-count-1,p,p,p-1,p-count-2);
      }
    }
  }
  m.indexed({position},indices,f.point,()=>[hue,display?3:35]);
}

function headwall(m,r){
  const h=r.finish,oak=h.wood,trim=h.metal;
  const f=fixtureFrame(m,{a:r.side*r.width/2,b:r.bed.b,face:[-r.side,0]});
  const high=Math.min(r.ceiling-.221,2.688),room=high-1.46;
  const span=r.bed.d+1.197;
  if(h.hotel==='deco'){
    // Repeated stepped panels pick up the same fan as the lobby lifts.
    const step=span/13;
    for(let i=-6;i<=6;i++){
      const top=high-Math.abs(i)*.048;
      const bend=Math.abs(i)*.028;
      f.box(i*step,.016,step-.005,.038,top-.975,.975,h.accent,3);
      f.box(i*step,.042,step,.017,.016,top-.019,trim,5);
      for(const s of signs)f.box((i+s*.447)*step,.043,.007,.013,top-1.398,1.398,trim,5);
      f.rod([.013*i,.057,1.439],[i*step,.057,top-.117-bend],.007,trim,5,.021);
      f.rod([i*step,.057,top-.117-bend],[i*step,.057,top-.051-bend],.021,trim,5,.002);
    }
    f.rod([0,.06,1.436],[0,.083,1.436],.125,trim,5,.125,24);
    f.rod([0,.082,1.436],[0,.089,1.436],.095,oak,1,.095,24);
    return;
  }
  const industrial=h.hotel==='warehouse',modern=h.hotel==='gallery';
  const size=Math.min(.77,room-.17);
  const n=modern?2:industrial?1:3;
  if(modern){
    for(let i=-23;i<=23;i++)f.box(i*span/47,.016,.047,.041,high-.756,.756,oak,1);
    f.box(0,.041,span,.041,.047,high-.045,trim,5);
  }
  for(let i=0;i<n;i++){
    const w=size*(industrial?1.43:modern?1.31:.854);
    const x=(i-(n-1)/2)*(w+.176),base=1.52+(room-.114-size)/2;
    f.box(x,.055,w+.098,.064,size+.089,base-.044,industrial?0x24201d:oak,1);
    f.box(x,.085,w+.042,.024,size+.047,base-.021,0xefddc0);
    f.print(x,.101,base+.023,w-.053,size-.046,h.art[(i+r.level)%4]);
  }
  if(!industrial)return;
  f.rod([-span/2,.092,high],[span/2,.092,high],.026,0x312c26);
  for(const s of signs){
    const u=s*(span/2-.171);
    f.rod([u,.091,high],[u,.091,1.493],.012,0x332e29);
    f.rod([u,.089,1.83],[u,.276,1.83],.017,trim);
    f.lathe(u,.266,[[1.682,.128],[1.747,.076],[1.788,.033],[1.854,.033]],0x33312d,5,16);
    f.lathe(u,.266,[[1.613,.015],[1.65,.063],[1.69,.058]],0xffe7b2,7,12);
  }
}

export function makeBed(m,r){
  headwall(m,r);
  const {side,bed:t,finish:h}=r;
  const f=fixtureFrame(m,{...t,face:[-side,0]});
  const w=f.width;
  const trim=h.metal,oak=h.wood,linenTone=h.hotel==='warehouse'?0xe9e5db:ivory;
  f.rounded(0,0,w-.125,2.015,.135,.005,.053,0x241f1b,1);
  f.rounded(0,0,w,2.09,.149,.11,.054,oak,1);
  f.rounded(0,0,w,2.11,.017,.214,.044,trim,5);
  f.rounded(0,-.02,w-.046,2.055,.131,.26,.061,h.accent,3);
  f.rounded(0,-.02,w-.048,2.053,.199,.385,.075,0xebdecb,3);
  f.rounded(0,-.02,w-.045,2.055,.02,.509,.065,linenTone,3);

  const modern=h.hotel==='gallery',loft=h.hotel==='warehouse';
  const panels=modern?3:loft?12:7;
  f.box(0,-1.07,w+1.24,.101,1.398,.034,oak,1);
  for(const y of [1.367,1.412])f.box(0,-1.005,w+1.23,.023,.011,y,trim,5);
  for(let i=0;i<panels;i++){
    const pitch=(w+.137)/panels;
    const u=pitch*(i-(panels-1)/2);
    const end=Math.abs(i+.5-panels/2)/(panels/2);
    const high=h.hotel==='deco'?1.307-.163*end:1.231;
    f.rounded(u,-.98,pitch-.006,.144,high-.22,.22,.052,loft?oak:h.accent,loft?1:3);
    if(!loft&&!modern){
      for(const y of [.752,1.057])f.rod([u,-.904,y],[u,-.895,y],.013,h.wood,3);
    }
  }
  for(const s of signs){
    const x=s*(w*.5+.312);
    // Individual bedside outlets, rocker switches, flexible reading lamps.
    f.box(x,-1.005,.184,.044,.096,.678,0x302825,5);
    for(let i=-1;i<=1;i++)f.box(x+i*.056,-.981,.038,.012,.07,.692,trim,5);
    f.rod([x-s*.125,-1.007,1.19],[x-s*.125,-.929,1.19],.05,trim);
    f.rod([x-s*.125,-.93,1.19],[x-s*.162,-.765,1.11],.012,trim);
    f.rod([x-s*.162,-.765,1.11],[x-s*.254,-.725,1.057],.042,trim);
    f.rod([x-s*.248,-.728,1.061],[x-s*.259,-.723,1.054],.036,0xffebbc,7);
  }

  const sheets=m.mark();
  linen(m,f,-.566,1.139,w,.632,.144,.26,linenTone,r.level,.038);
  linen(m,f,-.622,-.245,w+.009,.688,.048,.198,ivory,r.level,.018);
  linen(m,f,.488,.912,w+.032,.664,.011,.309,h.accent,r.level);
  for(const at of [.509,.878]){
    linen(m,f,at,at+.014,w+.049,.674,0,.305,h.metal,r.level);
  }
  const start=m.mark();
  pillows(m,r,0);
  return {start,sheets};
}

function pillows(m,r,lane){
  const {side,bed:t,finish:h}=r;
  const f=fixtureFrame(m,{...t,face:[-side,0]}),w=f.width;
  const tone=h.hotel==='warehouse'?0xe9e5db:ivory;
  for(const s of signs){
    const u=s*(w*.25-.031);
    if(s===lane){
      pillow(m,f,u,-.735,.678,w*.454,.153,1.356,s*.017,ivory,0xd0caba);
      pillow(m,f,u,-.591,.725,w*.433,.172,1.454,-s*.023,tone,0xbcb6a6);
    }else{
      pillow(m,f,u,-.721,.831,w*.454,.196,.37,s*.021,ivory,0xd0caba);
      pillow(m,f,u,-.506+s*.016,.803,w*.433,.23,.91,-s*.061,tone,0xbcb6a6);
    }
  }
  pillow(m,f,lane?-lane*w*.198:-.057,-.297,.854,.554,.192,.451,.097,h.second,h.metal);
}

// The throw slides onto the unused side. Compress only the two cushions
// behind this guest, keeping their piping stitched to the moving panels.
// Preserve the room's single draw and upload only the changed vertex range.
export function bedCushions(plan,geometry,{start,sheets},end){
  const fields=['position','normal'].map(name=>{
    const attribute=geometry.attributes[name];
    return {name,attribute,rest:attribute.array.slice(start,end)};
  });
  // Soft contact on the actual cloth, including the curved pillow. Bake
  // this only on changing sides. A folded bed does no work between frames.
  const {color,position}=geometry.attributes;
  const light=color.array.slice(sheets,end),shade=new Uint8Array(light.length);
  function occlusion(origin,pillows){
    for(let i=sheets;i<end;i+=3){
      const p=i<start?position.array:pillows,k=i<start?i:i-start;
      const x=p[k]-origin.x,z=p[k+2]-origin.z;
      const across=Math.abs(x*plan.nx+z*plan.nz),along=-(x*plan.tx+z*plan.tz)*plan.side;
      const neck=Math.max(0,Math.min(1,(-along-.38)*5));
      const outline=along>.17?Math.abs(across-.155):across;
      const spread=along>.17?.159:.312-neck*.148;
      const ends=Math.max(0,along-.78,-along-.653)*5;
      const falloff=Math.exp(-1.62*((outline/spread)**2+ends*ends));
      for(let c=i-sheets;c<i-sheets+3;c++)shade[c]=light[c]*(1-.73*falloff);
    }
  }
  let lane=0,weight=0;
  return seat=>{
    const next=seat?.bed?.lane||lane;
    const t=Math.max(0,Math.min(1,((seat?.progress||0)-.29)/.403));
    if(t===weight&&next===lane)return;
    if(next!==lane){
      const m=roomModel(plan,0);
      pillows(m,plan,next);
      const flat=m.buildGeometry();
      flat.computeVertexNormals();
      for(const field of fields)field.target=flat.attributes[field.name].array;
      occlusion(seat.bed.pillow,flat.attributes.position.array);
      flat.dispose();
      lane=next;
    }
    weight=t;
    const amount=t*t*(3-2*t);
    for(let k=0;k<light.length;k++)color.array[sheets+k]=Math.round(light[k]+amount*(shade[k]-light[k]));
    color.clearUpdateRanges();
    color.addUpdateRange(sheets,light.length);
    color.needsUpdate=true;
    for(const {rest,attribute,target} of fields){
      for(let i=0;i<rest.length;i++)attribute.array[start+i]=rest[i]+amount*(target[i]-rest[i]);
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(start,rest.length);
      attribute.needsUpdate=true;
    }
  };
}

// A showroom sample can be seen from both ends. Keep the frame and the
// drape within the measured footprint of the display. No headwall or
// bedside lighting is baked into the room around it.
export function displayBed(m,f,t,h){
  const w=f.width,seed=t.more.seed;
  const tone=h.showroom==='linen'?0xe5dbc8:h.second;
  f.rounded(0,0,w-.125,2.02,.135,.005,.053,0x35271e,1);
  f.rounded(0,0,w,2.09,.149,.11,.054,h.wood,1);
  f.rounded(0,0,w,2.11,.017,.214,.044,h.metal,5);
  f.rounded(0,-.02,w-.046,2.055,.131,.26,.061,h.second,3);
  f.rounded(0,-.02,w-.048,2.053,.199,.385,.075,0xebdecb,3);
  f.rounded(0,-.02,w-.045,2.055,.02,.509,.065,ivory,3);
  f.box(0,-1.07,w,.09,t.h-.083,.04,h.wood,1);
  for(let i=-2;i<=2;i++){
    f.rounded(i*w/5,-.976,w/5-.012,.136,.923,.252,.059,tone,3);
    f.rod([i*w/5,-.926,.926],[i*w/5,-.895,.926],.016,h.wood,3);
  }
  linen(m,f,-.566,1.131,w,.632,.144,.26,ivory,seed,.038,true);
  linen(m,f,-.622,-.245,w+.009,.688,.048,.198,tone,seed,.018,true);
  linen(m,f,.461,.93,w+.032,.664,.011,.309,h.feature,seed,0,true);
  for(const s of signs)pillow(m,f,s*(w*.25-.031),-.69,.822,w*.454,.233,.564,s*.021,ivory,h.wood,true);
  pillow(m,f,-.042,-.396,.85,.582,.21,.505,.082,h.second,h.metal,true);
}
