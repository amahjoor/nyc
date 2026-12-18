import {Parts} from './transport-models.js';
import {HALF,NARROW_HALF,frameGrip,litterHeight} from './stretcher.js';
import {responseGrip} from './response-pose.js';
import {carPoint} from './car-door.js';

const yellow=0xf2b523,black=0x192129,rubber=0x323840,white=0xe5e9e3,red=0xd43d32,
  silver=0xb9c6c9,bag=0x283a45,canvas=0x134e66,webbing=0x193441;
const profile=[[1,.15],[.96,.57],[.77,.91],[.32,.985],[.07,1],[-.2,.98],[-.61,.938],[-.9,.78],[-1,.27],[-.91,0],[.88,0]];
const templates=new Map();

function litter(p,half,covered){
  const compact=half<1,{side,forward}=frameGrip({half,lift:1}),handle=half-forward;
  if(compact){
    // An evacuation chair. Drop the centre of the seat below the hand
    // holds to leave room for a seated adult between the two carriers.
    p.box([0,-.184,-.04],[.414,.067,.356],canvas);
    p.box([0,.076,-.24],[.394,.577,.03],canvas,[-.113,0,0]);
    p.box([0,-.643,.097],[.332,.032,.194],rubber);
    for(const s of [-1,1]){
      p.rod([s*.181,-.16,-.217],[s*.181,.395,-.273],.014,yellow);
      p.rod([s*.167,-.646,.043],[s*.167,-.125,.139],.013,silver);
      p.rod([s*.193,-.203,-.201],[s*.193,-.203,.142],.015,silver);
      for(const z of [-.174,.126])p.rod([s*side,0,z],[s*.196,-.205,z],.014,yellow);
    }
  }else{
    // Low folding chassis with crossed stays, mattress and roller wheels.
    for(const s of [-1,1]){
      p.rod([s*.19,-.117,-.653],[s*.19,-.117,.653],.022,silver);
      p.rod([s*.25,.018,-.424],[s*.25,.153,-.386],.013,silver);
      p.rod([s*.25,.153,-.386],[s*.25,.153,.32],.017,yellow);
      p.rod([s*.25,.153,.32],[s*.25,.014,.372],.013,silver);
      for(const z of [-1,1]){
        p.rod([s*.19,-.111,z*.628],[s*.19,-.014,-z*.593],.017,yellow);
        p.rod([s*.19,-.111,z*.591],[s*.19,-.172,z*.601],.018,black);
        p.rod([s*.165,-.174,z*.601],[s*.214,-.174,z*.601],.061,rubber);
        p.rod([s*.159,-.174,z*.601],[s*.223,-.174,z*.601],.028,silver);
        p.box([s*.226,0,z*.725],[.051,.054,.088],red);
      }
      p.rod([-.216,-.035,s*.643],[.216,-.035,s*.643],.016,silver);
    }
    p.loft([[-.89,.16,-.036,.013],[-.79,.247,-.039,.05],[.74,.247,-.039,.05],
      [.858,.163,-.032,.031]],profile,canvas);
    p.oval([0,.058,-.707],[.184,.057,.166],white);
    p.box([0,.055,.33],[.401,.042,.587],0xb9ced5);
  }
  for(const s of [-1,1])p.rod([s*side,0,-handle],[s*side,0,handle],.019,yellow);
  for(const end of [-1,1]){
    const build=g=>{
      const z=end*handle;
      for(const s of [-1,1]){
        if(compact)g.rod([s*side,0,z-end*.327],[s*side,0,z],.014,silver);
        g.rod([s*side,0,z-.071],[s*side,0,z+.071],.022,rubber);
        g.rod([s*side,0,z-.072],[s*side,0,z-.086],.024,black);
        g.rod([s*side,0,z+.072],[s*side,0,z+.086],.024,black);
      }
    };
    if(compact)p.pivot('rail'+end,[0,0,0],build);
    else build(p);
  }
  if(!covered)return;
  // A fitted opaque cover has its own outline, seam and retention straps.
  const rows=compact?[
    [-.274,.12,-.066,.482],[-.198,.185,-.15,.669],[-.099,.216,-.152,.643],
    [.023,.207,-.15,.452],[.106,.186,-.16,.107],[.203,.129,-.122,.046]
  ]:[
    [-.865,.1,.079,.157],[-.796,.147,.066,.333],[-.683,.158,.059,.342],
    [-.569,.207,.053,.288],[-.487,.221,.05,.313],[-.334,.231,.05,.339],
    [-.184,.225,.052,.321],[.006,.207,.052,.281],[.207,.181,.051,.266],
    [.397,.176,.052,.258],[.605,.149,.053,.236],[.768,.142,.051,.29],[.854,.123,.051,.228]
  ];
  p.loft(rows,profile,bag);
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    p.rod([0,a[3]+.001,a[0]],[0,b[3]+.001,b[0]],.004,0x61727a);
  }
  for(const i of compact?[2]:[5,9]){
    const [z,w,y,top]=rows[i];
    for(const s of [-1,1]){
      p.rod([0,top+.006,z],[s*w*.74,top-.012,z],.019,black);
      p.rod([s*w*.74,top-.012,z],[s*w+.004*s,y+.053,z],.019,black);
    }
    p.box([.073,top+.009,z],[.042,.024,.055],silver);
  }
  if(compact)p.loft([[.012,.114,-.621,-.063],[.069,.146,-.618,.024],
    [.185,.132,-.576,.044],[.207,.107,-.52,.019]],profile,bag);
}

function camera(p){
  p.box([0,0,0],[.17,.11,.084],black);
  p.box([0,.059,0],[.082,.035,.073],rubber);
  p.box([0,.066,.041],[.061,.015,.012],white);
  p.box([0,.007,-.043],[.101,.065,.005],0x50636a);
  for(const x of [-.078,.078])p.rod([x,-.051,0],[x,.045,0],.023,rubber);
  for(const [z,r,c] of [[.049,.047,rubber],[.076,.041,black],[.106,.044,rubber],[.117,.045,red],[.13,.041,black],[.133,.033,0x3c6877]])
    p.rod([0,0,z-.026],[0,0,z],r,c);
  p.rod([-.055,.039,.011],[-.055,.063,.011],.013,silver);
}

function pad(p){
  p.box([0,0,0],[.209,.284,.014],0x93633c);
  p.box([0,0,-.008],[.193,.25,.005],white);
  for(let i=0;i<9;i++)p.box([0,.071-i*.021,-.011],[.155,.003,.002],0x73909e);
  p.box([0,.126,-.013],[.088,.032,.013],silver);
  p.rod([-.121,-.07,-.009],[-.034,.038,-.025],.007,black);
}

function medicalKit(p) {
  p.box([0,.117,0],[.371,.223,.267],0xb73525);
  p.box([0,.229,0],[.357,.041,.25],red);
  for(const s of [-1,1]){
    p.box([s*.216,.108,0],[.06,.176,.223],red);
    p.box([s*.112,.13,0],[.029,.262,.28],webbing);
    p.rod([s*.117,.232,0],[s*.082,.313,0],.012,webbing);
    p.box([0,.074,s*.14],[.356,.034,.013],yellow);
    for(const dim of [[.085,.027,.01],[.027,.085,.01]])p.box([0,.157,s*.14],dim,white);
  }
  p.rod([.085,.312,0],[-.085,.312,0],.017,black);
}

function marker(p){
  for(const s of [-1,1])p.box([0,.066,s*.024],[.117,.137,.008],yellow,[-s*.358,0,0]);
  p.box([0,.068,.034],[.014,.077,.007],black,[-.358,0,0]);
}

const builders={
  camera,pad,medicalKit,marker,
  stretcher:p=>litter(p,HALF,false),transfer:p=>litter(p,HALF,true),
  chair:p=>litter(p,NARROW_HALF,false),coveredChair:p=>litter(p,NARROW_HALF,true)
};
export function gearFor(key){
  if(!Object.hasOwn(builders,key))return null;
  if(!templates.has(key)){
    const p=new Parts();builders[key](p);
    const root=p.finish();root.name=key;
    templates.set(key,root);
  }
  return templates.get(key).clone();
}

function litterRow({frame,car,patient,unit,time},extras){
  if(frame.load>=1)return null;
  const covered=frame.loaded && unit==='recovery';
  const large=frame.half>=1;
  const type=large ? (covered?'transfer':'stretcher') : (covered?'coveredChair':'chair');
  // Align both ends to the two people's feet on stairs. Align to the van
  // during loading, keeping the same patient and stretcher together.
  const load=frame.load || 0, t=load*load*(3-2*load);
  const dest=carPoint(car,0,-1.57);
  const x=frame.x+(dest.x-frame.x)*t,z=frame.z+(dest.z-frame.z)*t;
  const level=frame.y+litterHeight(frame);
  const y=level+(car.y+.91-level)*t;
  const turn=car.angle-frame.angle;
  const angle=frame.angle+t*Math.atan2(Math.sin(turn),Math.cos(turn));
  const pitch=-(frame.tilt||0)*(1-t);
  if(frame.loaded && !covered && patient.look){
    frame.figure??={look:patient.look,member:patient.look.member,responseRole:'patient'};
    const support=large?y+.113:Math.max(frame.y+.51,y-.115);
    Object.assign(frame.figure,{x,y:support,z,heading:angle,clip:large?'stretcherRest':'slingRest',
      time,frameTilt:pitch,carry:null});
    extras.push(frame.figure);
  }
  const row=[car.id+'-lift',type,x,y,z,angle,pitch];
  if(!large){
    const grip=frameGrip({...frame,tilt:0});
    row.push(Math.max(0,frame.half-grip.forward-(NARROW_HALF-.157)));
  }
  return row;
}

export function gearRows(teams,player,extras,cases) {
  const rows=[];
  for(const team of teams||[]){
    if(team.frame && (!team.file?.handoff || team.frame.loaded) && Math.hypot(team.frame.x-player.x,team.frame.z-player.z)<155){
      const row=litterRow(team,extras);
      if(row)rows.push(row);
    }
    if(team.phase!=='examining')continue;
    for(const a of team.people){
      if(Math.hypot(a.x-player.x,a.z-player.z)>65)continue;
      const grip=responseGrip(a),angle=a.heading,dx=Math.sin(angle),dz=Math.cos(angle);
      if(a.task==='photograph' || a.task==='notes'){
        const photo=a.task==='photograph';
        rows.push([a.id,photo?'camera':'pad',a.x+dx*grip.forward,a.y+grip.y,a.z+dz*grip.forward,angle,photo?.8:.98]);
      }
      if(a.task==='evidence' || a.task==='photograph' && team.time>6)
        rows.push([a.id+'-mark','marker',a.x+.58*dx+.25*dz,a.y,a.z+.58*dz-.25*dx,angle,0]);
      if(a.task==='treat' && a===team.people[0])
        rows.push([a.id+'-kit','medicalKit',a.x+.22*dx-.45*dz,a.y,a.z+.22*dz+.45*dx,angle,0]);
    }
  }
  for(const file of cases||[]){
    const hold=file.handoff;
    if(hold && !hold.patient.gone && Math.hypot(hold.frame.x-player.x,hold.frame.z-player.z)<155)
      rows.push(litterRow(hold,extras));
  }
  return rows;
}

// One small batch per moving assembly, shared between the local street
// and any friends following the host's scene.
export function gearDisplay(field){
  const models=new Map();
  return function update(rows=[]){
    if(!rows.length && !models.size)return;
    const keep=new Set();
    for(const [id,type,x,y,z,angle,pitch,slide=0] of rows){
      const key=id+'/'+type;
      let group=models.get(key);
      if(!group){
        group=gearFor(type);
        if(!group)continue;
        field.add(group);models.set(key,group);
      }
      if(type==='chair' || type==='coveredChair'){
        group.getObjectByName('rail1').position.z=slide;
        group.getObjectByName('rail-1').position.z=-slide;
      }
      group.position.set(x,y,z);
      group.rotation.set(pitch,angle,0,'YXZ');
      keep.add(key);
    }
    for(const [key,group] of models)if(!keep.has(key)){field.remove(group);models.delete(key);}
  };
}
