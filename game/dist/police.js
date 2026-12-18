import {shopWitness,startReport,stepReport,releaseReport} from './witness-phone.js';
import { partOf, partForZone, isLeg } from './street-wounds.js';
import {addMark} from './wound-mark.js';
import {resetCustody,chooseLead,stepCuffs,custodyIntent} from './custody.js';
import { roadsideStop, stopTarget, extractionGrip } from './roadside-stop.js';
import { IncidentResponse } from './incident-response.js';
import { recordIncident,needsTransport } from './incident-reports.js';
import { crewExits, finishExit, stepCrewExit } from './patrol-exit.js';
import { receiveImpulse, stepImpulse, followFloor } from './character-physics.js';
import { trafficAtHeight } from './road-level.js';
import { canStepOver, hasStandingRoom, limitPedestrianStep, localWalkRoute, routeSpace, walkTowards } from './pedestrian-motion.js';
import { resetVehicleDynamics } from './vehicle-dynamics.js';
import { patrolAppearance } from './human-cast.js';
import { roomHasSight, roomLocal, roomPoint, walkRoom } from './room.js';
import { aroundPeople, peopleInRoom, roomWalkStep, shopAisle } from './room-walk.js';
import { shopStairRoute } from './shop-entrance.js';
import { streetRoomLine } from './weapon-aim.js';
import { OFFICER_LINES } from './social-focus.js';
import { MAX_STARS, OFFENCES, SUSTAINED, starsFor, evadeTime, heatRadius, heatTime } from './wanted.js';

// The police: how wanted the player is, who is sent, how they hunt, and how it
// ends. The simulation owns the cars and moves them along the streets; this
// module decides where a patrol is going, takes the wheel when one has the
// player in front of it, and runs everything that is not a car: officers on
// foot, the helicopter, gunfire and the arrest.
//
// A chase has two states. In `chase` somebody can see the player and every
// unit knows where they are. Out of sight for a moment it becomes `search`:
// units go to where the player was last seen and fan out from there, each
// seeing only what is in front of it, and a clock runs down. Seen again, it is
// a chase again; if the clock runs out, the player has got away.
const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnDelta = (from, to) => ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI;
// How wanted the player is for what, and how long the police keep looking, is the ladder in wanted.js.
export { MAX_STARS, OFFENCES, evadeTime };
// Patrol cars answering, by stars.
const UNITS = [0, 1, 2, 4, 6, 8, 10], MAX_PATROLS = 14, MAX_OFFICERS = 10;
// How far a unit notices a crime that is not the one it is chasing.
const WATCH = 55;
const WARNING_WINDOW = 16, FLEE_TIME = 8;
const DOOR_APPROACH = {a:0,b:-.75}, DOOR_INSIDE = {a:0,b:.6};
// How far a unit sees in a chase and in a search, how near it notices
// whatever its heading, and the half-angle of what it watches while searching.
export const SIGHT = { chase: 90, search: 62, changed: 24, close: 14, cone: 55 * Math.PI / 180 };
const CONE_COS = Math.cos(SIGHT.cone);
// A patrol car leaves the street and drives straight at the player inside this.
const INTERCEPT = 55, CAR_RADIUS = 0.92;
// Officers run a little slower than the player can.
const OFFICER = { radius: 0.4, run: 7.2, search: 3, health: 100, range: 45, hold: 12 };
export const HELICOPTER = { stars: 3, height: 62, speed: 34, chaseSight: 75, beam: 32 };
// Seconds held before the cuffs go on.
// Shooting: seconds to bring the gun up, seconds for the aim to settle, and the range at which a settled shot at somebody standing still is even odds.
const AIM = { raise: .9, settle: 2.6, even: 9 };
/**
 * The chance that one shot from an officer lands. A pistol is a short-range
 * thing: even odds at nine metres on somebody standing still, one in five by
 * thirty, and much less on anyone moving, in a car, or with a hurried shot.
 */
export function hitChance(away, speed, driving, settle = AIM.settle, following = false) {
  let chance = .92 / (1 + Math.pow(Math.max(0, away) / AIM.even, 1.35) * .85);
  // Across the sights, a running target is a small one; a car covers most of whoever is in it.
  chance *= 1 / (1 + Math.max(0, speed) * (driving ? .09 : .28));
  if (driving) chance *= .55;
  chance *= .35 + .65 * clamp((settle - AIM.raise) / (AIM.settle - AIM.raise), 0, 1);
  // The second and third shots of a burst climb.
  if (following) chance *= .7;
  return clamp(chance, .02, .85);
}
export const OFFICER_LOOK = patrolAppearance('');

export class Police {
  constructor(sim) {
    this.sim = sim;
    this._rng = 0x9e3779b9;
    this._serial = 0;
    this.shotsFired = 0;
    this.neverWanted = false;
    this.cases = [];
    this.responders=new IncidentResponse(this);
    this.clear();
  }

  /** Everything forgotten at once: the player was arrested, put in hospital, or has travelled. */
  clear() {
    this.encounters?.finish();
    this.state = 'clear';
    this.fieldOfficers = [];
    this.aidUntil=0;
    this.lastKnown = null;
    this.evade = 0; this.evadeTotal = 0; this._travelCredit=0;
    this.searchTime = 0; this.chaseTime = 0; this.fleeTime = 0;
    this.officers = []; this.downOfficers=[]; this.shots = [];
    this.helicopter = null;
    resetCustody(this); this.roadside=null; this.checkDoorAt=0; this.searchRoom = null;
    // Calls on their way in, who has died, and what the police last saw the player in.
    this.calls?.forEach(releaseReport);
    this.calls = []; this.killed = 0; this.fallen = 0; this.known = null; this.armed = false;
    // How many people the police know were hurt, how often a patrol car was rammed, and how long four stars have lasted.
    this.victims = 0; this.rammed = 0; this.heldTime = 0;
    // What the police know the player by, and the area that stays hot once a search is given up.
    this.facts = { vehicle: null, outfit: null, face: null, weapon: false }; this.hot = null;
    this._describeAt = 0; this._heatLookAt = 0;
    this.talkedDownAt = -Infinity; this.tauntedAt = -Infinity;
    this._seen = false; this._unseen = 0; this._lookAt = 0; this._dispatchAt = 0; this._stoppedFor = 0; this._saidAt = -Infinity;
    this.localResponse = false;
    this.localResponders = null;
    this.patrols = new Set();
    this.warningHeat = 0; this.warningUntil = 0;
    for (const car of this.sim.cars || []) if (car.type === 'police') { car.crewDoors=null; car._crewOut = false; car._direct = false; car._sees = false; }
  }

  get stars() { return clamp(Math.ceil(this.sim.heat - 1e-9), 0, MAX_STARS); }

  setNeverWanted(enabled) {
    this.neverWanted = enabled;
    if (enabled) {
      this.sim.heat = 0;
      this.sim.spotted = false;
      this.calls.forEach(releaseReport); this.calls.length = 0;
      this._standDown();
    }
  }
  /** How far from where the player was last seen the search has spread. */
  get searchRadius() { return Math.min(240, 35 + this.searchTime * 5); }

  _random() {
    this._rng = (Math.imul(this._rng, 1664525) + 1013904223) >>> 0;
    return this._rng / 4294967296;
  }

  _say(message, seconds = 4) {
    if (this.sim.elapsed - this._saidAt < 6) return;
    this._saidAt = this.sim.elapsed;
    this.sim._say(message, seconds);
  }

  /** A crime has been called in: the police know where it happened (or, told nothing else, where the player is now). */
  report(at = null, localResponse = false, escalate = true, known = this._ride(), view = null) {
    const sim = this.sim, player = sim.player;
    const first=this.state==='clear', escalateRadio=this.localResponse && !localResponse && escalate;
    if (this.state !== 'chase') {
      this.lastKnown = at ? { x: at.x, z: at.z } : { x: player.x, z: player.z };
      this.searchRoom = view;
    } else if (view) this.searchRoom = view;
    if (this.state === 'clear') {
      this.state = 'search'; this.searchTime = 0; this._unseen = 0; this.known = known;
      this.localResponse = localResponse;
      if (localResponse) {
        const scene = view ? {x:view.plan.x,z:view.plan.z,y:view.floor} : at ?? player;
        const nearby = unit => distance(unit,scene)<WATCH && (!Number.isFinite(scene.y) || trafficAtHeight(unit,scene.y));
        this.localResponders = new Set([
          ...sim.cars.filter(car=>car.type==='police' && !car._abandoned && !car.destroyed && !car.controlled && nearby(car)),
          ...this.fieldOfficers.filter(actor=>nearby(actor) && !(actor.absentUntil>sim.elapsed) && !(actor.downUntil>sim.elapsed)),
          ...this.officers.filter(nearby),
        ].map(unit=>unit.id));
      }
    } else {
      if (!localResponse && escalate) {
        this.localResponse = false;
        this.localResponders = null;
      }
      if (this.state === 'search' && known !== null) this.known = known;
    }
    // A witness can call an existing patrol immediately. More reports on
    // the same call update its location without restarting the backup clock.
    if(first || escalateRadio){
      this._dispatch(true);
      this._dispatchAt=sim.elapsed+2.5;
    }
    // Dispatch the officers already posted at the scene of this report.
    let entrance = at;
    if (view) {
      const [x,z] = roomPoint(view.plan,DOOR_APPROACH.a,DOOR_APPROACH.b);
      entrance = {x,z,y:view.floor};
    }
    if(entrance && (view || localResponse || !this.sim.room) && !this.sim.subway?.belowStreet){
      for(const actor of this.fieldOfficers){
        if(!this._assigned(actor) || (actor.post?.unit.activity==='boat' || actor.post?.post==='case') || distance(actor,entrance)>WATCH ||
           (Number.isFinite(entrance.y) && !trafficAtHeight(actor,entrance.y)) || !this.sim._hasSight(actor,entrance))continue;
        this._respondFromPost(actor);
      }
    }
    this.evadeTotal = this.evade = evadeTime(this.stars);
    this._travelCredit=0;
  }

  _assigned(unit) {
    if(unit.type==='police')return this.patrols.has(unit);
    return !this.localResponders || this.localResponders.has(unit.id) || this.localResponders.has(unit.carId);
  }

  responding(car) { return this.stars>0 ? this._assigned(car) : !!this.encounters?.responding(car); }

  _activeRoom() {
    const {room,doorway} = this.sim;
    return room?.place && doorway?.plan?.place?.id === room.place.id ? doorway : null;
  }

  /** A visible suspect went through this entrance. Responders still have to find them inside. */
  roomEntered() {
    const view = this._activeRoom();
    // Reopening a streamed shop can produce a new renderer for the same
    // room. Keep the people and the search at their actual world positions.
    if(view){
      const same=old=>old && old!==view && old.plan?.place?.id===view.plan.place.id &&
        distance(old.plan,view.plan)<.25 && Math.abs(old.floor-view.floor)<.2;
      if(same(this.searchRoom))this.searchRoom=view;
      for(const call of this.calls){
        if(same(call.view))call.view=view;
        if(same(call.siteView))call.siteView=view;
      }
      for(const file of this.cases)if(same(file.view))file.view=view;
      for(const officer of [...this.officers,...this.downOfficers]){
        if(same(officer.room)){
          officer.room=view;
          officer.roomRoute=officer.roomGoal=officer.checkedRoom=null;
        }
        if(same(officer.entrance?.view))officer.entrance.view=view;
      }
    }
    if (view && this.state === 'chase' && this._seen) {
      this.searchRoom = view;
      this.lastKnown = {x:view.plan.x,z:view.plan.z};
    }
    this.roomChanged();
  }

  roomChanged() {
    this._lookAt = 0;
    this._seen = false;
    resetCustody(this); this.roadside=null;
    for (const officer of this.officers) officer.sees = false;
  }

  /** What the player is in: the police look for that, and are slower to know them in anything else. */
  _ride() { const player = this.sim.player; return player.mode === 'drive' ? player.vehicleId : player.mode; }

  /** The most stars an offence would bring now, done with a gun in front of the police. */
  ceiling(kind) {
    return starsFor(kind, { direct: true, armed: true, victims: this.victims, fallen: this.fallen, rams: this.rammed });
  }

  /**
   * The player has turned to an officer and said something (social-focus.js). Not wanted, a greeting gets one back
   * and a taunt a warning, then a stop. At one star, with nobody hurt, an officer can be talked into letting it go;
   * provoking them is resisting. Returns {result, line}: 'greets', 'warns', 'stops', 'letsGo', 'refuses', 'escalates'
   * or 'ignores'.
   */
  social(officer, kind) {
    const sim = this.sim, stars = this.stars, pick = list => list[Math.floor(this._random() * list.length) % list.length];
    if (!officer || officer.dead || officer.reaction || stars >= 2 || sim.player.armed) return { result: 'ignores', line: '' };
    if (stars === 1) {
      if (kind === 'defuse') {
        // Somebody hurt, an officer struck, or talked round once already in the last five minutes: they are not having it.
        if (this.victims || this.killed || this.fallen || this.rammed || sim.elapsed - this.talkedDownAt < 300) return { result: 'refuses', line: pick(OFFICER_LINES.refuse) };
        sim.heat = 0; sim.spotted = false; this.calls.forEach(releaseReport); this.calls.length = 0;
        this._standDown();
        this.talkedDownAt = sim.elapsed;
        return { result: 'letsGo', line: pick(OFFICER_LINES.letGo) };
      }
      if (kind === 'provoke') { sim.heat = 2; this.report(sim.player, false, true, this._ride()); return { result: 'escalates', line: pick(OFFICER_LINES.stop) }; }
      return { result: 'ignores', line: '' };
    }
    if (kind === 'greet') return { result: 'greets', line: pick(OFFICER_LINES.greet) };
    if (kind === 'taunt') {
      // One taunt is a warning. Another inside half a minute is a stop.
      const again = sim.elapsed - (this.tauntedAt ?? -Infinity) < 30;
      this.tauntedAt = sim.elapsed;
      if (!again || this.neverWanted) return { result: 'warns', line: pick(OFFICER_LINES.warn) };
      sim.heat = 1; this.report(sim.player, false, true, this._ride());
      return { result: 'stops', line: pick(OFFICER_LINES.stop) };
    }
    return { result: 'ignores', line: '' };
  }

  /** Where the pursuit stands (a key of STATUS in wanted.js): what the look of the stars says. */
  get status() {
    if (!this.stars) return this.hot ? 'heat' : this.calls.some(call => !OFFENCES[call.kind].minor) ? 'reported' : 'clear';
    if (this.state === 'chase') return 'pursuit';
    // Seen once, they are looking for somebody they know. Before that they have a description, or nothing.
    return this.chaseTime > 0 ? 'lost' : this.known === null ? 'unknown' : 'wanted';
  }

  /** The stars to show: those of the pursuit, or those the hot area would bring back. */
  get shownStars() { return this.stars || this.hot?.stars || 0; }

  /** What the player is like now, as far as the police could tell: the car, the clothes, the look and a gun in hand. */
  _appearance() {
    const sim = this.sim, player = sim.player, look = sim.appearance?.() || {};
    return { vehicle: player.mode === 'drive' ? player.vehicleId ?? null : null, outfit: look.outfit ?? 'plain', face: look.face ?? 'plain', weapon: Boolean(player.armed) };
  }

  /** The police, or a witness who could say, got a look at the player: what they were in and how they looked. */
  _describe() {
    const now = this._appearance(), facts = this.facts;
    if (now.vehicle !== null) facts.vehicle = now.vehicle;
    facts.outfit = now.outfit; facts.face = now.face;
    if (now.weapon) facts.weapon = true;
  }

  /** Which of the things the police know the player by are true of them now (keys of CLUES in wanted.js). */
  get clues() {
    const facts = this.hot?.facts ?? this.facts, now = this._appearance(), out = [];
    if (!this.shownStars) return out;
    if (facts.vehicle !== null && facts.vehicle === now.vehicle) out.push('vehicle');
    if (facts.outfit !== null && facts.outfit === now.outfit) out.push('outfit');
    if (facts.face !== null && facts.face === now.face) out.push('face');
    if (facts.weapon && now.weapon) out.push('weapon');
    return out;
  }

  _windowLine(unit,view=this._activeRoom(),target=null) {
    if(!view)return null;
    const sim=this.sim,p=sim.player;
    const eye={x:unit.x,y:(unit.y??view.floor)+1.42-.42*(unit.kneel||0),z:unit.z};
    const aim=target || {x:p.x,y:(p.y??view.floor)+(sim.seat ? .85 : 1.16),z:p.z};
    return streetRoomLine(view,eye,aim,(x,y,z,apertureBuildings)=>
      sim.isBlocked(x,z,.04,{ignoreWater:true,baseHeight:y,height:0,apertureBuildings}));
  }

  /** Whether a police unit is where it would see something done at this place. */
  watching(at, reach = WATCH, heard = false) {
    const sim = this.sim;
    const view=this._activeRoom();
    if ((sim.room && !view) || sim.subway?.belowStreet) return false;
    const sees = observer => {
      const dx=at.x-observer.x, dz=at.z-observer.z, gap=Math.hypot(dx,dz);
      if(gap>=reach || (Number.isFinite(at.y)&&!trafficAtHeight(observer,at.y)))return false;
      if(heard)return true;
      const heading=observer.heading??observer.angle;
      return (observer._sees || observer.sees || gap<9 || !Number.isFinite(heading) ||
        dx*Math.sin(heading)+dz*Math.cos(heading)>=gap*CONE_COS) &&
        (view ? Boolean(this._windowLine(observer,view)) : sim._hasSight(observer,at));
    };
    for (const car of sim.cars) if (car.type === 'police' && !car._abandoned && !car._crewOut && sees(car)) return true;
    for (const officer of [...this.officers,...this.fieldOfficers]) if (!officer.reaction && !(officer.absentUntil>sim.elapsed) && sees(officer)) return true;
    return false;
  }

  /**
   * The player has done something (a key of OFFENCES) at a place. Seen by the
   * police it counts at once; seen by somebody else it counts when their call
   * gets through, a few seconds on; seen by nobody it never happened.
   * Returns how the incident was noticed, or null.
   */
  offence(kind, { x, y, z, message = '', seen = false, witnessReport = false, reporter = null, victim = null, impactTarget = victim, unpaidCheck = false,
    severity = 1, identified = true, collision = false, weapon = null, localResponse = Boolean(this.sim.room), roomView } = {}) {
    const sim = this.sim, spec = OFFENCES[kind], player = sim.player;
    if (!spec) throw new Error(`no such offence: ${kind}`);
    // Score the action once, before witnesses, calls, charges or cheats.
    // Keep the impact target separate from the set of potential callers.
    sim.reputation?.harm(unpaidCheck?'check':kind,sim.elapsed,{target:impactTarget,weapon});
    if (this.neverWanted) return null;
    const location = localResponse && sim.room ? sim.room : player;
    const at = { x: Number.isFinite(x) ? x : location.x ?? player.x, z: Number.isFinite(z) ? z : location.z ?? player.z };
    const height=Number.isFinite(y)?y:location.floor??player.y;
    if(Number.isFinite(height))at.y=height;
    const view = localResponse ? roomView ?? this._activeRoom() : null;
    const record={kind,at,collision,belowStreet:Boolean(sim.subway?.belowStreet),message,localResponse,severity,known:identified?this._ride():null,view,
      impactTarget,siteView:roomView ?? impactTarget?.room ?? view,
      weapon:weapon ?? (kind==='robbery' && Boolean(player.armed))};
    const queued=kind==='gunfire'?this.calls.findIndex(call=>call.kind===kind&&distance(call.at,at)<25):-1;
    const seenInside = view && view === this._activeRoom() && this.officers.some(officer => officer.room === view && !officer.reaction &&
      distance(officer,at) < WATCH && roomHasSight(view,officer,sim.player));
    const visibleFromStreet=view && view===this._activeRoom() &&
      (kind==='gunfire' || kind==='killing' || kind==='brandish' || kind==='assault') && this.watching(player,spec.watch);
    if (seen || spec.certain || seenInside || visibleFromStreet || (!localResponse && this.watching(at,spec.watch))) {
      if(queued!==-1)releaseReport(this.calls.splice(queued,1)[0]);
      this._charge(record,true);return 'seen';
    }
    if(kind==='gunfire' && (!localResponse || view) && this.watching(at,view ? 24 : 35,true)){
      if(queued!==-1)releaseReport(this.calls.splice(queued,1)[0]);
      this._charge({...record,known:null},false,true);return 'heard';
    }
    let near=0;
    if(!witnessReport){
      near=spec.reach>0?sim.witnesses(at.x,at.z,spec.reach,at.y,{exclude:victim,indoors:localResponse}):0;
      const victimChance=victim && !victim.dead && !victim.out && !victim.grappled && !victim.reaction?.fall &&
        victim.state!=='down' && victim.state!=='fight' && !victim.onlinePeer && !victim.sceneId ? .5 : 0;
      const chance=1-(1-victimChance)*(1-(spec.call||0))**near;
      if(!(chance>0 && this._random()<chance)){
        if(kind!=='gunfire' || !sim.witnesses(at.x,at.z,42,at.y,{heard:true,indoors:localResponse}) || this._random()>=.55)return null;
        record.known=null;
      }
    }
    if(queued!==-1){this.calls[queued].known??=record.known;return 'called';}
    const call={...record,due:sim.elapsed+4+this._random()*5};
    // Reserve an actual witness through the end of the call. A passing
    // driver or someone who only heard the incident may be out of sight.
    const local=localResponse && shopWitness(view,at,spec.reach,victim,reporter);
    if(reporter && !local)return null;
    const caller=local || (!localResponse && !witnessReport && record.known!==null && sim.callIn?.(at,spec.reach,victim));
    if(local)call.ring=startReport(local,sim.elapsed,call.due-sim.elapsed);
    if(caller)Object.assign(call,{caller,due:Infinity,lapse:sim.elapsed+26,others:!local && near>1});
    this.calls.push(call);
    if(!caller && !this.stars && !spec.minor)sim._say(kind==='gunfire'&&record.known===null?'Someone heard the shots and called police.':'A witness is calling the police.',4);
    return 'called';
  }

  _charge(record, direct = false, heard = false) {
    const {kind,at,message,localResponse,severity,known,view,weapon}=record;
    const sim=this.sim, spec=OFFENCES[kind];
    if(spec.minor){
      // A small thing earns a warning. Enough of them close together is a star, and no more than that.
      if(!this.stars){
        if(sim.elapsed>=this.warningUntil)this.warningHeat=0;
        this.warningHeat+=spec.weight*clamp(severity,0,3);
        this.warningUntil=sim.elapsed+WARNING_WINDOW;
        if(this.warningHeat<1-1e-9){
          if(direct)this._say(kind==='brandish'?'Police warning. Put the weapon away.':'Patrol warning. Take it easy.');
          return;
        }
        this.warningHeat=0;
        sim.heat=1;
      }
    }else{
      if(kind==='killing')this.killed++;
      if(kind==='officerDown')this.fallen++;
      if(kind==='ramPatrol')this.rammed++;
      if(spec.victim)this.victims++;
      // A crime brings its own level (wanted.js) and does not add to what is there.
      let stars=starsFor(kind,{direct:direct || heard,armed:Boolean(weapon),victims:this.victims,fallen:this.fallen,rams:this.rammed});
      // Done where the police are still looking for somebody, it brings back all they were looking for.
      if(this.hot && distance(at,this.hot)<this.hot.radius)stars=Math.max(stars,this.hot.stars);
      if(sim.heat<stars)sim.heat=stars;
    }
    // Whoever saw it can say what the player was in and how they looked.
    if(direct || known!==null)this._describe();
    if(sim.heat>0 && this.hot){
      for(const key of ['vehicle','outfit','face'])this.facts[key]??=this.hot.facts[key];
      this.facts.weapon ||= this.hot.facts.weapon;
      this.hot=null;
    }
    recordIncident(this,record);
    sim._timeSinceCrime = 0;
    // A shop alarm by itself calls local patrols. Confirmed violence
    // escalates the same call while keeping the actual entrance as its goal.
    const urgent = kind==='hitOfficer' || kind==='officerDown' || kind==='killing' || kind==='gunfire';
    this.report(at,localResponse && !urgent,!spec.minor,known,view);
    if(kind==='hitOfficer' || kind==='officerDown')this._callBackup(record);
    if(urgent && view){
      this.lastKnown={x:view.plan.x,z:view.plan.z};
      this.searchTime=0;
      this._lookAt=0;
    }
    if (message) sim._say(message);
  }

  // A patrol officer has a radio. A second assault during the same
  // incident can reach another car, even if the first is already here.
  _callBackup({at,view,impactTarget,kind}){
    const sim=this.sim;
    if(this.aidUntil>sim.elapsed && kind!=='officerDown')return;
    this.aidUntil=sim.elapsed+5;
    this._lookAt=0;
    this._dispatch(true);
    // Radio reaches around a corner. Retain the street position and
    // identity of a real officer instead of creating one at the report.
    const target=view?.plan??at;
    let nearby=null,best=82;
    for(const actor of this.fieldOfficers){
      if(actor.absentUntil>sim.elapsed || actor.downUntil>sim.elapsed || actor.dead || actor.reaction ||
          actor.post?.unit?.sworn===false || actor.post?.post==='case' || actor.post?.unit?.activity==='boat' ||
          Math.abs((actor.y??at.y)-at.y)>4)continue;
      const d=distance(actor,target);
      if(d<best){best=d;nearby=actor;}
    }
    if(nearby)this._respondFromPost(nearby);
    let caller=this.officers.includes(impactTarget) && !impactTarget.reaction?.fall ? impactTarget : null;
    if(!caller)caller=this.officers.find(o=>!o.reaction && !o.exiting && distance(o,at)<25);
    if(caller){
      const text=kind==='officerDown'?'Officer down! I need a bus and another unit.':
        view?'Send me another unit. Inside the store.':
        this.patrols.size?'Central, send another car to my location.':'Central, I need backup here!';
      caller.radio={until:sim.elapsed+2.5,text};
    }
  }

  /** Calls that have got through. */
  _answer() {
    const sim = this.sim;
    for (let i = this.calls.length - 1; i >= 0; i--) {
      const call = this.calls[i], who = call.caller;
      if (who) {
        if(call.ring)stepReport(who,call.ring,sim.elapsed);
        const ring = call.ring || who.calling;
        if (ring?.dropped || who.dead || who.out) {
          // Stopped before they had said it. With other people about, one of them may take it up.
          releaseReport(call);
          this.calls.splice(i, 1);
          const next = call.others && this._random() < .5 ? sim.callIn?.(call.at,OFFENCES[call.kind].reach,who) : null;
          if (next) this.calls.push({...call,caller:next,lapse:sim.elapsed+26,others:false,said:false});
          else if (!this.stars) sim._say('The call to the police was cut short.',3);
          continue;
        }
        if (ring?.active && (!call.ring || ring.spoken>1.15) && !call.said) {
          call.said = true;
          if (!this.stars && !OFFENCES[call.kind].minor) sim._say('A witness is on the phone to the police.',4);
        }
        // They have said it. Or they got away, and made the call from wherever they got to.
        if (!(ring?.done || !ring && call.said || sim.elapsed >= call.lapse)) continue;
      } else if (sim.elapsed < call.due) continue;
      releaseReport(call);
      this.calls.splice(i, 1);
      this._charge(call);
    }
  }

  _playerSpeed() {
    const player = this.sim.player;
    return player.mode === 'drive' ? Math.hypot(player.velocityX || 0, player.velocityZ || 0) : Math.abs(player.speed || 0);
  }

  update(dt,input={}) {
    const sim = this.sim, player = sim.player;
    custodyIntent(this,input);
    for(const actor of this.fieldOfficers){
      // An earlier impact can dispatch other officers from this same list.
      if(!this.fieldOfficers.includes(actor))continue;
      const hit=sim._nearCar(actor.x,actor.z,OFFICER.radius+.15,null,actor.y);
      if(hit && Math.abs(hit.car.speed)>4)this._vehicleImpact(this._respondFromPost(actor),hit.car);
    }
    while (this.shots.length && sim.elapsed - this.shots[0].at > 0.3) this.shots.shift();
    for(let i=this.downOfficers.length-1;i>=0;i--){
      const officer=this.downOfficers[i];
      // Keep the same body while anyone is still close to the scene.
      const age=sim.elapsed-officer.downAt;
      if(age>45 && distance(officer,sim.player)>100)this.downOfficers.splice(i,1);
      else if(age<6 || !canStepOver(officer))this._stepReaction(officer,dt);
    }
    if(this.cases.some(c=>sim.elapsed-c.reported>240)){
      this.cases=this.cases.filter(c=>sim.elapsed-c.reported<=240 ||
        this.responders.teams.some(t=>t.file===c) ||
        (sim.elapsed-c.reported<=720 && distance(c,sim.player)<145 && c.patients.some(needsTransport)));
    }
    if (this.calls.length) this._answer();
    if(this.cases.length || this.responders.teams.length)this.responders.step(dt);
    if (!(sim.heat > 0)) {
      sim.heat = 0; sim.spotted = false;
      if (this.state !== 'clear') this._standDown();
      this._offDuty(dt);
      if (this.hot) this._heat();
      if (!(sim.heat > 0)) return;
    }
    sim.heat = Math.min(MAX_STARS, sim.heat);
    // Four stars that go on, with officers down, become five.
    this.heldTime = this.stars === SUSTAINED.stars && this.fallen ? this.heldTime + dt : 0;
    if (this.heldTime >= SUSTAINED.seconds) { sim.heat = SUSTAINED.stars + 1; this.heldTime = 0; }
    if (this.state === 'clear') this.report();
    const speed = this._playerSpeed();
    if (sim.elapsed >= this._lookAt) { this._lookAt = sim.elapsed + 0.1; this._seen = this._look(); }
    if (this._seen) {
      if (this.state !== 'chase') this._say(this.stars > 1 ? 'The police have you in sight.' : 'A patrol has spotted you.');
      this.state = 'chase'; this._unseen = 0; this.searchTime = 0;this._travelCredit=0;
      this.searchRoom = this._activeRoom();
      this.lastKnown = { x: player.x, z: player.z };
      this.known = this._ride();
      if (sim.elapsed >= this._describeAt) { this._describeAt = sim.elapsed + 1; this._describe(); }
      this.chaseTime += dt;
      // A sustained escape can add a second star. Moving away briefly does not.
      const fleeing=speed>(player.mode==='drive'?10:4.5);
      this.fleeTime=fleeing?this.fleeTime+dt:0;
      if(this.stars===1 && this.fleeTime>=FLEE_TIME)sim.heat=2;
      this.evadeTotal = this.evade = evadeTime(this.stars);
    } else {
      this.fleeTime=0;
      this._unseen += dt;
      if (this.state === 'chase' && this._unseen > 2) {
        this.state = 'search'; this.searchTime = 0;
        this._say(this.searchRoom ? 'The police are searching the building.' : 'Out of sight. Stay hidden until they give up.', 5);
      }
      if (this.state === 'search') {
        this.searchTime += dt;
        // Searching a reported interior starts at its door. Allow the first
        // radio car time to get across a congested neighborhood. Local alarms
        // keep their normal timer and leaving the reported shop ends the grace.
        const pending=this.searchRoom && this._activeRoom()===this.searchRoom && !this.localResponse &&
          this.patrols.size && this.stars>=2 && this._travelCredit<32 &&
          !this.officers.some(o=>!o.reaction && o.room===this.searchRoom);
        const travel=pending ? Math.min(.7*dt,32-this._travelCredit) : 0;
        this._travelCredit+=travel;
        this.evade -= dt-travel;
        if (this.evade <= 0) {
          this._cool();
          return;
        }
      }
    }
    sim.spotted = this.state === 'chase';
    this._stoppedFor = speed < 2 ? this._stoppedFor + dt : 0;
    if (sim.elapsed >= this._dispatchAt) {
      this._dispatchAt=sim.elapsed+(this.stars>=4?2.55:3.2);
      this._dispatch();
    }
    for(const car of this.patrols){
      if(!car.parked || car._crewOut)continue;
      const check=this._checkingAddress(car) && distance(car,this.lastKnown)<32 &&
        trafficAtHeight(car,sim.groundHeight(this.lastKnown.x,this.lastKnown.z));
      if((check || this._atRoomScene(car)) && this._dismount(car)){
        car.siren=true;
        if(check)car._visited=this.lastKnown;
      }
    }
    this.roadside=roadsideStop(this,dt,speed);
    this._officers(dt);
    this._helicopter(dt);
    if (sim.health > 0 && !sim.ending) this._arrests(dt);
  }

  /** The search is given up. The area round where the player was last seen stays hot: there they still know what to look for. */
  _cool() {
    const sim = this.sim, stars = this.stars, at = this.lastKnown || sim.player;
    const hot = { x: at.x, z: at.z, radius: heatRadius(stars), stars, until: sim.elapsed + heatTime(stars), facts: { ...this.facts } };
    sim.heat = 0; sim.spotted = false;
    this._standDown();
    this.hot = hot;
    sim._say('You lost the police. They are still looking round here.', 5);
  }

  /** In a hot area any patrol that sees the player as they were described knows them again, and it is a pursuit once more. */
  _heat() {
    const sim = this.sim, hot = this.hot, player = sim.player;
    if (sim.elapsed >= hot.until) { this.hot = null; sim._say('The heat has died down.', 4); return; }
    if (sim.elapsed < this._heatLookAt) return;
    this._heatLookAt = sim.elapsed + .25;
    if (this.neverWanted || distance(player, hot) > hot.radius || sim.room || sim.subway?.belowStreet) return;
    const clues = this.clues;
    if (!clues.length || !this.watching(player, SIGHT.search)) return;
    const what = clues.includes('vehicle') ? 'the car' : clues.includes('weapon') ? 'the gun' : clues.includes('outfit') ? 'your clothes' : 'you';
    this.facts = { ...hot.facts }; this.hot = null;
    sim.heat = hot.stars;
    this.report(player, false, true, this._ride());
    this._say('A patrol recognised ' + what + '.', 5);
  }

  /** Can anyone see the player? Sets `_sees` on each car, `sees` on each officer and the helicopter. */
  _look() {
    const sim = this.sim, player = sim.player, hidden = Boolean(sim.room || sim.subway?.belowStreet), chase = this.state === 'chase';
    // Searching, they look for what they last saw: in another car, or out of the one they were after, the player has to be close to be known.
    const changed = !chase && this.known !== null && this._ride() !== this.known;
    const range = chase ? SIGHT.chase : changed ? SIGHT.changed : SIGHT.search, close = changed ? SIGHT.close * .5 : SIGHT.close;
    const identifiable=chase || this.known!==null || (player.armed && this.lastKnown && distance(player,this.lastKnown)<35);
    const view = this._activeRoom();
    const sees = (unit,passing=false) => {
      if ((hidden && !view) || !identifiable || !passing && !this._assigned(unit)) return false;
      const dx = player.x - unit.x, dz = player.z - unit.z, d = Math.hypot(dx, dz);
      if (d > range) return false;
      if (Number.isFinite(unit.y) && Number.isFinite(player.y) && Math.abs(unit.y - player.y) > 12) return false;
      // Searching, a unit sees what is in front of it; in a chase it is looking for the player.
      if (!chase && d > close && dx * Math.sin(unit.angle) + dz * Math.cos(unit.angle) < CONE_COS * d) return false;
      return view ? Boolean(this._windowLine(unit,view)) : sim._hasSight(unit, player);
    };
    let seen = false;
    for (const actor of this.fieldOfficers) {
      if(!sees({...actor,angle:actor.heading}))continue;
      // Harbor crews keep shore units updated from their boat.
      if(actor.post?.unit.activity==='boat' || actor.post?.post==='case')seen=true;
      else this._respondFromPost(actor);
    }
    for (const car of sim.cars) {
      if (car.type !== 'police') continue;
      // A passing patrol can identify someone from a broadcast description
      // even before it is assigned. An anonymous store alarm stays local.
      car._sees = !car._crewOut && this._available(car) && sees(car,!this.localResponse);
      if(car._sees){
        seen=true;
        if(!this.patrols.size)this.patrols.add(car);
      }
    }
    for (const officer of this.officers) {
      officer.sees = !officer.reaction && this._assigned(officer) && (officer.room ?
        officer.room === view && identifiable && this._roomSeesPlayer(officer) : sees(officer));
      if (officer.sees) seen = true;
    }
    const helicopter = this.helicopter;
    if (helicopter) { helicopter.sees = !hidden && identifiable && !helicopter.leaving && this._fromAbove(helicopter); if (helicopter.sees) seen = true; }
    return seen;
  }

  /** The helicopter sees whoever is under it, unless a building stands close between. */
  _fromAbove(helicopter) {
    const sim = this.sim, player = sim.player, away = distance(helicopter, player);
    if (this.state === 'chase' ? away > HELICOPTER.chaseSight : distance(helicopter.light, player) > HELICOPTER.beam) return false;
    if (away < 8) return true;
    // The line of sight comes down steeply. Only the last of it, near the player, is low enough for a building to cut.
    for (const fraction of [0.66, 0.76, 0.86, 0.94]) {
      if (sim.isBlocked(helicopter.x + (player.x - helicopter.x) * fraction, helicopter.z + (player.z - helicopter.z) * fraction, 0.05, { ignoreWater: true })) return false;
    }
    return true;
  }

  /** Send as many cars as the stars call for, and bring back any that have been left behind. */
  _available(car) {
    return car.type==='police' && !car.controlled && !car._abandoned && !car.destroyed &&
      !car._streamParked && !car.onlineDriver && !car._kerb && car.burningSince==null;
  }

  // The offscreen end of a beat is a real inbound lane. It is never the
  // shop, the current street corner, or an arbitrary point beside the player.
  _addPatrol(specialist,extra,site=null) {
    const sim=this.sim,edge=sim._graph.edges[0];
    if(!edge)return null;
    const car=sim._makeCar('police-r'+ ++this._serial,'police',{x:sim.player.x+1e6,z:sim.player.z},0,edge);
    car.unit=specialist?'esu':'patrol';
    if(specialist){car.shape='van';sim._serviceIdentity(car);}
    car._dispatched=extra;
    if(!sim._joinTraffic(car,220,site))return null;
    sim.cars.push(car);
    return car;
  }

  _dispatch(existingOnly=false) {
    const sim=this.sim,site=this.searchRoom?.plan || this.lastKnown || sim.player;
    for(const car of this.patrols){
      if(!sim.cars.includes(car) || !this._available(car) || (!car._crewOut && distance(car,sim.player)>510)){
        this.patrols.delete(car);
        if(!car._abandoned)car.siren=false;
      }
    }
    const wanted=UNITS[this.stars];
    if(!wanted || this.patrols.size>=wanted)return;
    const specialist=!existingOnly && this.stars>=4 && this.patrols.size>=2 &&
      !Array.from(this.patrols).some(car=>car.unit==='esu');
    let closest=null,range=Infinity,total=0,roads;
    for(const car of sim.cars){
      if(!this._available(car))continue;
      total++;
      if(this.patrols.has(car) || this.localResponders && !this.localResponders.has(car.id))continue;
      if(specialist ? car.unit!=='esu' : car.unit==='esu' && this.stars<4)continue;
      const d=distance(car,site);
      if(d>=480)continue;
      // The closest car as the crow flies can be on the wrong end of a
      // one-way street. Count the remaining drive, including the last block.
      let cost=d;
      if(d>22 && car._edge && !car._crewOut){
        roads??=sim._patrolRoutes(site);
        const route=roads.plan(car,850);
        cost=route ? Math.max(d,route.meters) : d+1000;
      }
      if(Number.isFinite(site.y) && !trafficAtHeight(car,site.y))cost+=140;
      if(cost<range){closest=car;range=cost;}
    }
    if(!closest && !existingOnly && !this.localResponse && total<MAX_PATROLS)
      closest=this._addPatrol(specialist,true,site);
    if(!closest)return;
    this.patrols.add(closest);
    closest._routeAt=0;closest._goal=null;
    closest._answeredAt=sim.elapsed;closest._approachStall=0;closest._visited=null;
  }

  /** A patrol's speed with its siren on. */
  cruise() {
    if(this.state==='chase')return 15+this.stars*2.4;
    return this.searchRoom && this.stars>=2 ? Math.min(18,12+this.stars*1.5) : 10;
  }
  /** Whether patrol cars drive into the player's car rather than follow it. */
  get rams() { return this.state === 'chase' && this.stars >= 2 && this.sim.player.mode === 'drive' && this._stoppedFor < 1; }

  _atRoomScene(car) {
    const view = this.searchRoom;
    return view && car.type === 'police' && this._assigned(car) && !car.controlled && !car._abandoned && !car.destroyed &&
      car.burningSince == null && distance(car,view.plan)<24 && Math.abs((car.y ?? view.floor)-view.floor)<4;
  }

  _checkingAddress(car) {
    return this.state==='search' && !this.searchRoom && this.lastKnown && car._visited!==this.lastKnown &&
      this.patrols.values().next().value===car;
  }

  /** Where a patrol is heading: the player in a chase, somewhere in the search area otherwise. */
  _goal(car) {
    if (this.searchRoom) return this.searchRoom.plan;
    if (this.state === 'chase' || !this.lastKnown) return this.sim.player;
    // Keep the first crew on the address until they reach the block.
    // Secondary patrols can fan out to cover other approaches.
    if (this.searchTime < 4 || this._checkingAddress(car)) return this.lastKnown;
    if (!car._goal || this.sim.elapsed > car._goalUntil || distance(car, car._goal) < 22) {
      const angle = this._random() * TAU, reach = Math.sqrt(this._random()) * this.searchRadius;
      car._goal = { x: this.lastKnown.x + Math.sin(angle) * reach, z: this.lastKnown.z + Math.cos(angle) * reach };
      car._goalUntil = this.sim.elapsed + 14;
    }
    return car._goal;
  }

  /**
   * Called for each patrol car before the simulation moves it as traffic.
   * Returns true when the car has been dealt with here: it is standing with
   * its crew out, or is being driven straight at the player.
   */
  drive(car, dt) {
    const sim = this.sim;
    car._sceneBrake=false;
    if (car._crewOut) { car.speed = 0; car.siren = this.responding(car); return true; }
    if (!this.stars && this.encounters?.responding(car))return this.encounters.drive(car,dt);
    if (this.state === 'clear' || !this._assigned(car)) {
      if (car._direct) this._rebind(car);
      return false;
    }
    const player = sim.player, away = distance(car, player), afoot = player.mode !== 'drive';
    const check=this._checkingAddress(car);
    const site=this.searchRoom?.plan || (check ? this.lastKnown : null);
    const gap=site ? distance(car,site) : Infinity;
    const grade=gap<55 && Math.abs((car.y??0)-(this.searchRoom?.floor??site.y??sim.groundHeight(site.x,site.z)))<4;
    car._approachStall=grade && Math.abs(car.speed)<.65 ? (car._approachStall||0)+dt : 0;
    if (this._atRoomScene(car) || (check && grade && gap<18) || car._approachStall>1.8) {
      car.siren = true;
      if(Math.abs(car.speed)>.48 && car._edge){
        // Brake through the normal traffic step so the car still rolls
        // while its wheels are turning and following drivers see the lamps.
        car._sceneBrake=true;
        return false;
      }
      car.speed=0;
      if (this._dismount(car) && check)car._visited=this.lastKnown;
      return true;
    }
    const level = !Number.isFinite(car.y) || !Number.isFinite(player.y) || Math.abs(car.y - player.y) < 3;
    if (this.state === 'chase' && car._sees && away < INTERCEPT && level && !(car._avoid > sim.elapsed)) {
      car._direct = true; car.siren = true;
      const slow = afoot || this._stoppedFor > 1;
      // Held up behind the cars already there, the crew get out where they are and run the rest.
      car._stalled = Math.abs(car.speed) < 0.6 ? (car._stalled || 0) + dt : 0;
      if (slow && (away < 22 || (away < 50 && car._stalled > 0.8)) && Math.abs(car.speed) < 3 && this._dismount(car)) return true;
      this._intercept(car, dt, away, afoot);
      return true;
    }
    if (car._direct) this._rebind(car);
    if (!car._edge) return false;
    if (sim.elapsed >= (car._routeAt || 0)) {
      car._routeAt = sim.elapsed + (this.state === 'chase' ? 1.2 : 3) + this._random() * 0.4;
      sim._routePolice(car, this._goal(car));
    }
    return false;
  }

  /** Off the lane and straight at the player: alongside at one star, into them after that. */
  _intercept(car, dt, away, afoot) {
    const sim = this.sim, player = sim.player, rams = this.rams;
    const lead = afoot ? 0 : clamp(away / Math.max(8, Math.abs(car.speed)), 0, 1.1);
    const tx = player.x + (player.velocityX || 0) * lead, tz = player.z + (player.velocityZ || 0) * lead;
    const delta = turnDelta(car.angle, Math.atan2(tx - car.x, tz - car.z));
    car.angle += clamp(delta, -2.4 * dt, 2.4 * dt);
    let speed = this.cruise() * 1.08 / (1 + Math.abs(delta) * 1.3);
    // Nobody is run down on foot, and at one star the patrol only keeps up.
    if (afoot) speed = Math.min(speed, Math.max(0, (away - 10) * 1.3));
    else if (!rams) speed = Math.min(speed, this._playerSpeed() + Math.max(-4, (away - 7.5) * 1.3));
    car._wait = Math.max(0, (car._wait || 0) - dt);
    if (car._wait > 0) speed = 0;
    const sin = Math.sin(car.angle), cos = Math.cos(car.angle), sight = 6 + Math.abs(car.speed) * 0.5;
    for (const other of sim.cars) {
      if (other === car || (rams && other.controlled)) continue;
      const dx = other.x - car.x, dz = other.z - car.z;
      if (Math.abs(dx) > sight + 2 || Math.abs(dz) > sight + 2) continue;
      const along = dx * sin + dz * cos;
      if (along > 0 && along < sight && Math.abs(dx * cos - dz * sin) < 1.95) speed = Math.min(speed, Math.max(0, (along - 5) * 1.2));
    }
    car.speed += (Math.max(0, speed) - car.speed) * (1 - Math.exp(-3.2 * dt));
    const next = sim._resolvePosition(car.x + sin * car.speed * dt, car.z + cos * car.speed * dt, CAR_RADIUS, car.angle, car, false, dt);
    car.x = next.x; car.z = next.z;
    if (next.hit) {
      car.speed *= 0.9;
      car._jammed = (car._jammed || 0) + dt;
      // Stuck on a wall: back to the street for a while, and round by the road.
      if (car._jammed > 1.5) { car._jammed = 0; car._avoid = sim.elapsed + 4; }
    } else car._jammed = Math.max(0, (car._jammed || 0) - dt);
  }

  /** Back onto the street nearest the car, facing the way it faces if there is such a lane. */
  _rebind(car) {
    const sim = this.sim;
    car._direct = false; car._route = []; car._routeAt = 0; car._lane = 0; car._stuckTime = 0;
    let best = null;
    for (const edge of sim._graph.edges) {
      const dx = edge.to.x - edge.from.x, dz = edge.to.z - edge.from.z, length = dx * dx + dz * dz || 1;
      const t = clamp(((car.x - edge.from.x) * dx + (car.z - edge.from.z) * dz) / length, 0, 1);
      const gap = Math.hypot(car.x - edge.from.x - dx * t, car.z - edge.from.z - dz * t);
      if (gap > 60) continue;
      const score = gap + Math.abs(turnDelta(car.angle, edge.angle)) * 4;
      if (!best || score < best.score) best = { edge, score };
    }
    car._edge = best?.edge || null;
    if (!car._edge) sim._recycleTraffic(car);
  }

  _nearbyPeople(actor,reach) {
    const sim=this.sim;
    const people=[...this.officers,...this.downOfficers,...(sim._people || []),...sim.bystanders];
    for(const a of this.responders.people)if(!sim.bystanders.includes(a))people.push(a);
    if(sim.player.mode==='walk' || sim.player.mode==='skate')people.push(sim.player);
    return people.filter(p=>p!==actor && !p.gone && !canStepOver(p) && !(p.absentUntil>sim.elapsed) &&
      Math.abs(p.x-actor.x)<reach && Math.abs(p.z-actor.z)<reach);
  }

  _respondFromPost(actor) {
    const officer={id:actor.id,post:actor.post,fieldActor:actor,look:actor.look,unit:actor.unit,
      x:actor.x,y:actor.y,z:actor.z,angle:actor.heading,speed:0,health:OFFICER.health,
      phase:actor.phase||0,stride:0,fire:1,sees:false};
    this.fieldOfficers=this.fieldOfficers.filter(other=>other!==actor);
    this.officers.push(officer);
    return officer;
  }

  canDrive(car){
    if(car.type!=='police')return true;
    return car._abandoned || car.driverEjected || car._crewOut && !car.crewDoors &&
      !this.officers.some(o=>o.carId===car.id && o.exiting);
  }

  // The crew remain on foot at the scene. Never steer this unit back
  // into a patrol route or try to board it while a player is driving it.
  releaseCar(car){
    for(const o of this.officers){
      if(o.carId!==car.id)continue;
      finishExit(o,car);
      o.carId=null;o.returning=false;
      o.post={x:o.x,y:o.y,z:o.z,unit:{activity:'patrol'}};
    }
    this.patrols.delete(car);
    Object.assign(car,{_abandoned:true,_crewOut:false,_direct:false,_dispatched:false,
      _sees:false,crewDoors:null,siren:false,_edge:null});
  }

  /** Two officers out of a stopped patrol car. */
  _dismount(car) {
    const sim = this.sim;
    const crew=car._lost===1 ? [car._remainingSide ?? 1] : [-1,1];
    if (car._crewOut || car._abandoned || car.destroyed || this.officers.length + crew.length > MAX_OFFICERS) return false;
    if(sim.moves && car._retryDismount>sim.elapsed)return false;
    const occupants=this._nearbyPeople(car,5);
    const exits=sim.moves?crewExits(sim,car,crew,occupants):[];
    if(!exits){car._retryDismount=sim.elapsed+.4;return false;}
    if(!sim.moves)for(const side of crew){
      const x=car.x-Math.cos(car.angle)*side*1.7,z=car.z+Math.sin(car.angle)*side*1.7;
      let exit;
      for(const along of [0,.85,-.85,1.7,-1.7]){
        const at=sim._resolvePosition(x+along*Math.sin(car.angle),z+along*Math.cos(car.angle),OFFICER.radius);
        const point={x:at.x,z:at.z,y:sim.groundHeight(at.x,at.z),side};
        if(hasStandingRoom(point,occupants)){exit=point;break;}
      }
      if(!exit)return false;
      exits.push(exit);occupants.push(exit);
    }
    car._crewOut = true; car.speed = 0;
    resetVehicleDynamics(car);
    for (const {x,z,y,side,exiting} of exits) {
      this.officers.push({ id: `officer-${++this._serial}`, carId: car.id, x,z,y, exiting, angle: car.angle, speed: 0,
        health: OFFICER.health, phase: this._random() * 6, stride: 0, fire: 0.7 + this._random(), sees: false, aiming: false, returning: false, goal: null, unit:car.unit || 'patrol', uniform:side>0 ? 1 : 0 });
    }
    return true;
  }

  _board(officer, car) {
    finishExit(officer,car);
    if(officer.fieldActor && distance(officer,officer.post)<1){
      Object.assign(officer.fieldActor,{x:officer.x,y:officer.y,z:officer.z,heading:officer.angle});
    }
    this.officers.splice(this.officers.indexOf(officer), 1);
    if (!car || this.officers.some(other => other.carId === car.id)) return;
    car._crewOut = false;
    if (car.parked) car.siren = false;
    else this._rebind(car);
  }

  _stepReaction(officer,dt) {
    const x=officer.x,z=officer.z;
    const view=officer.room;
    stepImpulse(officer,dt,(actor,x,z)=>{
      if(!view)return this.sim._resolvePosition(x,z,OFFICER.radius,null,actor,true);
      const plan=view.plan,at=roomLocal(plan,actor.x,actor.z),to=roomLocal(plan,x,z);
      const moved=walkRoom(plan,at.a,at.b,to.a-at.a,to.b-at.b,OFFICER.radius);
      const [wx,wz]=roomPoint(plan,moved.a,Math.max(.08,moved.b));
      return {x:wx,z:wz};
    }, actor=>view?.floor ?? (this.sim._sampleSurface?.(actor.x,actor.z,{referenceHeight:actor.y,mode:'walk'})?.elevation ?? this.sim.groundHeight(actor.x,actor.z)));
    limitPedestrianStep(officer,x,z,this._nearbyPeople(officer,Math.hypot(officer.x-x,officer.z-z)+1));
    officer.speed=officer.stride=0;
    officer.aiming=officer.cuffing=false;
  }

  _roomSeesPlayer(officer) {
    const view = officer.room;
    return view && view === this._activeRoom() &&
      roomLocal(view.plan,officer.x,officer.z).b>0 &&
      roomHasSight(view,officer,this.sim.player,1.42,this.sim.seat ? .85 : 1.16);
  }

  _canReachSuspect(officer, view = this._activeRoom()) {
    if(officer.exiting)return false;
    if (!this.sim.room) return !officer.room;
    if (!view || officer.room!==view || !this._roomSeesPlayer(officer)) return false;
    const plan = view.plan, player = this.sim.player;
    return shopAisle(view).clear(roomLocal(plan,officer.x,officer.z),roomLocal(plan,player.x,player.z),.18);
  }

  _roomStep(officer, view, goal, pace, dt) {
    const plan = view.plan, at = roomLocal(plan,officer.x,officer.z);
    const [x,z] = roomPoint(plan,goal.a,goal.b);
    const previousPhase = officer.phase || 0;
    const others = peopleInRoom(view,officer);
    for (const person of [this.sim.player,...this.officers,...this.responders.people]) {
      if (person!==officer && !canStepOver(person) && !others.includes(person))others.push(person);
    }
    officer.heading=officer.angle;
    const moved=roomWalkStep(view,officer,x,z,pace*dt,others,null,null,dt);
    const next = roomLocal(plan,officer.x,officer.z), skew = plan.skew || 0;
    if (Math.abs(next.b)<.85) view.door?.push(at.a+skew*at.b,at.b,next.a+skew*next.b,next.b,.3,dt);
    officer.phase = previousPhase + moved*3.3;
    officer.speed = moved/dt;
    officer.stride = Math.min(1,officer.speed/1.2);
    if (moved>.001) officer.angle = officer.heading;
    return distance(officer,{x,z})<.13;
  }

  /** Let the street path bring the officer to the bottom of the steps first. */
  _approachRoom(officer, view, dt, pace=OFFICER.search) {
    const plan = view.plan;
    if (officer.entrance?.view !== view) {
      const stairs = shopStairRoute(plan,view.entry?.stairs,roomLocal(plan,officer.x,officer.z));
      officer.entrance = {view,path:[...(stairs || [DOOR_APPROACH]),DOOR_INSIDE],at:0};
    }
    const entry = officer.entrance, next = entry.path[entry.at];
    const [x,z] = roomPoint(plan,next.a,next.b);
    if (!entry.at && next !== DOOR_INSIDE && distance(officer,{x,z})>.27) return {x,z};
    // Don't turn back into the partner behind us once we have already
    // passed the approach point and are lined up with the door.
    if(next===DOOR_APPROACH){
      const pos=roomLocal(plan,officer.x,officer.z);
      if(pos.b>=next.b && Math.abs(pos.a+(plan.skew||0)*pos.b)<.21)entry.at++;
    }
    if (this._roomStep(officer,view,entry.path[entry.at],pace,dt)) entry.at++;
    if (roomLocal(plan,officer.x,officer.z).b>=.17) {
      officer.room = view;
      officer.entrance = null;
      const other=this.officers.find(o=>o!==officer && o.room===view && !o.reaction);
      const side=other?roomLocal(plan,other.x,other.z).a>=0?-1:1:officer.uniform?1:-1;
      // Move off the threshold toward a reachable patch of floor. A partner
      // can then come through even if the first person sees the suspect here.
      const landing=shopAisle(view).nearest({a:side*1.35,b:2.35});
      officer.landing=landing && {a:landing.a,b:landing.b,until:this.sim.elapsed+1.8};
      officer.footRoute=null;
      officer.blockedFor=0;
      this._lookAt = 0;
    }
    return null;
  }

  _searchGoal(officer, view, at, aisle) {
    if (officer.roomGoal && this.sim.elapsed<officer.roomGoal.until &&
        Math.hypot(at.a-officer.roomGoal.a,at.b-officer.roomGoal.b)>.45) return officer.roomGoal;
    if (!view.policeSearchPoints) {
      const cells = new Map();
      for (const node of aisle.nodes) {
        const key = Math.floor(node.a/2.5)+','+Math.floor(node.b/2.5);
        if (!cells.has(key)) cells.set(key,node);
      }
      view.policeSearchPoints = [...cells.values()];
    }
    const checked = officer.checkedRoom ??= new Set();
    const targets = view.policeSearchPoints.filter(node => !checked.has(node) &&
      !this.officers.some(other => other !== officer && other.room === view && other.roomGoal?.node === node));
    if (!targets.length) return DOOR_INSIDE;
    const node = targets.reduce((a,b) => Math.hypot(at.a-a.a,at.b-a.b)<Math.hypot(at.a-b.a,at.b-b.b) ? a : b);
    checked.add(node);
    return officer.roomGoal = {a:node.a,b:node.b,node,until:this.sim.elapsed+5};
  }

  _insideOfficer(officer, dt, chase, stars, speed) {
    const sim = this.sim, player = sim.player, view = officer.room, plan = view.plan;
    const exiting = officer.roomExit || this.searchRoom !== view || !this._assigned(officer), away = distance(officer,player);
    const sees = !exiting && officer.sees && this._roomSeesPlayer(officer);
    const shooting = !this.surrendering && chase && sees && (stars>=3 || (stars===2 && (this.armed || player.armed)));
    officer.aiming = !officer.cuffing && sees && (shooting || !(officer.radio?.until>sim.elapsed) && speed<3.2 && away<8);
    const at = roomLocal(plan,officer.x,officer.z), aisle = shopAisle(view);
    if(exiting)this._planExit(officer,view,at);
    if(officer.landing && (exiting || !shooting || officer.cuffing || sim.elapsed>officer.landing.until ||
       Math.hypot(at.a-officer.landing.a,at.b-officer.landing.b)<.18))officer.landing=null;
    const goal = exiting ? officer.roomExit[0] : officer.landing ||
      (sees ? roomLocal(plan,player.x,player.z) : this._searchGoal(officer,view,at,aisle));
    const hold = sees ? (officer.closing ? .74 : shooting ? 4.3 : 1.05) : 0;
    const pace = sees && !officer.landing ? clamp((away-hold)*3,0,5) : OFFICER.search;
    if(this._walkInside(officer,view,at,goal,pace,dt) && exiting && !officer.room)return;
    if (sees && officer.speed<1) officer.angle += turnDelta(officer.angle,Math.atan2(player.x-officer.x,player.z-officer.z))*(1-Math.exp(-12*dt));
    this._officerFire(officer,dt,shooting,away,false,speed);
  }

  _planExit(officer,view,at) {
    const plan=view.plan;
    if (!officer.roomExit) {
      const stairs = view.entry?.stairs, route = [];
      if (at.b>=.65 || Math.abs(at.a)>=.24) route.push(DOOR_INSIDE);
      if (stairs?.turn) route.push(roomLocal(plan,...stairs.point(0,0)));
      route.push(stairs ? roomLocal(plan,...stairs.point(stairs.toe+.36,0)) : DOOR_APPROACH);
      officer.roomExit = route;
      // Choose a clear side of the counter before committing to a
      // narrow aisle. The witness may still be waiting at the other end.
      if(route[0]===DOOR_INSIDE)officer.roomRoute=this._aisleDetour(officer,view,at,DOOR_INSIDE);
    }
    return officer.roomExit[0];
  }

  _aisleDetour(officer,view,at,goal) {
    const {sim}=this,others=peopleInRoom(view,officer);
    for(const p of [sim.player,...this.officers,...this.responders.people]){
      if(p!==officer && !canStepOver(p) && Math.abs(p.y-officer.y)<1.5 && !others.includes(p))others.push(p);
    }
    if(!others.length)return null;
    const open=aroundPeople(view,others,at),path=shopAisle(view).route(at,goal,open);
    return path && {goal,until:sim.elapsed+12,open,path};
  }

  // Response crews use the same connected aisles, doors and stairs in
  // both directions, regardless of which task sent them to the address.
  _walkInside(officer,view,at,goal,pace,dt) {
    const sim=this.sim,aisle=shopAisle(view);
    let next=goal;
    const detour=officer.roomRoute?.open && officer.roomRoute.until>sim.elapsed;
    const blocked=officer.aisleWait>.55 && !(officer.retryAisle>sim.elapsed);
    if(pace>.05 && goal.b>=0 && (detour || blocked || !aisle.clear(at,goal,.18))){
      let route=officer.roomRoute;
      if(blocked){
        officer.retryAisle=sim.elapsed+1.5;
        const alternate=this._aisleDetour(officer,view,at,goal);
        if(alternate)route=officer.roomRoute=alternate;
      }
      if(!route || route.until<=sim.elapsed || Math.hypot(route.goal.a-goal.a,route.goal.b-goal.b)>.6){
        route=officer.roomRoute={goal,until:sim.elapsed+.5,path:aisle.route(at,goal)};
      }
      const {path,open}=route;
      // The last few centimetres around a shelf can be essential.
      while(path?.length>1 && Math.hypot(at.a-path[0].a,at.b-path[0].b)<.18 &&
            aisle.clear(at,path[1],.15) && (!open || open(at,path[1])))path.shift();
      next=path?.[0];
    }else officer.roomRoute=null;
    if (next && pace>.05) {
      const reached=this._roomStep(officer,view,next,pace,dt);
      officer.aisleWait=!reached && officer.speed<.12 ? (officer.aisleWait||0)+dt : 0;
      if(!reached || next!==goal)return false;
      if(officer.roomExit?.[0]===goal){
        officer.roomExit.shift();
        if(!officer.roomExit.length)officer.room=officer.roomExit=officer.roomGoal=officer.roomRoute=officer.checkedRoom=null;
      }
      return true;
    }
    officer.speed=officer.stride=0;
    return false;
  }

  _streetStep(officer, target, wanted, dt) {
    const sim=this.sim;
    let route=officer.footRoute;
    if(route && distance(route.goal,target)>3)route=officer.footRoute=null;
    if(route && distance(officer,route.path[0])<.28){
      route.path.shift();
      if(!route.path.length)route=officer.footRoute=null;
    }
    if(wanted<=.05){officer.footRoute=null;officer.blockedFor=0;return;}
    let goal=route?.path[0] || target;
    // Aim for the reach point instead of asking pedestrian avoidance
    // for a way around the person whose wrists we want to hold.
    if(officer.closing && target===sim.player && distance(officer,target)<1.7){
      const t=.74/Math.max(.74,distance(officer,target));
      goal={x:target.x+(officer.x-target.x)*t,z:target.z+(officer.z-target.z)*t};
      officer.footRoute=null;
    }
    const before=distance(officer,goal);
    const blocked=(x,z)=>sim.isBlocked(x,z,OFFICER.radius,{baseHeight:officer.y}) ||
      sim._nearCar(x,z,OFFICER.radius,null,officer.y);
    const others=this._nearbyPeople(officer,3+wanted*dt);
    // A car or another actor can move into a position the officer already owns.
    if(blocked(officer.x,officer.z)){
      const point=sim._resolvePosition(officer.x,officer.z,OFFICER.radius,null,officer,true);
      const bump=sim._nearCar(point.x,point.z,OFFICER.radius,null,officer.y);
      const x=point.x+(bump?bump.nx*(bump.depth+.001):0), z=point.z+(bump?bump.nz*(bump.depth+.001):0);
      if(distance(officer,{x,z})<1 && !blocked(x,z) && hasStandingRoom({x,z,y:officer.y,look:officer.look},others)){
        officer.x=x;officer.z=z;
      }
    }
    walkTowards(officer,goal.x,goal.z,wanted*dt,others,(x,z)=>!blocked(x,z));
    if(before-distance(officer,goal)>wanted*dt*.22){officer.blockedFor=0;return;}
    officer.blockedFor=(officer.blockedFor||0)+dt;
    if(officer.blockedFor<.55)return;
    officer.footRoute=null;officer.blockedFor=0;
    const standing=this._nearbyPeople(officer,16).filter(person=>person!==sim.player &&
      (person.walkSpeed ?? person.speed ?? 0)<.15);
    const clear=routeSpace(officer,standing);
    const path=localWalkRoute(officer,target,(x,z)=>blocked(x,z) || !clear(x,z));
    if(path.length)officer.footRoute={goal:{x:target.x,z:target.z},path};
    else if(target===officer.goal)officer.goal=null;
    else officer.blockedFor=-.85;
  }

  _takeKnee(officer,dt,holding) {
    if(officer.unit!=='esu')return;
    officer.ready=clamp((officer.ready||0)+(officer.aiming?dt*3.6:-dt*2.7),0,1);
    // One partner stays up. The other needs time to plant their feet,
    // and enough clearance to keep the same sightline over a window sill.
    let down=holding && officer.uniform===1 && !officer.airborne && !officer.cuffing &&
      officer.aiming && officer.sees && (officer.settle||0)>.25;
    if(down && this.sim.room)down=!!this._windowLine({...officer,kneel:1});
    const t=officer.kneeTime=clamp((officer.kneeTime||0)+(down?dt/.59:-dt/.39),0,1);
    officer.kneel=t*t*(3-2*t);
  }

  _officers(dt) {
    const sim = this.sim, player = sim.player, stars = this.stars, chase = this.state === 'chase', clear = this.state === 'clear';
    const driving = player.mode === 'drive', speed = this._playerSpeed();
    const stop=this.roadside;
    const lead=chooseLead(this);
    // Keep a small entry team. Additional arrivals watch the approaches,
    // leaving room on both sides of the doorway. Promote the next officer
    // if someone is injured or the search moves on.
    const room=this.searchRoom;
    const team=room ? this.officers.filter(o=>!o.reaction && !o.exiting && this._assigned(o) &&
      (o.room===room || !o.room && distance(o,room.plan)<WATCH+12)) : [];
    const order=o=>o.room===room?-2:o.entrance?.view===room?-1:distance(o,room.plan);
    team.sort((a,b)=>order(a)-order(b));
    const inside=room && room.plan.width*room.plan.depth>140?3:2;
    for (const officer of [...this.officers]) {
      const car = sim.cars.find(other => other.id === officer.carId) || null;
      const escort=stop && stop.id===officer.id;
      officer.grip=escort ? extractionGrip(stop,sim.cars.find(c=>c.id===stop.carId),player.move) : null;
      if(officer.exiting){
        stepCrewExit(officer,car,dt);
        if(!officer.reaction)continue;
      }
      if(officer.reaction){
        officer.kneeTime=officer.kneel=officer.ready=0;
        this._stepReaction(officer,dt);continue;
      }
      const away = distance(officer, player);
      officer.closing=lead===officer;
      officer.cuffing=officer.closing && away<=1.18;
      if(officer.radio && !officer.radio.start && officer.radio.until>sim.elapsed){
        officer.radio.start=sim.elapsed;
        officer.radio.until=sim.elapsed+1.6;
      }
      // Left behind with no car to go back to.
      if (away > 150) { this._board(officer, car); continue; }
      if (officer.room) { this._insideOfficer(officer,dt,chase,stars,speed);this._takeKnee(officer,dt,false); continue; }
      const street=clear && this.encounters?.duty(officer);
      const inactive = clear || !this._assigned(officer);
      if (inactive && !car && !officer.post) { this._board(officer,car); continue; }
      const responding = !inactive && this.searchRoom && distance(officer,this.searchRoom.plan)<WATCH+12;
      const rank=responding?team.indexOf(officer):-1;
      const outside=rank>=inside;
      // A partner with a clear view through a window can cover the lead
      // officer. Never post in the doorway itself.
      const cover=rank>0 && officer.sees && chase && (stars>=3 || stars===2 && this.armed) &&
        away>4 && away<OFFICER.range && !officer.entrance?.at &&
        (distance(officer,room.plan)>3 || Math.abs(roomLocal(room.plan,officer.x,officer.z).a)>1.15);
      let doorTarget=null;
      if(outside && !cover){
        const slot=rank-inside,side=slot%2?-1:1;
        const [x,z]=roomPoint(room.plan,side*(2+Math.floor(slot/2)*1.85),-1.65);
        doorTarget={x,z};
      }else if(responding && !cover)doorTarget=this._approachRoom(officer,room,dt);
      if (responding && !cover && !doorTarget) { officer.aiming=false; continue; }
      if (!responding || outside) officer.entrance = null;
      // A late arrival still checks the actual report. Start the sweep
      // only after reaching it, or trying long enough at a blocked site.
      const report=!inactive && !chase && !this.searchRoom && this.lastKnown;
      if(report && officer.checking!==report){
        officer.checking=report;officer.checkUntil=sim.elapsed+9;
        officer.returning=false;officer.goal=null;
      }
      if(report && distance(officer,report)<2.6)officer.checkUntil=0;
      const checking=report && officer.checkUntil>sim.elapsed;
      if (inactive || !checking && ((driving && speed > 6 && away > 28) || (!chase && this.searchTime > 10 && away > 50))) officer.returning = Boolean(car || officer.post);
      else if (chase && away < 60 && (!driving || speed < 2)) officer.returning = false;
      // Guns are out at three stars, and before that only for somebody who has one out themselves.
      const shooting = !this.surrendering && !stop && chase && !officer.returning && (stars >= 3 || (stars === 2 && this.armed));
      let target, pace = OFFICER.run, hold = 1.3;
      officer.aiming = false;
      if(street){
        target=street.target;hold=street.hold;pace=street.pace;
        officer.cuffing=!!street.cuff;officer.returning=false;
      }
      else if(escort && stop.stage!=='cuff'){
        target=stopTarget(stop,player.move);hold=.03;
        pace=stop.stage==='exit'?3.4:Math.min(5,1.1+distance(officer,target));
        officer.returning=false;
      }
      else if(stop && !inactive && !officer.returning){
        target=player;
        hold=escort?(officer.cuffing ? .69:1.02):4.35;
        officer.aiming=!escort;
      }
      else if (cover) {target=player;hold=away;officer.returning=false;officer.aiming=true;}
      else if (doorTarget) { target = doorTarget; hold = outside?.52:.12; officer.returning = false; }
      else if (officer.returning) { target = car || officer.post; hold = car ? 2.6 : .2; }
      else if (chase) {
        target = player;
        if (shooting && officer.sees) { hold = OFFICER.hold; officer.aiming = true; }
        else if (driving) hold = 2.6;
        if(!officer.cuffing && !(officer.radio?.until>sim.elapsed) && officer.sees && !driving && speed<3.2 && away<8) officer.aiming=true;
        if(officer.closing){hold=.74;officer.aiming=false;}
        else if(!officer.sees && !driving)hold=.65;
      } else if (checking || this.searchTime < 3) { target = this.lastKnown; hold = 1.5; }
      else {
        // Looking around on foot, near where the player was last seen.
        if (!officer.goal || sim.elapsed > officer.goalUntil || distance(officer, officer.goal) < 2) {
          const angle = this._random() * TAU, reach = 6 + this._random() * 26;
          officer.goal = { x: this.lastKnown.x + Math.sin(angle) * reach, z: this.lastKnown.z + Math.cos(angle) * reach };
          officer.goalUntil = sim.elapsed + 7;
        }
        target = officer.goal; pace = OFFICER.search; hold = 1;
      }
      const dx = target.x - officer.x, dz = target.z - officer.z, gap = Math.hypot(dx, dz);
      if (officer.returning && gap < (car ? 2.8 : .35)) { this._board(officer, car); continue; }
      let heading = Math.atan2(dx, dz);
      if(officer.limpUntil>sim.elapsed)pace=Math.min(1.63,pace);
      let wanted = clamp((gap - hold) * 3, 0, pace);
      this._takeKnee(officer,dt,shooting && wanted<.1 && away>5 && away<OFFICER.range && speed<7);
      if(officer.kneel>.07)wanted=0;
      const before = { x: officer.x, z: officer.z };
      this._streetStep(officer,target,wanted,dt);
      const moved = distance(before, officer);
      if(moved>0)heading=Math.atan2(officer.x-before.x,officer.z-before.z);
      const struck = sim._nearCar(officer.x, officer.z, OFFICER.radius + .15, null, officer.y);
      if (struck && Math.abs(struck.car.speed) > 4) {
        this._vehicleImpact(officer,struck.car);
        continue;
      }
      officer.speed = moved / dt;
      officer.phase += moved * 3.3;
      officer.stride = Math.min(1, officer.speed / 1.2);
      if(moved>0 || officer.airborne){
        const floor=sim._sampleSurface?.(officer.x,officer.z,{referenceHeight:officer.y,mode:'walk'})?.elevation ?? sim.groundHeight(officer.x,officer.z);
        const impact=followFloor(officer,floor,dt);
        if(impact>9.5 || officer.vy < -7){
          receiveImpulse(officer,Math.sin(heading)*officer.speed,Math.cos(heading)*officer.speed,{fall:true,rest:.3,impact:impact||-officer.vy});
          continue;
        }
      }
      const facing = street ? heading : (escort && (gap<1.48 || stop.stage==='exit')) || officer.aiming || officer.cuffing || (!doorTarget && moved < 1e-4) ? Math.atan2(player.x - officer.x, player.z - officer.z) : heading;
      officer.angle += turnDelta(officer.angle, facing) * (1 - Math.exp(-12 * dt));
      // Nobody shoots on the run. Standing with the player in sight, the gun
      // comes up, the aim settles over a couple of seconds, and it is lost
      // again whenever the officer has to move or the player goes out of sight.
      this._officerFire(officer,dt,shooting && (!sim.room || cover),away,driving,speed);
    }
  }

  _officerFire(officer, dt, shooting, away, driving, speed) {
    // Retain the turn toward a moving target, but don't fire during a
    // pivot, a doorway transition or while the weapon is still down.
    const p=this.sim.player,heading=Math.atan2(p.x-officer.x,p.z-officer.z);
    const aligned=officer.aiming && Math.abs(turnDelta(officer.angle,heading))<.32 &&
      (officer.unit!=='esu' || officer.ready>=.98);
    const steady = shooting && aligned && !officer.cuffing && officer.sees && away<OFFICER.range && officer.speed<1 && !this.sim.ending;
    officer.settle = steady ? Math.min(AIM.settle,(officer.settle || 0)+dt) : Math.max(0,(officer.settle || 0)-dt*3);
    if (!steady) officer.burst=0;
    if (!steady || officer.settle<AIM.raise) return;
    officer.fire -= dt;
    if (officer.fire>0) return;
    officer.burst = officer.burst>0 ? officer.burst-1 : 1+Math.floor(this._random()*2);
    officer.fire = officer.burst>0 ? .32+this._random()*.2 : (2.1-this.stars*.2)*(.7+this._random()*.7);
    this._shoot(officer,away,driving,speed);
  }

  _shoot(officer, away, driving, speed) {
    const sim = this.sim, player = sim.player, stars = this.stars;
    if (officer.room && !this._roomSeesPlayer(officer)) return;
    if (officer.room) officer.room.gunfireAt = sim.elapsed;
    const chance = hitChance(away, speed, driving, officer.settle || 0, officer.burst > 0);
    // A miss goes wide by more the further off it was fired from.
    const hit = this._random() < chance, spread = hit ? 0 : .5 + this._random() * (1 + away * .07), side = this._random() < 0.5 ? -1 : 1;
    const ax = (player.z - officer.z) / (away || 1), az = -(player.x - officer.x) / (away || 1);
    const target={x:player.x+ax*spread*side,y:(player.y || 0)+(driving ? .9 : sim.seat ? .85 : 1.1),z:player.z+az*spread*side};
    const y=(officer.y||0)+1.42-.42*(officer.kneel||0);
    if(sim.room && !officer.room){
      const line=this._windowLine(officer,this._activeRoom(),target);
      if(!line)return;
      for(const pane of line.panes){
        pane.view.gunfireAt=sim.elapsed;
        sim.moveEvents.push({kind:'shopGlass',view:pane.view,id:pane.id,
          x:officer.x+line.ray.x*pane.distance,y:y+line.ray.y*pane.distance,z:officer.z+line.ray.z*pane.distance,ray:line.ray});
      }
    }
    officer.firedAt=sim.elapsed;
    const reach=officer.unit==='esu'?.84:.5;
    this.shots.push({at:sim.elapsed,by:officer.id,hit,x:officer.x+Math.sin(officer.angle)*reach,y,z:officer.z+Math.cos(officer.angle)*reach,
      tx:target.x,ty:target.y,tz:target.z});
    this.shotsFired++;
    if (hit){
      sim.hurt(driving ? 4 + stars : 9 + stars * 1.5, 'police');
      player.shotMark={part:'chest',at:sim.elapsed};
    }
  }

  _vehicleImpact(officer,car) {
    this.sim.onVehicleContact?.('person',car,officer,Math.abs(car.speed));
    const speed=Math.abs(car.speed);
    const rolling=car.controlled || car._loose>0;
    const vx=rolling ? car.velocityX : Math.sin(car.angle)*car.speed;
    const vz=rolling ? car.velocityZ : Math.cos(car.angle)*car.speed;
    officer.health-=speed*7;
    receiveImpulse(officer,vx*.65,vz*.65,{fall:true,lift:Math.min(4.5,speed*.21),rest:officer.health<=0 ? Infinity : .65});
    if(officer.health<=0) this._down(officer, 'You ran down an officer.', car.controlled ? 1.5 : 0, true);
    else if(car.controlled) this.offence('hitOfficer',{impactTarget:officer,x:officer.x,z:officer.z,message:'You hit an officer with the car.'});
  }

  _down(officer, message, heat, collision = false) {
    const car = this.sim.cars.find(other => other.id === officer.carId) || null;
    const index=this.officers.indexOf(officer);
    if(index<0)return;
    finishExit(officer,car);
    this.officers.splice(index,1);
    if(officer.reaction?.fall){officer.reaction.rest=Infinity;officer.reaction.recover=0;}
    else receiveImpulse(officer,0,0,{fall:true,rest:Infinity});
    officer.aiming=officer.cuffing=false;
    officer.downAt=this.sim.elapsed;
    officer.dead=true;officer.health=0;officer.speed=officer.stride=0;
    this.downOfficers.push(officer);
    if(officer.fieldActor)officer.fieldActor.absentUntil=this.sim.elapsed+90;
    if (car) {
      car._lost = (car._lost || 0) + 1;
      car._remainingSide = officer.uniform ? -1 : 1;
      // A car with nobody left to drive it stays where it stopped.
      if (!this.officers.some(other => other.carId === car.id)) {
        if (car._lost >= 2) { car._abandoned = true; car._crewOut = false; car.parked = true; car._edge = null; }
        else { car._crewOut = false; this._rebind(car); }
      }
    }
    if (heat) this.offence('officerDown', { impactTarget:officer, x: officer.x, y:officer.y, z: officer.z, message, collision });
  }

  meleeTarget(x,z,angle,y=this.sim.player.y) {
    let best=null, reach=2;
    for (const officer of [...this.officers,...this.fieldOfficers]) {
      const dx=officer.x-x, dz=officer.z-z, d=Math.hypot(dx,dz);
      if (officer.health<=0 || d>reach || (officer.reaction?.fall && d>1.25) ||
          Math.abs(officer.y-y)>1.3 || dx*Math.sin(angle)+dz*Math.cos(angle)<.3*d) continue;
      best=officer; reach=d;
    }
    return best;
  }

  strike(x, z, angle, power = 1, y=this.sim.player.y, low=false, target, clip='hitChest', action) {
    let officer=target===undefined ? this.meleeTarget(x,z,angle,y)
      : (this.officers.includes(target) || this.fieldOfficers.includes(target)) && !(target.health<=0)
        ? target : this.officers.find(o=>o.fieldActor && o.fieldActor===target && o.health>0);
    if (officer && (!low || officer.reaction?.fall)) {
      if(this.fieldOfficers.includes(officer))officer=this._respondFromPost(officer);
      const force=power*(this.sim.fitness?.impact??1)*(action?.transfer??1);
      officer.health -= 40 * force;
      const fall=officer.health<=0 || power>1;
      const heading=Math.atan2(officer.x-x,officer.z-z)+Math.asin(action?.timing.sweep||0);
      const speed=3.4*force+.65*Math.max(0,action?.momentum||0);
      const reaction=receiveImpulse(officer,Math.sin(heading)*speed,Math.cos(heading)*speed,
        {fall,brace:true,rest:officer.health<=0 ? Infinity : .35,clip,lift:fall ? .5 : 0});
      if (target && !reaction.fall) {
        reaction.time=reaction.poseLead=.045;
        reaction.brace.twist=Math.min(1.12,.86*force);
      }
      if (officer.health <= 0) this._down(officer, 'Officer down. Requesting backup.', 1);
      else this.offence('hitOfficer', { impactTarget:officer, x: officer.x, z: officer.z, message: 'Officer requesting backup.' });
      return true;
    }
    return false;
  }

  hitByShot(officer, zone = 'torso',part=null,direction=null) {
    if(officer.dead || officer.health<=0)return true;
    if(this.fieldOfficers.includes(officer))officer=this._respondFromPost(officer);
    // Where it lands matters: the head ends it, a leg costs least.
    officer.health -= zone === 'head' ? 200 : zone === 'legs' ? 35 : 60;
    part??=partForZone(zone,officer.uniform?-1:1,.7);
    const wound={part,...partOf(part),at:this.sim.elapsed,fatal:officer.health<=0};
    wound.marks=addMark(wound,officer.wound);
    officer.wound=wound;
    officer.wounds=(officer.wounds||0)+1;
    if(direction && !officer.reaction?.fall){
      const leg=isLeg(wound.region);
      const fall=wound.fatal || leg && (wound.region==='knee' || officer.speed>3);
      const force=fall?1.72:leg ? .56:.82;
      receiveImpulse(officer,direction.x*force,direction.z*force,
        {fall,rest:fall?1.25:.21,clip:leg?'stumble':'hitChest'});
      officer.aiming=officer.cuffing=false;
      officer.settle=0;
      if(leg)officer.limpUntil=this.sim.elapsed+9;
    }
    if (officer.health <= 0) this._down(officer, 'Officer down. Requesting backup.', 1);
    else this.offence('hitOfficer', { impactTarget:officer, x: officer.x, y: officer.y, z: officer.z, weapon: true, message: 'You shot a police officer.' });
    return officer.health <= 0;
  }

  _helicopter(dt) {
    const sim = this.sim, player = sim.player, chase = this.state === 'chase';
    let helicopter = this.helicopter;
    const needed = this.state !== 'clear' && this.stars >= HELICOPTER.stars;
    if (!helicopter) {
      if (this.localResponse) return;
      if (!needed) return;
      const bearing = this._random() * TAU, x = player.x + Math.sin(bearing) * 380, z = player.z + Math.cos(bearing) * 380;
      helicopter = this.helicopter = { unit:'aviation', x, z, y: (player.y || 0) + HELICOPTER.height + 20, angle: bearing + Math.PI, vx: 0, vz: 0, light: { x, z }, orbit: bearing, sees: false, leaving: false };
      this.sim._say('A police helicopter is on its way.', 5);
    }
    helicopter.leaving = !needed;
    let tx, tz;
    if (helicopter.leaving) {
      const away = distance(helicopter, player) || 1;
      if (away > 460) { this.helicopter = null; return; }
      tx = helicopter.x + (helicopter.x - player.x) / away * 100; tz = helicopter.z + (helicopter.z - player.z) / away * 100;
    } else if (chase || !this.lastKnown) {
      // Round and round above the player.
      helicopter.orbit += dt * 0.3;
      tx = player.x + Math.sin(helicopter.orbit) * 22; tz = player.z + Math.cos(helicopter.orbit) * 22;
    } else {
      // A widening circle about where the player was last seen.
      helicopter.orbit += dt * 0.35;
      const reach = Math.min(110, 20 + this.searchTime * 2.5);
      tx = this.lastKnown.x + Math.sin(helicopter.orbit) * reach; tz = this.lastKnown.z + Math.cos(helicopter.orbit) * reach;
    }
    const dx = tx - helicopter.x, dz = tz - helicopter.z, gap = Math.hypot(dx, dz) || 1, pace = Math.min(HELICOPTER.speed, gap * 1.2), blend = 1 - Math.exp(-1.4 * dt);
    helicopter.vx += (dx / gap * pace - helicopter.vx) * blend;
    helicopter.vz += (dz / gap * pace - helicopter.vz) * blend;
    helicopter.x += helicopter.vx * dt; helicopter.z += helicopter.vz * dt;
    helicopter.y += ((Number.isFinite(player.y) ? player.y : 0) + HELICOPTER.height - helicopter.y) * (1 - Math.exp(-dt));
    if (Math.hypot(helicopter.vx, helicopter.vz) > 2) helicopter.angle += turnDelta(helicopter.angle, Math.atan2(helicopter.vx, helicopter.vz)) * (1 - Math.exp(-3 * dt));
    // The searchlight is on the player while they are seen, and sweeps ahead of the helicopter while they are not.
    const aim = chase && helicopter.sees ? player : { x: helicopter.x + helicopter.vx * 0.8, z: helicopter.z + helicopter.vz * 0.8 }, ease = 1 - Math.exp(-4 * dt);
    helicopter.light.x += (aim.x - helicopter.light.x) * ease;
    helicopter.light.z += (aim.z - helicopter.light.z) * ease;
  }

  _arrests(dt) {
    const sim=this.sim;
    if(!stepCuffs(this,dt))return;
    const stars = this.stars;
    sim.end('busted', stars > 2 ? 'They got you.' : 'You are under arrest.',
      loss => sim.recoverAt('courthouse', 'Busted. ' + loss));
  }

  _standDown() {
    this.state = 'clear';
    this.lastKnown = null;
    this.evade = 0; this._travelCredit=0; this.searchTime = 0; this.chaseTime = 0; this.fleeTime = 0; resetCustody(this); this.roadside=null; this.searchRoom = null;
    this.killed = 0; this.fallen = 0; this.known = null;
    this.victims = 0; this.rammed = 0; this.heldTime = 0;
    this.facts = { vehicle: null, outfit: null, face: null, weapon: false };
    this.warningHeat = 0; this.warningUntil = 0;
    this.localResponse = false;
    this.localResponders = null;
    this.patrols.clear();this.aidUntil=0;
    this._seen = false;
    for (const car of this.sim.cars) if (car.type === 'police') {
      car._sees = false; car._goal = null;
      if (!car.controlled) car.siren = false;
    }
    for (const officer of this.officers) { officer.sees = false; officer.aiming = false; }
    if (this.helicopter) this.helicopter.sees = false;
  }

  /** Nobody is wanted: officers walk back to their cars, the helicopter leaves, the extra cars go home. */
  _offDuty(dt) {
    const sim = this.sim;
    if (this.officers.length) this._officers(dt);
    if (this.helicopter) this._helicopter(dt);
    if (sim.elapsed < this._dispatchAt) return;
    this._dispatchAt = sim.elapsed + 2.8;
    // Keep an ordinary patrol presence while the city is streaming, before
    // anyone reports a crime. Do not reseed in the middle of a pending call.
    if(sim._trafficMix && !this.calls.length && sim.elapsed>3 &&
       sim.cars.filter(car=>this._available(car) && !car._dispatched && !car.parked).length<5)
      this._addPatrol(false,false);
    for (let i = sim.cars.length - 1; i >= 0; i--) {
      const car = sim.cars[i];
      if (car.type !== 'police' || !car._dispatched || car._crewOut) continue;
      // Sent for the chase and no longer needed: gone once it is where nobody will see it go.
      if (distance(car, sim.player) >= sim._joinDistance(car)) sim.cars.splice(i, 1);
    }
  }
}
