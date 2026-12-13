import { qinv, qmul, qrot, qaxis } from './body.js';

// Render-only joints. Keep the motion library, collision rig and the
// garment's base skin unchanged. All four pivots bind at the belt line.
export const PANELS=4;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const X=[1,0,0];
export function drapedSkirt(id){return id==='bias-full-skirt';}

// Weights run around the circumference of the skirt, continuously across
// every pleat and UV seam. A cloth point on the centre line mustn't be
// forced to choose one leg. Keep the fitted waistband and tucked seams.
export function panelSkin(rig,piece){
  if(!rig.drape || piece.id!==rig.drape)return piece;
  const skinIndex=piece.skinIndex.slice(),skinWeight=piece.skinWeight.slice();
  const hip=rig.index.get('pelvis'),[,cy,cz]=rig.bind[hip].p;
  const base=rig.bones.length, s=rig.height/1.76;
  const p=piece.position;
  for(let i=0,j=0;i<p.length;i+=3,j+=4){
    const down=(cy-p[i+1])/s;
    if(down<=0)continue;
    const free=ease((down+.005)/.229);
    const through=ease((down-.234)/.416);
    const front=ease(.5+((p[i+2]-cz)/s-.016)/(.213+.138*down));
    skinIndex[j]=base;
    skinIndex[j+1]=base+1;
    skinWeight[j]=front*free*(1-through);
    skinWeight[j+1]=(1-front)*free*(1-through);
    if(free<1){
      skinIndex[j+2]=skinIndex[j+3]=hip;
      skinWeight[j+2]=1-free;
      skinWeight[j+3]=0;
    }else{
      skinIndex[j+2]=base+2;
      skinIndex[j+3]=base+3;
      skinWeight[j+2]=front*through;
      skinWeight[j+3]=(1-front)*through;
    }
  }
  return {skinIndex,skinWeight};
}

// In a frame fixed to the belt, find the two supporting knees and ankles.
// The forward knee lifts the front of the dress, whichever leg is leading.
// Past the knee, gravity keeps the hem hanging until a shin lifts it too.
export function hangingPanels(rig,at){
  const here=name=>at(rig.index.get(name));
  const hip=here('pelvis'),p=hip.p,base=rig.bind[rig.index.get('pelvis')];
  const body=qmul(hip.q,qinv(base.q)),inverse=qinv(body);
  const s=rig.height/1.76,hinge=.336*s;
  function relative(joint){
    const pos=here(joint).p;
    return qrot(inverse,[pos[0]-p[0],pos[1]-p[1],pos[2]-p[2]]);
  }
  const knees=[relative('calf_l'),relative('calf_r')];
  const ankles=[relative('foot_l'),relative('foot_r')];
  const out=[];
  for(const sign of [1,-1]){
    const angle=v=>Math.atan2(sign*v[2],Math.max(.163*s,-v[1]));
    const lift=Math.max(0,Math.max(...knees.map(angle))-.054);
    const kick=Math.max(0,Math.max(...ankles.map(angle))-.105);
    const gather=sign<0?Math.max(...ankles.map(a=>ease((a[1]/s+.764)/.24)*ease((-a[2]/s+.057)/.284))):0;
    const opening=Math.min(1.22,Math.max(lift*.89,kick*(sign<0?.763:.495))+.21*gather);
    const sweep=Math.min(1.299,.784*kick+.33*opening+.154*gather);
    const upper=qmul(body,qaxis(X,-sign*opening));
    const lower=qmul(body,qaxis(X,-sign*sweep));
    const anchor=[0,-.026*s,sign*.123*s];
    const extension=sign*s*(sign<0?.071:.026)*ease(opening/.6);
    const c=qrot(body,[0,anchor[1],anchor[2]+extension]),d=qrot(upper,anchor);
    const waist=[p[0]+c[0]-d[0],p[1]+c[1]-d[1],p[2]+c[2]-d[2]];
    out[sign>0?0:1]={p:waist,q:upper};
    const a=qrot(upper,[0,-hinge,sign*.113*s]),b=qrot(lower,[0,-hinge,sign*.113*s]);
    const up=qrot(body,[0,.099*gather*s,0]);
    out[sign>0?2:3]={p:waist.map((x,j)=>x+a[j]-b[j]+up[j]),q:lower};
  }
  return out;
}
