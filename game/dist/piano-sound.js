import {recital,firstAt} from './recital.js';

const rate=24000,tau=Math.PI*2;
const cache=new WeakMap(),players=new WeakMap();
const partials=[1,.614,.427,.271,.084,.125,.153,.075,.053,.034];

// A small fallback for a missing or undecodable sample bank. Cache one
// damped waveform per octave and let the player transpose it.
function fallback(context){
  const regions={};
  const keys=[33,45,57,69,81,93,105],time=2.24;
  const total=context.createBuffer(1,keys.length*time*rate,rate);
  for(const [j,key] of keys.entries()){
    const pitch=440*2**((key-69)/12);
    const wave=total.getChannelData(0).subarray(Math.round(j*rate*time),Math.round((j+1)*rate*time));
    regions[key]=[j*time,time];
    synth(wave,pitch);
  }
  return {buffer:total,regions,fallback:true};
}
function synth(wave,pitch){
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
}

function pianoBank(world){
  let session=cache.get(world);
  if(!session){
    session={bank:null};
    cache.set(world,session);
    world.readBank('recital.json','recital.flac')
      .then(bank=>{session.bank=bank;})
      .catch(()=>{session.bank=fallback(world.c);});
  }
  return session.bank;
}

// The mixer schedules attacks on its audio clock. A late video frame
// must never collapse a quick turn into a single chord or repeat notes.
export function playPiano(world,actor,level){
  const head=actor.piano.playhead,bank=pianoBank(world);
  if(!bank || !head.playing)return;
  const notes=recital(head.index).notes,t=head.time;
  const now=world.c.currentTime;
  let p=players.get(head);
  if(!p || p.revision!==head.revision || p.index!==head.index || t<p.time-.001 || t-p.time>.6){
    // Dampen the old chord when the player requests an encore. A key
    // queued ahead of a slow render frame may not have sounded yet.
    if(p)for(const {gain,source,until} of p.voices){
      if(until<=now)continue;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0,now,.043);
      source.stop(now+.21);
    }
    p={index:head.index,revision:head.revision,voices:[],next:firstAt(notes,t-.056)};
    players.set(head,p);
  }
  p.time=t;
  for(;p.next<notes.length;p.next++){
    const n=notes[p.next];
    if(n.at>t+.176)break;
    if(n.at<t-.075)continue;
    const root=bank.fallback?33+12*Math.round((n.key-33)/12):Math.round(n.key/3)*3;
    const speed=2**((n.key-root)/12);
    const strength=level*.417*(n.velocity/82)**1.44;
    const at=Math.max(now,now+n.at-t-.007);
    const duration=n.off-n.at,release=n.left?.133:.086;
    const voice=world.play(String(root),actor.piano,strength,26,speed,false,bank,{at,duration,release});
    if(voice){
      p.voices=p.voices.filter(v=>v.until>now);
      p.voices.push({gain:voice.gain,source:voice.source,until:at+duration+release*5});
    }
  }
}
