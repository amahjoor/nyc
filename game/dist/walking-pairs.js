import {hasStandingRoom} from './pedestrian-motion.js';

// Temporary walking companions. The bond lives outside the actor record
// so a saved encounter, a streamed replica or a wardrobe cannot keep the
// rest of the crowd alive. The people still have independent routes,
// steering, body contacts, animation clocks and traffic decisions.
const partners=new WeakMap();
export const walkingCompany=person=>partners.get(person);

const travelling=p=>!!p.run && !p.gone && !p.visit && !p.driverCar && !p.talkingTo &&
  !p.fear && !p.escape && !p.reaction && !p.grappled && !p.robbery && !p.limp &&
  !p.busWait && !p.airborne && !p.sitting && !p.roadDetour && !p.avoid &&
  (p.state==='walk' || p.state==='wait' || p.state==='cross');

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
    if(!a || !b || a===b || partners.has(a) || partners.has(b) || a.run!==b.run ||
        !travelling(a) || !travelling(b) || a.state!=='walk' || b.state!=='walk' ||
        a.age || b.age || a.resident || b.resident || a.look.member===b.look.member)return false;
    const {run,way}=a;
    if(run.depth<1.96 || run.stair || run.plaza || s<2 || run.length-s<2 ||
        (way>0?run.length-s:s)<8 || span>10 || span<.7)return false;
    // Use the existing independent phases, leaving the random stream
    // for outfits, pedestrian intentions and signals alone.
    const seed=(a.phase*.73+b.phase*1.63)%1;
    if(seed>.29)return false;
    const n=seed/.29;
    const spacing=run.depth<2.34 ? .834+.096*n : .92+.19*n;
    const side=a.lane<run.depth*.5?1:-1;
    const lane=a.lane+spacing*side;
    if(lane<.46 || lane>run.depth-.39)return false;
    const offset=.105+.079*Math.cos(3.7*b.phase);
    const one=place(a,s-offset,a.lane,way,a);
    const two=one && place(b,s+offset,lane,way,a);
    if(!two || Math.abs(one.y-two.y)>.18 || !hasStandingRoom(two,[one]))return false;
    Object.assign(a,one);Object.assign(b,two);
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
        const centre=Math.max(half+.47,Math.min(depth-half-.42,(a.lane+b.lane)*.5));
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
  return {join,turn,remember,update,clear};
}
