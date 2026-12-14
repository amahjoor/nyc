import {checkoutAxes} from './checkout-model.js';
import {roomPoint} from './room.js';

// Distances in metres on the two sloping screens. Both occupy the same
// printed atlas, seen from opposite sides of the counter.
export const operator={u:-.038,width:.272,v0:-.027,h0:.211,v1:-.070,h1:.382,side:1,x0:5,x1:375};
export const reader={u:.147,width:.077,v0:-.095,h0:.193,v1:-.071,h1:.228,side:-1,x0:387,x1:502};
export const keys=Array.from('123456789·0⌫',(label,i)=>({
  label,x:183+(i%3)*58,y:53+Math.floor(i/3)*48,w:52,h:43
}));
export const accept={x:10,y:194,w:152,h:45};
const low=.022,high=.978;

export function screenFrame(room,till,y){
  const axes=checkoutAxes(room,till.da,till.db),right=Math.sign(room.tz*room.nx-room.tx*room.nz)||1;
  function point(panel,sx,sy){
    const {u,width,v0,h0,v1,h1,side}=panel;
    const dx=u+right*side*(sx-.5)*width,v=v0+(v1-v0)*sy;
    const [x,z]=roomPoint(room,till.a+axes.ua*dx+axes.va*v,till.b+axes.ub*dx+axes.vb*v);
    return [x,y+till.up+h0+(h1-h0)*sy,z];
  }
  function centre(key){
    const sx=(key.x+key.w/2-operator.x0)/(operator.x1-operator.x0);
    const sy=(1-(key.y+key.h/2)/256-low)/(high-low);
    return point(operator,sx,sy);
  }
  const uv=(panel,sx,sy)=>[(sx?panel.x1:panel.x0)/512,sy?high:low];
  return {point,centre,uv};
}
