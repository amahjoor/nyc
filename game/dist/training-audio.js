// Contact times are fractions of a rep. The crank makes two turns when
// seated, one when climbing. The jab and cross land on separate beats.
const sounds={
  treadmill:[[.08,'deck',.36],[.33,'deck',.34],[.58,'deck',.36],[.83,'deck',.34]],
  spinBike:[[.04,'chain',.15],[.54,'chain',.17]],
  ride:[[.02,'chain',.15],[.27,'chain',.13],[.52,'chain',.16],[.77,'chain',.13]],
  heavyBag:[[.23,'leather',.58],[.554,'leather',.78]],
  cableStation:[[.144,'guide',.28],[.944,'stack',.43]],
  dumbbells:[[.53,'collar',.16],[.937,'collar',.13]],
  weightBench:[[.513,'collar',.17],[.852,'pad',.13]],
  barbellRack:[[.518,'collar',.24],[.933,'collar',.18]],
  pull:[[.33,'guide',.13]],
  reformer:[[.144,'guide',.19],[.91,'pad',.22]],
  bridge:[[.85,'pad',.15]],
  exerciseMat:[[.33,'pad',.15],[.795,'pad',.14]],
  climber:[[.18,'pad',.15],[.43,'pad',.14],[.68,'pad',.15],[.93,'pad',.14]],
};

// A short surface transient, a damped body resonance and, for metal,
// secondary contact from loose links or a stack settling on its stops.
const timbre={
  deck:   [109,224,.043,.064,.20,.39,0],
  pad:    [159,324,.028,.102,.33,.13,0],
  leather:[74,164,.074,.032,.57,.47,0],
  collar: [810,2357,.085,.012,.27,.14,.019],
  stack:  [219,1274,.092,.016,.44,.28,.035],
  chain:  [1034,2724,.017,.009,.31,.11,.042],
  guide:  [347,861,.13,.15,.33,.047,0],
};

export function trainingSound(c,kind){
  const [low,hi,tail,hiss,friction,body,bounce]=timbre[kind];
  const rate=24000,length=5*Math.max(tail,hiss)+bounce*3;
  const b=c.createBuffer(1,Math.ceil(rate*length),rate),samples=b.getChannelData(0);
  let seed=72,filtered=0;
  function contact(start,force){
    for(let i=Math.round(start*rate);i<samples.length;i++){
      const t=Math.max(0,i/rate-start);
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const n=seed/2147483648-1;
      filtered+=.32*(n-filtered);
      const attack=Math.min(1,t/(kind==='guide' ? .069:.0014));
      const air=(n*.32+filtered*.68)*Math.exp(-t/hiss)*friction;
      const impact=Math.exp(-t/tail)*body*(Math.sin(2*Math.PI*low*t+1.45*(1-Math.exp(-t*98)))+
        .55*Math.sin(2*Math.PI*hi*t)*Math.exp(-t/tail));
      samples[i]+=attack*force*(air+impact)*Math.min(1,(samples.length-i)/160);
    }
  }
  contact(0,1);
  if(bounce)for(let i=1;i<=3;i++)contact(i*bounce,.61**i);
  return b;
}

export function soundWorkout(audio,a,playing){
  if(!a || a.stage!=='set'){audio.training=null;return;}
  const now=a.round+a.phase;
  const prev=audio.training===a?audio.lastRep:Math.max(-.01,now-.084);
  audio.training=a;audio.lastRep=now;
  if(!playing || now<=prev || now-prev>.35)return;
  const beats=sounds[a.drill.id]||sounds[a.machine.shape];
  if(!beats)return;
  for(const [phase,kind,level] of beats){
    const at=phase+Math.floor(prev-phase)+1;
    if(at>now)continue;
    const c=audio.ctx,key='gym-'+kind;
    if(!audio.sceneBuffers.has(key))audio.sceneBuffers.set(key,trainingSound(c,kind));
    const source=c.createBufferSource(),gain=c.createGain();
    source.buffer=audio.sceneBuffers.get(key);
    source.playbackRate.value=1+(a.hard ? .053:0)+.052*Math.sin(at*10)-Math.min(.109,(a.load||0)*.0011);
    gain.gain.value=level;
    source.connect(gain).connect(audio.master);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start(c.currentTime);
  }
}
