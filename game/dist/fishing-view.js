import {MathUtils} from './vendor/three.module.min.js';
import {displayCatch} from './fishing-gear.js';
import {tackleHint} from './fishing.js';

// Frame both the tip and the water. Follow the lift around to the leader
// without replacing the actor or posing a second copy for a catch screen.
export function fishingCamera(camera,r,pitch,look,dt){
  const {lerp,damp}=MathUtils;
  const t=displayCatch(r);
  r.pan=damp(MathUtils.clamp((r.pan??0)+look,-1.24,1.24),0,look?0:1.42,dt);
  const a=r.angle+r.pan-2.58*t;
  const size=MathUtils.smoothstep(r.fish?.length??0,41,94);
  const back=lerp(3.22,2.09+.43*size,t)+Math.max(0,.84-camera.aspect)*1.52;
  const side=-.93*(1-t);
  const {x,y,z}=r.origin;
  camera.position.set(x-Math.sin(a)*back+side*Math.cos(a),
    y+lerp(1.98+pitch*2.2,1.38,t),z-Math.cos(a)*back-side*Math.sin(a));
  const target=lerp(3.42,.36,t);
  camera.lookAt(x+Math.sin(r.angle)*target+Math.cos(r.angle)*.135*t,
    y+lerp(.82-pitch*1.45,1.18-.15*size,t),z+Math.cos(r.angle)*target-Math.sin(r.angle)*.135*t);
  camera.near=.042;camera.fov=lerp(54,44+2*size,t);camera.updateProjectionMatrix();
}

export function rodButton(r){
  return ({ready:'WIND UP',power:'CAST',cast:'…',wait:'WAIT',bite:'STRIKE',fight:r.reeling?'EASE':'REEL',
    lift:'…',landed:'RELEASE',release:'…',miss:'RETRY'})[r.stage];
}

export function showFishing($,fishing,near,visible,touch,pad){
  const panel=$('fishing-status'),r=fishing?.active;
  panel.hidden=!visible || !(r || near);
  if(panel.hidden)return;
  const [title,hint]=r?tackleHint(r,fishing.bait):['Pier fishing','E · Take out rod'];
  const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
  const stage=r?.stage??'bank',fighting=stage==='fight',winding=stage==='power',bite=stage==='bite';
  const fill=fighting?r.tension:winding?r.power:bite?1-r.age/r.window:0;
  panel.dataset.state=fighting && r.tension>.92?'danger':stage;
  text('fish-title',title);
  const controls=touch?hint.replace('Hold E to cast','Tap twice to cast').replace('G switch bait','BAIT to change')
    .replace('Hold E to reel','Tap REEL').replace('Reeling · E to ease','Tap EASE to stop').replace('E · Take out rod','Tap FISH')
    .replace(/\bE\b/g,r?rodButton(r):'FISH').replace('A / D','Steer to').replace(/^[AD] · /,''):
    pad?hint.replace(/\bE\b/g,pad).replace('A / D','Stick to').replace(/^[AD] · /,'Stick · ').replace('G switch bait','↓ bait'):hint;
  text('fish-action',controls);
  const meter=$('fish-meter');
  meter.hidden=!(fighting || winding || bite);
  if(!meter.hidden)$('fish-fill').style.width=Math.round(MathUtils.clamp(fill,0,1)*100)+'%';
  const caption=$('fish-detail');
  caption.hidden=!r;
  if(r)text('fish-detail',(fighting?'Line tension · '+Math.round(r.line*3.28084)+' ft out':bite?'Float submerged':winding?'Cast power':'Catch & release')
    +'    /    '+(touch?'Move back to pack':pad?'Stick back to pack':'F pack up'));
}
