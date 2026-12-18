import {hasStandingRoom} from './pedestrian-motion.js';

// Temporary walking companions. The bond lives outside the actor record
// so a saved encounter, a streamed replica or a wardrobe cannot keep the
// rest of the crowd alive. The people still have independent routes,
// steering, body contacts, animation clocks and traffic decisions.
const partners=new WeakMap();
export const walkingCompany=person=>partners.get(person);

const travelling=p=>!!p.run && !p.streetRole && !p.gone && !p.visit && !p.driverCar && !p.talkingTo &&
  !p.fear && !p.escape && !p.reaction && !p.grappled && !p.robbery && !p.limp &&
  !p.busWait && !p.airborne && !p.sitting && !p.roadDetour && !p.avoid &&
  (p.state==='walk' || p.state==='wait' || p.state==='cross');

// Keep both shoulders on the pavement, allowing a little extra room
// on the kerb side. Use this centre for arrivals and when regrouping.
function centreOf(depth,gap,mid){
  const half=gap*.5;
  return Math.max(half+.47,Math.min(depth-half-.42,mid));
}

function ready(p){
  return !p.detour && !p.pass && !p.trafficDodge && !p.nearPass && !p.onPhone &&
    !(p.age<p.keepRightUntil) && !(p.scare>0) && !(p.bumped>0) && (p.forwardPace??1)>.55;
}

export function createWalkingPairs(){
  const pairs=new Set();
  // Two simultaneous arrivals can take the adjoining ends of their
  // allotted stretches. Never move a walker already on screen. If either
  // new spot is blocked, both original positions and routes survive.
  function join(a,b,s,span,place){
    if(span>10 || span<.7 || a?.age)return false;
    return meet(a,b,s,place,null);
  }

  // Later arrivals come one at a time. A new one may start beside a
  // recent arrival outside the camera. Never relocate the earlier actor.
  function refill(b,nearby,start,end,visible,place){
    if(b.run.depth<1.96 || b.run.plaza || b.run.stair || visible(b))return false;
    let nearest=null,d=10;
    for(const a of nearby){
      if(a.run!==b.run || a.age>5 || a.state!=='walk' || a.s<start+.2 || a.s>end-.2 ||
          a.resident || partners.has(a) || !travelling(a) || !ready(a) || visible(a))continue;
      const gap=Math.abs(a.s-b.s);
      if(gap<d){d=gap;nearest=a;}
    }
    return !!nearest && meet(nearest,b,nearest.s,place,visible);
  }

  function meet(a,b,s,place,visible){
    if(!a || !b || a===b || partners.has(a) || partners.has(b) || a.run!==b.run ||
        !travelling(a) || !travelling(b) || a.state!=='walk' || b.state!=='walk' ||
        b.age || a.resident || b.resident || a.look.member===b.look.member)return false;
    const {run,way}=a;
    if(run.depth<1.96 || run.stair || run.plaza || s<2 || run.length-s<2 ||
        (way>0?run.length-s:s)<8)return false;
    // Use the existing independent phases, leaving the random stream
    // for outfits, pedestrian intentions and signals alone.
    const seed=(a.phase*.73+b.phase*1.63)%1;
    const chance=visible ? .43 : run.depth<2.34 ? .20 : .255;
    if(seed>chance)return false;
    const n=seed/chance;
    const spacing=run.depth<2.34 ? .834+.096*n : .92+.19*n;
    const side=a.lane<run.depth*.5?1:-1;
    const mid=centreOf(run.depth,spacing,a.lane+spacing*side*.5);
    const lane=mid+spacing*side*.5;
    const offset=.105+.079*Math.cos(3.7*b.phase);
    const one=visible ? a : place(a,s-offset,mid-spacing*side*.5,way,a);
    const two=one && place(b,s+offset,lane,way,a);
    if(!two || Math.abs(one.y-two.y)>.18 || !hasStandingRoom(two,[one]))return false;
    if(visible && (visible(two) || (a.x-two.x)**2+(a.z-two.z)**2>1.55))return false;
    if(!visible)Object.assign(a,one);
    Object.assign(b,two);
    const together={a,b,seed:n,age:0,time:0,length:8.4+3.1*n,spacing,side,turn:null};
    partners.set(a,{friend:b,group:together,first:true});
    partners.set(b,{friend:a,group:together,first:false});
    pairs.add(together);
    return true;
  }

  // A companion may already have turned the corner. Prefer their
  // destination among the normal open choices. Never copy a decision
  // to enter a crossing, a signal state, or a specific landing spot.
  function turn(person,end,open){
    const pair=partners.get(person)?.group;
    if(!pair)return;
    const old=pair.turn;
    if(old && old.actor!==person && old.from===person.run && old.end===end &&
        pair.age-old.at<5 && open.some(o=>o.link===old.choice)){
      pair.turn=null;
      return old.choice;
    }
  }
  function remember(person,end,choice){
    const pair=partners.get(person)?.group;
    if(pair)pair.turn={actor:person,from:person.run,end,choice,at:pair.age};
    return choice;
  }

  // One snapshot for both walkers. They ease back alongside after
  // giving way. In single file let ordinary following distance win.
  function update(dt,people){
    for(const pair of pairs){
      const {a,b}=pair;
      const d2=(a.x-b.x)**2+(a.z-b.z)**2;
      if(!travelling(a) || !travelling(b) || !people.includes(a) || !people.includes(b) ||
          d2>36 || Math.abs(a.y-b.y)>.78 || (a.run===b.run && a.way!==b.way)){
        pair.chat=false;
        partners.delete(a);partners.delete(b);pairs.delete(pair);
        continue;
      }
      const one=partners.get(a),two=partners.get(b);
      pair.age+=dt;
      one.pace=two.pace=one.lane=two.lane=undefined;
      pair.chat=false;
      if(a.state!=='walk' || b.state!=='walk' || a.run!==b.run)continue;
      const depth=a.run.depth,ahead=(a.s-b.s)*a.way;
      const together=depth>=1.96 && ready(a) && ready(b);
      if(together){
        const gap=Math.min(pair.spacing,depth-.91),half=gap*.5;
        const centre=centreOf(depth,gap,(a.lane+b.lane)*.5);
        one.lane=centre-half*pair.side;two.lane=centre+half*pair.side;
      }
      const stagger=.19*Math.sin(pair.time*.71+pair.seed*6);
      const slack=together?ahead-stagger:Math.sign(ahead)*Math.max(0,Math.abs(ahead)-1.06);
      const pace=Math.min(a.look.pace,b.look.pace)+.18*Math.abs(a.look.pace-b.look.pace);
      const correction=slack*.58;
      one.pace=pace-Math.max(-.21,Math.min(.67,correction));
      two.pace=pace+Math.max(-.67,Math.min(.21,correction));
      if(together && Math.abs(ahead)<.63 && d2>.58 && d2<2.49 &&
         Math.cos(a.heading-b.heading)>.82){
        pair.chat=true;
        pair.time+=dt;
      }
    }
  }
  function clear(){
    for(const {a,b} of pairs){partners.delete(a);partners.delete(b);}
    pairs.clear();
  }
  return {join,refill,turn,remember,update,clear};
}
