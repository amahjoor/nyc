// Strike the panel and the smaller parts attached to it separately.
// Render each set of damped modes once. At contact the audio graph only
// needs a buffer source and the usual distance, pan and low-pass stages.
const rate=24000;
export function materialImpact(context,kind,hard){
  const basket=kind==='basketHit',roof=kind==='roofStomp';
  const duration=basket?(hard ? .91:.68):roof ? .56:.48;
  const buffer=context.createBuffer(1,Math.ceil(duration*rate),rate);
  const pcm=buffer.getChannelData(0);
  let seed=basket?1493:roof?6589:5193;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1);
  function ring(at,pitch,decay,level,sweep=0){
    let phase=0;
    const start=Math.round(at*rate),length=Math.min(pcm.length-start,Math.ceil(rate*decay*6));
    const drop=Math.exp(-1/(rate*decay)),settle=Math.exp(-1/(rate*.016));
    const step=pitch*2*Math.PI/rate;
    for(let i=0;i<length;i++){
      phase+=step*(1+sweep);sweep*=settle;
      pcm[start+i]+=Math.sin(phase)*level;
      level*=drop;
    }
  }
  function knock(at,level,decay,colour){
    let lp=0,hp=0;
    const start=Math.round(at*rate),drop=Math.exp(-1/(rate*decay));
    for(let i=start;i<Math.min(pcm.length,start+rate*decay*6);i++){
      lp+=(noise()-lp)*colour;hp+=(lp-hp)*.08;
      pcm[i]+=(lp-.86*hp)*level;level*=drop;
    }
  }
  if(basket){
    // A narrow rim, wire mesh, a second contact at the base and the
    // progressively quieter rattle when it tips onto the paving.
    function clang(t,power,detune){
      knock(t,power,.024,.81);
      for(const [hz,tail,amp] of [[203,.056,.34],[392,.113,.23],[531,.169,.22],
          [806,.102,.18],[1122,.14,.14],[1547,.063,.1],[2161,.046,.103],[3156,.028,.07]]){
        ring(t,hz*detune,tail,power*amp);
        ring(t+.001,hz*detune*1.018,tail*.71,power*amp*.41);
      }
      for(let i=0;i<9;i++){
        const at=t+.012+i*.0115+.004*noise();
        const gain=power*(1-i/10);
        knock(at,gain*.34,.008,.97);
        ring(at,1565+noise()*530,.021,gain*.145);
      }
    }
    clang(0,1,1);
    clang(.075,hard ? .53:.33,.89);
    if(hard){
      clang(.282,.68,.935);
      clang(.393,.36,1.11);
      knock(.278,.8,.092,.29);
    }
  }else{
    const tuning=roof ? .83:1;
    // Short, heavy thud, the sheet flexing, then a smaller return
    // strike through the body and a brief rattle from the trim.
    knock(0,1.1,.021,.36);
    knock(.002,.5,.005,.96);
    ring(0,roof?56:72,.078,.49,.67);
    for(const [hz,tail,amp] of [[114,.065,.4],[158,.082,.29],[223,.064,.28],[313,.091,.118],
        [381,.031,.075],[584,.034,.053],[731,.055,.046]]){
      ring(.001,hz*tuning,tail,amp,.081);
      ring(.036,hz*tuning*.976,tail*.7,-amp*.4);
    }
    const snap=hard ? .05:.034;
    knock(snap,.55,.027,.37);
    ring(snap,196*tuning,.046,.31,-.36);
    ring(snap,322*tuning,.027,.21,-.19);
    for(const [at,power] of [[.014,.36],[.032,.23],[.079,.15],[.112,.09],[.15,.056]]){
      knock(at,power,.009,.92);
      ring(at,833+70*noise(),.024,power*.16);
      ring(at,1830+300*noise(),.019,power*.16);
    }
    if(roof)knock(.082,.52,.058,.14);
  }
  let peak=.001;
  for(let i=0;i<pcm.length;i++)peak=Math.max(peak,Math.abs(pcm[i]));
  for(let i=0;i<pcm.length;i++){
    const fade=Math.min(1,i/9,(pcm.length-1-i)/190);
    pcm[i]=.96*Math.tanh(pcm[i]*1.45/peak)*fade;
  }
  return {regions:{[kind]:[0,pcm.length/rate]},buffer};
}
