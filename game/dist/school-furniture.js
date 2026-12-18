import {parts} from './site-model.js';

const steel=0x707674,chrome=0xb8bbb3,tube=0x465053,ink=0x1d282c,black=0x161b20;
const oak=0xbb8a59,birch=0xd6b282,maple=0xc59866,cream=0xe5dece,paper=0xf9f4e5;
const colors=[0x34647c,0xb95435,0x497769,0xe5b541,0x965f74,0x316494,0x493749];
const colorAt=n=>colors[n%colors.length];

function chair(m,x,z,tone,side=1){
  const {box}=m;
  for(const u of [-.171,.171]){
    for(const v of [-.151,.154])box(x+u,z+v,.028,.034,.459,0,tube,5);
    box(x+u,z-side*.172,.029,.034,.406,.411,tube,5);
  }
  box(x,z,.434,.433,.051,.405,tone);
  box(x,z-.197*side,.435,.06,.226,.651,tone);
  box(x,z-.197*side,.181,.062,.031,.796,tube);
}

function table(m,x,z,w,d,h,finish){
  for(const s of [-1,1]){
    const a=x+s*(w*.5-.092);
    m.box(a,z,.046,d-.071,.034,.011,tube,5);
    m.box(a,z,.056,.12,h-.052,.034,steel,5);
    m.box(a,z,.063,d-.069,.058,h-.098,tube,5);
  }
  m.box(x,z,w-.138,.067,.104,h-.17,steel,5);
  m.box(x,z,w,d,.054,h-.06,tube);
  m.box(x,z,w+.01,d+.01,.052,h-.049,finish,4);
}

function notebook(m,x,z,y,tint){
  m.box(x,z,.222,.285,.027,y,tint);
  m.box(x+.006,z,.214,.269,.019,y+.004,paper);
  m.box(x+.034,z-.045,.103,.047,.003,y+.027,paper);
  m.box(x-.081,z,.016,.282,.032,y,tube);
  m.box(x+.148,z,.014,.169,.012,y+.003,0xe6bd3e);
}

function screen(m,x,z,y,s){
  const {box}=m;
  box(x,z,.247,.17,.016,y,steel,5);
  box(x,z,.064,.04,.19,y+.015,tube,5);
  box(x,z,.534,.043,.338,y+.109,ink);
  box(x,z-.024,.507,.013,.292,y+.138,s?0x345677:0x387085,7);
  for(let i=0;i<4;i++)box(x-.179+.015*i,z-.032,.076,.005,.022,y+.397-.046*i,colorAt(i),7);
  box(x+.057,z-.032,.296,.004,.195,y+.203,cream);
  for(let i=0;i<5;i++)box(x+.071,z-.036,.181+(i%3)*.033,.006,.006,y+.358-.025*i,tube);
  box(x,z-.179,.411,.143,.029,y,ink);
  for(let j=0;j<4;j++)box(x,z-.228+.032*j,.397,.026,.008,y+.029,tube);
  box(x+.289,z-.135,.063,.094,.037,y,tube);
}

const bronze=0xc09445;
function furniture(m,item,c,k,v){
  const {box,rod,lathe}=m;
  const {w,h,d,type}=item,seat=c.primary?colorAt(v):c.locker;
  if(type==='chair'){chair(m,0,0,seat);return;}
  if(type==='desk'||type==='terminal'||type==='workbench'||type==='canteen'){
    const over=type==='canteen',y=c.primary?.704:.758,z=over?0:.284;
    table(m,0,z,w,over?.734:.608,y,over?0xb9c5b5:type==='workbench'?oak:birch);
    const double=type==='workbench'||over;
    for(const x of double?[-w*.25,w*.25]:[0]){
      if(over){
        for(const side of [-1,1]){
          box(x,side*(d/2-.22),w/2-.012,.371,.062,.39,seat);
          for(const dx of [-.26,.26])box(x+dx,side*(d/2-.2),.048,.211,.392,0,steel,5);
        }
      }else chair(m,x,-d/2+.2,seat);
    }
    if(type==='terminal')screen(m,0,.418,y,v%2);
    else if(!over && v%3)notebook(m,0,z,y+.007,colorAt(1+v));
    else if(over && v%3===1){
      box(.363,-.024,.44,.279,.018,y+.007,c.band);
      lathe(.394,-.09,[[y+.029,.08],[y+.073,.108]],cream,0,10);
      box(.52,.051,.074,.074,.128,y+.027,0xf1e0c2);
      box(.52,.051,.076,.076,.039,y+.049,colors[1]);
    }
    if(item.room?.type==='science'){
      box(.49,.302,.412,.179,.045,y+.011,steel);
      for(let i=0;i<4;i++){
        const x=.34+i*.094;
        lathe(x,.302,[[y+.056,.028],[y+.179,.028],[y+.185,.036]],colorAt(i+1),5,7);
      }
    }else if(item.room?.type==='art'){
      lathe(.57,.341,[[y,.068],[y+.14,.068]],paper,0,9);
      for(let j=0;j<5;j++)rod([.55,.341,y+.12],[.475+j*.043,.352,y+.29+.01*j],.011,colorAt(j));
    }
    return;
  }
  if(type==='bench'||type==='audience'){
    const n=Math.max(1,Math.floor(w/.6));
    for(const x of [-w*.39,0,w*.39])box(x,0,.073,d-.044,.424,0,tube,5);
    box(0,0,w,.081,.098,.31,tube,5);
    if(type==='bench'){
      for(const i of [-1,0,1])box(0,i*.153,w,.142,.056,.397,oak,4);
    }else for(let i=0;i<n;i++){
      const u=w*((i+.5)/n-.5),tone=0x833332;
      box(u,.011,w/n-.047,.437,.113,.347,tone);
      box(u,-.218,w/n-.063,.094,.692,.293,tone);
      box(u+w/n*.5,.037,.058,.379,.048,.631,maple,4);
      box(u+w/n*.5,.037,.049,.13,.328,.302,tube,5);
    }
    return;
  }
  if(type==='stage'){
    box(0,0,w,d,h-.06,0,0x643b26,4);
    box(0,0,w,d,.065,h-.065,oak,4);
    return;
  }
  if(type==='reception'||type==='teacher'){
    const front=type==='reception';
    box(0,0,w-.08,d-.09,.734,.053,c.band,5);
    if(front){
      box(0,.246,w-.055,.113,1.066,0,tube);
      box(0,.246,w,.321,.075,1.037,oak,4);
      for(let i=-w/2+.083;i<w/2-.03;i+=.083)box(i,.323,.059,.095,.916,.107,oak,4);
    }
    box(0,-.05,w,d-.12,.063,.769,birch,4);
    if(front || v%2)screen(m,0,-.086,.843,true);
    notebook(m,-w*.35,.023,.836,c.locker);
    lathe(w*.34,.052,[[.83,.054],[.966,.054]],steel,5,8);
    rod([w*.34,.052,.923],[w*.34+.038,.058,1.04],.014,colors[1]);
    return;
  }
  if(type==='books'){
    box(0,0,w-.014,d,h,0,oak,4);
    const n=Math.max(2,Math.floor(w/.94)),shelves=5;
    let seed=(k+7)*733+v;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<n;i++)for(let j=0;j<shelves;j++){
      const a=w*(i/n-.5)+.026,b=w*((i+1)/n-.5)-.031,y=.116+j*(h-.108)/shelves;
      box((a+b)/2,d*.5,b-a,.013,.312,y,tube);
      for(let x=a+.018;x<b-.074;){
        const span=.039+random()*.062;
        box(x+span*.48,d/2+.023,span-.006,.055,.204+random()*.094,y+.004,colorAt(Math.floor(random()*7)));
        if(random()>.72)box(x+span*.48,d/2+.052,span-.011,.008,.026,y+.051,cream);
        x+=span;
      }
    }
    return;
  }
  if(type==='piano'){
    box(0,-.125,w,.46,h,.007,ink,4);
    box(0,-.125,w+.04,.52,.069,h,black);
    box(0,.174,w,.406,.121,.679,black);
    for(const s of [-1,1]){
      box(s*(w/2-.075),.302,.096,.111,.691,0,ink);
      box(s*(w/2-.075),.302,.127,.152,.077,0,bronze);
    }
    const unit=(w-.18)/52;
    for(let i=0;i<52;i++){
      const x=(i-25.5)*unit;
      box(x,.245,unit-.003,.212,.028,.798,paper);
      if(i<51 && ![1,4].includes(i%7))box(x+unit*.5,.179,unit*.65,.137,.045,.824,ink);
    }
    for(const u of [-.09,0,.09])box(u,.183,.043,.137,.026,.058,bronze,5);
    return;
  }
  if(type==='lockers'){
    const n=Math.round(w/.345);
    box(0,0,w-.016,d-.05,h,0,0x283535,5);
    box(0,0,w,d,.051,h-.033,chrome,5);
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*.345;
      const color=c.primary?colorAt((i+v)%3):k===1?0x934633:c.locker;
      box(x,d*.5,.336,.057,h-.092,.067,color,5);
      box(x+.101,d*.5+.037,.054,.021,.182,h*.48,tube,5);
      box(x+.101,d*.5+.054,.033,.021,.103,h*.5,chrome,5);
      box(x,d*.5+.036,.092,.018,.046,h-.132,cream);
      for(let j=0;j<4;j++)box(x,d*.5+.033,.192,.008,.014,h-.207-.039*j,tube);
    }
    return;
  }
  if(type==='case'){
    box(0,0,w,d-.073,h,0,0x503522,4);
    box(0,d*.36,w-.125,.021,h-.164,.082,tube);
    const n=Math.floor(w/.39);
    for(const base of [.136,h*.48]){
      box(0,d*.437,w,.176,.044,base,birch,4);
      for(let i=0;i<n;i++){
        const a=w*((i+.5)/n-.5),z=d*.48,y=base+.045;
        box(a,z,.195,.135,.077,y,ink);
        const metal=i%3===1?chrome:bronze;
        lathe(a,z,[[y+.077,.074],[y+.129,.024],[y+.252,.024],[y+.293,.074],[y+.389,.113]],metal,5,8);
        for(const side of [-1,1])rod([a+side*.053,z,y+.261],[a+side*.15,z,y+.383],.01,metal);
      }
    }
    return;
  }
  if(type==='service'||type==='sink'){
    const food=type==='service';
    box(0,0,w-.17,d-.04,.857,.024,food?c.band:steel,5);
    box(0,0,w,d,.074,.824,chrome,5);
    if(food){
      for(let i=0;i<6;i++){
        const u=w*((i+.5)/6-.5);
        box(u,.013,w/6-.057,.51,.046,.897,steel,5);
        box(u,.011,w/6-.085,.45,.027,.938,i%2?0x9c5536:0xd4bea1);
      }
      for(const a of [-w*.46,0,w*.46])box(a,.178,.047,.045,.604,.878,tube,5);
      box(0,.178,w,.583,.074,1.475,steel,5);
      box(0,.336,w-.145,.049,.038,1.441,0xffe8c5,7);
    }else{
      box(0,.02,w*.52,.471,.012,.897,tube,5);
      rod([.39,.05,.89],[.39,.05,1.29],.027,chrome);
      rod([.39,.05,1.29],[.16,.05,1.29],.027,chrome);
    }
    return;
  }
  const files=type==='files';
  box(0,0,w,d-.025,h,0,files?steel:oak,files?5:4);
  const rows=files?4:1;
  for(let k=0;k<rows;k++)for(const sign of [-1,1]){
    const y=k*h/rows;
    box(sign*w/4,d/2,w*.5-.025,.037,h/rows-.026,y,files?chrome:birch);
    box(sign*w/4,d/2+.042,.131,.054,.039,y+h/rows*.5,tube,5);
  }
}

// A school has hundreds of seats. Share the hardware for each matching
// size and finish. The arrangement and loose items still vary by room.
export function* furnishSchool(f,kit,c){
  const batches=new Map();
  for(const {k,y,fixtures} of f.floors)for(const item of fixtures){
    const {type,a,b,face,w,h,d,tone,room}=item;
    const v=(tone+(room?.seed??0)+f.seed)%3;
    const key=[type,w.toFixed(2),d.toFixed(2),h.toFixed(2),
      type==='workbench'?room?.type:'',type==='lockers'?k:'',/^(desk|chair|terminal|books|workbench|canteen)$/.test(type)?v:0].join(' ');
    if(!batches.has(key))batches.set(key,{item,k,v,transforms:[]});
    // Bits 0..2 are the occupied storeys. From across the street only
    // the window bays are in view. The double-height gym can also be
    // seen looking through its observation windows on the next floor.
    let mask=1<<k;
    if(room?.height>f.rise)mask|=2;
    if(room?.start===0 || !room && b<=f.cross.start+.62)mask|=8;
    batches.get(key).transforms.push({a,b,face,y,mask});
  }
  const detail=[];
  for(const {item,k,v,transforms} of batches.values()){
    const m=parts();
    furniture(m,item,c,k,v);
    const mesh=kit.instances(m,transforms,item.type);
    if(mesh)detail.push({mesh,transforms,source:mesh.instanceMatrix.array.slice()});
    yield;
  }
  let layer=0;
  return (a,b,y)=>{
    const outside=b<.08 || a<f.lo || a>f.hi || b>f.depth;
    const k=Math.max(0,Math.min(f.levels-1,Math.floor((y+.19)/f.rise)));
    const next=outside?(b> -14&&b<=0?9:8):1<<k;
    if(layer===next)return;
    layer=next;
    for(const {mesh,transforms,source} of detail){
      const buffer=mesh.instanceMatrix;
      let count=0;
      for(let i=0;i<transforms.length;i++)if(transforms[i].mask&layer){
        buffer.array.set(source.subarray(i*16,i*16+16),count++*16);
      }
      mesh.visible=count>0;
      mesh.count=count;
      if(count)buffer.needsUpdate=true;
    }
  };
}
