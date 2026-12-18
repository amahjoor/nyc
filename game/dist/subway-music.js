// Resonances excited by short, reproducible stick attacks. The pan has
// paired ringing partials, the buckets a falling thud, the thin lid a
// spray of inharmonic modes. No recording or network fetch is needed.
const rate=32000,tau=2*Math.PI;
const modes=[
  [[83,13,.32],[114,15,.25],[208,22,.144],[327,32,.158],[732,42,.053],[2131,102,.041]],
  [[194,17,.242],[277,19,.201],[363,21,.201],[894,33,.137],[1551,38,.12],[3433,67,.069]],
  [[697,7.2,.073],[1226,5,.094],[1735,7,.08],[1898,7,.089],[2691,9,.086],[2947,8,.076],[4582,11,.119],[5517,13,.07],[6439,26,.061],[8352,42,.159]],
  [[261.626,3.4,.259],[263,4.9,.084],[523.92,6,.232],[528,7.1,.068],[782,5.1,.131],[1055,8.7,.102],[1337,11,.051],[2064,19,.06],[3286,36,.04]]
];
function strike(wave,i){
  let seed=34965+i,delay=.4;
  const pan=i===3,drum=i<2;
  for(const [f,decay,gain] of modes[i]){
    const step=tau*f/rate,r=Math.exp(-decay/rate);
    let prev=0,s=gain*Math.sin(step);
    const b=r*r,steady=2*r*Math.cos(step);
    for(let k=0;k<wave.length;k++){
      const a=drum && k<2520?2*r*Math.cos(step*(1+.247*(1-k/2520)**4)):steady;
      wave[k]+=s;
      const next=a*s-b*prev;
      prev=s;s=next;
    }
  }
  for(let k=0;k<wave.length;k++){
    const life=drum?128:pan?76:1200;
    seed=Math.imul(1664525,seed)+1013904223|0;
    const noise=seed/2147483648;
    delay+=.41*(noise-delay);
    wave[k]+=(noise-delay)*(.137*Math.exp(-k/life)+.036*Math.exp(-k/1640));
    wave[k]*=Math.min(1,k/42);
    // Early tiled-wall reflections followed by the return across the tracks.
    if(k>=1034)wave[k]+=.183*wave[k-1034];
    if(k>=2286)wave[k]+=.094*wave[k-2286];
    wave[k]*=Math.min(1,(wave.length-1-k)/874);
  }
}

export function percussionBank(context){
  const regions=[[0,.55],[.56,.55],[1.12,1.04],[2.17,1.63]];
  const buffer=context.createBuffer(1,rate*3.82,rate),data=buffer.getChannelData(0);
  regions.forEach(([start,length],i)=>strike(data.subarray(Math.round(start*rate),Math.round((start+length)*rate)),i));
  return {buffer,regions};
}

export class PlatformMusic{
  constructor(world){this.world=world;this.voices=[];}
  update(actor){
    if(!actor && !this.actor)return;
    const world=this.world,now=world.c.currentTime;
    const at=actor && world.position(actor,17);
    if(!(at?.gain>.002))actor=null;
    const time=actor?.act.time;
    const restart=actor!==this.actor || actor && (time<this.last || time-this.last>.58);
    if(restart){
      for(const {gain,source,until} of this.voices){
        if(until<now)continue;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0,now,.035);
        source.stop(now+.16);
      }
      this.voices.length=0;this.actor=actor;this.next=actor?time-.045:0;
    }
    if(!actor)return;
    const {score}=actor.act;
    this.last=time;
    this.bank??=percussionBank(world.c);
    this.voices=this.voices.filter(v=>v.until>now);
    // Never replay a missed handful of drum hits at once on a slow frame.
    const from=Math.max(this.next,time-.045),end=time+.156;
    if(end<=from)return;
    const {duration,notes}=score;
    for(let pass=Math.floor(from/duration);pass<=Math.floor(end/duration);pass++){
      const base=pass*duration;
      for(const n of notes){
        const onset=base+n.at;
        if(onset<from)continue;
        if(onset>=end)break;
        const pan=n.tone>2,key=pan?3:n.tone;
        const speed=pan?2**((n.tone-60)/12):1+n.sign*.046;
        const when=now+Math.max(0,onset-time-.007),length=this.bank.regions[key][1]/speed;
        const volume=at.gain*n.strength*(pan?.55:.47);
        const voice=world.source(key,false,volume,at.pan,speed,at.cutoff,this.bank,null,null,
          {at:when,duration:length*.68,release:.071});
        if(voice)this.voices.push({...voice,until:when+length});
      }
    }
    this.next=end;
  }
}
