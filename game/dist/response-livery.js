import {Parts} from './transport-models.js';

const silver=0xabb7b8, rubber=0x1a1b20, white=0xf2f5ee,red=0xc7352d,
  navy=0x213445,amber=0xf1bc41,blue=0x2463a0;
const fleet=new Map();

function highRoof(p,w,roof,rear,medical) {
  const body=medical?white:0x22313f;
  const side=w*.985, cap=roof+.43,front=.215;
  const profile=[[1,.05],[1,.7],[.95,.94],[.86,1],[-.86,1],[-.95,.94],[-1,.7],[-1,.05]];
  p.loft([[rear+.01,side*.96,roof-.31,cap-.05],[rear+.18,side,roof-.31,cap],
    [front+.26,side*.98,roof-.31,cap],[front+.82,side*.942,roof-.133,roof+.23],
    [front+1.09,side*.88,roof-.08,roof+.025]],profile,body);
  // The rooftop condenser, access panel and vents sit above the cargo bay.
  p.box([0,cap+.054,-1.32],[1.28,.16,1.39],medical?silver:0x51606a);
  p.box([0,cap+.143,-1.35],[1.18,.035,1.2],body);
  for(const s of [-1,1]){
    p.rod([s*.33,cap+.162,-1.36],[s*.33,cap+.171,-1.36],.23,rubber);
    for(let i=-4;i<=4;i++)p.box([s*.33+i*.044,cap+.177,-1.36],[.022,.016,.45],silver);
    p.box([s*.79,cap+.03,-.6],[.046,.048,3.99],silver);
  }
  for(const s of [-1,1]){
    const face=w+.009,rot=s*Math.PI/2;
    // Stay behind the two crew doors. The original door handles and
    // mirrors travel independently when either occupant gets out.
    const z=(rear+.29)*.5,span=-rear-.12;
    p.box([s*(face-.047),1.619,z],[.094,.99,span],body);
    p.box([s*face,1.173,z],[.012,.216,span],medical?red:silver);
    p.box([s*face,1.041,z],[.012,.032,span],medical?amber:0x8eabb5);
    p.box([s*face,1.314,z],[.012,.024,span],medical?red:0x89adba);
    p.lettering(medical?'AMBULANCE':'MEDICAL EXAMINER',[s*(face+.014),1.777,z],2.21,.321,rot,
      medical?'#f2f5ee':'#22313f',medical?'#bc3428':'#e8eeee');
    p.lettering(medical?'CITY MEDICAL SERVICE':'CITY SERVICES',[s*(face+.014),1.506,z],1.76,.128,rot,
      medical?'#f2f5ee':'#22313f',medical?'#274f74':'#c1d2db');
    for(const edge of [rear+.26,.004]){
      p.box([s*face,2.067,edge],[.023,.078,.19],silver);
      p.box([s*(face+.014),2.067,edge],[.011,.062,.15],medical?red:amber);
    }
  }
  const back=rear-.026,hinge=.926*w;
  p.box([0,1.455,back],[hinge*2,1.643,.028],0x0e1419);
  // Recessed cargo trim, interior lighting and stretcher channels. The
  // passenger cell stays closed off from the cargo side of the vehicle.
  p.box([0,2.155,back-.016],[1.75,.12,.007],0x3f4c57);
  p.box([0,2.15,back-.02],[.55,.044,.007],0xffefca,null,'lamp');
  p.box([0,.728,back-.016],[1.764,.109,.009],0x4d575c);
  p.pivot('runners',[0,0,0],guides=>{
    for(const s of [-1,1])guides.box([s*.252,.697,back-.125],[.038,.03,.295],silver);
  });
  for(const s of [-1,1]){
    p.box([s*.747,1.447,back-.017],[.227,1.328,.01],0x26343d);
    p.box([s*.605,1.447,back-.018],[.029,1.328,.01],0x515c65);
    for(const y of [.95,1.28,1.62,1.98]){
      p.box([s*.747,y,back-.024],[.204,.017,.01],0x536069);
      p.box([s*.747,y-.046,back-.023],[.067,.015,.011],silver);
    }
    p.box([s*.534,1.42,back-.016],[.042,1.27,.009],0x24333b);
    p.box([s*.252,.724,back-.014],[.038,.057,.011],rubber);
    for(const y of [.827,1.029,1.226])p.box([s*(hinge-.004),y,back-.069],[.08,.174,.055],y===1.029?amber:red);
  }
  p.box([0,.565,back-.118],[hinge*2,.067,.36],rubber);
  p.box([0,.587,back-.294],[hinge*1.96,.04,.022],silver);
  p.box([0,2.314,back],[hinge*2,.14,.1],body);
  for(const s of [-1,1]){
    p.box([s*hinge,1.463,back],[.083,1.73,.115],body);
    p.pivot(s>0?'port':'starboard',[s*hinge,1.439,back-.052],door=>{
      const x=-s*hinge*.5;
      door.box([x,0,0],[hinge-.011,1.593,.061],body);
      door.box([x,-.34,.033],[hinge-.147,.628,.012],0x39444a);
      door.box([x,.261,.035],[hinge-.18,.48,.012],rubber);
      door.box([x,.261,.042],[hinge-.246,.419,.009],0x2a414a);
      door.rod([x,-.144,.057],[x,-.517,.057],.017,silver);
      if(s===1)door.lettering('NY  •  CITY',[x,-.553,-.047],.343,.156,Math.PI,'#eeece5','#1a3c5d');
      door.box([x,.261,-.034],[hinge-.18,.48,.016],rubber);
      door.box([x,.261,-.044],[hinge-.226,.428,.009],0x2b414a,null,'glass');
      door.box([x,-.269,-.037],[hinge-.011,.19,.021],medical?red:silver);
      door.box([x,-.399,-.037],[hinge-.011,.033,.022],medical?amber:0x89adba);
      door.lettering(medical?'EMS':'OCME',[x,-.065,-.051],.495,.144,Math.PI,medical?'#f2f5ee':'#22313f',medical?'#274f74':'#e8eeee');
      door.box([-s*(hinge-.114),-.537,-.041],[.047,.158,.026],rubber);
      for(const y of [-.57,.53])door.box([-.023*s,y,-.039],[.121,.066,.024],silver);
    });
  }
  if(medical){
    for(let i=-2;i<=2;i++)p.box([i*.2,2.3,back-.067],[.102,.046,.026],red);
  }
}

function lights(p,w,roof,rear,medical){
  p.box([0,roof+.455,.117],[1.6,.091,.212],rubber);
  for(const sign of [-1,1]){
    const tone=medical?red:amber;
    p.box([sign*.44,roof+.533,.117],[.668,.093,.185],tone);
    p.box([sign*w*.74,roof+.228,rear-.097],[.316,.114,.052],tone);
    p.pivot('pulse'+sign,[0,0,0],lamp=>{
      for(let i=0;i<4;i++)lamp.box([sign*(.2+.16*i),roof+.537,.118],[.142,.092,.209],
        i===3?white:medical?0xff3926:0xffae11,null,'lamp');
      lamp.box([sign*w*.74,roof+.228,rear-.13],[.289,.1,.021],medical?0xff3e31:0xffba21,null,'lamp');
    });
  }
}

// Keep templates and materials shared. Only the two hinges and flash
// phases are independent per vehicle.
export function serviceTrim(unit,detail,roof){
  const investigative=unit==='investigation',medical=unit==='medical';
  if(!medical && unit!=='recovery' && !investigative)return null;
  const w=detail.width,rear=detail.bounds.min.z;
  const key=[unit,w,roof,rear].join(':');
  if(!fleet.has(key)){
    const p=new Parts();
    if(investigative){
      p.box([0,roof+.057,-.22],[.044,.066,.19],rubber);
      p.rod([0,roof+.079,-.29],[0,roof+.37,-.42],.011,rubber,.004);
      for(const s of [-1,1]){
        p.box([s*.5,.97,detail.bounds.max.z+.008],[.215,.063,.028],rubber);
        p.pivot('pulse'+s,[0,0,0],l=>l.box([s*.5,.97,detail.bounds.max.z+.023],[.184,.044,.024],s>0?red:blue,null,'lamp'));
      }
    }else{
      highRoof(p,w,roof,rear,medical);
      lights(p,w,roof,rear,medical);
    }
    fleet.set(key,p.finish());
  }
  const root=fleet.get(key).clone();
  root.name=medical?'City ambulance':investigative?'Investigation vehicle':'Medical examiner transport';
  const left=root.getObjectByName('port'),right=root.getObjectByName('starboard');
  const guides=root.getObjectByName('runners');
  if(guides)guides.visible=false;
  const a=root.getObjectByName('pulse1'),b=root.getObjectByName('pulse-1');
  a.visible=b.visible=false;
  return {root,update(time,car){
    const on=!car.destroyed && !car.controlled && !!(car.siren || car._response || car.rearAccess || car._crewOut && car.parked);
    const cycle=(time*1.55)%1;
    a.visible=on && (cycle<.084 || cycle>.16 && cycle<.26);
    b.visible=on && (cycle>.5 && cycle<.584 || cycle>.66 && cycle<.76);
    if(left){
      left.rotation.y=-(right.rotation.y=(car.rearAccess||0)*1.74);
      guides.visible=car.rearAccess>.29;
    }
  }};
}
