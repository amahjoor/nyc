import {note} from './piano-keys.js';

const rate=24000,tau=Math.PI*2;
const scale=[0,2,3,5,7,8,10]; // A0 to G1
const cache=new WeakMap(),last=new WeakMap();
const partials=[1,.614,.427,.271,.084,.125,.153,.075,.053,.034];

// Damped, slightly inharmonic pairs of strings. The hammer loses its
// brightness well before the soundboard stops ringing. Render each of
// the 18 notes on first use, then share it across all concert rooms.
export function pianoTone(context,key){
  if(!cache.has(context))cache.set(context,new Map());
  const tones=cache.get(context);
  if(tones.has(key))return tones.get(key);
  const pitch=27.5*2**(Math.floor(key/7)+scale[key%7]/12);
  const length=key<24?1.57:1.181;
  const buffer=context.createBuffer(1,Math.round(rate*length),rate);
  const wave=buffer.getChannelData(0);
  function mode(f,decay,level){
    const r=Math.exp(-decay/rate),step=tau*f/rate;
    const a=2*r*Math.cos(step),b=r*r;
    let s=level*Math.sin(step),prev=0;
    for(let k=0;k<wave.length;k++){
      wave[k]+=s;
      const next=a*s-b*prev;
      prev=s;s=next;
    }
  }
  for(let i=1;i<=partials.length;i++){
    const f=pitch*i*Math.sqrt(1+(.000057+.00000027*pitch)*(i*i-1));
    const level=.212*partials[i-1],decay=1.73+.00269*pitch+i*i*.202;
    mode(f,decay,level);
    if(i<6)mode(f*(1.00118+i*.00033),decay*1.076,level*.61);
  }
  mode(89,38,.057);
  mode(182,56,.043);
  mode(1132,121,.075);
  const near=Math.floor(rate*.027),far=Math.floor(rate*.064);
  for(let k=0;k<wave.length;k++){
    wave[k]*=Math.min(1,k/(rate*.0043));
    if(k>=near)wave[k]+=.156*wave[k-near];
    if(k>=far)wave[k]+=.089*wave[k-far];
    wave[k]*=Math.min(1,(wave.length-k-1)/(.098*rate));
  }
  const tone={buffer,regions:{piano:[0,buffer.duration]}};
  tones.set(key,tone);
  return tone;
}

export function playPiano(world,actor,level){
  const playhead=actor.piano.playhead;
  if(!last.has(playhead))last.set(playhead,[-1,-1]);
  const hands=last.get(playhead);
  for(let hand=0;hand<2;hand++){
    const left=hand===0;
    const {key,slot,progress}=note(playhead.time,left);
    // Trigger near contact. Holding the note, pausing, losing the room
    // or skipping a long frame must never replay a run of old notes.
    if(progress<.049 || slot===hands[hand])continue;
    const entering=hands[hand]===-1;
    hands[hand]=slot;
    if(progress>(entering?.161:.464))continue;
    const strength=(left?.351:.396)*(slot%4===0?1:slot%2?.806:.924);
    world.play('piano',actor.piano,level*strength,26,1,false,pianoTone(world.c,key));
  }
}
