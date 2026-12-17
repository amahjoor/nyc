// A short burst of displaced water and a spray of rising bubble tones.
// Build each layer once. A hand strike uses a recorded splash when loaded.
export function waterSound(context,kind){
  const rate=24000;
  const gulp=kind==='resurface', splash=kind==='splash', stroke=kind==='stroke';
  const length=stroke?.36:gulp?.73:splash?1.42:.86;
  const buffer=context.createBuffer(1,Math.round(rate*length),rate);
  const out=buffer.getChannelData(0);
  let state=1253,low=0,mid=0,treble=0;
  function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
  for(let i=0;i<out.length;i++){
    const t=i/rate;
    const white=random()*2-1;
    low+=(white-low)*.031;mid+=(white-mid)*.19;treble+=(white-treble)*.64;
    const s=t/length;
    const env=Math.min(1,s*57)*Math.exp(-s*(splash?4.6:5));
    out[i]=gulp?(treble-mid+.4*low)*Math.sin(Math.PI*s)**2*(.21+.12*Math.sin(s*7)):
      (splash?1:stroke?.39:.23)*env*(1.38*low+.47*mid+(stroke?.51:.23)*treble);
    if(splash)out[i]+=.17*Math.sin(2*Math.PI*t*(93-t*90))*Math.exp(-13*t);
  }
  for(let k=0;k<(splash?64:gulp?3:stroke?6:14);k++){
    const start=Math.floor(out.length*(.05+.67*random()));
    const hz=(stroke?370:130)+random()**2*(splash?1050:630);
    const amp=(splash?.07:gulp?.018:.088)*(.5+random()*.5);
    for(let i=start;i<Math.min(out.length,start+rate*.163);i++){
      const t=(i-start)/rate;
      out[i]+=amp*Math.sin(2*Math.PI*hz*t*(1+2.65*t))*Math.exp(-t*32)*Math.min(t*430,1);
    }
  }
  for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i])*Math.min(1,(out.length-i-1)/300);
  return buffer;
}
