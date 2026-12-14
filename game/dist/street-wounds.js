// Where a round lands decides what it does to somebody. A knee that is hit
// cannot hold them up; a hand that is hit can still run. Nothing here moves
// anybody: crowd.js acts on the answer, and wound-pose.js draws it.

/**
 * How much each wound takes out of a person. A head wound is the end at once, and the others add up: two rounds in
 * the body, or a body wound on top of a leg, and a person does not get up again.
 */
export const TRAUMA={head:9,chest:2.4,gut:2,thigh:1,knee:1,shin:.8,foot:.5,arm:.6,hand:.4};
const LEG=new Set(['thigh','knee','shin','foot']), ARM=new Set(['arm','hand']);
export const isLeg=region=>LEG.has(region), isArm=region=>ARM.has(region);

/** The region and side of a named part: 'knee_l' is the left knee. Side is 1 for their left, -1 for their right, 0 for the middle. */
export function partOf(name){
  const [region,tag]=String(name||'chest').split('_');
  return {region:region in TRAUMA?region:'chest',side:tag==='l'?1:tag==='r'?-1:0};
}

/**
 * The part a round landed on when all that is known is the old three zones: the body is the chest or the belly, and
 * a leg is the shin of the side given.
 */
export function partForZone(zone,side=1,chance=Math.random()){
  if(zone==='head')return 'head';
  if(zone==='legs')return 'shin_'+(side<0?'r':'l');
  return chance<.45?'gut':'chest';
}

/**
 * What a round does to somebody hit in `part`.
 *
 * `trauma` is what earlier wounds have taken out of them; `speed` their pace over the ground; `down` whether they
 * are already on the ground; `caught` whether their weight was on the other foot, so that a leg giving way is a
 * stumble and not a fall; `lame` whether the other leg is hurt already. `chance` and `luck` are two numbers from 0 to 1.
 *
 * It answers with: `fatal`; `falls` now; `rises`, the seconds on the ground before they try to stand (Infinity if
 * they cannot); `sinks`, the seconds they stay on their feet before going down for good (0 if that is not going to
 * happen); `limp`, the leg that will not carry them, signed like `side` and up to 1; `keeps`, what is left to them:
 * 'run', 'limp' (a hobble), 'stagger' (a slow bent-over walk), 'drag' (along the ground on their arms) or 'none';
 * and `recoil`, the movement the blow starts on somebody still standing.
 */
export function woundFrom(part,{chance=Math.random(),luck=Math.random(),trauma=0,speed=0,down=false,caught=false,lame=false}={}){
  const {region,side}=partOf(part), weight=TRAUMA[region], total=trauma+weight;
  const wound={part,region,side,weight,fatal:false,falls:false,rises:Infinity,sinks:0,limp:0,keeps:'run',recoil:'hitChest'};
  if(region==='head'){wound.fatal=wound.falls=true;wound.keeps='none';return wound;}
  if(region==='chest'){
    // Most go down where they stand. A few keep their feet for some seconds before their legs go.
    wound.fatal=total>=3.2 || chance<.55;
    wound.falls=wound.fatal || down || luck<.7;
    wound.keeps=wound.fatal?'none':wound.falls?'drag':'stagger';
    if(!wound.falls)wound.sinks=3+6*luck;
    return wound;
  }
  if(region==='gut'){
    // Doubled over. It is not what kills at once, and it is not walked off either.
    wound.fatal=total>=3.4;
    wound.falls=wound.fatal || down || chance<.5;
    wound.keeps=wound.fatal?'none':wound.falls?'drag':'stagger';
    if(!wound.falls)wound.sinks=4+7*luck;
    wound.recoil='foldBack';
    return wound;
  }
  wound.fatal=total>=5;
  if(wound.fatal){wound.falls=true;wound.keeps='none';return wound;}
  if(ARM.has(region)){
    // It spins them and it hurts. It does not take their legs away, unless they were at a run and lose their footing.
    wound.falls=down || speed>3 && chance<.12;
    wound.rises=wound.falls?2.5+2*luck:0;
    wound.recoil=side>0?'reelLeft':'reelRight';
    return wound;
  }
  wound.limp=side*(region==='foot'?.9:region==='shin'?.95:1);
  wound.recoil='stumble';
  // With one leg gone already there is no standing on the other.
  const stands=!lame && region!=='knee' && !(region==='thigh' && luck<.35) && !(region==='shin' && luck<.22);
  if(region==='knee')wound.falls=true;
  else if(region==='thigh')wound.falls=down || !caught || chance<.6;
  else if(region==='shin')wound.falls=down || !caught;
  else wound.falls=down || !caught && (speed>2.2 || chance<.55);
  wound.keeps=stands?'limp':'drag';
  wound.rises=!wound.falls?0:!stands?Infinity:region==='foot'?3+2.5*luck:region==='shin'?4.5+4*luck:6+5*luck;
  return wound;
}

/** The worse of two wounds for what a person can still do: the one the body will be seen to favour. */
export function worse(a,b){
  if(!a)return b;
  if(!b)return a;
  const rank={none:5,drag:4,stagger:3,limp:2,run:1};
  return rank[b.keeps]>rank[a.keeps] || rank[b.keeps]===rank[a.keeps] && b.weight>=a.weight ? b : a;
}
