import {Vector3} from './vendor/three.module.min.js';
import {limbFit} from './limb-fit.js';
import {wrist,reachHand} from './hand-contact.js';
import {turn} from './standing-reach.js';

const X=[1,0,0],Y=[0,1,0];

// Keep the feet on the idle stance and start each hand at its existing
// shoulder. The open hand crosses the lane on green, then drops to rest.
// Use the other arm for a palm-out stop as the light changes.
export function fitTraffic(rig,pose,{wave=0,sweep=0,stop=0,look,dip,device}){
  const chain=limbFit(rig,pose);
  const twist=(.32-sweep*.51)*wave+.15*stop;
  turn(rig,pose,chain,'spine_02',Y,twist*.6+look*.21);
  turn(rig,pose,chain,'spine_03',Y,twist*.4);
  turn(rig,pose,chain,'Head',Y,look*.74-twist*.8);
  turn(rig,pose,chain,'Head',X,dip);
  if(device || !(wave||stop))return;
  const side=stop?'l':'r',sign=stop?1:-1;
  const shoulder=chain.frame(rig.index.get('upperarm_'+side)).p;
  const reach=stop?new Vector3(.091,.102,.385):new Vector3(-.17+.45*sweep,-.175+.11*Math.sin(sweep*Math.PI),.417-.12*sweep);
  const palm=stop?wrist([0,0,1],[.08,1,0]):
    wrist([-.8,.1,-.45],[.22+sweep*.62,.26,1-sweep*.5]);
  reachHand(rig,pose,chain,side,'support',palm,reach.multiplyScalar(rig.scale).add(shoulder),
    {amount:Math.max(wave,stop),offset:[0,0,0],pole:new Vector3(sign*.72,-1,-.2)});
}
