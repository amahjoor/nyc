import {dispatchCost,dispatchSpace} from './dispatch-lanes.js';
import {noteBlockage,driveDetour,backFromBus} from './traffic-detour.js';
import {patrolRoutes} from './patrol-routing.js';
import {addressArrival} from './address-arrival.js';
import {nearestPassengerSeat,occupiedSeat} from './car-seats.js';
import { FOOTPRINT_CELL as GRID_SIZE, indexFootprints, pointInPolygon, inFootprint } from './footprints.js';
import {carWater,stepFloodedCar,escapeCar} from './flooded-car.js';
import { swimStep, reachBank, climbOut } from './swimming.js';
import { parkedExit } from './car-door.js';
import { clearDoor,canStepOut } from './door-clearance.js';
import { busUnder,busStance,sameBus,leaveBus } from './bus-roof.js';
import { designFor } from './vehicle-designs.js';
import { stepDriverTrip } from './driver-work.js';
import { rollBoard, shedBoard, advanceLooseBoard, recoverBoard } from './skate-physics.js';
import { meleeMoves, nextStrike, handGroup, strikeContact, strikeSample, followThrough, closingSpeed, transfer, recoveryAge } from './melee-moves.js';
import { TRICKS, startTrick, animateAir, landTrick } from './skate-tricks.js';
import { motorist, phoneGlance } from './motorists.js';
import { addMark } from './wound-mark.js';
import { woundFrom, partForZone } from './street-wounds.js';
import { Workout } from './workout.js';
import { CreatorCareer } from './creator-career.js';
import { Fitness } from './fitness.js';
import { Shopping,foodId,pantryItem } from './shopping.js';
import { leaveMovingCar, stepCarExit } from './car-exit.js';
import {coreLevel,coreStreetLevel,walkCore} from './core-walk.js';
import {homeFlight} from './home-stairs.js';
import {SitePhysics} from './site-physics.js';
import {roofContact,roofSurface} from './roof-walk.js';
import {escapePrompt,followEscape,toggleEscape} from './escape-walk.js';
import {stairSpeed} from './stair-flight.js';
import { GRAVITY, WALK_SPEED, JOG_SPEED, RUN_SPEED, JUMP_SPEED, stepGroundStride, receiveImpulse, stepImpulse, beginDrop, startTumble } from './character-physics.js';
import { carCondition, collisionLoad, impactVehicle, repairVehicle, stepVehicleFire, hasDriver, doorPanel, tearDoor } from './vehicle-damage.js';
import { commitVelocity, resetVehicleDynamics, stepVehicleDynamics, stopVehicleRotation, vehicleTravelSpeed } from './vehicle-dynamics.js';
import { startKick, tryVault, platformGrip, walkOntoLadder, catchRoof, beginEntry, stepMove, fireGun, reloadGun, toggleGun, gunAvailable, stepGun, carTop, carUnder } from './player-moves.js';
import { planJunction, junctionArms, vehicleAspect } from './signal-plan.js';
import { laneLayout } from './lanes.js';
import { fitTrafficLanes, fittedOffset } from './traffic-lanes.js';
import { StreetObjects, roadsidePost } from './street-objects.js';
import { mountedBike, driveBike, rollBike } from './bicycle-motion.js';
import { steerHiredCab } from './ride-driving.js';
import { linkApproaches,junctionSpeed,distanceToEnd } from './traffic-junction.js';
import {clearsKerb, planTrafficTurn,cornerStation,cornerTarget,guideTraffic} from './traffic-steering.js';
import { closingRoom,crossingLimit,followingSpeed,trafficSpeed } from './traffic-motion.js';
import { TrafficNeighbours } from './traffic-neighbours.js';
import { GRADE, isTunnelRoad, measure, roadLevelAt, trafficAtHeight } from './road-level.js';
import { createFleet, drawVehicle, drawPaint, drawTaxi, WHEEL } from './fleet.js';
import {allowsMelee,stepInRoom,clearLimb} from './room-combat.js';
import { walkAisle, roomPoint, roomLocal, roomHasSight, roomOccupants, DOOR } from './room.js';
import { guestBill } from './guest-cast.js';
import { canStepOver, shoulderStep } from './pedestrian-motion.js';
import { busOccupies,carBusContact,crossingBus } from './bus-traffic.js';
import { BUS_HALF_LENGTH, BUS_HALF_WIDTH } from './passenger-bus.js';
import { clipRoomWalk, displaceFromSeat } from './room-walk.js';
import { seatApproach, seatClip, stepSeating } from './seating.js';
import { PEP, scratch,menuFor } from './menu.js';
import { Reputation } from './reputation.js';
import { Police, MAX_STARS } from './police.js';
import { vehicleHandling, repairCost, offersAt, PARTS, RESPRAY_PRICE, RESPRAYS, CALL_OUT, DELIVERY, WHEELS, WHEELS_PRICE, PLATES_PRICE } from './garage.js';
import { plateFor } from './license-plates.js';
import { streetCarId } from './ownership.js';
import { availableCents, formatMoney, payFor, paymentMethod, purchaseLimit } from './money.js';

// Seats a second player can take in a car another player drives, in metres from
// its centre: across (the driver's side is positive) and along (the rear row is negative).

// Simulation units are metres and seconds. A heading of zero points along +Z.
// This module deliberately has no renderer or browser dependencies.
const TAU = Math.PI * 2;
const FIXED_STEP = 1 / 120;
const PLAYER_RADIUS = 0.4;
const CAR_RADIUS = 0.92;
// On foot: a short hop, then gravity. A curb is a step; anything taller is a fall.
// Keep an ordinary running jump responsive on either side of a foot
// contact. A buffered jump still plants the feet before pushing off.
const LEDGE_GRACE=.075, LANDING_BUFFER=.115, PLANT_TIME=.05, REVERSE_PLANT=.13;
const STEP_DROP = 0.65, HARD_LANDING = 9.25, FALL_HURT = 10;
const CAR_HALF_AXLE = 1.12;
const starterFleet = createFleet();
// Yellow cabs, and the apple-green ones that serve everywhere outside the Manhattan core.
export const YELLOW_CAB = '#f2b91c', GREEN_CAB = '#74b541';
// A red-light camera's fine. About one signalled junction in twelve has a camera here; the city has far fewer.
const CAMERA_FINE = 50, CAMERA_SHARE = 12;
const TRAFFIC_PAINT = ['#172e35', '#d8d0be', '#a64438', '#427374', '#d6dce0', '#33413e'];
// Moving traffic is kept where it can be seen: within TRAFFIC_REACH of where
// the player will be TRAFFIC_LEAD seconds from now. Cars are drawn to
// TRAFFIC_SIGHT. One joins a street heading in, no nearer than
// TRAFFIC_JOIN.ahead where the player is looking (a car is a few pixels wide
// there) or TRAFFIC_JOIN.aside where they are not. One that has strayed past
// TRAFFIC_STRAY is brought back, and one too many is retired, by the same rule.
export const TRAFFIC_SIGHT = 400;
const TRAFFIC_JOIN = { ahead: 330, aside: 150 }, TRAFFIC_REACH = 400, TRAFFIC_STRAY = 460, TRAFFIC_LEAD = 8, TRAFFIC_PASS = 70;
// The player is taken to see this far to either side of where they look: cos 60°.
const LOOKOUT = .5;
// How long a car stands behind one that is going nowhere before the block counts as shut, and for how long after.
const BLOCK_PATIENCE = 4, BLOCK_MEMORY = 6;
// And how long before it pulls out into the next lane, where there is one.
const PULL_OUT = 2;
// Buildings do not move. A car in traffic is tested against them each time it
// has travelled this far, and at every step while it is touching one.
const TRAFFIC_CHECK = .25;
// Kerbside cars stand still, so only one in this many is re-seated on the ground each step.
const KERB_GROUNDING_TURNS = 24;
// Sample rolling traffic at least every fourth tick. Close vehicles and
// appreciable changes of pose in the foreground follow every physics tick.
const TRAFFIC_GROUNDING_TURNS = 4, TRAFFIC_GROUNDED_WITHIN = 60;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnDelta = (from, to) => ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI;
// A change of heading smaller than this is the same street carrying on, not a turn.
const STRAIGHT_ON = .6;
const emptyMission = () => ({ phase: 'idle', target: null, timeLeft: 0, totalTime: 0, reward: 0 });
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const playerTravelSpeed = player => player.mode === 'drive' ? Math.hypot(player.velocityX, player.velocityZ) : Math.abs(player.speed);

function validBounds(bounds) {
  return bounds && ['minX', 'maxX', 'minZ', 'maxZ'].every(key => Number.isFinite(bounds[key])) && bounds.minX < bounds.maxX && bounds.minZ < bounds.maxZ;
}

function closestOnSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1) : 0;
  return { x: ax + dx * t, z: az + dz * t, t };
}

const STILL = Object.freeze({ forward: 0, turn: 0, lift: 0, moveX: 0, moveZ: 0, brake: false, handbrake: false, run: false });

// One car footprint for pedestrians, bicycles and vehicle-to-vehicle contacts.
function carContact(car, x, z, radius, height) {
  const dx = x - car.x, dz = z - car.z, reach = CAR_HALF_AXLE + CAR_RADIUS + radius;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach || (Number.isFinite(height) && !trafficAtHeight(car, height))) return null;
  const sin = Math.sin(car.angle), cos = Math.cos(car.angle);
  const along = clamp(dx * sin + dz * cos, -CAR_HALF_AXLE, CAR_HALF_AXLE);
  const ax = dx - along * sin, az = dz - along * cos, gap = Math.hypot(ax, az);
  if (gap >= CAR_RADIUS + radius) return null;
  const nx = gap > 1e-8 ? ax/gap : cos, nz = gap > 1e-8 ? az/gap : -sin;
  return { car, nx, nz, x:car.x+along*sin+CAR_RADIUS*nx, z:car.z+along*cos+CAR_RADIUS*nz, depth:CAR_RADIUS+radius-gap };
}

// Resolve the normal restitution and bounded sliding friction in the contact frame.
// The other car receives the opposite impulse, scaled by its own mass.
function collisionImpulse(car, other, hit, closing, tangent, movable = true) {
  const share = movable ? .54 * collisionLoad(car,other) : 1;
  const normal = closing * share;
  const friction = clamp(tangent * share, -normal*.15, normal*.15);
  const x = hit.nx*normal - hit.nz*friction, z = hit.nz*normal + hit.nx*friction;
  return {x,z,yaw:((hit.z-car.z)*x - (hit.x-car.x)*z)*.24};
}

// Sample under the side of the character that touches the vehicle. Its bonnet
// and roof can be at quite different heights even on the same chassis.
function feetClearCar(hit,x,y,z){
  if(!Number.isFinite(y)) return false;
  const top=carTop(hit.car,x-hit.nx*PLAYER_RADIUS,z-hit.nz*PLAYER_RADIUS,.18);
  return y >= (top ?? (hit.car.y||0)+.85)-.07;
}

// A route or a camera only needs to know whether this disc fits. Fold
// winding and wall clearance into one pass and stop at the first touch.
// Contact resolution still finds the nearest exit and its exact normal.
function discMeetsBuilding(x,z,radius,polygon,holes){
  let solid=false;
  for(let k=-1;k<(holes?.length||0);k++){
    const ring=k<0?polygon:holes[k];
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j],b=ring[i],az=a[1],bz=b[1];
      if((z+radius<az&&z+radius<bz)||(z-radius>az&&z-radius>bz))continue;
      const ax=a[0],bx=b[0];
      if((az>z)!==(bz>z) && x<(ax-bx)*(z-bz)/(az-bz)+bx)inside=!inside;
      if((x+radius<ax&&x+radius<bx)||(x-radius>ax&&x-radius>bx))continue;
      const dx=bx-ax,dz=bz-az,length=dx*dx+dz*dz;
      const t=length?clamp(((x-ax)*dx+(z-az)*dz)/length,0,1):0;
      if(Math.hypot(x-(ax+t*dx),z-(az+t*dz))<radius)return true;
    }
    if(inside)solid=k===-1;
  }
  return solid;
}

function circlePolygonContact(x, z, radius, polygon, holes = []) {
  let from, to, nearest, bestSquared = Infinity;
  // Survey ground surfaces include open courtyards. Their inner boundaries are
  // solid walls, but their interiors must stay walkable regardless of winding.
  const inSolid = (px, pz) => pointInPolygon(px, pz, polygon) && !holes.some(hole => pointInPolygon(px, pz, hole));
  const inside = inSolid(x, z);
  for (let k = -1; k < holes.length; k++) {
    const ring = k === -1 ? polygon : holes[k];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a=ring[j], b=ring[i], ax=a[0], az=a[1], bx=b[0], bz=b[1];
      // From a pavement or a traffic lane only nearby wall segments
      // can touch this circle. Inside solid space we still need the
      // nearest exit, even when it is metres from the centre.
      if (!inside && (x+radius < Math.min(ax,bx) || x-radius > Math.max(ax,bx) ||
          z+radius < Math.min(az,bz) || z-radius > Math.max(az,bz))) continue;
      const point = closestOnSegment(x, z, ax, az, bx, bz);
      const dx=x-point.x, dz=z-point.z, squared=dx*dx+dz*dz;
      if (squared < bestSquared) {
        bestSquared=squared;
        nearest=point; from=a; to=b;
      }
    }
  }
  if (!nearest) return null;
  const minimum = Math.hypot(x-nearest.x,z-nearest.z);
  if (!inside && minimum >= radius) return null;
  const edgeX=to[0]-from[0], edgeZ=to[1]-from[1], length=Math.hypot(edgeX,edgeZ);
  const flat = Math.min(nearest.t,1-nearest.t)*length > radius*.75;
  if (minimum > 0.000001) {
    const sign = inside ? -1 : 1;
    return { flat, nx: sign * (x - nearest.x) / minimum, nz: sign * (z - nearest.z) / minimum, depth: inside ? radius + minimum : radius - minimum };
  }
  // A point exactly on an edge has no separation vector. Probe the edge normal
  // to pick its exterior, independent of clockwise/counterclockwise OSM rings.
  let nx=edgeZ/(length || 1), nz=-edgeX/(length || 1);
  if (inSolid(x + nx * 0.01, z + nz * 0.01)) { nx = -nx; nz = -nz; }
  return { flat, nx, nz, depth: radius };
}

function segmentIntersection(a, b) {
  const rx = a.bx - a.ax, rz = a.bz - a.az;
  const sx = b.bx - b.ax, sz = b.bz - b.az;
  const cross = rx * sz - rz * sx;
  if (Math.abs(cross) < 0.00001) return null;
  const qx = b.ax - a.ax, qz = b.az - a.az;
  const t = (qx * sz - qz * sx) / cross;
  const u = (qx * rz - qz * rx) / cross;
  return t >= -0.00001 && t <= 1.00001 && u >= -0.00001 && u <= 1.00001 ? { t: clamp(t, 0, 1), u: clamp(u, 0, 1) } : null;
}

// Compare the actual levels at a crossing. A ramp's surveyed endpoints
// can meet different roads and the streets under a bridge stay connected.
function junctionLevel(segment,t){
  const {base,rise}=segment;
  return Math.round((base+rise*t)*4);
}

/** Build directed edges at shared OSM nodes and geometric street crossings. */
function buildRoadGraph(roads) {
  const segments = [];
  for (const road of roads) {
    if(isTunnelRoad(road))continue;
    const from=road.fromLevel??GRADE,to=road.toLevel??GRADE;
    const at=from!==to?measure(road):null;
    const slope=at?.at(-1)>0?(to-from)/at.at(-1):0;
    const level=road.kind==='bridge' && from===GRADE && to===GRADE?GRADE+4:from;
    for (let i = 1; i < road.points.length; i++) {
      const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i];
      const length=Math.hypot(bx-ax,bz-az);
      if(length<.5)continue;
      const base=level+(at?at[i-1]*slope:0);
      segments.push({ ax, az, bx, bz, road, base, rise:slope*length, cuts: [0, 1] });
    }
  }
  // Most streets already share vertices. The grid also joins crossings in
  // simplified map extracts without a quadratic whole-city intersection pass.
  const buckets = new Map();
  const pairs = new Set();
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    for (let gx = Math.floor(Math.min(segment.ax, segment.bx) / 64); gx <= Math.floor(Math.max(segment.ax, segment.bx) / 64); gx++) {
      for (let gz = Math.floor(Math.min(segment.az, segment.bz) / 64); gz <= Math.floor(Math.max(segment.az, segment.bz) / 64); gz++) {
        const key = `${gx},${gz}`;
        const others = buckets.get(key) || [];
        for (const otherIndex of others) {
          const pair = `${otherIndex}:${index}`;
          if (pairs.has(pair)) continue;
          pairs.add(pair);
          const intersection = segmentIntersection(segment, segments[otherIndex]);
          if (intersection && junctionLevel(segment,intersection.t)===junctionLevel(segments[otherIndex],intersection.u)) {
            segment.cuts.push(intersection.t);
            segments[otherIndex].cuts.push(intersection.u);
          }
        }
        others.push(index);
        buckets.set(key, others);
      }
    }
  }
  const nodes = [];
  const nodeKeys = new Map();
  const nodeAt = (segment,t) => {
    const x=segment.ax+(segment.bx-segment.ax)*t,z=segment.az+(segment.bz-segment.az)*t;
    const key = `${Math.round(x * 2)},${Math.round(z * 2)},${junctionLevel(segment,t)}`;
    if (!nodeKeys.has(key)) {
      nodeKeys.set(key, nodes.length);
      nodes.push({ id: nodes.length, x, z, edges: [], incoming: [] });
    }
    return nodes[nodeKeys.get(key)];
  };
  const edges = [];
  const addEdge = (from, to, road, oneWay) => {
    const length = distance(from, to);
    if (from === to || length < 0.4) return;
    const edge = { id: edges.length, from, to, road, oneWay, length, angle: Math.atan2(to.x - from.x, to.z - from.z) };
    edge.lane = clamp(finite(road.width, 10) * 0.19, 0.65, 2.5);
    // An ordinary street wide enough for it carries traffic in the lanes it
    // is painted with (lanes.js); every other keeps to the single file above.
    const painted = road.roadwayType === 1 && road.kind !== 'bridge' && road.kind !== 'tunnel' && road.fromLevel === 13 && road.toLevel === 13 && road.width >= 7.5;
    const layout = painted ? laneLayout(road.width, oneWay) : null;
    edge.lanes = layout?.driven ? layout.count : 1;
    edge.first = edge.lanes > 1 ? layout.first : edge.lane;
    edge.step = edge.lanes > 1 ? layout.step : 0;
    edges.push(edge);
    from.edges.push(edge);
    to.incoming.push(edge);
  };
  for (const segment of segments) {
    const cuts = [...new Set(segment.cuts.map(cut => Math.round(cut * 100000) / 100000))].sort((a, b) => a - b);
    const oneWay = segment.road.oneway;
    for (let i = 1; i < cuts.length; i++) {
      const a=nodeAt(segment,cuts[i-1]),b=nodeAt(segment,cuts[i]);
      const forward = oneWay !== '-1' && oneWay !== -1, backward = oneWay !== true && oneWay !== 'yes' && oneWay !== '1' && oneWay !== 1;
      if (forward) addEdge(a, b, segment.road, !backward);
      if (backward) addEdge(b, a, segment.road, !forward);
    }
  }
  return { nodes, edges };
}

export class Simulation {
  get cash() { return this._cash; }
  set cash(balance) {
    const previous = this._cash;
    this._cash = balance;
    if (this.onCashReceived) {
      const gain = Math.round(balance * 100) - Math.round(previous * 100);
      if (gain > 0) this.onCashReceived(gain, balance);
    }
  }

  constructor(city, { bank, bankClock, onRecovery, onEndingLoss, onTripPaid, onVehicleContact, onPedestrianBump } = {}) {
    this.city = city;
    this.onVehicleContact = onVehicleContact;
    this.onPedestrianBump = onPedestrianBump;
    this.onRecovery = onRecovery;
    this.bank=bank;this.bankClock=bankClock;
    this.onEndingLoss = onEndingLoss;
    this.onTripPaid = onTripPaid;
    this.moveEvents=[];
    this.bystanders = [];
    this.streetObjects = new StreetObjects();
    this.bounds = city.bounds;
    this.loadedBounds = city.loadedBounds || null;
    this._isReadyAt = typeof city.isReadyAt === 'function' ? city.isReadyAt : null;
    this._sampleSurface = typeof city.sampleSurface === 'function' ? city.sampleSurface : null;
    this._landscapeContact = typeof city.landscapeContact === 'function' ? city.landscapeContact : null;
    this._rngState = 0x51f05a;
    this.footprints = indexFootprints(city.buildings || []);
    this._graph = buildRoadGraph(city.roads || []);
    this._signalHints = typeof city.signalHints === 'function' ? city.signalHints : null;
    this._planJunctions();
    this.weaponSlots = ['unarmed'];
    this.acquireWeapon('pistol');
    this.lastWeaponSlot = 1;
    this.player = { x: city.spawn.x, z: city.spawn.z, angle: city.spawn.angle || 0, speed: 0, mode: 'walk', board: null, vehicleId: null, velocityX: 0, velocityZ: 0, vy: 0, grounded: true, duckAmount: 0, slide: 0, swing: 0, reaction:null, standing:null };
    this.spotted = false;
    this.threats = [];
    this.melee = false;
    this.cars = [];
    this.sites=new SitePhysics(this);
    this._fleet = starterFleet;
    this.ownedCab = this._makeCar('player-taxi','taxi',city.spawn,city.spawn.angle || 0);
    this.rideHoldCents = 0;
    this.reputation=new Reputation();
    this.heat = 0;
    this.health = 100;
    this.infiniteMoney = false;
    this.cash = 0;
    this.shopping=new Shopping(this);
    this.fitness=new Fitness(this);
    this.creator=new CreatorCareer();
    this.workout=new Workout(this);
    this.deliveries = 0;
    this.mission = emptyMission();
    this.notice = 'Welcome to SoHo. Open your phone to find work or request a ride.';
    this.noticeTime = 8;
    this.distanceTravelled = 0;
    this.elapsed = 0;
    this.roadWetness = 0;
    this._accumulator = 0;
    this._jumpMode=null;this._footJump=null;this._escapeJump=null;this.escapeGuide=null;
    this._impactCooldown = 0;
    this._timeSinceCrime = 100;
    this._lastTarget = null;
    this._lastBoundaryNotice = -Infinity;
    this.police = new Police(this);
    this._seedCars();
    const safeSpawn = this._findSafePoint(city.spawn.x, city.spawn.z, PLAYER_RADIUS);
    this.player.x = safeSpawn.x;
    this.player.z = safeSpawn.z;
    this.updateGrounding();
  }

  /** Replace loaded map data without resetting a trip, job, or saved progress. */
  setActiveCity(city = {}, { spawn, traffic } = {}) {
    if (city.bounds !== undefined && !validBounds(city.bounds)) throw new Error('Invalid city bounds.');
    if (city.loadedBounds != null && !validBounds(city.loadedBounds)) throw new Error('Invalid loaded city bounds.');
    if (spawn && (!Number.isFinite(spawn.x) || !Number.isFinite(spawn.z))) throw new Error('Travel requires finite map coordinates.');
    // Build replacements first. Traffic edges reference graph objects, so an
    // old graph must never survive through a car after its roads are unloaded.
    const graph = city.roads === undefined ? this._graph : buildRoadGraph(city.roads || []);
    const footprints = city.buildings === undefined ? this.footprints : indexFootprints(city.buildings || []);
    this.city = { ...this.city, ...city };
    this.bounds = this.city.bounds;
    this.loadedBounds = this.city.loadedBounds || null;
    this._isReadyAt = typeof this.city.isReadyAt === 'function' ? this.city.isReadyAt : null;
    this._sampleSurface = typeof this.city.sampleSurface === 'function' ? this.city.sampleSurface : null;
    this._landscapeContact = typeof this.city.landscapeContact === 'function' ? this.city.landscapeContact : null;
    this.footprints = footprints;
    const roadsChanged = graph !== this._graph;
    this._graph = graph;
    if(roadsChanged)this._responseRoutes=null;
    if (typeof this.city.signalHints === 'function') this._signalHints = this.city.signalHints;
    if (roadsChanged || city.signalHints !== undefined) this._planJunctions();
    if (spawn) {
      this.travelTo(spawn);
      if(traffic)this._arrivalTraffic(traffic);
    }
    else if (roadsChanged) this._rebindTraffic();
    this.updateGrounding();
    return { player: { x: this.player.x, z: this.player.z }, cars: this.cars.length, loadedBounds: this.loadedBounds };
  }

  /**
   * Decide how every junction of the loaded streets is controlled. A plan
   * depends only on where the junction is and what meets there, so a signal
   * keeps its place in its cycle when streets are streamed out and in again.
   */
  _planJunctions() {
    const touching = new Map();
    for (const edge of this._graph.edges) for (const node of [edge.from, edge.to]) {
      let list = touching.get(node);
      if (!list) touching.set(node, list = []);
      list.push(edge);
    }
    this.junctions = [];
    this._junctionGrid = new Map();
    const meeting = new Map(), nearby = new Map();
    for (const [node, edges] of touching) {
      node.plan = null;
      const arms = junctionArms(node, edges);
      if (arms.length < 3) continue;
      meeting.set(node, arms);
      const key = `${Math.floor(node.x / 64)},${Math.floor(node.z / 64)}`;
      if (!nearby.has(key)) nearby.set(key, []);
      nearby.get(key).push(node);
    }
    // A boulevard's carriageways cross a street at points a few metres apart.
    // Find, for each such point, the street that has others running beside it.
    const boulevardAt = (node, arms) => {
      let found = null;
      for (const arm of arms) {
        if (!arm.name) continue;
        const sin = Math.sin(arm.angle), cos = Math.cos(arm.angle);
        let beside = 0;
        for (let gx = Math.floor((node.x - 50) / 64); gx <= Math.floor((node.x + 50) / 64); gx++) for (let gz = Math.floor((node.z - 50) / 64); gz <= Math.floor((node.z + 50) / 64); gz++) {
          for (const other of nearby.get(`${gx},${gz}`) || []) {
            if (other === node) continue;
            const dx = other.x - node.x, dz = other.z - node.z, along = Math.abs(dx * sin + dz * cos), across = Math.abs(dx * cos - dz * sin);
            if (across < 6 || across > 50 || along > 12) continue;
            if (meeting.get(other).some(twin => twin.name === arm.name && Math.abs(Math.sin(twin.angle - arm.angle)) < .35)) beside++;
          }
        }
        if (beside && (!found || beside > found.beside)) found = { beside, angle: arm.angle, breadth: arm.width * (1 + Math.min(beside, 3)) };
      }
      return found;
    };
    for (const [node, arms] of meeting) {
      // What the city's lists say about this corner, where the game was given them.
      const listed = this._signalHints ? this._signalHints(node.x, node.z) : null;
      const plan = planJunction({ x: node.x, z: node.z, arms, hints: listed || {}, core: Boolean(listed?.core), boulevard: boulevardAt(node, arms) });
      if (!plan) continue;
      node.plan = plan; node.arms = arms;
      const id = `${Math.round(node.x)},${Math.round(node.z)}`;
      let hash = 0;
      for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
      const junction = { id, x: node.x, z: node.z, plan, arms, radius: Math.max(plan.widths[0], plan.widths[1]) / 2 + 1, camera: plan.control === 'signal' && hash % CAMERA_SHARE === 0 };
      this.junctions.push(junction);
      const key = `${Math.floor(node.x / 64)},${Math.floor(node.z / 64)}`;
      if (!this._junctionGrid.has(key)) this._junctionGrid.set(key, []);
      this._junctionGrid.get(key).push(junction);
    }
    // Which of a junction's two streets each edge arrives by.
    for (const edge of this._graph.edges) {
      edge.arrives = -1;
      const plan = edge.to.plan;
      if (!plan) continue;
      const back = edge.angle + Math.PI;
      const index = edge.to.arms.findIndex(arm => Math.abs(turnDelta(arm.angle, back)) < .4);
      edge.arrivalArm = index;
      if (index >= 0) edge.arrives = plan.groups[index];
    }
    linkApproaches(this._graph.edges);
    this._insideJunction = null;
  }

  // GTFS routes can sit several metres away from the road centreline.
  // Find nearby arms in the same grid as the car junction checks.
  *junctionsNear(x,z,radius){
    for(let i=Math.floor((x-radius)/64);i<=Math.floor((x+radius)/64);i++){
      for(let k=Math.floor((z-radius)/64);k<=Math.floor((z+radius)/64);k++){
        const cell=this._junctionGrid.get(`${i},${k}`);
        if(cell)yield* cell;
      }
    }
  }

  /** The signalled junction a point lies inside, if any. */
  _junctionAt(x, z) {
    for(const junction of this.junctionsNear(x,z,20)){
      if(Math.hypot(junction.x-x,junction.z-z)<junction.radius)return junction;
    }
    return null;
  }

  /**
   * A driver who enters a junction against a red light is seen by any patrol
   * with a view of it, and photographed where there is a camera. Yellow is
   * legal; so, here, is rolling a stop sign.
   */
  _watchSignals(car) {
    const junction = this._junctionAt(car.x, car.z), entered = junction && this._insideJunction !== junction.id;
    this._insideJunction = junction ? junction.id : null;
    if (!entered || junction.plan.control !== 'signal' || vehicleTravelSpeed(car) < 2.5) return;
    // The arm the car came in by is the one it is still standing on.
    const from = Math.atan2(car.x - junction.x, car.z - junction.z);
    let index = -1, best = .9;
    junction.arms.forEach((arm, i) => { const d = Math.abs(turnDelta(arm.angle, from)); if (d < best) { best = d; index = i; } });
    if (index < 0 || vehicleAspect(junction.plan, junction.plan.groups[index], this.onlineClock ?? this.elapsed).aspect !== 'red') return;
    this.redLights = (this.redLights || 0) + 1;
    if (this.police.watching(car)) {
      this.offence('redLight', { seen: true, message: 'A patrol saw you run that red light.' });
    } else if (junction.camera) {
      const fine = this.infiniteMoney ? 0 : Math.min(availableCents(this,'cash')/100, CAMERA_FINE);
      this.cash -= fine;
      this.cameraFlash = { x: junction.x, z: junction.z, at: this.elapsed };
      this._say(fine ? `Red-light camera. Fine: $${fine}.` : 'Red-light camera.');
    }
  }

  /** People in the roadway, as { x, z }. Traffic slows and stops for them. */
  setWalkers(walkers = [], people = walkers) {
    this._crossers = this._walkers = walkers;
    this._people = people;
  }

  setRoadBuses(buses) { this._roadBuses = buses; }

  /**
   * How much traffic there is and what it is made of. `level` runs from
   * about .15 in the small hours to 1 in the rush; `taxis` is the share of
   * cars that are cabs; `green` says the cabs here are the green ones.
   * Until this is called the simulation keeps the traffic it was seeded with.
   */
  setTraffic({ level = 1, taxis = .25, green = false } = {}) {
    this._trafficMix = { taxis: clamp(finite(taxis), 0, 1), green: Boolean(green) };
    this._trafficTarget = Math.round(10 + 52 * clamp(finite(level), 0, 1.2));
  }

  // Fill part of the hourly traffic target while the destination is still
  // off screen. Later arrivals always use _joinTraffic's sight distances.
  _arrivalTraffic(mix){
    if(this.onlineReplica)return;
    this.setTraffic(mix);
    const existing=this.cars.filter(c=>c._edge && c.type!=='police').length;
    let remaining=Math.min(this._trafficTarget-existing,Math.round(this._trafficTarget*.38));
    if(remaining<=0)return;
    const places=[],focus=this.player;
    for(const edge of this._graph.edges){
      if(edge.length<30)continue;
      const near=closestOnSegment(focus.x,focus.z,edge.from.x,edge.from.z,edge.to.x,edge.to.z);
      if(distance(near,focus)>220)continue;
      const lateral=Math.abs((focus.x-near.x)*Math.cos(edge.angle)-(focus.z-near.z)*Math.sin(edge.angle));
      // Keep crosswalks clear and spread the first few cars down the block.
      const start=Math.max(14,near.t*edge.length-210),end=Math.min(edge.length-14,near.t*edge.length+210);
      for(let lane=0;lane<edge.lanes;lane++){
        const slots=Math.max(1,Math.ceil((end-start)/34));
        for(let n=0;n<slots;n++){
          const at=start+(n+.21+.58*this._random())*(end-start)/slots;
          const point=this._lanePoint(edge,at/edge.length,lane),d=distance(point,focus);
          if(d<27 || d>220)continue;
          // The player may have arrived on the carriageway. Leave their
          // approaching lane clear while they take control and step away.
          if(d<125){
            const dx=focus.x-point.x,dz=focus.z-point.z,sin=Math.sin(edge.angle),cos=Math.cos(edge.angle);
            if(dx*sin+dz*cos>0 && Math.abs(dx*cos-dz*sin)<3.25)continue;
          }
          // Weight the streets that pass the arrival point, leaving a
          // smaller share for traffic emerging from adjoining blocks.
          const weight=(lateral<28?4:1)/(1+(d/81)**2);
          places.push({edge,lane,point,rank:-Math.log(1-this._random())/weight});
        }
      }
    }
    places.sort((a,b)=>a.rank-b.rank);
    for(const {edge,lane,point} of places){
      const {x,z}=point;
      if(busOccupies(this._roadBuses,x,z,edge.angle) || this._nearCar(x,z,6) || this._carContact(x,z,edge.angle))continue;
      const car=this._makeCar('traffic-new','sedan',point,edge.angle,edge);
      this._styleTraffic(car);
      car._lane=lane;
      resetVehicleDynamics(car,car._cruise*.48);
      this.cars.push(car);
      if(--remaining===0)break;
    }
  }

  _styleTraffic(car) {
    // A new identity, so that whatever draws the car builds the right model.
    const taxi = this._random() < this._trafficMix.taxis;
    car.id = `traffic-${this._trafficSerial = (this._trafficSerial || 100) + 1}`;
    car._lookAgain=0; car._noticedCar=null; car.onPhone=false;
    car.rideDriver=null; car.driverAppearance=null; car.provokedAt=null; car.blockedForHorn=0; car.hornUntil=0; car.errand=null; car.finishedErrand=false;
    repairVehicle(car);
    if(car.unit){car.unit=undefined;car.driverAppearance=car.partner=null;}
    car.mods = car.handling = undefined; car.driverEjected = car._driven = car._jacked = car.resprays = false;
    car.slumped = car.driverWound = null; car.driverTrauma = car.driverWounds = 0; car.panicUntil = 0; car.threat = null; car.handsUp = 0; car.bumped = null;
    // Another car altogether: its own wheels again, and the next number.
    car.rims = undefined; car.plates = (car.plates || 0) + 1;
    car.type = taxi ? 'taxi' : 'sedan';
    // A cab is one of the city's cabs. Any other car is one of those registered round here, or a van or a pickup at work.
    if (taxi) {
      car.shape = undefined;
      car.color = this._trafficMix.green ? GREEN_CAB : YELLOW_CAB;
      this._serviceIdentity(car);
    } else {
      const mix = this._fleetAt(car), drawn = drawVehicle(mix, this._random(), true);
      car.shape = drawn.shape; car.identity = drawn.identity;
      car.color = drawPaint(mix, this._random(), drawn.working);
    }
  }

  /** Which model a cab or a patrol car is. Drawn from its name, so the same car is the same model whenever the fleet arrives. */
  _serviceIdentity(car) {
    if (car.type === 'police') {
      const role = car.unit === 'esu' ? 'emergencyService' : 'patrol';
      car.identity = this._fleet[role] || starterFleet[role];
      return;
    }
    const paintedCab = car.id === 'player-taxi' && car.resprays > 0;
    if (car.type !== 'taxi' && !paintedCab) return;
    let hash = 0;
    for (const character of String(car.id)) hash = (hash * 33 + character.charCodeAt(0)) >>> 0;
    car.identity = drawTaxi(this._fleetAt(car), (Math.imul(hash ^ hash >>> 16, 0x85ebca6b) >>> 0) / 4294967296, car.color === GREEN_CAB && !paintedCab).identity;
    if (paintedCab) { car.identity = car.identity.plain; car.shape = car.identity.shape; }
  }

  /**
   * Buy something over the counter of the room the player is in, or with
   * `street` at a stand on the sidewalk: `item` is a row of menuFor().
   * Returns whether it was bought.
   */
  buy(item, { street = false, place = this.room?.place, sale } = {}) {
    // Over a counter indoors, or at a stand on the sidewalk on foot.
    // Hotel nights reserve a specific floor through hotel-stay.js.
    if (!item || item.effect==='room' || !(this.room || (street && this.player.mode === 'walk'))) return false;
    if(item.effect==='dayPass'){
      if(street || this.room?.place!==place || !this.fitness.canIssue(place))return false;
      if(this.fitness.remaining(place)){this._say('Your day pass is still valid here.');return false;}
    }
    const tender=payFor(this,item.price,place?.name || item.name);
    if (!tender) { this._say(`${item.name} is $${item.price.toFixed(2)}. You have $${Math.floor(purchaseLimit(this))}.`); return false; }
    sale?.(place,item.price,tender);
    this.spent = (this.spent || 0) + item.price;
    if(item.effect==='dayPass'){
      this.fitness.issue(place);
      this._say('Day pass · $'+item.price.toFixed(2)+' · 24 hours at '+place.name+'.');
      return true;
    }
    if(street && !place)place=[{kind:'fruitstand'},{kind:'newsstand'}].find(stand=>menuFor(stand).some(row=>row.name===item.name));
    const id=place && foodId(place,item);
    if(id && pantryItem(id)){
      if(street && id.startsWith('meal-'))this.shopping.receiveTakeaway(pantryItem(id));
      else this.shopping.receive(id);
      this._say(`${item.name}. $${item.price.toFixed(2)}. Added to inventory.`);
    }else if (PEP[item.effect]) { this.pep = Math.max(this.pep || 0, PEP[item.effect]); this._say(`${item.name}. $${item.price.toFixed(2)}.`); }
    else if (item.effect === 'lottery') { const prize = scratch(this._random()); this.cash += prize; this._say(prize ? `Scratched it: $${prize}.` : 'Scratched it: nothing.'); }
    else if (item.effect === 'drink') { this.pep = 0; this._say(`${item.name}. $${item.price.toFixed(2)}. Take the subway home.`); }
    else this._say(`${item.name}. $${item.price.toFixed(2)}.`);
    return true;
  }

  /** Walk in through the door of a room laid out by planRoom(). On foot only. */
  enterRoom(room, at) {
    if (!room || this.player.mode !== 'walk' || this.room || (this.doorway?.closed && this.doorway.plan.place.id === room.place?.id)) return false;
    at ??= roomLocal(room, this.player.x, this.player.z);
    if (Math.abs(at.a) > DOOR / 2 || Math.abs(at.b) > .8) return false;
    // A room plan uses floor for its material color. The occupied room needs an elevation.
    const floor=this.doorway?.floor ?? (Number.isFinite(room.floor) ? room.floor : this.player.y ?? 0);
    this.room = { ...room, floor, a: at.a, b: at.b };
    this.police.roomEntered();
    if (room.finish?.guests) this._say(guestBill());
    return true;
  }

  enterPremises(view) {
    if (this.room || this.seat || this.ending || this.player.mode !== 'walk' || !view?.privateRoom) return false;
    this.doorway = view;
    if (!this.enterRoom(view.plan, {a:0,b:.5})) { this.doorway = null; return false; }
    const {a,b} = view.arrival ?? view.plan.entry, [x,z] = roomPoint(view.plan,a,b);
    Object.assign(this.room,{a,b});
    Object.assign(this.player,{x,z,y:view.floor,angle:view.arrival?.angle??Math.atan2(view.plan.nx,view.plan.nz),
      speed:0,velocityX:0,velocityZ:0,vy:0,grounded:true,water:null,standing:null,transportId:null});
    return true;
  }

  // Move between two interiors without crossing the street threshold.
  // A lift landing is expressed in the destination plan's own axes.
  changeFloor(view,at) {
    const p=this.player;
    if(!view?.plan || !this.room || this.seat || this.ending || p.mode!=='walk' ||
      p.reaction || p.move || !Number.isFinite(view.floor) || !Number.isFinite(at?.a) || !Number.isFinite(at?.b))return false;
    const {plan,floor}=view,{a,b}=at;
    if(!plan.place?.id || this.room.place?.id!==plan.place.id || Math.abs(a)>plan.width/2-PLAYER_RADIUS ||
      b<PLAYER_RADIUS || b>plan.depth-PLAYER_RADIUS)return false;
    const [x,z]=roomPoint(plan,a,b);
    this.shopping.leave(this.doorway);
    this.doorway=view;
    this.room={...plan,a,b,floor};
    Object.assign(p,{x,z,y:floor,angle:Math.atan2(plan.nx,plan.nz),
      speed:0,velocityX:0,velocityZ:0,vy:0,slide:0,grounded:true,water:null,standing:null,transportId:null});
    this.police.roomChanged();
    return true;
  }

  exitPremises() {
    const view = this.doorway;
    if (!this.room || !view?.privateRoom || this.seat || !view.streetExit) return false;
    this.room = this.doorway = null;
    const {x,z,angle} = view.streetExit;
    Object.assign(this.player,{x,z,angle,y:this.groundHeight(x,z),velocityX:0,velocityZ:0,vy:0,speed:0,grounded:true,standing:null});
    this.police.roomChanged();
    return true;
  }

  leaveRoom() {
    if (!this.room || this.room.b > 0 || Math.abs(this.room.a) > DOOR / 2) return false;
    this.shopping.leave(this.doorway);
    if(this.doorway?.stationShop)this.subway?.returnToHall?.(this.room.a);
    this.room = null;
    this.police.roomChanged();
    return true;
  }

  sit(seat) {
    const p = this.player;
    if (!seat || this.seat || p.reaction || this.ending || p.mode !== 'walk' || p.move || p.swing > .08 || p.grounded === false) return false;
    if(seat.propId && (seat.moving || seat.tipped))return false;
    const distance = Math.hypot(seat.x - p.x, seat.z - p.z), y = seat.y ?? p.y;
    if (!(distance <= 1.45 && Math.abs(y - p.y) <= 1.2 && Number.isFinite(seat.heading))) return false;
    const path=seat.path??seatApproach(p,seat);
    if (!path) return false;
    this.seat = { ...seat, y, path, clip: seatClip(seat), fromX: p.x, fromY: p.y, fromZ: p.z, fromAngle: p.angle,
      turn: turnDelta(p.angle, seat.heading), duration: .8 + path.length * .42, progress: 0, weight: 0, leaving: false };
    Object.assign(p, { velocityX: 0, velocityZ: 0, vy: 0, speed: 0, slide: 0, guard: 0, standing: null });
    return true;
  }
  stand() {
    if (!this.seat || this.seat.leaving) return false;
    this.seat.leaving = true;
    return true;
  }

  /** The car the player is driving, if any. */
  get vehicle() { return this.player.mode === 'drive' ? this.cars.find(car => car.id === this.player.vehicleId) || null : null; }

  /**
   * Have a garage of `kind` (places.js) do `job` to the car being driven:
   * 'repair', 'respray' (with `choice` a colour it keeps) or a part to fit.
   * Returns whether it was done; says why not.
   */
  garage(kind, job, choice = null) {
    const car = this.vehicle, offers = offersAt(kind);
    if(car?.flood){this._say('Recover the car on dry land first.');return false;}
    if (!car || !offers) { this._say('Drive a car into an auto shop first.'); return false; }
    if (vehicleTravelSpeed(car) > 1) { this._say('Stop the car first.'); return false; }
    const pay = (price, done) => { if (!payFor(this,price,'Auto shop · '+job)) { this._say(`That is $${price}. You have $${Math.floor(purchaseLimit(this))}.`); return false; } this._say(done); return true; };
    if (job === 'repair' && offers.repair) {
      const price = repairCost(carCondition(car));
      if (!price) { this._say('Nothing needs mending.'); return false; }
      if (!pay(price, `Mended. $${price}.`)) return false;
      repairVehicle(car); return true;
    }
    if (job === 'respray' && offers.respray && RESPRAYS.some(([, colour]) => colour === choice)) {
      if (car.color === choice) { this._say('It is that colour already.'); return false; }
      if (!pay(RESPRAY_PRICE, `Resprayed. $${RESPRAY_PRICE}.`)) return false;
      // A cab out of its livery is a car like any other: the same model without the roof light.
      car.color = choice;
      if (car.type === 'taxi') { car.type = 'sedan'; car.identity = car.identity.plain; car.shape = car.identity.shape; }
      car.resprays = (car.resprays || 0) + 1; return true;
    }
    if (job === 'plates' && offers.respray) {
      if (!paymentMethod(this,PLATES_PRICE)) return pay(PLATES_PRICE, '');
      // The next set issued to this car: a new number on whichever plate a car of its kind is given.
      car.plates = (car.plates || 0) + 1;
      return pay(PLATES_PRICE, 'New plates: ' + plateFor(car).text + '. $' + PLATES_PRICE + '.');
    }
    if (job === 'wheels' && offers.respray && WHEELS.some(([, pattern]) => pattern === choice)) {
      if (car.rims === choice) { this._say('It is on those already.'); return false; }
      if (!pay(WHEELS_PRICE, `Wheels fitted. $${WHEELS_PRICE}.`)) return false;
      car.rims = choice; return true;
    }
    if (PARTS[job] && offers.parts) {
      const stage = car.mods?.[job] || 0, price = PARTS[job].prices[stage];
      if (price === undefined) { this._say('Nothing better to fit.'); return false; }
      if (!pay(price, `${PARTS[job].label[0]}${PARTS[job].label.slice(1).toLowerCase()} stage ${stage + 1} fitted. $${price}.`)) return false;
      car.mods = { ...car.mods, [job]: stage + 1 };
      car.handling = vehicleHandling(car); return true;
    }
    this._say('They do not do that here.'); return false;
  }

  mechanicQuote() {
    const cab = this.cars.find(item => item.id === 'player-taxi');
    const car = this.vehicle || (cab?.destroyed && distance(cab,this.player) < 30 ? cab : null);
    if (!car) return null;
    const condition = carCondition(car);
    return {car, condition, price:repairCost(condition) + CALL_OUT};
  }

  /** Call the mechanic out to the car being driven: it is mended where it stands, for the call-out on top. */
  callMechanic() {
    const quote = this.mechanicQuote();
    if (!quote) { this._say('The mechanic needs a car to come out to. Get in one first.'); return false; }
    const {car, condition, price} = quote;
    if(car.flood){this._say('Roadside service can’t reach a submerged car.');return false;}
    if (condition >= 100) { this._say('Nothing needs mending.'); return false; }
    if (!payFor(this,price,'Roadside assistance')) { this._say(`The call-out and the repair come to $${price}. You have $${Math.floor(purchaseLimit(this))}.`); return false; }
    repairVehicle(car); this._say(`The mechanic came out and mended it. $${price}.`, 6); return true;
  }

  /** Have the player's own cab brought to the nearest street. */
  summonCab() {
    const cab=this.ownedCab;
    if(cab.controlled){this._say('You are sitting in it.');return false;}
    if(!cab.flood && this.cars.includes(cab) && distance(cab,this.player)<30){this._say('Your cab is right here.');return false;}
    if(!paymentMethod(this,DELIVERY)){this._say(`Bringing it round is $${DELIVERY}.`);return false;}
    const stop=this._pinTaxiPlacement(this.player);
    if(!stop){this._say('No free curb near you. Try the next block.');return false;}
    if(!payFor(this,DELIVERY,'Cab delivery'))return false;
    if(cab.flood)repairVehicle(cab);
    Object.assign(cab,stop.point,{y:undefined,transportId:null,angle:stop.angle,parked:true,_edge:null,_loose:0});
    if(!this.cars.includes(cab))this.cars.push(cab);
    resetVehicleDynamics(cab);this.updateGrounding();
    this._say(`Your cab is waiting on ${stop.edge.road.name || 'the street'}. $${DELIVERY}.`,6);
    return true;
  }

  /**
   * Look up registrations at each car's location. An already selected
   * mix is also accepted for callers modelling a single neighbourhood.
   */
  setFleet(source = null) {
    if (this._fleet === source) return;
    const lookup = typeof source?.at === 'function' && !Array.isArray(source);
    this._fleet = lookup || Array.isArray(source?.bodies) ? source : starterFleet;
    if (!this.cars.includes(this.ownedCab)) this._serviceIdentity(this.ownedCab);
    // Counts may arrive after the initial cars. Use the same stable draw as
    // a fresh spawn, including for kerb spaces already occupied at load time.
    if (lookup) for (const car of this.cars) {
      if (car.type === 'sedan' && !car._response && !car.controlled && !car._driven && !car.resprays && (car._kerb || car._edge)) this._registeredAppearance(car, !car._kerb);
      else this._serviceIdentity(car);
      if (car.controlled) car.handling = vehicleHandling(car);
    }
  }

  _fleetAt(point) { return this._fleet?.at ? this._fleet.at(point.x, point.z) : this._fleet; }

  _registeredAppearance(car, moving = false) {
    let hash = 0;
    for (const character of String(car.id)) hash = (hash * 33 + character.charCodeAt(0)) >>> 0;
    const mix = this._fleetAt(car);
    // Mix adjacent space IDs before sampling a catalog with thousands of rows.
    const shuffled = Math.imul(hash ^ hash >>> 16, 0x85ebca6b) >>> 0;
    const drawn = drawVehicle(mix, shuffled / 4294967296, moving);
    car.shape = drawn.shape; car.identity = drawn.identity;
    car.color = drawPaint(mix, (Math.imul(hash, 2654435761) >>> 0) / 4294967296, drawn.working);
  }

  /**
   * Which way the player is looking, as [x, z] on the ground. Traffic joins
   * nearer by where they are not looking. Until this is given, they are
   * taken to be looking everywhere.
   */
  setLookout(x, z) {
    const length = Math.hypot(x, z);
    this._lookout = length > 1e-6 && Number.isFinite(length) ? [x / length, z / length] : null;
  }

  /** Where the player will be in a few seconds; traffic is gathered about this point. */
  _trafficFocus() {
    const player = this.player, vx = finite(player.velocityX), vz = finite(player.velocityZ), speed = Math.hypot(vx, vz);
    // At expressway speeds the old 110 m cap left just two seconds
    // of traffic in front. Move the centre of the spawning area farther
    // down the road while preserving the unseen join and retire distances.
    const lead = speed > 1 ? Math.min(TRAFFIC_LEAD, 212 / speed) : 0;
    // Leave one long render frame for the player and traffic to close
    // on one another between the fixed step and the first visible frame.
    return {x:player.x+vx*lead,z:player.z+vz*lead,buffer:(speed+11)*.1};
  }

  /** How near the player a car may appear at this point without being seen to. */
  _joinDistance(point) {
    const look = this._lookout;
    if (!look) return TRAFFIC_JOIN.ahead;
    const dx = point.x - this.player.x, dz = point.z - this.player.z;
    return dx * look[0] + dz * look[1] > LOOKOUT * Math.hypot(dx, dz) ? TRAFFIC_JOIN.ahead : TRAFFIC_JOIN.aside;
  }

  /**
   * Put a car on a street a few blocks from the player, heading in toward
   * them, where its arrival will not be seen. False if no such place is clear.
   */
  _joinTraffic(car,minDistance=0,site=null) {
    const focus = this._trafficFocus(), found = [];
    const routes=site && this._patrolRoutes(site);
    const price=routes && dispatchCost(this,car);
    let total = 0;
    for (const edge of this._graph.edges) {
      if (edge.length < 16 || this.elapsed - edge._blockedAt < BLOCK_MEMORY) continue;
      const point = this._lanePoint(edge, clamp(9 / edge.length, 0.15, 0.75)), reach = distance(point, focus);
      if (reach > TRAFFIC_REACH || distance(point, this.player) < Math.max(minDistance,this._joinDistance(point))+focus.buffer) continue;
      // Inbound: the street leads toward the player, not away.
      const dx = focus.x - point.x, dz = focus.z - point.z, sin = Math.sin(edge.angle), cos = Math.cos(edge.angle);
      if (dx * sin + dz * cos <= .35 * reach) continue;
      if(routes){
        // Bring a response vehicle into the simulation upstream of a call.
        // A nearby expressway or a one-way street heading into a dead end
        // can look like an ideal approach until we check the connections.
        // Try the gaps further along a long, parked-up block too. Keep
        // every candidate outside the player's sight radius.
        for(let i=0;i<3;i++){
          const t=clamp(9/edge.length,.15,.75)+i*.245;
          if(i && (t>.8 || edge.length<48))break;
          const slot=i?this._lanePoint(edge,t):point;
          if(i && distance(slot,this.player)<Math.max(minDistance,this._joinDistance(slot))+focus.buffer)continue;
          const plan=routes.plan({_edge:edge,...slot},720);
          if(plan)found.push({edge,slot,cost:price(edge,plan)+this._random()*16});
        }
        continue;
      }
      // An avenue carries several times what a side street does. And traffic is
      // wanted most on the streets the player can see down: those that, followed
      // straight, pass within TRAFFIC_PASS of them.
      total += clamp(finite(edge.road.width, 10), 6, 30) ** 2 * (Math.abs(dx * cos - dz * sin) < TRAFFIC_PASS ? 8 : 1);
      found.push(edge, total);
    }
    if(routes)found.sort((a,b)=>a.cost-b.cost);
    for (let i = 0; i < (routes?32:12) && found.length; i++) {
      let edge;
      if(routes){
        edge=found[i]?.edge;
        if(!edge)break;
      }else{
        const pick=this._random()*total;
        let k=0;
        while (k + 2 < found.length && found[k + 1] < pick) k += 2;
        edge=found[k];
      }
      const lane = car.type === 'police' || routes ? 0 : Math.floor(this._random() * edge.lanes);
      const point=routes?found[i].slot:this._lanePoint(edge,clamp(9/edge.length,.15,.75),lane);
      if (busOccupies(this._roadBuses,point.x,point.z,edge.angle) ||
          this._carContact(point.x, point.z, edge.angle) ||
          (routes?!dispatchSpace(this,car,point,edge.angle):this._nearCar(point.x, point.z, 6, car.id)))continue;
      Object.assign(car, { x: point.x, z: point.z, y: undefined, transportId: null, angle: edge.angle, speed: car._cruise * 0.6, _edge: edge, _lane: lane, _route: [], _stuckTime: 0, _bypass:null, _jam:0, _contactUntil:0, _retryPass:0, _steering: 0, _shiftHold: 0, _yellowEdge: null, _merge: null, _turn: null, _nextTurn: null, _finishingTurn: null, _tree: null, _treeScan: 0, indicator: 0, _launchDelay: 0, _halted: null, _held: 0 });
      resetVehicleDynamics(car, car.speed);
      // What comes round the corner next need not be what left.
      if (car.type !== 'police' && !routes) this._styleTraffic(car);
      return true;
    }
    return false;
  }

  /**
   * Keep the traffic the hour calls for around the player: bring in cars that
   * have strayed out of reach, add one, or retire one, where it will not be
   * seen to happen.
   */
  _balanceTraffic() {
    if (!this._trafficMix || !this._graph.edges.length) return;
    const focus = this._trafficFocus(), strays = [];
    let moving = 0, farthest = null, unseen = 0;
    for (const car of this.cars) {
      if (!car._edge || car._response || car.hired || car.errand || car._kerb || car.controlled || car.onlineDriver || car.siren) continue;
      // A car may go from wherever one may appear.
      const seen = distance(car, this.player), hidden = seen >= this._joinDistance(car)+focus.buffer;
      if (car.type !== 'police') { moving++; if (hidden && seen > unseen) { farthest = car; unseen = seen; } }
      if (hidden && distance(car, focus) > TRAFFIC_STRAY) strays.push(car);
    }
    this._trafficSurplus = moving - this._trafficTarget;
    if (this._trafficSurplus > 0) { if (farthest) this.cars.splice(this.cars.indexOf(farthest), 1); return; }
    // A few at a time, farthest first: enough to keep up with a car at speed.
    strays.sort((a, b) => distance(b, focus) - distance(a, focus));
    for (const car of strays.slice(0, 3)) this._joinTraffic(car);
    if (moving < this._trafficTarget) {
      const car = this._makeCar('traffic-new', 'sedan', { x: this.player.x + 1e6, z: this.player.z }, 0, this._graph.edges[0]);
      if (this._joinTraffic(car)) this.cars.push(car);
    }
  }

  _rebindTraffic() {
    for (const car of this.cars) {
      if (car.hired) continue; // Keep its short, already booked approach while adjacent streets stream.
      const wasTraffic = !car.parked || car._streamParked || car.errand;
      car._route = [];
      car._edge = null;
      if (car.controlled || !wasTraffic) continue;
      let nearest = null;
      for (const edge of this._graph.edges) {
        // Opposite directions can share their centerline. Match heading as
        // well as distance so streaming never reverses a legal one-way route.
        const angle = Math.abs(turnDelta(car.angle, edge.angle));
        if (angle > Math.PI * 0.6) continue;
        const point = closestOnSegment(car.x, car.z, edge.from.x, edge.from.z, edge.to.x, edge.to.z);
        const gap = Math.hypot(car.x - point.x, car.z - point.z);
        const score = gap + angle * 3;
        if (gap < Math.max(12, finite(edge.road.width, 10)) && (!nearest || score < nearest.score)) nearest = { edge, score };
      }
      car._edge = nearest?.edge || null;
      if (!car._edge && !car.errand && this._recycleTraffic(car)) car._streamParked = false;
      else car._streamParked = !car._edge;
      car.parked = car._streamParked || Boolean(car.errand && car.errand.phase!=='approach');
      if (car.parked) resetVehicleDynamics(car);
    }
    for (const car of this.cars) if (car.type === 'police') car._routeAt = 0;
  }

  _travelSpawn(spawn) {
    if (!Number.isFinite(spawn?.x) || !Number.isFinite(spawn?.z)) throw new Error('Travel requires finite map coordinates.');
    if(!spawn.exact && spawn.arrival){
      const near=addressArrival(this,spawn.arrival.pin,spawn.arrival);
      if(near)return {x:near.x,z:near.z,angle:near.angle,name:spawn.name,exact:true,nearby:true};
    }
    if (spawn.exact) {
      const onPier=this._sampleSurface?.(spawn.x,spawn.z)?.kind==='pier';
      if (!onPier && !this._mappedLand(spawn.x, spawn.z, PLAYER_RADIUS)) throw new Error('Choose dry land inside New York City. This pin is outside the mapped shoreline.');
      // Pin travel starts on the ground, without a selected deck elevation.
      // A road corridor crossing water therefore cannot make the water a safe
      // spawn, even though that corridor remains traversable during driving.
      if (!onPier && (this.city.waterColumn?.(spawn.x,spawn.z) || this._landscapeContact?.(spawn.x, spawn.z, PLAYER_RADIUS)?.kind === 'water')) throw new Error('This pin is in water. Choose clear, dry ground.');
      const blocked=this.isBlocked(spawn.x,spawn.z,PLAYER_RADIUS,{ignoreWater:onPier});
      if(!onPier && spawn.arrival && (blocked || spawn.arrival.door || spawn.arrival.search && spawn.arrival.streets?.surfaceAt(spawn.x,spawn.z)==='road')){
        const near=addressArrival(this,spawn,spawn.arrival);
        if(near)return {x:near.x,z:near.z,angle:near.angle,name:spawn.name,exact:true,nearby:true};
      }
      if (blocked) throw new Error('This pin is blocked or has not finished loading. Choose clear ground or try again when the city is ready.');
      return { x: spawn.x, z: spawn.z, angle: finite(spawn.angle), name: spawn.name, exact: true };
    }
    for(const {x,z,angle} of spawn.sidewalks||[]){
      if(!Number.isFinite(x+z+angle) || Math.hypot(x-spawn.x,z-spawn.z)>26)continue;
      if(this.isBlocked(x,z,.55) || this.city.waterColumn?.(x,z) || !this._mappedLand(x,z,PLAYER_RADIUS))continue;
      if([-4.4,-2,2].some(step=>this.isBlocked(x+Math.sin(angle)*step,z+Math.cos(angle)*step,.32)))continue;
      return {x,z,angle,name:spawn.name};
    }
    const candidates = [];
    for (const edge of this._graph.edges) {
      const point = closestOnSegment(spawn.x, spawn.z, edge.from.x, edge.from.z, edge.to.x, edge.to.z);
      if (distance(point, spawn) > 250) continue;
      for (const offset of [0, 8, -8, 20, -20, 36, -36]) {
        const lane = this._lanePoint(edge, clamp(point.t + offset / edge.length, 0.08, 0.92));
        candidates.push({ ...lane, angle: edge.angle, gap: distance(lane, spawn) });
      }
    }
    candidates.sort((a, b) => a.gap - b.gap);
    // With no road extract (older callers/tests), retain a clear requested
    // position. Citywide callers preload roads and surveyed collision first.
    if (!this._graph.edges.length) candidates.push({ x: spawn.x, z: spawn.z, angle: finite(spawn.angle), gap: 0 });
    for (const candidate of candidates) {
      if (this.isBlocked(candidate.x, candidate.z, PLAYER_RADIUS)) continue;
      for (const offset of [3.8, -3.8]) {
        const taxi = { x: candidate.x + Math.sin(candidate.angle) * offset, z: candidate.z + Math.cos(candidate.angle) * offset };
        if (!this._carContact(taxi.x, taxi.z, candidate.angle)) return { x: candidate.x, z: candidate.z, angle: candidate.angle, name: spawn.name };
      }
    }
    throw new Error('This destination has no loaded, clear street. Choose a nearby street or wait for the city to load.');
  }

  /** Call after destination collision/roads are loaded; active jobs survive. */
  travelTo(spawn) {
    const target = this._travelSpawn(spawn);
    this.skateMarker=this.looseBoard=null;
    this.transport?.abandon();
    this.ferry?.release();
    this.fishing?.pack();
    this.workout.release(false);
    this.bike = null;
    this.shopping.interrupt();
    this.room = null; this.seat = null; this.doorway = null;
    this.ownedCab.controlled=false;
    this.ownedCab.parked=true;
    this.city = { ...this.city, spawn: target };
    this.cars = [];
    this.police.clear();
    Object.assign(this.player, { water:null, x: target.x, z: target.z, y: undefined, transportId: null, angle: target.angle, speed: 0, mode: 'walk', board: null, vehicleId: null, velocityX: 0, velocityZ: 0, vy: 0, grounded: true, slide: 0, swing: 0, reaction:null, standing:null, move:null, airCarry:null });
    this._seedCars();
    const safe = target.exact ? target : this._findSafePoint(target.x, target.z, PLAYER_RADIUS);
    Object.assign(this.player, { x: safe.x, z: safe.z });
    this.updateGrounding();
    this._accumulator = 0;
    this._jumpMode=null;this._footJump=null;this._escapeJump=null;this.escapeGuide=null;this.player.touchdown=null;
    this._say(target.nearby?`Arrived near ${target.name||'your pin'} on clear ground.`:`Arrived${target.name ? ` at ${target.name}` : ''}.`);
    return { x: this.player.x, z: this.player.z, angle: this.player.angle };
  }

  _random() {
    this._rngState = (Math.imul(this._rngState, 1664525) + 1013904223) >>> 0;
    return this._rngState / 4294967296;
  }

  _contact(x, z, radius, ignoreWater = false, baseHeight, actor, height = 1.6, apertureBuildings, probe = null) {
    let contact = null;
    const keep = hit => { if (hit && (!contact || hit.depth > contact.depth)) contact = hit; };
    const bounds = this.bounds;
    if (x - radius < bounds.minX) keep({ nx: 1, nz: 0, depth: bounds.minX - x + radius, kind: 'boundary' });
    if (x + radius > bounds.maxX) keep({ nx: -1, nz: 0, depth: x + radius - bounds.maxX, kind: 'boundary' });
    if (z - radius < bounds.minZ) keep({ nx: 0, nz: 1, depth: bounds.minZ - z + radius, kind: 'boundary' });
    if (z + radius > bounds.maxZ) keep({ nx: 0, nz: -1, depth: z + radius - bounds.maxZ, kind: 'boundary' });
    const loaded = this.loadedBounds;
    if (loaded) {
      if (x - radius < loaded.minX) keep({ nx: 1, nz: 0, depth: loaded.minX - x + radius, kind: 'loading' });
      if (x + radius > loaded.maxX) keep({ nx: -1, nz: 0, depth: x + radius - loaded.maxX, kind: 'loading' });
      if (z - radius < loaded.minZ) keep({ nx: 0, nz: 1, depth: loaded.minZ - z + radius, kind: 'loading' });
      if (z + radius > loaded.maxZ) keep({ nx: 0, nz: -1, depth: z + radius - loaded.maxZ, kind: 'loading' });
    }
    if (this._isReadyAt && !this._isReadyAt(x, z, radius, baseHeight)) keep({ nx: 0, nz: 0, depth: radius, kind: 'loading' });
    const landscape = this._landscapeContact?.(x, z, radius);
    if (landscape && !((ignoreWater || actor===this.player && actor.mode==='walk' && this.city.waterColumn) && landscape.kind === 'water')) {
      // The measured road network can cross a mapped water polygon on a
      // bridge. Preserve that existing route until a surveyed deck is loaded;
      // water remains impassable away from a mapped road corridor.
      const road = landscape.kind === 'water' ? this._nearestEdge(x, z) : null;
      if (!road || road.distance > Math.max(1, finite(road.edge.road.width, 8) / 2 - radius)) keep(landscape);
    }
    if (this.streetObjects.grid.size) keep(this.streetObjects.contact(x,z,radius,baseHeight,actor,this.elapsed,height,probe?.stepFrom,probe?.carCamera));
    if (actor===this.player && (actor.mode==='walk' || actor.mode==='skate')) {
      const checkBike=bike=>{
        if(Math.abs(x-bike.x)>1.6 || Math.abs(z-bike.z)>1.6 || baseHeight>bike.y+1.15 || baseHeight+1.6<bike.y)return;
        const tx=Math.sin(bike.angle),tz=Math.cos(bike.angle);
        const along=clamp((x-bike.x)*tx+(z-bike.z)*tz,-.68,.68);
        const dx=x-bike.x-tx*along,dz=z-bike.z-tz*along,gap=Math.hypot(dx,dz);
        const depth=radius+.19-gap;
        if(depth>0)keep({kind:'bicycle',depth,nx:gap?dx/gap:tz,nz:gap?dz/gap:-tx});
      };
      if(this.bike)checkBike(this.bike);
      for(const bike of this.dockedBikes || [])if(bike.id!==this.bike?.id)checkBike(bike);
      for(const bike of this.bikeTraffic?.bicycles || [])checkBike(bike);
    }
    if(probe && contact)return true;
    const x0=Math.floor((x-radius)/GRID_SIZE), x1=Math.floor((x+radius)/GRID_SIZE);
    const z0=Math.floor((z-radius)/GRID_SIZE), z1=Math.floor((z+radius)/GRID_SIZE);
    const overlap=x0!==x1 || z0!==z1;
    let checked;
    let ground;
    for (let gx=x0; gx<=x1; gx++) {
      for (let gz=z0; gz<=z1; gz++) {
        const entries=this.footprints.cell(gx,gz);
        if(!entries)continue;
        for (const entry of entries) {
          if(x+radius<entry.minX || x-radius>entry.maxX || z+radius<entry.minZ || z-radius>entry.maxZ)continue;
          const building=entry.building;
          if (checked?.has(building) || apertureBuildings?.includes(building)) continue;
          if(overlap)(checked??=new Set()).add(building);
          let wall=probe?discMeetsBuilding(x,z,radius,building.polygon,building.holes)
            :circlePolygonContact(x,z,radius,building.polygon,building.holes);
          if(!wall)continue;
          if(this.sites.active.size){
            wall=this.sites.contact(building,wall,x,z,radius,baseHeight,height,actor);
            if(!wall)continue;
          }
          if(Number.isFinite(baseHeight) && (probe?.onRoof || actor===this.player && actor.mode==='walk')){
            wall=roofContact(building,x,z,radius,baseHeight,wall,actor);
            if(!wall)continue;
          }
          if (Number.isFinite(baseHeight) && Number.isFinite(building.height)
              && baseHeight > (ground ??= this.groundHeight(x,z)) + building.height + (height === 0 ? 0 : .6)) continue;
          if(probe)return true;
          keep({...wall,kind:'building'});
        }
      }
    }
    return contact;
  }

  /** Test a sound path against loaded building footprints at its elevation. */
  soundInsideBuilding(x, y, z) {
    const entries = this.footprints.cell(Math.floor(x/GRID_SIZE),Math.floor(z/GRID_SIZE));
    if (!entries) return false;
    for (const { building, minX, minZ, maxX, maxZ } of entries) {
      if (x < minX || x > maxX || z < minZ || z > maxZ || !inFootprint(building, x, z)) continue;
      if (!Number.isFinite(building.height) || y <= this.groundHeight(x, z) + building.height) return true;
    }
    return false;
  }

  /** Static map collision query for cameras and pedestrian placement. */
  isBlocked(x, z, radius = 0.5, probe = {}) {
    const {ignoreWater = false, baseHeight, height, apertureBuildings}=probe;
    // A camera above the surface can look across a pond. Actors still use
    // shoreline collision; water must not become an infinitely tall wall.
    return Boolean(this._contact(x, z, Math.max(0.01, radius), ignoreWater, baseHeight, undefined, height, apertureBuildings, probe));
  }

  climbPrompt(){
    if(!this.moves)return;
    const hold=platformGrip(this);
    if(hold?.roof)return 'Roof ladder';
    if(hold)return hold.deck.kind==='escape'?'Grab ladder':'Climb';
  }
  escapePrompt(){return escapePrompt(this);}
  toggleEscape(){return toggleEscape(this);}
  fireFlight(){
    const p=this.player;
    if(!p.grounded || p.mode!=='walk' || this.room || this.subway || p.standing)return null;
    return this.sites.flight(p)??this.streetObjects.platforms.floor(p.x,p.z,p.y)?.flight??null;
  }

  _footSurface(x,z,options){
    const street=this._sampleSurface?.(x,z,options);
    if(!Number.isFinite(options?.referenceHeight))return street;
    const feet=options.referenceHeight;
    const platform=this.streetObjects.platforms.floor(x,z,feet);
    const base=platform && platform.elevation>(street?.elevation??-Infinity)?platform:street;
    if(feet<(street?.elevation??-Infinity)+1.12)return base;
    const roof=roofSurface(this.footprints,x,z,feet);
    return roof && roof.elevation>(base?.elevation??-Infinity)?roof:base;
  }

  groundHeight(x, z) {
    return finite(this._sampleSurface?.(x, z)?.elevation);
  }

  /**
   * The decks over the streets have changed. Traffic takes its level afresh
   * from the street it is following, so a car that was put on the ground
   * before a viaduct loaded is lifted onto it.
   */
  regroundTraffic() {
    for (const car of this.cars) if (car._edge && !car.controlled && car.id !== this.player.vehicleId) { car.y = undefined;car.transportId = null; }
    this.updateGrounding();
  }

  updateGrounding(fixedStep = false) {
    // Reuse the same sampled surface as the renderer. Four wheel contact
    // points establish the support plane while suspension remains visual.
    const due = this._kerbTurn = ((this._kerbTurn || 0) + 1) % KERB_GROUNDING_TURNS;
    const turn = this._trafficTurn = ((this._trafficTurn || 0) + 1) % TRAFFIC_GROUNDING_TURNS;
    let kerbside = 0, slot = -1;
    for (const car of this.cars) {
      slot++;
      if(car.flood)continue;
      const occupied = car.controlled || car.id === this.player.vehicleId || car.id === this.player.standing?.id;
      // Kerbside cars take turns, so streaming terrain still reaches each one.
      if (car._kerb && !occupied && Number.isFinite(car.y) && kerbside++ % KERB_GROUNDING_TURNS !== due) continue;
      // A stopped car needs a single scheduled refresh, not two overlapping
      // schedules. A car whose fleet index differs from its traffic index
      // could previously miss every refresh at a distant red light.
      if (fixedStep && !occupied && !car._kerb && !car.transportId) {
        const patch=car._groundContact;
        if (patch && car.y===patch.y && car._edge===patch.edge && car.identity===patch.identity) {
          const travel=(car.x-patch.x)**2+(car.z-patch.z)**2;
          const yaw=Math.abs(car.angle-patch.angle);
          // The speed controller eases into a queue asymptotically. Treat
          // its last millimetres as still while preserving wheel contact
          // for nearby rolling traffic and all player interactions.
          const stopped=travel===0 && yaw===0;
          const settling=car._edge && travel<.005**2 && yaw<.001 &&
            (car.x-this.player.x)**2+(car.z-this.player.z)**2>14**2;
          if (stopped || settling) {
            if (slot % KERB_GROUNDING_TURNS !== due) continue;
          } else if (car._edge && slot % TRAFFIC_GROUNDING_TURNS !== turn) {
            const range=(car.x-this.player.x)**2+(car.z-this.player.z)**2;
            // Measure from the last sample, so small increments accumulate.
            // A teleport or a large change of heading takes effect at once.
            if ((range>14**2 && travel<.1**2 && yaw<.008) ||
                (range>TRAFFIC_GROUNDED_WITHIN**2 && travel<.6**2 && yaw<.08)) continue;
          }
        }
      }
      const sin = Math.sin(car.angle), cos = Math.cos(car.angle);
      // A new or teleported actor has no previous level. Its first sample is
      // ground-only; carrying an old Y could capture an unrelated overpass.
      // Traffic following a street takes that street's level, so a car put
      // down in the middle of a viaduct is on it and not on the ground below.
      const level = car._edge && !car.controlled ? roadLevelAt(car._edge.road, car.x, car.z) : undefined;
      const options = Number.isFinite(car.y) ? { referenceHeight: car.y, mode: 'drive', transportId: car.transportId, level }
        : level > 13 ? { mode: 'drive', level } : undefined;
      const center = this._sampleSurface?.(car.x, car.z, options);
      const wheelOptions = center?.transportId ? { referenceHeight: center.elevation, mode: 'drive', transportId: center.transportId } : undefined;
      const supported = [];
      const height = (side, along) => {
        const x = car.x + cos * side + sin * along, z = car.z - sin * side + cos * along;
        // Pick one level for the entire axle assembly. Independent wheel
        // capture previously combined a bridge's left side with the lower
        // road on its right side, producing abrupt 40+ degree body rotations.
        const sample = this._sampleSurface?.(x, z, wheelOptions);
        const tipped=car.controlled && center && !center.transportId &&
          center.elevation-(sample?.elevation??center.elevation)>1 &&
          this.city.waterColumn?.(x,z,car);
        const sameLevel = !tipped && (!center?.transportId || sample?.transportId === center.transportId);
        supported.push(Boolean(sameLevel && Number.isFinite(sample?.elevation)));
        if (!sameLevel) {
          // A wheel just beyond a deck edge is unsupported, not resting on
          // the road far below. Retain the chassis support plane under its
          // center instead of averaging two separate road levels together.
          const normal = center.normal;
          if (normal && [normal.x, normal.y, normal.z].every(Number.isFinite) && normal.y > .1) {
            return center.elevation - (normal.x * (x - car.x) + normal.z * (z - car.z)) / normal.y;
          }
          return center.elevation;
        }
        return finite(sample?.elevation);
      };
      const axle = car.identity?.asset?.wheels || WHEEL;
      const rl = height(-axle.x, axle.rear), fl = height(-axle.x, axle.front), rr = height(axle.x, axle.rear), fr = height(axle.x, axle.front);
      car.wheelHeights = [rl, fl, rr, fr];car.wheelSupported = supported;
      car.supportSurface = center || null;car.transportId = center?.transportId || null;
      car.y = (fl + fr + rl + rr) / 4;
      car.pitch = -Math.atan2((fl + fr - rl - rr) / 2, axle.front - axle.rear);
      car.roll = Math.atan2((fr + rr - fl - rl) / 2, axle.x * 2);
      if (!car._kerb) {
        const patch = car._groundContact ??= {};
        patch.x = car.x; patch.z = car.z; patch.angle = car.angle; patch.y = car.y;
        patch.edge = car._edge; patch.identity = car.identity;
      }
    }
    if (this.ferry?.ride || this.player.inPickup || this.player.mode==='walk' && this.player.water || this.player.mode === 'transport' || this.subway || this.busPassenger || this.room || this.seat) return;
    const vehicle = this.player.vehicleId && this.cars.find(car => car.id === this.player.vehicleId);
    if(!vehicle && this.player.onlineRide){
      this.endSharedRide(null);
    }
    if(vehicle && this.player.mode==='passenger'){
      const p=this.player;
      p.x=vehicle.x;p.z=vehicle.z;p.angle=vehicle.angle;p.speed=vehicle.speed;
      p.velocityX=Math.sin(vehicle.angle)*vehicle.speed;p.velocityZ=Math.cos(vehicle.angle)*vehicle.speed;
    }
    const options = Number.isFinite(this.player.y) ? { referenceHeight: this.player.y, mode: 'walk', transportId: this.player.transportId } : undefined;
    if (vehicle) {
      this.player.y = vehicle.y;
      if(vehicle.flood)return;
      this.player.transportId = vehicle.transportId || null;
      this.player.vy = 0;
      this.player.grounded = true;
      return;
    }
    // A jump or a fall owns its height until the feet meet a surface again.
    if (this.player.grounded === false || this.player.standing || this.player.reaction || ['climb','vault'].includes(this.player.move?.kind)) return;
    const surface = this._footSurface(this.player.x, this.player.z, options);
    this.player.y = finite(surface?.elevation);
    this.player.transportId = surface?.transportId || null;
    this.player.grounded = true;
    this.player.vy = 0;
  }

  _unsupportedDeckExit(actor, x, z, mode) {
    if (!actor?.transportId || !Number.isFinite(actor.y)) return false;
    const surface = this._sampleSurface?.(x, z, { referenceHeight: actor.y, mode, transportId: actor.transportId });
    return !Number.isFinite(surface?.elevation) || Math.abs(surface.elevation - actor.y) > 1.5;
  }

  _carContact(x, z, angle, actor) {
    let best = null;
    for (const offset of [-CAR_HALF_AXLE, 0, CAR_HALF_AXLE]) {
      const cx=x+Math.sin(angle)*offset, cz=z+Math.cos(angle)*offset;
      const canSplash=Boolean(actor?.controlled && !actor.transportId && this.city.waterColumn);
      const sample = this._contact(cx,cz,CAR_RADIUS,canSplash,actor?.y,actor);
      if (!sample) continue;
      const hit = {...sample,x:cx-CAR_RADIUS*sample.nx,z:cz-CAR_RADIUS*sample.nz};
      if (best && Math.abs(hit.depth-best.depth)<.002 && hit.nx*best.nx+hit.nz*best.nz>.995 && hit.body===best.body && hit.kind===best.kind) {
        // A flush side impact spans the capsules in contact with the same surface.
        const samples=best.samples??1;
        best.x=(samples*best.x+hit.x)/(samples+1);best.z=(samples*best.z+hit.z)/(samples+1);
        best.samples=samples+1;best.flat=true;
      } else if (!best || hit.depth>best.depth) best=hit;
    }
    return best;
  }

  _nearCar(x, z, radius, ignoredId = null, referenceHeight = undefined) {
    for (const car of this.cars) {
      if (car.id === ignoredId) continue;
      const hit = carContact(car, x, z, radius, referenceHeight);
      if (hit) return hit;
    }
    return null;
  }

  _vehicleHit(car,candidates=this.cars) {
    const bus=carBusContact(car,this._roadBuses);
    if(bus)return bus;
    const dx = Math.sin(car.angle) * CAR_HALF_AXLE, dz = Math.cos(car.angle) * CAR_HALF_AXLE;
    const reach = 2 * (CAR_HALF_AXLE + CAR_RADIUS);
    for (const other of candidates) {
      if (other === car || Math.abs(other.x - car.x) > reach || Math.abs(other.z - car.z) > reach) continue;
      const ox = Math.sin(other.angle) * CAR_HALF_AXLE, oz = Math.cos(other.angle) * CAR_HALF_AXLE;
      // Choose the deepest pair. With parallel doors, average the ends of the
      // contact patch so the first end tested cannot create a spurious spin.
      const contacts = [];
      for (const sign of [-1,1]) {
        const hit = carContact(other, car.x+sign*dx,car.z+sign*dz,CAR_RADIUS,car.y);
        if (hit) contacts.push(hit);
        const back = carContact(car, other.x+sign*ox,other.z+sign*oz,CAR_RADIUS,other.y);
        if (back) contacts.push({...back,car:other,nx:-back.nx,nz:-back.nz});
      }
      if (!contacts.length) continue;
      const best = contacts.reduce((a,b) => a.depth>b.depth ? a : b);
      const patch = contacts.filter(hit => best.depth-hit.depth<.01 && hit.nx*best.nx+hit.nz*best.nz>.995);
      const first=patch[0], flat=patch.some(hit=>Math.hypot(hit.x-first.x,hit.z-first.z)>.8);
      return {...best,flat,x:patch.reduce((sum,hit)=>sum+hit.x,0)/patch.length,
        z:patch.reduce((sum,hit)=>sum+hit.z,0)/patch.length};
    }
    return null;
  }

  _resolvePosition(x, z, radius, angle = null, previous = null, allowDrop = false, movementDt = 0) {
    // Cars stop at a deck edge. On foot, the same step is allowed through so
    // the walker can leave the deck and fall to whatever is below.
    if (!allowDrop && previous && this._unsupportedDeckExit(previous, x, z, angle === null ? 'walk' : 'drive')) {
      const dx = previous.x - x, dz = previous.z - z, length = Math.hypot(dx, dz) || 1;
      return { x: previous.x, z: previous.z, hit: { kind: 'surface', nx: dx / length, nz: dz / length, depth: 0 } };
    }
    const vx = movementDt ? (x-previous.x)/movementDt : 0, vz = movementDt ? (z-previous.z)/movementDt : 0;
    let hit = null;
    for (let iteration = 0; iteration < 5; iteration++) {
      const contact = angle === null ? this._contact(x, z, radius, false, previous?.y, previous) : this._carContact(x, z, angle, previous);
      if (!contact) break;
      if (contact.kind === 'prop' && movementDt) {
        const retained = this.streetObjects.strike(contact, previous, vx, vz, angle !== null, this.elapsed);
        if (retained !== null) {
          this._propImpact(contact,vx,vz);
          const closing = Math.max(0,-(vx*contact.nx+vz*contact.nz));
          const force = closing*(1-retained);
          if(previous.board && force>2.8)previous.board.propShock=force;
          if (angle !== null) impactVehicle(previous,force,contact.nx,contact.nz,this.elapsed,contact);
          if (previous.controlled || previous._loose > 0) {
            // A breakaway prop takes momentum along the contact normal.
            previous.velocityX += contact.nx*force;
            previous.velocityZ += contact.nz*force;
            commitVelocity(previous);
            if (previous.controlled) this._impact(force, 'prop');
          }
          else {
            previous.speed *= retained;
            if (Number.isFinite(previous.velocityX)) { previous.velocityX *= retained; previous.velocityZ *= retained; }
          }
          continue;
        }
      }
      // A missing I3S region has no wall normal. Stop at the last verified
      // position rather than guessing a push direction through unloaded data.
      if (contact.kind === 'loading' && previous) {
        const dx = previous.x - x, dz = previous.z - z, length = Math.hypot(dx, dz) || 1;
        return { x: previous.x, z: previous.z, hit: { ...contact, nx: dx / length, nz: dz / length } };
      }
      if (!hit || contact.depth > hit.depth) hit = contact;
      x += contact.nx * (contact.depth + 0.0001);
      z += contact.nz * (contact.depth + 0.0001);
    }
    if (hit && movementDt && angle !== null && !['loading','boundary','water','surface'].includes(hit.kind)) {
      const closing = -(vx*hit.nx + vz*hit.nz);
      if (closing > .3) {
        this.onVehicleContact?.('crash',previous,null,closing);
        impactVehicle(previous,closing,hit.nx,hit.nz,this.elapsed,hit);
      }
    }
    if (previous===this.player && (previous.mode==='walk' || previous.mode==='skate') && !this.room && !this.subway) {
      const step=this._clipPeople(previous,x,z,previous.mode==='walk' && movementDt>0 && !previous.reaction);
      if(step)return step;
    }
    return { x, z, hit };
  }

  _clipPeople(player,x,z,slide=false) {
    const dx=x-player.x, dz=z-player.z, distance=Math.hypot(dx,dz);
    if(distance<.00001)return null;
    const locals=this.nearbyPeople?.(player,distance+1) ?? [
      ...(this._people || []), ...this.bystanders, ...this.police.officers,
      ...this.police.fieldOfficers, ...this.police.downOfficers
    ];
    // Other players on foot take up the same room as anyone on the street.
    const people=this.onlineBodies?.length ? [...locals,...this.onlineBodies] : locals;
    // The broad phase also serves NPC navigation. Filter by the visible body's
    // posture here so a board can clear a fallen person or pass on another level.
    const bodies=people.filter(p=>{
      if(player.mode==='walk' && canStepOver(p))return false;
      const bottom=(p.y??0)+(p.rideLift||0);
      const height=p.reaction?.angle>1.2 || p.state==='down' && !p.reaction ? .4 :
        p.sitting ? 1.18 : p.look?.height || 1.72;
      return !p.gone && !(p.absentUntil>this.elapsed) && !p.abandoned &&
        player.y<bottom+height && player.y+1.65>bottom;
    });
    const hit={kind:'person'};
    const step=shoulderStep(player,dx,dz,distance,bodies,hit,slide &&
      ((sx,sz)=>!this._contact(sx,sz,PLAYER_RADIUS,false,player.y,player) && !this._nearCar(sx,sz,PLAYER_RADIUS,null,player.y)));
    return step && {x:step[0],z:step[1],hit};
  }

  _bumpPerson(hit) {
    const p=this.player, person=hit.person;
    const heading=person.heading??person.angle??0;
    const pace=person.speed ?? person.forwardPace ?? 0;
    const vx=person.reaction?.vx ?? Math.sin(heading)*pace;
    const vz=person.reaction?.vz ?? Math.cos(heading)*pace;
    const closing=(vx-p.velocityX)*hit.nx+(vz-p.velocityZ)*hit.nz;
    if(closing<1.2 || person.playerBumpUntil>this.elapsed || person.dead || person.reaction?.fall)return closing;
    person.playerBumpUntil=this.elapsed+1.2;
    if(person.onlinePeer){
      // Another player's body belongs to their game. Pass on the push that a pedestrian would have taken here.
      const push=Math.min(6,closing*.52);
      this.onPeerBump?.(person.onlinePeer,-hit.nx*push,-hit.nz*push,closing>(p.mode==='skate'?3.7:6.5));
      return closing;
    }
    this.onPedestrianBump?.(person,closing);
    const fall=closing>(p.mode==='skate'?3.7:6.5);
    // Let a working shoulder turn without taking the task manager's hands,
    // seat or route away from it. A full collision can still knock them down.
    if(this.room && !fall){
      if(this.doorway?.actors?.includes(person) && !person.escape && !person.reaction){
        const side=Math.sign(Math.cos(heading)*hit.nx-Math.sin(heading)*hit.nz)||1;
        person.nearPass={side,amount:0,brush:this.elapsed,strength:Math.min(.87,.16+closing*.13)};
      }
      return closing;
    }
    const impulse=Math.min(6,closing*.52), ix=-hit.nx*impulse, iz=-hit.nz*impulse;
    if(person.sitting && this.room)displaceFromSeat(this.doorway,person);
    if(this.bystanders.includes(person)){
      // Vendors and diners are posted scenery until displaced. Their existing
      // street handoff gives the fallen actor one owner and one rendered body.
      if(fall && this.peopleReact){
        person.absentUntil=this.elapsed+60;
        this.moveEvents.push({kind:'bystanderHit',actor:person,x:person.x,z:person.z,vx:ix,vz:iz,lift:.55});
      }
    }else if(this.bikeTraffic?.riders.includes(person)){
      if(fall && !person.crash){
        person.crash={x:person.x,y:person.y,z:person.z,heading,lean:0};
        person.speed=person.returnTime=0;
        receiveImpulse(person,ix,iz,{fall,lift:.55});
      }
    }else{
      const target=this.police.fieldOfficers.includes(person) ? this.police._respondFromPost(person) : person;
      target.playerBumpUntil=person.playerBumpUntil;
      receiveImpulse(target,ix,iz,{fall,lift:fall ? .55 : 0,rest:.5});
    }
    return closing;
  }

  _findSafePoint(x, z, radius, ignoreCar = null) {
    for (let ring = 0; ring < 24; ring++) {
      for (let i = 0; i < (ring ? 16 : 1); i++) {
        const angle = i / 16 * TAU;
        const point = { x: x + Math.sin(angle) * ring * 1.5, z: z + Math.cos(angle) * ring * 1.5 };
        if (!this.isBlocked(point.x, point.z, radius) && !this._nearCar(point.x, point.z, radius, ignoreCar)) return point;
      }
    }
    return this._resolvePosition(x, z, radius);
  }

  fitRoads(surfaceAt,revision) {
    this.trafficSurface=surfaceAt;
    fitTrafficLanes(this.cars,surfaceAt,revision);
  }

  _lanePoint(edge, fraction, lane = 0) {
    // Heading zero faces +Z; the driver's right is -X, not +X. Both road
    // directions therefore occupy their own right-hand lane in NYC traffic.
    // A street with several lanes has them where they are painted: lane 0
    // the right-hand one of a one-way street, or the one beside the centreline.
    const offset = fittedOffset(edge,fraction,lane);
    return { x: edge.from.x + (edge.to.x - edge.from.x) * fraction - Math.cos(edge.angle) * offset, z: edge.from.z + (edge.to.z - edge.from.z) * fraction + Math.sin(edge.angle) * offset };
  }

  // Keep distance along the road independent of a local kerb adjustment.
  // In particular, release a completed merge against the lane here, not
  // against the straight chord between its two junctions.
  _laneProjection(edge,lane,car) {
    const {from,to,angle}=edge;
    const p=closestOnSegment(car.x,car.z,from.x,from.z,to.x,to.z);
    const offset=fittedOffset(edge,p.t,lane);
    p.x-=Math.cos(angle)*offset;
    p.z+=Math.sin(angle)*offset;
    return p;
  }

  /** The lane a car in `lane` of `edge` takes on going into `next`. */
  _laneOnto(edge, next, lane) {
    const turn = turnDelta(edge.angle, next.angle), lanes = next.lanes || 1;
    // Straight on: the same lane, or the nearest there is.
    if (Math.abs(turn) < STRAIGHT_ON) return Math.min(lane, lanes - 1);
    // Round a corner: into the near lane, the right-hand one after a right turn.
    // Lanes count leftward on a one-way street and rightward on a two-way one.
    return (next.step < 0) === (turn < 0) ? 0 : lanes - 1;
  }

  _makeCar(id, type, point, angle, edge = null) {
    const palette = TRAFFIC_PAINT;
    const car = { id, type, x: point.x, z: point.z, angle, speed: 0, color: type === 'taxi' ? YELLOW_CAB : type === 'police' ? '#f1f2e9' : palette[Math.floor(this._random() * palette.length)], parked: !edge, controlled: false, radius: CAR_RADIUS, siren: false, _edge: edge, _route: [], _stuckTime: 0, _cruise: 6 + this._random() * 3, _wait: 0, _steering: 0, _shiftHold: 0 };
    // The existing cruise-speed draw also gives each driver a stable pace
    // when pulling away. Keep route and fleet random draws independent.
    car._pace = (car._cruise - 6) / 3;
    if(type==='police')car.unit=['motorway','trunk','expressway'].includes(edge?.road?.kind)?'highway':'patrol';
    resetVehicleDynamics(car);
    if (type === 'sedan') this._registeredAppearance(car, Boolean(edge));
    else this._serviceIdentity(car);
    return car;
  }

  _mappedLand(x, z, radius = 0) {
    if (!Array.isArray(this.city.boroughs)) return true;
    return [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]].every(([dx, dz]) =>
      this.city.boroughs.some(borough => borough.polygons?.some(polygon => pointInPolygon(x + dx, z + dz, polygon.outer)
        && !(polygon.holes || []).some(hole => pointInPolygon(x + dx, z + dz, hole)))));
  }

  _pinTaxiPlacement(spawn, ignoreId = 'player-taxi') {
    const candidates = [];
    for (const edge of this._graph.edges) {
      // Exact ground pins do not establish access to a raised bridge, tunnel
      // floor or pedestrian path. Look for a ground-level pickup.
      if (['tunnel', 'bridge', 'footway', 'pedestrian', 'path', 'steps', 'cycleway'].includes(edge.road.kind)
        || edge.road.roadwayType === 3 || edge.road.roadwayType === 4) continue;
      const nearest = closestOnSegment(spawn.x, spawn.z, edge.from.x, edge.from.z, edge.to.x, edge.to.z);
      if (distance(nearest, spawn) > 120) continue;
      for (const offset of [0, 8, -8, 20, -20, 36, -36]) {
        const fraction = clamp(nearest.t + offset / edge.length, .08, .92);
        const point = this._lanePoint(edge, fraction);
        const gap = distance(point, spawn);
        if (gap >= 4 && gap <= 120) candidates.push({ point, angle: edge.angle, gap, edge, fraction });
      }
    }
    candidates.sort((a, b) => a.gap - b.gap);
    return candidates.find(({ point, angle }) => this._mappedLand(point.x, point.z, CAR_RADIUS)
      && this._landscapeContact?.(point.x, point.z, CAR_RADIUS)?.kind !== 'water'
      && !this._carContact(point.x, point.z, angle)
      && !this._nearCar(point.x, point.z, CAR_RADIUS, ignoreId, this.groundHeight(point.x, point.z))) || null;
  }

  personalCarSpace(origin,id) {
    const spot = this._pinTaxiPlacement(origin,id);
    return spot ? {...spot.point,angle:spot.angle} : null;
  }

  addPersonalCar(record,spot) {
    const id = streetCarId(record);
    if (this.cars.some(car=>car.id===id)) return false;
    const car = this._makeCar(id,'sedan',spot,spot.angle);
    const {make,model,year,shape,color,plates,rims,mods,damage,destroyed,brokenGlass,missingDoors}=record;
    if(record.parkingTicket){car.parkingTicket={...record.parkingTicket};this.sites.restore(car);}
    Object.assign(car,{personalId:record.id,identity:{make,model,year,shape,asset:designFor(make,model,year,shape)},
      shape,color,plates,rims,mods:{...mods},damage,destroyed,brokenGlass,missingDoors,_driven:true,parked:true});
    this.cars.push(car);this.updateGrounding();
    return true;
  }

  _seedCars() {
    const spawn = this.city.spawn;
    const edges = this._graph.edges.filter(edge => edge.length > 16);
    if (!edges.length) return;
    for (let i = 0; i < 15; i++) {
      const police = i >= 12;
      for (let attempt = 0; attempt < 50; attempt++) {
        const edge = edges[Math.floor(this._random() * edges.length)];
        const point = this._lanePoint(edge, 0.15 + this._random() * 0.7);
        if (distance(point, spawn) < (police ? 50 : 16) || this._carContact(point.x, point.z, edge.angle) || this._nearCar(point.x, point.z, 5)) continue;
        const car = this._makeCar(`${police ? 'police' : 'traffic'}-${i}`, police ? 'police' : i % 4 === 0 ? 'taxi' : 'sedan', point, edge.angle, edge);
        resetVehicleDynamics(car, car._cruise * 0.65);
        this.cars.push(car);
        break;
      }
    }
  }

  _nearestEdge(x, z, heading=null) {
    let nearest = null;
    for (const edge of this._graph.edges) {
      if(heading!==null && Math.cos(edge.angle-heading)<.45)continue;
      const point = closestOnSegment(x, z, edge.from.x, edge.from.z, edge.to.x, edge.to.z);
      const d = Math.hypot(x - point.x, z - point.z);
      if (!nearest || d < nearest.distance) nearest = { edge, ...point, distance: d };
    }
    return nearest;
  }

  getStreet() {
    return this._nearestEdge(this.player.x, this.player.z)?.edge.road.name || this.city.name || 'New York City';
  }

  /**
   * Keep kerbside parked cars in step with the parking spaces near the player.
   * Spaces are { id, x, z, angle }. A space is skipped if anything is in the
   * way. A parked car the player has driven becomes theirs and is left alone.
   * The same space always holds the same car, and traffic's random sequence
   * is not disturbed.
   * @returns {number} kerbside cars now present
   */
  syncParkedCars(spaces = []) {
    if(this.onlineReplica)return this.cars.filter(car=>car._kerb).length;
    const wanted = new Map(spaces.map(space => [space.id,space]));
    let changed = false, present = 0;
    this.cars = this.cars.filter(car => {
      if (!car._kerb) return true;
      if (car.controlled) { car._kerb = false; return true; }
      const space=wanted.get(car.id);
      if(space){
        const previous=car._kerbSpace||car;
        if(space.x!==previous.x || space.z!==previous.z || space.angle!==previous.angle){
          changed=true;
          if(!Number.isFinite(space.x+space.z+space.angle) || distance(space,this.player)<7 ||
             busOccupies(this._roadBuses,space.x,space.z,space.angle) ||
             this._carContact(space.x,space.z,space.angle,car) || this._nearCar(space.x,space.z,3.6,car.id,car.y))return false;
          Object.assign(car,{x:space.x,z:space.z,angle:space.angle,y:space.y});
        }
        car._kerbSpace=space;present++;return true;
      }
      changed = true; return false;
    });
    const ids = new Set(this.cars.map(car => car.id)), sequence = this._rngState;
    const reserved = new Set(this.cars.map(car=>car.errand?.space.id??car.cabBay?.space.id));
    for (const space of spaces) {
      if (reserved.has(space.id) || ids.has(space.id) || !Number.isFinite(space.x) || !Number.isFinite(space.z) || !Number.isFinite(space.angle)) continue;
      // Bumper to bumper is fine; overlapping is not.
      if (distance(space, this.player) < 7 || busOccupies(this._roadBuses,space.x,space.z,space.angle) ||
          this._carContact(space.x,space.z,space.angle,space.garage?space:null) || this._nearCar(space.x,space.z,space.garage?1.26:3.6,null,space.y)) continue;
      const car = this._makeCar(space.id, 'sedan', space, space.angle);
      if(Number.isFinite(space.y))car.y=space.y;
      car._kerb = true; car._kerbSpace=space; this.cars.push(car); ids.add(space.id); present++; changed = true;
    }
    this._rngState = sequence;
    if (changed) this.updateGrounding();
    return present;
  }

  getNearbyCar() {
    if (this.player.mode !== 'walk') return null;
    let nearest = null;
    let best = 5;
    for (const car of this.cars) {
      if (car.parkingTicket?.valet || car.flood || car.type === 'police' && !car.onlineDriver && !this.police.canDrive(car) || car.hired || car.controlled || car.destroyed || car.burningSince != null) continue;
      if (!trafficAtHeight(car, this.player.y)) continue;
      const d = distance(this.player, car);
      // A bay can be narrower than the get-out stride. The door just
      // used takes priority while we are still beside the parked car.
      const score=car.parkingTicket && car.id===this._parkedHere && d<2.64?d-1.55:d;
      if (score < best) { nearest = car; best = score; }
    }
    return nearest;
  }

  getNearbyBike(car = this.getNearbyCar()) {
    const p = this.player;
    if (p.mode !== 'walk' || this.room || !p.grounded) return null;
    let nearest = null, reach = Math.min(2.4, car ? distance(car, p) : Infinity);
    const consider = bike => {
      const d = distance(bike, p);
      if (d < reach && Math.abs(p.y - bike.y) < 1.5 && !this.isBlocked(bike.x, bike.z, .5,{baseHeight:bike.y})
          && !this._nearCar(bike.x, bike.z, .5, null, bike.y)) { nearest = bike; reach = d; }
    };
    if (this.bike) consider(this.bike);
    for (const bike of this.bikeTraffic?.bicycles || []) consider(bike);
    for (const bike of this.dockedBikes || []) if (bike.id !== this.bike?.id) consider(bike);
    return nearest;
  }

  _dismountBike() {
    const p = this.player;
    for (const side of [-1, 1]) {
      const x = p.x + side * Math.cos(p.angle) * .85, z = p.z - side * Math.sin(p.angle) * .85;
      if (this.isBlocked(x, z, PLAYER_RADIUS) || this._nearCar(x, z, PLAYER_RADIUS, null, p.y)
          || this._unsupportedDeckExit(p, x, z, 'walk')) continue;
      Object.assign(this.bike, { x: p.x, y: p.y, z: p.z, angle: p.angle, motion:null });
      Object.assign(p, { mode: 'walk', x, z, velocityX: 0, velocityZ: 0, speed: 0 });
      this.updateGrounding();
      return true;
    }
    this._say('Move the bike into an open space to get off.');
    return false;
  }

  _say(message, seconds = 4) { this.notice = message; this.noticeTime = seconds; }

  /** A shot in the street at (x, z). For some seconds after the last one, drivers in earshot will not drive into it. */
  noteGunfire(x, z, y = this.player.y) { this.gunfire = {x, y, z, until:this.elapsed+9}; }

  fire(sight) {
    if (this.ending || this.doorway?.take || (this.player.swing || 0) > .08) return false;
    const fired = fireGun(this, sight);
    if (fired && this.room && this.doorway) this.doorway.gunfireAt = this.elapsed;
    return fired;
  }

  /** Start the unarmed attack for what is in reach, or fire the equipped weapon. */
  fight(target = null, style = 'alternate') {
    const player = this.player;
    if (player.mode !== 'walk' || player.reaction || this.seat || this.ending || player.move || (player.swing || 0) > 0.08) return false;
    if (player.armed) return this.fire();
    if (!allowsMelee(this.room) || this.doorway?.take) return false;
    if (!this.room && player.standing && player.grounded && this.meleeVehicle({...player,roof:true})) return startKick(this);
    if (target?.state==='down' || target?.reaction?.fall) return this.kick(target);
    const prop=!this.room && player.grounded && !target && this.meleeProp(player);
    if(prop){
      if(!startKick(this,prop.body.height<.6 || prop.body.pose?.tilt>1))return false;
      player.move.propId=prop.body.id;
      return true;
    }
    const car=!this.room && this.meleeVehicle(player);
    if (car && (!target || distance(player,target)>1.03)) {
      if (!startKick(this)) return false;
      player.move.vehicleId=car.id;
      return true;
    }
    const gap=target ? distance(player,target) : Infinity;
    const heavy=style==='heavy';
    if (player.grounded && (heavy && (!target || gap>.92) || style==='alternate' && gap>1.22 && gap<=1.54)) return this.kick(target);
    const follow=heavy?null:followThrough(this.meleeAction,target,this.elapsed,gap);
    player.swingClip=follow??nextStrike(player,heavy?'heavy':handGroup(player.speed,gap));
    player.swing=meleeMoves[player.swingClip].seconds;
    this._beginStrike(player.swingClip,target);
    this.meleeAction.heavy=heavy;
    player.guard = 4;
    return true;
  }

  /** Take the pistol out or put it away (player-moves.js). */
  draw() { return toggleGun(this); }
  /** Somebody has got a hand to the pistol and knocked it down: it is out of the hand until it is drawn again. */
  loseGrip() {
    const p=this.player;
    if(!p.armed)return false;
    p.armed=false; p.reloading=0; p.guard=0;
    this._say('They knocked the pistol down.',3);
    return true;
  }
  acquireWeapon(id) {
    if(typeof id!=='string' || !/^[a-z][a-z0-9-]*$/.test(id))return -1;
    const owned=this.weaponSlots.indexOf(id);
    return owned>=0?owned:this.weaponSlots.push(id)-1;
  }
  get weaponReady() { return gunAvailable(this); }
  get equippedSlot() { return this.player.armed?this.lastWeaponSlot:0; }
  equipSlot(slot) {
    if(!Number.isInteger(slot) || !this.weaponSlots[slot])return false;
    const p=this.player;
    if(!this.weaponReady)return false;
    if(Boolean(slot)!==Boolean(p.armed) && !this.draw())return false;
    if(slot)this.lastWeaponSlot=slot;
    return true;
  }
  reload() { return reloadGun(this); }

  /** A kick on foot (player-moves.js): slower than a punch, and it lands harder. */
  kick(target = null) {
    if (!startKick(this,target?.state==='down' || target?.reaction?.fall)) return false;
    if (this.player.move.vehicleId==null) this._beginStrike(this.player.move.clip,target);
    return true;
  }

  dodge(strafe=0) {
    const p=this.player;
    if (p.mode!=='walk' || !p.grounded || p.armed || p.swing>.08 || p.move || p.reaction || this.ending || !allowsMelee(this.room) || this.seat || p.water) return false;
    const side=Math.abs(strafe)>.25 ? Math.sign(strafe) : 0;
    const angle=p.angle+(side ? side*Math.PI/2 : Math.PI);
    p.move={kind:'dodge',clip:side<0?'dodgeLeft':side>0?'dodgeRight':'dodgeBack',angle,t:0,T:.43};
    p.velocityX=p.velocityZ=p.speed=0;
    p.guard=2;
    return true;
  }

  toggleCover() {
    const p=this.player;
    if (p.cover) {p.cover=null;return true;}
    if (p.mode!=='walk' || !p.grounded || p.move || p.reaction || this.ending || this.room || this.seat || p.water) return false;
    for (const offset of [0,-.4,.4,-.85,.85]) {
      const angle=p.angle+offset,nx=Math.sin(angle),nz=Math.cos(angle);
      for(const depth of [.5,.8,1.05]){
        const x=p.x+nx*depth,z=p.z+nz*depth;
        if (!this.isBlocked(x,z,.12,{ignoreWater:true,baseHeight:p.y+.75,height:0}) && !this._nearCar(x,z,.12,null,p.y))continue;
        p.cover={nx,nz,depth,x:p.x,z:p.z};p.velocityX=p.velocityZ=p.speed=0;return true;
      }
    }
    return false;
  }

  _beginStrike(clip,target) {
    const p=this.player, profile=strikeContact(clip);
    const dx=target?.x-p.x, dz=target?.z-p.z, gap=Math.hypot(dx,dz);
    const inReach=gap<=profile.gap+profile.step+.2 && dx*Math.sin(p.angle)+dz*Math.cos(p.angle)>.25*gap;
    this.meleeAction={clip,profile,sample:strikeSample(clip,0),timing:meleeMoves[clip],target:inReach?target:null,started:this.elapsed,
      momentum:closingSpeed(p,target),stepped:0,point:null,aim:null,committed:false};
  }

  // A short planted step belongs to the wind-up. Once the limb extends the
  // contact marker stays in world space while both actors recover independently.
  _guideStrike(dt) {
    const action=this.meleeAction, p=this.player;
    if (!action) return;
    const {clip,target,profile}=action;
    if (p.mode!=='walk' || p.reaction || this.ending || this.seat ||
        !(p.move?.clip===clip || !p.move && p.swing>0 && p.swingClip===clip)) {
      this.meleeAction=null;
      return;
    }
    const keepContact=action.committed && action.point && !action.presented &&
      this.elapsed-action.started<action.timing.contact+.08;
    action.age=recoveryAge(action,this.elapsed-action.started);
    action.sample=strikeSample(clip,keepContact?action.timing.contact:action.age);
    if (action.committed || !target) return;
    const cx=target.x+(target.shove?.[0]||0), cz=target.z+(target.shove?.[1]||0);
    const dx=cx-p.x, dz=cz-p.z, gap=Math.hypot(dx,dz);
    action.point=null;action.aim=null;
    if (!gap || gap>profile.gap+profile.step+.2 || target.gone || target.dead || target.health<=0 ||
        Boolean(target.state==='down' || target.reaction?.fall)!==profile.low ||
        Math.abs((target.y??p.y)-p.y)>.55 || dx*Math.sin(p.angle)+dz*Math.cos(p.angle)<gap*.18) return;
    const nx=dx/gap,nz=dz/gap, turn=Math.atan2(dx,dz)-p.angle;
    p.angle+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*8,dt*8);
    const phase=clamp((this.elapsed-action.started)/action.timing.contact,0,1);
    const travel=profile.step*phase*phase*(3-2*phase);
    const step=Math.min(travel-action.stepped,dt*4.8,Math.max(0,gap-profile.gap));
    if (step>0 && p.grounded && !p.water && !p.standing) {
      const x=p.x+nx*step, z=p.z+nz*step;
      if(this.room){
        const moved=stepInRoom(this.room,p,x,z);
        action.stepped+=Math.hypot(moved.x-p.x,moved.z-p.z);
        Object.assign(p,moved);
      }else if (!this.isBlocked(x,z,PLAYER_RADIUS,{baseHeight:p.y}) && !this._nearCar(x,z,PLAYER_RADIUS,null,p.y)
          && !this._unsupportedDeckExit(p,x,z,'walk') && Math.abs(this.groundHeight(x,z)-this.groundHeight(p.x,p.z))<.35) {
        p.x=x; p.z=z; action.stepped+=step;
      }
    }
    const height=target.look?.height||1.76;
    const radius=clamp(.19*(target.look?.build||1)*height/1.76,.13,.28);
    const depth=Math.min(radius,gap*.6);
    const point={x:cx-nx*depth,z:cz-nz*depth,
      y:(target.y??p.y)+height*profile.height-(target.sitting && !profile.low ? .38 : 0)};
    // Start guiding the elbow during the step. Only a fist already
    // within reach can commit a hit.
    const distance=Math.hypot(point.x-p.x,point.z-p.z);
    if(distance<=profile.gap+.04+Math.max(0,profile.step-action.stepped) && this.clearStrikePath(profile,point)){
      action.aim=point;
      if(distance<=profile.gap+.04)action.point=point;
    }
  }

  clearStrikePath(profile,point) {
    const p=this.player, startY=p.y+(profile.limb==='foot' ? .65 : 1.32);
    if(this.room)return clearLimb(this.room,p,startY,point);
    const samples=Math.max(1,Math.ceil(Math.hypot(point.x-p.x,point.z-p.z)/.14));
    for (let i=1;i<=samples;i++) {
      const t=i/samples,x=p.x+(point.x-p.x)*t,z=p.z+(point.z-p.z)*t;
      if (this.isBlocked(x,z,.045,{ignoreWater:true,baseHeight:startY+(point.y-startY)*t,height:0}) ||
          this._nearCar(x,z,.045,p.standing?.id,p.y)) return false;
    }
    return true;
  }

  _commitStrike(clip) {
    const action=this.meleeAction;
    if (action?.clip!==clip || action.committed) return null;
    action.committed=true;
    if(action.point)action.transfer=transfer(action,action.target);
    action.sample=strikeSample(clip,action.timing.contact);
    return action;
  }

  /** Punching someone is a crime. Heat climbs the same way a collision with a patrol does. */
  assault(x, z, victim = null) {
    return this.offence('assault', { x, z, y:victim?.y, victim, message: 'Somebody called that in.' });
  }

  /**
   * Something the player has done that the police would come for, if they
   * hear of it (police.js, OFFENCES): seen by a patrol it counts at once, seen
   * by a bystander it counts when their call gets through, and with nobody
   * about it never happened.
   */
  offence(kind, options) { return this.police.offence(kind, options); }

  /** How many people are near enough to a place, and can see it, to tell the police what happened there. */
  witnesses(x, z, reach, y, {exclude, indoors=false, heard=false} = {}) {
    if(this.subway?.belowStreet)return 0;
    const room = indoors && this.room?.place?.id === this.doorway?.plan?.place?.id ? this.doorway : null;
    if(indoors && !room)return 0;
    const at={x,y,z}, witnesses=new Set();
    const notice = (actor, driving = false) => {
      // A fighter is a participant, including when the crowd supplies a
      // render proxy for them in the nearby people list.
      if(actor===exclude || (exclude && (actor.contactActor===exclude || exclude.contactActor===actor)) ||
        actor.state==='fight' || actor.grappled || actor.out || actor.driverEjected || actor.slumped ||
        actor.abandoned || actor.gone || actor.dead || actor.reaction?.fall || actor.state==='down' ||
        actor.downUntil>this.elapsed || actor.absentUntil>this.elapsed || witnesses.has(actor))return;
      const dx=x-actor.x, dz=z-actor.z, gap=Math.hypot(dx,dz);
      if(!(gap<reach*(driving?.65:1)) || (Number.isFinite(y)&&!trafficAtHeight(actor,y)))return;
      if(!heard){
        const heading=actor.heading??actor.angle;
        if(gap>(driving?5:8) && Number.isFinite(heading) && dx*Math.sin(heading)+dz*Math.cos(heading)<gap*(driving?.4:0))return;
        if(room ? !roomHasSight(room,actor,at) : !this._hasSight(actor,at))return;
      }
      witnesses.add(actor);
    };
    const groups = room ? [roomOccupants(room)] : [this._people || [],this.bystanders,this.bikeTraffic?.riders || []];
    for(const group of groups){
      for(const actor of group){notice(actor);if(witnesses.size>=6)return witnesses.size;}
    }
    for(const car of room ? [] : this.cars){
      if(car._edge && !car.parked && !car.controlled && car.type!=='police')notice(car,true);
      if(witnesses.size>=6)break;
    }
    return witnesses.size;
  }

  /**
   * Something the police already know of. `amount` is in stars, and parts of a
   * star add up; the report tells them where the player is at this moment.
   * What happens on the street goes through offence(), which needs a witness.
   */
  crime(amount, message = '') {
    if (this.police.neverWanted) return;
    this.heat = clamp(this.heat + amount, 0, MAX_STARS);
    this._timeSinceCrime = 0;
    this.police.report();
    if (message) this._say(message);
  }

  /** Stars showing: 0 to 5. */
  get stars() { return this.police.stars; }

  hurt(amount, cause = 'fight') {
    if (!(amount > 0) || this.health <= 0 || this.ending) return;
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) this._downed = cause;
  }

  /** Another player's round, blow or car has just landed on this one. If it ends here within ten seconds, it was their doing. */
  struckBy(id, name = '') {
    this.attacker = {id, name, at:this.elapsed};
  }

  // The approaching officer needs the same safe opening the driver will use.
  _exitSpot(car,seatSide,seatAlong,passenger,bailing){
    const exits=[[2.2*seatSide,seatAlong],[-2.2*seatSide,seatAlong],[2.5,-1.8],[-2.5,-1.8],[0,-3.2],[0,3.2]];
    if(passenger)exits.push([-3.8,0],[-3.8,2],[-3.8,-2],[3.8,0],[3.8,2],[3.8,-2]);
    let spot = null;
    const throughDoor=this.moves && !bailing;
    const openings=new Map();
    if(throughDoor)exits.splice(1,0,[1.64*seatSide,seatAlong-.54],[1.7*seatSide,seatAlong-.98]);
    for (const [side, front] of exits) {
      const x = car.x + Math.cos(car.angle) * side + Math.sin(car.angle) * front;
      const z = car.z - Math.sin(car.angle) * side + Math.cos(car.angle) * front;
      const surface = this._sampleSurface?.(x, z, { referenceHeight: car.y, mode: 'walk', transportId: car.transportId });
      // A stopped exit still needs a real surface beside the door. Bailing out
      // of a moving car can leave the deck; the fall that follows is the landing.
      const unsupported = Number.isFinite(car.y) && Math.abs(finite(surface?.elevation) - car.y) > 1.5;
      const blocked = this.isBlocked(x, z, PLAYER_RADIUS,{baseHeight:surface?.elevation??car.y}) || this._nearCar(x, z, PLAYER_RADIUS, car.id, car.y);
      if (unsupported && !bailing) continue;
      if (blocked && !bailing) continue;
      let access;
      if(throughDoor){
        const panel=Math.sign(side)||seatSide;
        if(!openings.has(panel))openings.set(panel,clearDoor(this,car,panel,seatSide,seatAlong));
        access=openings.get(panel);
        if(!access || !side || !canStepOut(this,car,access,{x,z}))continue;
      }
      const candidate = { x, z, surface, unsupported, blocked, side, access };
      if (!unsupported && !blocked) { spot = candidate; break; }
      if (bailing && !spot) spot = candidate;
    }
    return spot;
  }

  interact(targetCar=null) {
    if(this.sites.riding)return false;
    const player = this.player;
    if (this.ending || player.reaction || player.move?.access || player.move?.kind==='bail') return false;
    if (player.mode === 'skate') return this.toggleSkateboard();
    if (player.mode === 'transport') return this.transport.leave();
    if (player.mode === 'bike') return this._dismountBike();
    if (player.mode === 'walk') {
      if (this.seat) return this.stand();
      if (this.room) return false;
      const ride = this._entering || targetCar ? null : this.transport?.nearby();
      if (ride) return this.transport.board(ride);
      const car = this._entering || targetCar || this.getNearbyCar();
      const bike = this._entering || targetCar ? null : this.getNearbyBike(car);
      if (bike) {
        if(bike.owner){
          if(!this.bikeTraffic.take(bike))return false;
          this.offence('theft',{x:bike.x,y:bike.y,z:bike.z,message:'You took someone’s bicycle.'});
        }
        this.bike = {id:bike.id,x:bike.x,y:bike.y,z:bike.z,angle:bike.angle,personal:bike.personal,motion:mountedBike()};
        Object.assign(player, { mode: 'bike', x: bike.x, y: bike.y, z: bike.z, angle: bike.angle, speed: 0, velocityX: 0, velocityZ: 0, vy: 0, slide: 0, swing: 0, reaction:null, standing:null });
        this._say('W pedal · A / D steer · S or Space brake · E ring bell · F get off');
        return true;
      }
      if (!car) { this._say('Move closer to a taxi or parked car.'); return false; }
      if(car.parkingTicket?.valet){this._say('Claim your keys at the garage entrance.');return false;}
      if(car.flood){this._say('The engine is flooded.');return false;}
      if (car.onlineDriver) return this.rideWith(car);
      if (!this.police.canDrive(car)){this._say('The crew is still in this car.');return false;}
      if (car.destroyed || car.burningSince != null) { this._say(car.destroyed ? 'This car is burned out.' : 'The car is on fire.'); return false; }
      if (vehicleTravelSpeed(car) > 4) { this._say('Wait for the car to slow down.'); return false; }
      // With moves on, getting in takes a moment: a door opened, a window broken or a driver hauled out (player-moves.js).
      if (this.moves && this._entering !== car) return beginEntry(this, car);
      return this._startDriving(car);
    }
    const car = this.cars.find(item => item.id === player.vehicleId);
    if (!car) { this.reset(); return false; }
    const bailing = vehicleTravelSpeed(car) > 4;
    const passenger=player.mode==='passenger', seat=passenger && (player.onlineRide?.seat || car.passengerSeat);
    // Another player's game drives this car. Leaving it changes nothing about how it moves.
    const theirs=Boolean(car.onlineDriver);
    const seatSide=seat?.side ?? (passenger?-1:1), seatAlong=seat?.along ?? 0;
    if(car.flood)return escapeCar(this,car,seatSide,seatAlong,passenger);
    const throughDoor=this.moves && !bailing;
    const spot=this._exitSpot(car,seatSide,seatAlong,passenger,bailing);
    if (!spot) { this._say('Both doors are blocked. Move the car into an open space.'); return false; }
    player.armed=false;player.reloading=0;
    const lastSide=car.doorSide,wasRear=!!car.doorRear;
    car.doorSide=Math.sign(spot.side)||1;
    car.doorRear=spot.access?.rear??(seatAlong<0);
    car.doorOpen=(car.missingDoors & doorPanel(car.doorSide,car.doorRear))?0:
      throughDoor ? (lastSide===car.doorSide && wasRear===car.doorRear?car.doorOpen||0:0) : 1;
    car.doorHold = bailing ? 3 : .55;
    car.controlled = false;
    car._route = [];
    player.onlineRide = null;player.seatTransfer=null;
    if (bailing) {
      if (car.speed!==car._dynamicsSpeed || car.angle!==car._dynamicsAngle || !Number.isFinite(car.velocityX+car.velocityZ)) {
        car.velocityX = Math.sin(car.angle) * car.speed;
        car.velocityZ = Math.cos(car.angle) * car.speed;
      }
      if (!theirs) { car.parked = false; car._loose = 3.2; }
      leaveMovingCar(player,car,spot,seatSide,seatAlong,passenger);
      this._say(theirs ? 'You bailed out.' : 'You bailed out. The car is still rolling.');
    } else {
      if (!theirs) { car.parked = true; car._loose = 0; resetVehicleDynamics(car); }
      this._parkedHere=car.parkingTicket?car.id:null;
      Object.assign(player, { x: spot.x, z: spot.z, mode: 'walk', vehicleId: null, transportId: car.transportId || null, speed: 0, velocityX: 0, velocityZ: 0, vy: 0, grounded: true, slide: 0, swing: 0, reaction:null, standing:null });
      if(throughDoor){
        const move=player.move=parkedExit(this,car,spot,seatSide,passenger);
        Object.assign(player,move.from);
        player.angle=car.angle;
      }
    }
    this.updateGrounding();
    return true;
  }

  startMission(food = null) {
    if(this.player.mode==='passenger'){this._say('Finish your ride before starting a delivery.');return false;}
    if (this.mission.phase === 'active') { this._say('Finish your current delivery first.'); return false; }
    const all = (this.city.missionPoints || []).filter(point => Number.isFinite(point.x) && Number.isFinite(point.z) && !this.isBlocked(point.x, point.z, 1));
    const origin = food?.pickup || this.player;
    let options = all.filter(point => distance(point, origin) > 45 && point.name !== this._lastTarget);
    if (!options.length) options = all.filter(point => distance(point, origin) > 20);
    if (!options.length) { this._say('No reachable delivery destination is available.'); return false; }
    const target = options[Math.floor(this._random() * options.length)];
    const routeDistance = distance(origin, target) + distance(this.player, origin);
    const totalTime = Math.round(clamp(55 + routeDistance / 7, 65, 180));
    const reward = Math.round((120 + routeDistance * 0.45) / 5) * 5;
    this.mission = { phase: 'active', target: { ...target }, timeLeft: totalTime, totalTime, reward };
    if (food) {
      Object.assign(this.mission, { meal: food.meal, dropoff: { ...target }, target: { ...food.pickup }, stage: 'pickup',
        reward: 15 + Math.round(Math.min(distance(origin, target), 2500) * .025) });
      this.mission.totalTime = this.mission.timeLeft = Math.max(totalTime, 90 + Math.ceil(routeDistance / 4));
    }
    this._lastTarget = target.name;
    this._say(food ? `Pick up ${food.meal} at ${origin.name}. Stop at the gold marker.` : `Delivery accepted: ${target.name}. Follow the gold marker and stop inside it.`, 7);
    return true;
  }

  startPaperRoute() {
    if(this.mission.phase==='active' || this.player.mode==='passenger'){
      this._say('Finish your current trip first.');return false;
    }
    const stops=[];
    let last=this.player, length=0;
    const blocks=(this.city.missionPoints||[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&distance(p,this.player)<1200);
    while(stops.length<3){
      const options=blocks.filter(p=>distance(p,this.player)>30 && stops.every(stop=>distance(stop,p)>35)
        && !this.isBlocked(p.x,p.z,.6)).sort((a,b)=>distance(last,a)-distance(last,b));
      if(!options.length)break;
      const next=options[Math.floor(this._random()*Math.min(3,options.length))];
      length+=distance(last,next);stops.push(next);last=next;
    }
    if(stops.length<2){this._say('No paper round available on these blocks.');return false;}
    const totalTime=90+Math.ceil(length/2.8);
    this.mission={phase:'active',kind:'paper',stops,index:0,target:stops[0],reward:stops.length*18,totalTime,timeLeft:totalTime};
    this._say('Papers loaded. Take the first bundle to '+stops[0].name+'.',6);
    return true;
  }

  reset() {
    if (this.transport?.active) {
      const stop = this.transport.active.home;
      this._restoreCondition();
      try { this.travelTo({ ...stop.board, name:stop.place, exact:true }); }
      catch { this._say('Recovered aboard. Use the phone to travel to a boarding point.'); }
      return;
    }
    // Recovery must remain in the loaded neighborhood after driving away from
    // the last arrival point. Teleporting to an unloaded old spawn is unsafe.
    if ((this.loadedBounds || this._isReadyAt) && this.isBlocked(this.city.spawn.x, this.city.spawn.z, PLAYER_RADIUS)) {
      try { this.travelTo(this.player); }
      catch {
        // Sparse extracts can have no routable edge; the current position was
        // already checked by movement, whereas the old spawn was not loaded.
        this.city = { ...this.city, spawn: { x: this.player.x, z: this.player.z, angle: this.player.angle } };
      }
    }
    const car = this.cars.find(item => item.id === this.player.vehicleId);
    if (car) { car.controlled = false; car.parked = true; car._loose = 0; resetVehicleDynamics(car); }
    const point = this._findSafePoint(this.city.spawn.x, this.city.spawn.z, PLAYER_RADIUS);
    Object.assign(this.player, { ...point, water:null, y: undefined, transportId: null, angle: this.city.spawn.angle || 0, speed: 0, mode: 'walk', board: null, vehicleId: null, velocityX: 0, velocityZ: 0, vy: 0, grounded: true, slide: 0, swing: 0, reaction:null, standing:null });
    this.updateGrounding();
    this._restoreCondition();
    this._say('Recovered nearby. Your earnings and completed deliveries are saved.');
  }

  _restoreCondition() {
    this.ferry?.release();
    this.fishing?.pack();
    this.workout.release(false);
    this._jumpMode=null;this._footJump=null;this._escapeJump=null;this.escapeGuide=null;this.player.touchdown=null;
    this.shopping.interrupt();
    this.room = null; this.seat = null; this.doorway = null;
    if (this.player.mode === 'bike' || this.player.mode === 'skate') this.player.mode = 'walk';
    this.player.board = null; this.looseBoard=null;
    this.bike = null;
    this._downed = null; this.ending = null; this.attacker = null; this.slayer = 0;
    this.player.airCarry=null;this.player.move=null;this.player.shotMark=null;
    this.player.armed = false; this.player.reloading = 0; this.player.standing = null;
    this.health = 100;
    this.heat = 0;
    this.spotted = false;
    this.police.clear();
    this._timeSinceCrime = 100;
    this._impactCooldown = 0;
    if (this.mission.phase === 'active') this.mission.phase = 'failed';
  }

  recoverAt(facility, message) {
    this._accumulator = 0;
    this._jumpMode=null;this._footJump=null;this._escapeJump=null;this.escapeGuide=null;
    if (this.onRecovery) this._restoreCondition();
    else this.reset();
    this._say(this.onRecovery ? `${message} Heading to the ${facility}…` : message, 7);
    this.onRecovery?.({ facility, message });
  }

  step(input = {}, dt = 0) {
    // A fixed accumulator makes handling independent of display refresh rate.
    // Capping a background-tab pause avoids simulating a long unattended chase.
    this._accumulator += clamp(finite(dt), 0, 0.25);
    const normalized = { forward: clamp(finite(input.forward), -1, 1), turn: clamp(finite(input.turn), -1, 1), lift: clamp(finite(input.lift), -1, 1), moveX: clamp(finite(input.moveX), -1, 1), moveZ: clamp(finite(input.moveZ), -1, 1), brake: Boolean(input.brake), handbrake: Boolean(input.handbrake), run: Boolean(input.run), jog: Boolean(input.jog) };
    normalized.surrender=Boolean(input.surrender);
    normalized.grappling=Boolean(input.grappling);
    if(this.player.mode==='bike')normalized.wheelie=Boolean(input.wheelie);
    if (Number.isFinite(input.aimYaw)) normalized.aimYaw = input.aimYaw;
    // At 144 Hz some frames contain no physics tick. Carry one press
    // across that gap, scoped to the mode where it was made.
    const mode=this.player.mode;
    if(this._jumpMode!==mode)this._jumpMode=null;
    if((normalized.handbrake && !this._jumpHeld) || (mode==='walk' && input.jumpPressed)){
      if(mode==='walk' || mode==='skate')this._jumpMode=mode;
    }
    this._jumpHeld=normalized.handbrake;
    if(this.player.mode==='skate'){
      normalized.load=clamp(finite(input.load),0,1);normalized.manual=clamp(finite(input.manual),-1,1);
      normalized.grab=Math.sign(input.grab||0);normalized.pushFoot=input.pushFoot===-1?-1:1;
      if(Object.hasOwn(TRICKS,input.skateTrick))this.player.board.queued={name:input.skateTrick,charge:clamp(finite(input.charge),0,1)};
    }
    while (this._accumulator + 1e-10 >= FIXED_STEP) {
      this._accumulator -= FIXED_STEP;
      this._tick(normalized, FIXED_STEP);
    }
  }

  _pressFurniture(body,pose){
    const car=this.cars.find(c=>c.id===body.pushedBy);
    if(!car)return false;
    const x=body.x+pose.dx,z=body.z+pose.dz;
    const hit=carContact(car,x,z,body.radius,body.y);
    if(!hit)return true;
    const drive=(car.velocityX??0)*hit.nx+(car.velocityZ??0)*hit.nz;
    if(drive<.5)return false;
    const push=Math.min(8.2,drive+Math.min(2,hit.depth*6))-(pose.vx*hit.nx+pose.vz*hit.nz);
    if(push>0){
      pose.vx+=hit.nx*push;pose.vz+=hit.nz*push;
      pose.twist+=.09*push*(body.tx*hit.nz-body.tz*hit.nx);
    }
    if(hit.depth>.22 && !pose.restTilt){
      pose.restTilt=Math.PI/2;pose.spin=4;
      pose.nx=hit.nx;pose.nz=hit.nz;
    }
    return true;
  }

  _tick(input, dt) {
    this.elapsed += dt;
    this.creator.step(dt);
    if(this.workout.active && this.player.mode!=='walk')this.workout.release();
    this.reputation.step(dt,!this.ending && !this.heat && !this.police.calls.length);
    const p=this.player;
    if(p.cabinWater && !this.cars.some(car=>car.id===p.vehicleId && car.flood===p.cabinWater))p.cabinWater=null;
    if(p.touchdown){
      p.touchdown.age+=dt;
      if(p.touchdown.age>.42 || p.mode!=='walk' || p.move || p.reaction || p.water || this.seat)p.touchdown=null;
    }
    if(this.player.mode!=='walk' || this.room || this.subway || this.busPassenger)this.player.water=null;
    this.shopping.tick();
    if(this.looseBoard){
      if(Math.hypot(p.x-this.looseBoard.x,p.z-this.looseBoard.z)>70)this.looseBoard=null;
      else{advanceLooseBoard(this,dt);recoverBoard(this,dt);}
    }
    if (this.streetObjects.moving.size) this.streetObjects.step(dt,
      (x,z,r,y)=>this._contact(x,z,r,false,y), (x,z)=>this.groundHeight(x,z), this.elapsed,(body,p)=>this._pressFurniture(body,p));
    this.noticeTime = Math.max(0, this.noticeTime - dt);
    this._impactCooldown = Math.max(0, this._impactCooldown - dt);
    this._timeSinceCrime += dt;
    const before = { x: this.player.x, z: this.player.z };
    if (this.ending) {
      this.ending.t += dt;
      if (this.ending.t >= this.ending.T) { const ending = this.ending; this.ending = null; ending.finish(); return; }
      // Nobody is at the controls: a car rolls on, somebody on foot stays where they are.
      input = STILL;
    }
    const jumping=this._jumpMode===this.player.mode && !this.ending;
    if(this._escapeJump && (this.player.mode!=='walk' || this.player.reaction || this.player.move ||
        this.player.inPickup || this.busPassenger || this.seat || this.ending))this._escapeJump=null;
    if(this._footJump && (this._footJump.expires<this.elapsed || this.player.mode!=='walk' ||
        this.ending || this.player.inPickup || this.player.reaction || this.player.move || this.seat ||
        this.busPassenger || this.player.water || Number.isFinite(input.aimYaw)))this._footJump=null;
    this._jumpMode=null;
    this.player.meleeBlock=this.player.mode==='walk' && !this.player.armed && Number.isFinite(input.aimYaw)
      && input.handbrake && !this.player.reaction && !this.player.swing && (!this.player.move || this.player.move.kind==='dodge');
    if(this.player.mode!=='walk' || this.seat || this.room || this.ending || this.player.reaction)this.player.cover=null;
    if(this.player.mode!=='walk' || this.seat || this.ending || this.player.reaction)this.player.stealth=false;
    this._guideStrike(dt);
    if (this.player.swing > 0) {
      const p=this.player, beforeSwing=p.swing;
      p.swing=Math.max(0,p.swing-dt);
      const timing=meleeMoves[p.swingClip ?? 'jab'], contact=timing.seconds-timing.contact;
      const swing=contact+Math.min(.1,timing.contact*.6);
      if(beforeSwing>swing && p.swing<=swing && !this.ending && !p.reaction)
        this.moveEvents.push({kind:'swing',heavy:this.meleeAction?.heavy});
      if(beforeSwing>contact && p.swing<=contact && !this.ending && !p.reaction)
        this.moveEvents.push({kind:'punch',clip:p.swingClip,action:this._commitStrike(p.swingClip),x:p.x,y:p.y,z:p.z,angle:p.angle});
    }
    const transfer=p.seatTransfer;
    if(p.mode==='drive' || p.mode==='passenger'){
      stepGun(p,dt);
      if(p.armed && !this.weaponReady){p.armed=false;p.reloading=0;}
    }
    this.sites.step(dt);
    if(this.sites.riding){input=STILL;this._footJump=null;}
    if(transfer && (p.mode!=='drive' || this.elapsed-transfer.at>=.72))p.seatTransfer=null;
    if (this.player.mode === 'drive') {
      this._drive(p.seatTransfer || this.sites.riding?{...input,forward:0,turn:0,brake:true}:input, dt);
      const vehicle = this.cars.find(car => car.id === this.player.vehicleId);
      if (vehicle && !vehicle.flood) { this._watchSignals(vehicle); this._hitPeople(vehicle); }
    } else {
      if (this.player.mode === 'transport') this.transport.step(input,dt);
      else if (this.player.mode === 'bike') this._cycle(input, dt);
      else if (this.player.mode === 'skate') this._skate(input, dt, jumping);
      // The match advances its own player and projects their feet onto the pitch.
      else if(this.player.mode==='walk' && !this.player.inPickup)this._walk(input, dt, jumping && !this.sites.riding);
      this._insideJunction = null;
    }
    if(!this.ferry?.ride)this.distanceTravelled += distance(before, this.player);
    this._trafficTimer = (this._trafficTimer || 0) - dt;
    if (!this.onlineReplica && this._trafficTimer <= 0) { this._trafficTimer = .5; this._balanceTraffic(); }
    // Field crews cross live lanes outside marked crossings. Include
    // their current positions even on ticks between crowd updates.
    const crews=this.police.responders.people;
    if(crews.length || this._crewCrossing){
      this._crewCrossing=crews.length>0;
      this._walkers=crews.length?(this._crossers||[]).concat(crews.filter(a=>!a.room && !a.boarded && !a.dead)):this._crossers;
    }
    // In the standalone simulation, cars can move walkers within the
    // fleet loop. Only buffer walkers advanced by the crowd between ticks.
    const drivers=this.cars.length>=32 ? (this._neighbours??=new TrafficNeighbours())
      .prepare(this.cars,this.peopleReact?this._walkers:null) : null;
    for (let i=0;i<this.cars.length;i++) {
      const car=this.cars[i];
      if(car.flood){
        stepFloodedCar(this,car,dt);
        continue;
      }
      if(car.parked && (car.hired || car.chauffeured) && !car.cabBay){
        car.indicator=(this.onlineClock??this.elapsed)%.8<.4?2:0;
      }
      // Online, another game runs the street's traffic. This one still drives the player's car and the cab they booked.
      if (car.onlineDriver || this.onlineReplica && !car.controlled && !car.ownRide) {
        // The car was moved before this step, and the player's own walk has already stepped them clear of it.
        // Reach a little past the bodywork for them, where the car is coming at them.
        if (!this.room && !this.subway?.enclosed && ['walk','bike','skate'].includes(this.player.mode) &&
            vehicleTravelSpeed(car)>.02 && distance(car,this.player)<7) this._hitPerson(car,this.player,vehicleTravelSpeed(car),false,.16);
        continue;
      }
      if(car.bodyRock){
        const age=this.elapsed-car.bodyRock.at;
        if(age>1) delete car.bodyRock;
        else car.bodyRock.weight=Math.sin(age*18)*Math.exp(-5*age);
      }
      if (car.burningSince != null) {
        if (car.evacuating && this.elapsed-car.burningSince > 1 && Math.abs(car.speed) < 5) {
          car.evacuating = false; car.driverEjected = true; car.doorSide = 1;
          car.doorOpen = car.missingDoors & doorPanel(1) ? 0 : 1; car.doorHold = 1.5;
          const x = car.x + 1.55*Math.cos(car.angle), z = car.z - 1.55*Math.sin(car.angle);
          (this.moveEvents ||= []).push({ kind:'escapeFire', x, z, car, heading:car.angle+Math.PI/2 });
        }
        if (stepVehicleFire(car, this.elapsed)) {
          resetVehicleDynamics(car);
          car.explodedAt = this.elapsed;
          const p = this.player, distance = Math.hypot(car.x-p.x, (car.y||0)-(p.y||0), car.z-p.z);
          if (distance < 7) this.hurt(100 * (1 - distance / 7), 'fire');
        } else if (car.controlled && this.elapsed - car.burningSince < 1) this._say('Engine fire. Get out of the car!', 4);
        else if (!car.controlled && !car.parked && !(car._loose > 0)) {
          resetVehicleDynamics(car, car.speed); car._loose = 2; car._edge = null;
        }
      }
      if (car.errand && (car.controlled || car.destroyed || car._loose>0 || car.burningSince!=null)) car.errand=null;
      if (car.destroyed) continue;
      if (car.doorOpen > 0 && this.player.move?.car !== car.id) {
        car.doorHold = Math.max(0, (car.doorHold || 0) - dt);
        if (!car.doorHold) car.doorOpen = Math.max(0, car.doorOpen - 2 * dt);
      }
      if(!car.doorOpen && car.doorRear && this.player.move?.car!==car.id)car.doorRear=false;
      if (car.doorOpen > .3) {
        const reach = car.doorSide * (.9 + .95 * Math.sin(car.doorOpen * 1.05));
        const along=car.doorRear?-.95:0;
        const x=car.x+Math.cos(car.angle)*reach+Math.sin(car.angle)*along;
        const z=car.z-Math.sin(car.angle)*reach+Math.cos(car.angle)*along;
        const other = this._nearCar(x, z, .18, car.id, car.y)?.car;
        const obstacle = Math.abs(car.speed) > 4 && this._contact(x, z, .18, false, car.y, car);
        const relativeSpeed = other ? Math.hypot(Math.sin(car.angle)*car.speed-Math.sin(other.angle)*other.speed,
          Math.cos(car.angle)*car.speed-Math.cos(other.angle)*other.speed) : 0;
        if (relativeSpeed > 4 || obstacle && ['building','prop'].includes(obstacle.kind)) tearDoor(car);
      }
      if (car.slumped) this._slumped(car);
      if (car.bumped) this._roadRage(car);
      if (car._shoved && car.parked && !(car._loose > 0) && !car.controlled) this._recover(car);
      if ((car.errand||car.cabBay)?.phase==='boarded') this._leaveParking(car);
      if (car.controlled || (car.parked && !(car._loose > 0))) continue;
      const x = car.x, z = car.z, angle = car.angle;
      if (car._loose > 0) this._coast(car, dt);
      else if (!(car.type === 'police' && this.police.drive(car, dt))) this._traffic(car, dt,drivers,i);
      if (car.x === x && car.z === z && car.angle === angle) continue;
      drivers?.moved(i,car);
      const nearby=drivers?.around(i,2*(CAR_HALF_AXLE+CAR_RADIUS));
      let hit = this._vehicleHit(car,nearby);
      // On the inside of a bend two queues can come door to door.
      // The tail swings into the other car as the front wheels turn.
      // Try creeping straight ahead until the rear axle clears it.
      if(hit && car._edge && !car._bypass && !car._loose && car.speed>0 && car.speed<2.4 &&
         car.angle!==angle && !hit.bus && (hit.car.x-x)*Math.sin(angle)+(hit.car.z-z)*Math.cos(angle)<-.45){
        const yaw=car.angle;
        car.angle=angle;
        if(!this._vehicleHit(car) && !this._carContact(car.x,car.z,angle,car)){
          car._steering=car.yawRate=car.lateralAcceleration=0;
          hit=null;
        }else car.angle=yaw;
      }
      if (hit) {
        // Reject the approaching pose. A car already touching can pull away.
        if ((car.x - x) * hit.nx + (car.z - z) * hit.nz <= 0) {
          const other = hit.car, loose = car._loose > 0;
          const vx = loose ? car.velocityX : Math.sin(car.angle) * car.speed;
          const vz = loose ? car.velocityZ : Math.cos(car.angle) * car.speed;
          const dynamic = other.controlled || other._loose > 0;
          const ox = dynamic ? other.velocityX : Math.sin(other.angle) * (other.speed||0);
          const oz = dynamic ? other.velocityZ : Math.cos(other.angle) * (other.speed||0);
          const closing = (ox - vx) * hit.nx + (oz - vz) * hit.nz;
          this.onVehicleContact?.('crash',car,other,closing);
          impactVehicle(car, closing*collisionLoad(car,other), hit.nx, hit.nz, this.elapsed, hit);
          if(!hit.bus)impactVehicle(other, closing*collisionLoad(other,car), -hit.nx, -hit.nz, this.elapsed, hit);
          if (other.controlled) {
            const atFault=ox*hit.nx+oz*hit.nz>Math.max(3,closing*.55);
            this._impact(closing,car.type==='police'?'police':'vehicle',other,atFault);
            this._bumped(car,closing);
          }
          car.x = x; car.z = z; car.angle = angle;
          car._bypass=null;
          if(Math.abs(other.speed||0)<.55)car._contactUntil=this.elapsed+2.4;
          drivers?.moved(i,car);
          if (!hit.bus && closing >= 4.5 && !other.destroyed) {
            const tangent=(vx-ox)*hit.nz-(vz-oz)*hit.nx;
            const reverse={...hit,nx:-hit.nx,nz:-hit.nz};
            this._shove(car,vx,vz,collisionImpulse(car,other,hit,closing,tangent));
            this._shove(other,ox,oz,collisionImpulse(other,car,reverse,closing,tangent));
          } else {
            if (!hit.bus && closing > 1 && !other.parked && !other.controlled) {
              resetVehicleDynamics(other,other.speed*.6); other._wait=.25;
            }
            resetVehicleDynamics(car); car._wait=.35;
          }
        }
      }
      this._hitPeople(car);
    }
    this.updateGrounding(true);
    if(!this.onlineReplica || this.heat || this.police.calls.length)this.police.update(dt,input);
    this._updateMission(dt,Boolean(this.subway));
    if (this.health <= 0 && !this.ending) {
      const cause = this._downed || 'wreck';
      const by = this.attacker && this.elapsed - this.attacker.at < 10 ? this.attacker : null;
      // Whose doing it was, for the lobby to say (lobby.js).
      this.slayer = by?.id || 0;
      const reason = { drowning: 'You ran out of air.', fire: 'Caught in a vehicle fire.', fight: 'You got knocked out.', police: 'Shot by the police.', fall: 'That fall put you down.', traffic: 'You were run down.', train: 'Struck by a subway train.', player: 'Another player killed you.' };
      const line = by ? (by.name || this.peerName?.(by.id) || 'Another player') + ' killed you.' : cause === 'wreck' ? 'Your car was wrecked.' : reason[cause] || 'You were injured.';
      this.end('wasted', line, loss => this.recoverAt('hospital', line + ' ' + loss));
    }
  }

  /**
   * The player is finished for now: dead ('wasted') or in handcuffs ('busted').
   * With `endingSeconds` set, the world runs on for that long with nobody at
   * the controls, so that it can be watched, and then `finish` deals with what
   * comes after; without it, that happens at once.
   */
  end(kind, line, finish) {
    if (this.ending) return;
    const carried = this.cash;
    if(!this.infiniteMoney)this.cash = 0;
    // Settle once, before the cinematic or the asynchronous journey to the facility.
    const feeCents = this.onEndingLoss?.(kind, carried) ?? 0;
    let loss = this.infiniteMoney ? 'You kept your money.' : carried > 0 ? (kind === 'busted' ? 'Police seized ' : 'Lost ') + formatMoney(carried) + ' in cash.' : 'Wallet was empty.';
    if (feeCents) loss += ' Paid a ' + formatMoney(feeCents / 100) + ' fee from checking.';
    if (!(this.endingSeconds > 0)) { finish(loss); return; }
    this.ending = { kind, line:line + ' ' + loss, t:0, T:this.endingSeconds, finish:() => finish(loss) };
    if (this.player.move) { this.player.move = null; this.player.lift = 0; }
  }

  _hitPeople(car) {
    const speed = vehicleTravelSpeed(car);
    if (!(speed > .02)) return;
    if (!car.controlled && !this.room && !this.busPassenger && !this.subway?.enclosed && !this.subway?.journey.aboard && this.player.mode !== 'drive' && this.player.mode !== 'passenger' && this.player.mode !== 'transport') this._hitPerson(car, this.player, speed);
    // A crowd that answers for itself (crowd.js) is thrown, staggered and scared there.
    if (!this.peopleReact) for (const person of this._people || []) this._hitPerson(car, person, speed);
    for (const person of this.bystanders) this._hitPerson(car, person, speed, true);
  }

  rockVehicle(car,dx,dz,force) {
    const sin=Math.sin(car.angle), cos=Math.cos(car.angle);
    car.bodyRock={at:this.elapsed,roll:(dx*cos-dz*sin)*force*.006,pitch:(dx*sin+dz*cos)*force*.003};
  }

  // Test the path a second time at contact. A basket can be knocked
  // aside by passing traffic between the wind-up and the foot arriving.
  meleeProp(event){
    if(!this.streetObjects.grid.size)return null;
    const dx=Math.sin(event.angle),dz=Math.cos(event.angle),y=event.y??this.player.y;
    for(let i=1;i<=6;i++){
      const x=event.x+dx*i*.153,z=event.z+dz*i*.153;
      if(this._nearCar(x,z,.11,this.player.standing?.id,y))return null;
      const hit=this._contact(x,z,.12,false,y+.135,this.player,.65);
      if(!hit)continue;
      const body=hit.body;
      if(hit.kind!=='prop' || body.fixed || body.belowGrade || body.id==null ||
          !['basket','bag','chair'].includes(body.kind))return null;
      return dx*hit.nx+dz*hit.nz<-.12 ? hit:null;
    }
    return null;
  }

  strikeProp(event){
    const hit=this.meleeProp(event);
    if(!hit || hit.body.id!==event.propId)return false;
    const vx=Math.sin(event.angle)*8,vz=Math.cos(event.angle)*8;
    if(this.streetObjects.strike(hit,this.player,vx,vz,false,this.elapsed)===null)return false;
    this._propImpact(hit,vx,vz);
    return true;
  }

  _propImpact({body,nx,nz},vx,vz){
    this.moveEvents.push({kind:'propImpact',prop:body.kind,x:body.x+(body.pose?.dx||0),z:body.z+(body.pose?.dz||0),
      y:body.y,speed:Math.max(0,-(vx*nx+vz*nz)),at:this.elapsed});
  }

  meleeVehicle(event) {
    if (event.roof) {
      const under=carUnder(this,event.x,event.z,event.y);
      if (!this.player.grounded || !under || under.car.id!==this.player.standing?.id) return null;
      return Math.abs(event.y-under.top)<.3 ? under.car : null;
    }
    const dx=Math.sin(event.angle),dz=Math.cos(event.angle);
    return this._nearCar(event.x+dx*.75,event.z+dz*.75,.28,this.player.standing?.id,event.y ?? this.player.y)?.car;
  }

  /**
   * The driver of a car has been shot where they sit, in a `zone` of the body or a named `part` of it, and stays
   * there. What the round did is worked out as for anybody on foot (street-wounds.js). Dead, or too badly hurt to
   * drive, they slump in the seat and the car rolls on to a stop with nobody steering it: forward over the wheel,
   * with their weight on the horn, or back and to one side. Hurt in an arm or a hand they get down behind the
   * wheel and drive for their life. Hit again where they sit, somebody hurt may die there.
   * Returns 'dead', 'slumped' or 'fled', or null with nobody in the seat to hit.
   */
  shootDriver(car, zone = 'torso', part = null, chance = Math.random(), luck = Math.random()) {
    const was = car.slumped;
    if (was?.dead) return 'dead';
    if (!was && (!hasDriver(car) || car.controlled || car.onlineDriver)) return null;
    part ??= partForZone(zone,chance<.5 ? 1 : -1,luck);
    const wound = woundFrom(part,{chance,luck,trauma:was?.trauma || car.driverTrauma || 0});
    const trauma = (was?.trauma || car.driverTrauma || 0)+wound.weight;
    // The cabin figure is rebuilt from its seat transform each frame.
    // Keep the visible damage with the motorist while they hold the wheel.
    wound.marks = addMark(wound,was?.wound || car.driverWound);
    car.driverWound = wound;
    car.driverWounds = (car.driverWounds || 0) + 1;
    // An arm or a hand does not stop anybody driving. They go, head down, and are not waiting at the next light.
    if (!was && !wound.fatal && wound.keeps === 'run') {
      car.driverTrauma = trauma;
      car.panicUntil = this.elapsed+14+8*luck;
      return 'fled';
    }
    const moving = Math.abs(car.speed) > .7;
    // Over the wheel when it came from in front or behind and they were sitting up to it, back into the seat
    // otherwise. A head thrown back by a round stays back.
    const forward = wound.region !== 'head' && chance < .62;
    car.slumped = {dead:wound.fatal, at:was?.at ?? this.elapsed, struck:this.elapsed, wound, trauma, part, forward:was ? was.forward : forward,
      side:was?.side ?? (luck < .5 ? -1 : 1), horn:(was ? was.forward : forward) ? this.elapsed : null,
      // Somebody alive in there tries the door when they can.
      gets:wound.fatal ? null : this.elapsed+7+9*luck};
    if (!was) {
      resetVehicleDynamics(car,car.speed);
      // Nobody is steering it or braking it: it runs on for as long as it has way on it.
      Object.assign(car,{parked:true,_edge:null,errand:null,evacuating:false,_loose:moving ? 3.5 : 0,onPhone:false,indicator:0});
      car.duck = 0; car.panicUntil = 0;
      if (car.type === 'police') { car._abandoned = true; car.siren = false; }
    }
    return wound.fatal ? 'dead' : 'slumped';
  }

  /**
   * The player has a gun up and on somebody at the wheel. Each driver answers it once, after a moment of their own,
   * and not all the same way. Moving, nearly all of them get their head down and drive for it. Standing at a light
   * or in a queue, the larger share sit where they are with their hands up for as long as the gun is on them, some
   * get the door open and run, and the rest drive for it anyway. Returns what this one is doing about it:
   * 'flee', 'surrender' or 'bail', or null while they have not taken it in or with nobody there to threaten.
   */
  threatenDriver(car) {
    if (car.type === 'police' || car.controlled || car.onlineDriver || car.hired || car.slumped || !hasDriver(car)) return null;
    const threat = car.threat ??= {since:this.elapsed, seen:this.elapsed, kind:null};
    threat.seen = this.elapsed;
    if (threat.kind) return threat.kind;
    const driver = motorist(car), own = (driver.phoneOffset*7.31)%1;
    if (this.elapsed-threat.since < .25+.5*(driver.patience-5)/8) return null;
    const standing = Math.abs(car.speed) < 1.2;
    threat.kind = standing ? (own < .45 ? 'surrender' : own < .75 ? 'bail' : 'flee') : own < .85 ? 'flee' : 'surrender';
    if (threat.kind === 'flee') car.panicUntil = this.elapsed+12;
    if (threat.kind === 'bail') threat.bailAt = this.elapsed+.5+.8*own;
    return threat.kind;
  }

  // Somebody with a gun on them who has decided to leave the car to whoever is holding it: out of the door and gone,
  // once the car is standing and there is room beside it. With no room they sit with their hands up instead.
  _bail(car) {
    const threat = car.threat;
    if (this.elapsed < threat.bailAt || Math.abs(car.speed) > 1.5) return;
    const x = car.x+1.55*Math.cos(car.angle), z = car.z-1.55*Math.sin(car.angle);
    if (this.isBlocked(x,z,.35,{baseHeight:car.y}) || this._nearCar(x,z,.35,car.id,car.y)) { threat.kind = 'surrender'; return; }
    Object.assign(car,{parked:true,_edge:null,driverEjected:true,errand:null,evacuating:false,doorOpen:1,doorSide:1,doorHold:1,threat:null,handsUp:0});
    resetVehicleDynamics(car);
    this.moveEvents.push({kind:'driverBails',car,x,z,y:car.y,heading:car.angle});
  }

  /** Whether whoever drives this car is quick to have it out with somebody: about one driver in four. */
  angryDriver(car) { const driver = motorist(car); return driver.confronts || driver.patience < 7.2; }

  // The player's car and somebody else's have met, with them in it. They all sound the horn. Clipped or shunted,
  // the quick-tempered pull up to have it out, and get out if the player has stopped too. The rest drive on.
  _bumped(car, speed) {
    if (car.type === 'police' || car.controlled || car.hired || car.slumped || car.threat || !hasDriver(car)) return;
    this._driverHorn(car,true);
    car.provokedAt = this.elapsed;
    if (speed > 1.2 && !car.bumped) car.bumped = {at:this.elapsed, angry:this.angryDriver(car)};
  }

  _roadRage(car) {
    const bump = car.bumped, p = this.player;
    if (this.elapsed-bump.at > 10 || !bump.angry || car.slumped || car.driverEjected || car.threat || car.controlled) { car.bumped = null; return; }
    if (Math.abs(car.speed) > .8 || this.elapsed-bump.at < 1.4 || distance(car,p) > 20 || playerTravelSpeed(p) > 1.5) return;
    const x = car.x+1.55*Math.cos(car.angle), z = car.z-1.55*Math.sin(car.angle);
    if (this.isBlocked(x,z,.35,{baseHeight:car.y}) || this._nearCar(x,z,.35,car.id,car.y)) return;
    Object.assign(car,{parked:true,_edge:null,driverEjected:true,errand:null,doorOpen:1,doorSide:1,doorHold:1,bumped:null});
    resetVehicleDynamics(car);
    this.moveEvents.push({kind:'driverConfronts',car,x,z,y:car.y,heading:car.angle,returns:true});
  }

  /** Somebody who got out to have it out has walked back to their car and is at the wheel again. */
  reseatDriver(car) {
    if (car.controlled || car.destroyed || car.slumped || !car.driverEjected) return false;
    Object.assign(car,{driverEjected:false,parked:false,doorOpen:1,doorHold:.5,doorSide:1,_wait:1.2});
    this.police._rebind(car);
    if (car._edge) return true;
    Object.assign(car,{driverEjected:true,parked:true});
    return false;
  }

  /** A body is pulled out of the driving seat, or gets itself out: the seat is empty from now on. */
  clearSlumped(car) {
    const slumped = car.slumped || (car.driverWound ? {wound:car.driverWound,trauma:car.driverTrauma,dead:false} : null);
    car.slumped = car.driverWound = null; car.driverTrauma = car.driverWounds = 0;
    return slumped;
  }

  // Somebody shot at the wheel. Over the horn it sounds until they are moved. Alive, after a while they get the
  // door open and themselves out of it, if there is room beside the car to do it.
  _slumped(car) {
    const slumped = car.slumped;
    if (car.destroyed || car.driverEjected || car.controlled) { this.clearSlumped(car); return; }
    if (slumped.horn != null && this.elapsed >= slumped.horn && distance(car,this.player) < 70) {
      slumped.horn = this.elapsed+4.75;
      this.moveEvents.push({kind:'driverHorn',car,gesture:'leaning',at:this.elapsed,x:car.x,z:car.z,y:car.y});
    }
    if (slumped.gets == null || this.elapsed < slumped.gets || car._loose > 0 || Math.abs(car.speed) > .3) return;
    const x = car.x+1.55*Math.cos(car.angle), z = car.z-1.55*Math.sin(car.angle);
    if (this.isBlocked(x,z,.35,{baseHeight:car.y}) || this._nearCar(x,z,.35,car.id,car.y)) { slumped.gets = this.elapsed+3; return; }
    Object.assign(car,{driverEjected:true,doorOpen:1,doorSide:1,doorHold:1});
    this.clearSlumped(car);
    this.moveEvents.push({kind:'driverCrawlsOut',car,x,z,y:car.y,heading:car.angle,wound:slumped.wound,part:slumped.part,trauma:slumped.trauma});
  }

  unseatShotDriver(car) {
    if (!hasDriver(car) || car.controlled || car.onlineDriver) return null;
    const x=car.x+1.55*Math.cos(car.angle), z=car.z-1.55*Math.sin(car.angle);
    const exit=this._findSafePoint(x,z,.3,car.id);
    resetVehicleDynamics(car,car.speed);
    Object.assign(car,{driverEjected:true,parked:true,_edge:null,errand:null,evacuating:false,
      _loose:Math.abs(car.speed)>.7 ? 2 : 0,doorOpen:1,doorSide:1,doorHold:1});
    if(car.type==='police'){car._abandoned=true;car.siren=false;}
    return {...exit,y:car.y};
  }

  strikeVehicle(event,power) {
    const car=this.meleeVehicle(event);
    if (!car || (event.vehicleId!=null && car.id!==event.vehicleId)) return false;
    const dx=Math.sin(event.angle),dz=Math.cos(event.angle);
    if (event.roof) {
      this.rockVehicle(car,event.x-car.x,event.z-car.z,power);
      car.bodyRock.heave=-.075;
    } else this.rockVehicle(car,dx,dz,power);
    if (car.type !== 'police' && !car.controlled && !car.hired && hasDriver(car) && Math.abs(car.speed)<.6) {
      this._driverHorn(car, true);
      if (motorist(car).confronts && car.provokedAt != null && this.elapsed-car.provokedAt < 8) {
        const x=car.x+1.6*Math.cos(car.angle), z=car.z-1.6*Math.sin(car.angle);
        if (!this.isBlocked(x,z,.35,{baseHeight:car.y}) && !this._nearCar(x,z,.35,car.id,car.y)) {
          car.parked=true; car._edge=null; car.driverEjected=true; car.errand=null;
          car.doorOpen=1; car.doorSide=1; car.doorHold=1;
          resetVehicleDynamics(car);
          this.moveEvents.push({kind:'driverConfronts',car,x,z,y:car.y,heading:car.angle,returns:true});
        }
      }
      car.provokedAt=this.elapsed;
    }
    return true;
  }

  _startDriving(car,from=null){
    const player=this.player;
    const transfer=from?{...from,at:this.elapsed}:null;
    if(car.type==='police'){
      const report=!from && !car._driven;
      this.police.releaseCar(car);
      if(report)this.offence('theft',{x:car.x,z:car.z,message:'A patrol car was taken.'});
    }
    player.onlineRide=null;
    player.seatTransfer=transfer;
    car.passengerSeat=null;
    car.controlled = car._driven = true;
    car.parked = true;
    car._loose = 0;
    car._kerb = false;
    car._route = [];
    car.handling = vehicleHandling(car);
    resetVehicleDynamics(car, car.speed);
    Object.assign(player, { mode: 'drive', vehicleId: car.id, x: car.x, z: car.z, angle: car.angle, speed: car.speed, velocityX: car.velocityX, velocityZ: car.velocityZ, vy: 0, grounded: true, slide: 0, swing: 0, reaction:null, standing:null });
    this.updateGrounding();
    return true;
  }

  freeWheel(){
    const p=this.player;
    if(!p.onlineRide || p.mode!=='passenger' || p.cabinWater || this.ending)return null;
    const car=this.cars.find(c=>c.id===p.vehicleId);
    if(!car || car.onlineDriver || car.chauffeured || car.ownRide || car.hired || car.controlled ||
      car.flood || car.destroyed || car.burningSince!=null || !car.parked || vehicleTravelSpeed(car)>.5)return null;
    return car;
  }

  takeWheel(){
    const car=this.freeWheel();
    if(!car)return false;
    this._say('You’re driving.');return this._startDriving(car,this.player.onlineRide.seat);
  }

  endSharedRide(car,message='Your ride ended.'){
    const p=this.player,seat=p.onlineRide?.seat;
    if(!seat || p.mode!=='passenger' || (car && car.id!==p.vehicleId))return false;
    const out=(car && this._exitSpot(car,seat.side,seat.along,true,false)) ||
      this._findSafePoint(p.x,p.z,PLAYER_RADIUS);
    Object.assign(p,{mode:'walk',vehicleId:null,onlineRide:null,standing:null,x:out.x,z:out.z,
      speed:0,velocityX:0,velocityZ:0,vy:0,grounded:true,slide:0,cabinWater:null});
    this._say(message);return true;
  }

  /** Sit beside or behind another player who is driving. Their game moves the car. */
  rideWith(car) {
    const player=this.player;
    if (car.destroyed || car.burningSince != null) { this._say(car.destroyed ? 'This car is burned out.' : 'The car is on fire.'); return false; }
    if (vehicleTravelSpeed(car) > 4) { this._say('Wait for the car to slow down.'); return false; }
    const info=car.chauffeured && car.cabService;
    if(info?.phase==='approaching'){this._say('The cab is still pulling up.');return false;}
    const taken=this.onlineSeats?.(car) || [];
    const seat=nearestPassengerSeat(car,player,info?.phase==='waiting'?[...taken,[1,-.76]]:taken,!!info);
    if(!seat){this._say('Every seat in this car is taken.');return false;}
    if(this.moves)return beginEntry(this,car,seat);
    return this._takeSeat(car,seat);
  }

  _canBoard(move){
    const car=this.cars.find(c=>c.id===move.car);
    const {driver,seat,x,z,booking}=move.ride;
    const inside=move.access.motion?.slide>=.5;
    const lost=booking?!car?.ownRide || !car.hired || !car.parked || car.driverEjected || car.pickupKey!==booking:
      !car?.onlineDriver || car.onlineDriverId!==driver;
    const gone=lost || car.flood || car.destroyed || car.burningSince!=null;
    if(gone || !inside && Math.hypot(car.x-x,car.z-z)>.85){
      this._say(gone?'Your ride ended.':'The car pulled away.');
    }else if(occupiedSeat(seat,this.onlineSeats?.(car) || [])){
      this._say('Someone else took that seat.');
    }else return true;
    if(car)car.doorOpen=0;
    return false;
  }

  _takeSeat(car,seat,booking=null){
    const player=this.player;
    car.passengerSeat=seat;
    this.seat=null;
    Object.assign(player,{mode:'passenger',vehicleId:car.id,onlineRide:booking?null:{car:car.id,seat},x:car.x,z:car.z,angle:car.angle,
      speed:car.speed||0,velocityX:car.velocityX||0,velocityZ:car.velocityZ||0,vy:0,grounded:true,slide:0,swing:0,
      reaction:null,standing:null,move:null,armed:false});
    this.updateGrounding();
    if(booking)return true;
    this._say(car.cabService?.phase==='waiting'?'Waiting for the rider who booked the cab.':
      car.cabService?.phase==='traveling'?'Joining the ride. The destination is set.':'Riding along · F get out');
    return true;
  }

  pushPlayer(vx,vz,options) {
    const p=this.player;
    if(p.inPickup)return;
    const skating=p.mode==='skate' && p.board && !this.ending;
    if(skating){
      this.looseBoard=shedBoard(p);
      p.mode='walk';p.board=null;
    }
    if(p.mode!=='walk' || this.ending) return;
    this.seat=null; p.standing=null; p.airCarry=null; p.move=null; p.swing=0; p.armed=false;
    const r=receiveImpulse(p,vx,vz,options);
    if(skating && r.fall){
      // Tuck over the leading shoulder at speed. Slower falls have time
      // to put out a hand before the hips touch the ground.
      const speed=Math.hypot(r.vx,r.vz);
      if(speed>3.35 && r.forward>.48){
        startTumble(r,Math.max(p.speed,speed),this.looseBoard.side);
        r.roll.fromDeck=true;
        r.rest+=Math.min(.54,.035*speed);
      }
    }
  }

  _hitPerson(car, person, speed, bystander = false, reach = 0) {
    if(person===this.player && person.inPickup)return;
    if(person.move && person.move.car===car.id && (person.move.kind==='bail' || person.move.access))return;
    if(person.standing?.id===car.id || person.move?.support?.id===car.id || person.absentUntil>this.elapsed) return;
    const hit = carContact(car, person.x, person.z, PLAYER_RADIUS + reach, person.y);
    if (!hit || feetClearCar(hit,person.x,person.y,person.z)) return;
    if (reach && hit.depth <= reach) {
      // Within reach but not touching: only the side of the car that is moving towards them counts.
      const vx = car.velocityX ?? Math.sin(car.angle)*car.speed, vz = car.velocityZ ?? Math.cos(car.angle)*car.speed;
      if (vx*hit.nx + vz*hit.nz < .3*speed) return;
    }
    const player = person === this.player, hard = speed > 3;
    const first = !(person.trafficHitUntil > this.elapsed);
    if (first) this.onVehicleContact?.('person',car,person,speed);
    const home=bystander && first && hard ? {x:person.x,z:person.z,sitting:person.sitting} : null;
    const push = hit.depth + (hard && first ? .55 : .015);
    const next = this._resolvePosition(person.x + hit.nx * push, person.z + hit.nz * push, PLAYER_RADIUS, null, person);
    person.x = next.x; person.z = next.z;
    person.trafficHitUntil = this.elapsed + .7;
    if (player) {
      if (hard && first) {
        if(person.mode==='walk' || person.mode==='skate') {
          const vx=car.velocityX || Math.sin(car.angle)*car.speed, vz=car.velocityZ || Math.cos(car.angle)*car.speed;
          this.pushPlayer(vx*.60+hit.nx,vz*.60+hit.nz,{fall:true,lift:Math.min(4.5,speed*.21),rest:.5});
        }
        if (car.onlineDriver && car.onlineDriverId) this.struckBy(car.onlineDriverId);
        this.hurt(Math.min(36, speed * 1.5), 'traffic');
      }
    } else if (person.state !== 'down' && !(person.downUntil > this.elapsed)) {
      if (bystander) {
        person.sitting = false;
        if (hard) person.downUntil = this.elapsed + 3;
        if(home && this.peopleReact){
          this.moveEvents.push({kind:'bystanderHit',actor:person,x:person.x,z:person.z,
            vx:(car.velocityX??Math.sin(car.angle)*car.speed)*.65+hit.nx,
            vz:(car.velocityZ??Math.cos(car.angle)*car.speed)*.65+hit.nz,lift:Math.min(4.5,speed*.21)});
          Object.assign(person,home,{absentUntil:this.elapsed+60});
        }
      } else {
        person.state = hard ? 'down' : 'flee'; person.down = hard ? 3 : 0; person.mad = 2;
      }
      if (hard && first && car.controlled) this.offence('runDown', { impactTarget:person, x: person.x, y: person.y, z: person.z, message: 'Pedestrian collision reported.' });
    }
    if ((first && hard) || next.hit) {
      const trapped = next.hit && carContact(car, person.x, person.z, PLAYER_RADIUS, person.y);
      if (trapped) {
        const corrected = this._resolvePosition(car.x - trapped.nx * trapped.depth, car.z - trapped.nz * trapped.depth, CAR_RADIUS, car.angle, car);
        car.x = corrected.x; car.z = corrected.z;
      }
      const factor = next.hit ? 0 : .65;
      if (car.controlled || car._loose > 0) stopVehicleRotation(car, car.velocityX * factor, car.velocityZ * factor);
      else car.speed *= factor;
      if (car.controlled) Object.assign(this.player, { x: car.x, z: car.z, speed: car.speed, velocityX: car.velocityX, velocityZ: car.velocityZ });
    }
  }

  /** A car someone just jumped out of keeps its speed, then rolls to a stop. */
  _coast(car, dt) {
    car._loose -= dt;
    const drag = Math.exp(-0.45 * dt);
    car.velocityX *= drag;
    car.velocityZ *= drag;
    const speed = Math.hypot(car.velocityX, car.velocityZ);
    car.speed = speed;
    if (car._spin) { car.angle += car._spin * dt; car._spin *= Math.exp(-2.2 * dt); if (Math.abs(car._spin) < .02) car._spin = 0; }
    const next = this._resolvePosition(car.x + car.velocityX * dt, car.z + car.velocityZ * dt, CAR_RADIUS, car.angle, car, false, dt);
    if (next.hit) {
      if (next.hit.kind === 'building' || next.hit.kind === 'prop') {
        const closing = -(car.velocityX * next.hit.nx + car.velocityZ * next.hit.nz);
        const impulse=Math.max(0,closing);
        car.velocityX += next.hit.nx*impulse;
        car.velocityZ += next.hit.nz*impulse;
      } else {
        car.velocityX=0; car.velocityZ=0;
      }
      car.speed = Math.hypot(car.velocityX,car.velocityZ);
    }
    car.x = next.x;
    car.z = next.z;
    if (car._loose <= 0 || speed < 0.7) {
      car._loose = 0;
      car.parked = true;
      resetVehicleDynamics(car);
    }
  }

  toggleSkateboard() {
    const p = this.player;
    if (this.ending || this.room || this.busPassenger || this.subway || this.seat || p.move || p.reaction || p.grounded === false) return false;
    if (p.mode === 'skate') {
      p.mode = 'walk';
      p.board = null;
      this._say('Stepped off the board.');
      return true;
    }
    if (p.mode !== 'walk' || p.standing || p.water) return false;
    this.looseBoard=null;
    p.board = {phase:0,pushing:false,pushFoot:1,kickWait:0,braking:false,lean:0,pitch:0,pop:0,landing:0,
      load:0,manual:0,spin:0,roll:0,shove:0,airTime:0,grab:0,tuck:0,switch:false,feedback:0};
    p.mode = 'skate';
    p.armed = false;
    p.swing = 0;
    this._say('Push with W or pad A/X · hold and release Space or flick the right stick ↓↑ to ollie');
    return true;
  }

  _skateRail(x,y,z,angle) {
    return this.streetObjects.skateRail(x,y,z,angle) || this.city.skateCurb?.(x,y,z,angle);
  }

  skateSession(retry) {
    const p=this.player, marker=this.skateMarker;
    if(this.ending || this.room || this.subway || this.busPassenger || this.seat || p.water || p.move || !['walk','skate'].includes(p.mode))return false;
    if(!retry){
      if(p.mode!=='skate' || !p.grounded || p.standing || p.board.grind)return false;
      this.skateMarker={x:p.x,y:p.y,z:p.z,angle:p.angle,speed:p.speed,stance:p.board.switch,transportId:p.transportId};
      this._say('Session marker set');return true;
    }
    if(!marker)return false;
    const {x,y,z}=marker;
    if(this.isBlocked(x,z,.32,{baseHeight:y}) || this._nearCar(x,z,.32,null,y) ||
      this.nearbyPeople?.(marker,1)?.some(person=>person!==p && !person.gone && Math.hypot(person.x-x,person.z-z)<.7)){
      this._say('Run-up is occupied or still loading');return false;
    }
    Object.assign(p,{x,y,z,angle:marker.angle,transportId:marker.transportId,mode:'walk',board:null,
      reaction:null,standing:null,grounded:true,vy:0,speed:marker.speed,slide:0,
      velocityX:Math.sin(marker.angle)*marker.speed,velocityZ:Math.cos(marker.angle)*marker.speed});
    this.toggleSkateboard();p.board.switch=marker.stance;
    this.updateGrounding();this._say('Back at your session marker');return true;
  }

  _skate(input, dt, jumping) {
    const p = this.player, board = p.board;
    const grounded = p.grounded !== false, wasGrinding=Boolean(board.grind);
    const railSpin=wasGrinding ? board.spin : 0;
    const pop=board.queued || (jumping ? {name:'ollie',charge:0} : null);
    board.queued=null; board.feedback=Math.max(0,board.feedback-dt);
    board.load=input.load||0; board.kickWait=Math.max(0,board.kickWait-dt);
    const manualPressure=!pop && !board.load ? input.manual||0 : 0;
    board.manual=grounded && p.speed>.6 ? manualPressure : 0;
    if(wasGrinding){
      const nextX=p.x+p.velocityX*dt,nextZ=p.z+p.velocityZ*dt;
      const obstacle=this._clipPeople(p,nextX,nextZ) || this._contact(nextX,nextZ,.30,false,p.y,p);
      const nextRail=!obstacle && !this._nearCar(nextX,nextZ,.30,null,p.y) && this._skateRail(nextX,p.y,nextZ,p.angle);
      if(nextRail && !pop && p.speed>1){
        // Only gravity along the rail changes travel speed. Sample along travel
        // so riding the same handrail uphill reverses its effect.
        const grade=clamp((nextRail.y-p.y)/(p.speed*dt),-1,1);
        const drag=railSpin ? 1.65 : 1.05;
        p.speed=clamp(p.speed-(drag+9.81*grade/(1+grade*grade))*dt,0,17);
        p.x=nextRail.x;p.z=nextRail.z;p.y=nextRail.y;p.angle=nextRail.angle;
        p.velocityX=Math.sin(p.angle)*p.speed;p.velocityZ=Math.cos(p.angle)*p.speed;
        board.pitch=-Math.atan(grade);
        board.grind=nextRail;
        if(railSpin)board.grind.label='Boardslide';
        return;
      }
      board.last=board.grind.label || '50–50 grind';board.feedback=1.6;board.grind=null;
      p.grounded=Boolean(pop);p.vy=0;
      if(!pop){board.airTime=0;}
    }
    const launch=Boolean(pop && (grounded || wasGrinding));
    if(launch){
      startTrick(board,pop.name,pop.charge);
      board.spin=railSpin;
    }
    else if(!grounded)animateAir(board,input,dt);
    board.landing = Math.max(0, board.landing - 4*dt);
    const carve = grounded ? input.turn * clamp(p.speed*.55,0,2.05)/(1+.065*p.speed) : 0;
    p.angle -= carve * dt;
    board.lean += (carve * .095 - board.lean) * (1 - Math.exp(-8 * dt));
    let dx = Math.sin(p.angle), dz = Math.cos(p.angle);
    if (grounded) {
      const surface = this._sampleSurface?.(p.x, p.z, {mode:'walk', referenceHeight:p.y, transportId:p.transportId});
      const n = surface?.normal;
      const slope = n?.y > .5 ? clamp(-(n.x*dx + n.z*dz)/n.y, -.6, .6) : 0;
      board.pitch = -Math.atan(slope);
      p.speed=rollBoard(board,p.speed,slope,input,dt,!launch);
      if(board.reverse){
        p.angle+=Math.PI;board.switch=!board.switch;dx=-dx;dz=-dz;
        board.pitch=-board.pitch;
      }
    }else{
      board.pushing=board.braking=false;
      board.phase=board.crouch=0;
    }
    p.velocityX = dx*p.speed; p.velocityZ = dz*p.speed;
    const next = this._resolvePosition(p.x+p.velocityX*dt, p.z+p.velocityZ*dt, .32, null, p, true, dt);
    const car = this._nearCar(next.x, next.z, .32, null, p.y);
    const hit = car && !feetClearCar(car,next.x,p.y,next.z) ? car : next.hit;
    p.x = next.x; p.z = next.z;
    if(board.propShock){
      this.pushPlayer(p.velocityX*.65,p.velocityZ*.65,{fall:true,lift:.45,rest:.35});
      return;
    }
    if (hit) {
      if (hit === car) { p.x += hit.nx*(hit.depth+.001); p.z += hit.nz*(hit.depth+.001); }
      const closing = hit.person ? this._bumpPerson(hit) : -(p.velocityX*hit.nx + p.velocityZ*hit.nz);
      if (closing > 3.7 && hit.kind !== 'loading') {
        this.pushPlayer(p.velocityX*.60,p.velocityZ*.60,{fall:true,lift:.9,rest:.28});
        return;
      }
      const inward=Math.max(0,-p.velocityX*hit.nx-p.velocityZ*hit.nz);
      if (inward > 0) {
        p.velocityX += inward*hit.nx; p.velocityZ += inward*hit.nz;
        p.speed = Math.hypot(p.velocityX,p.velocityZ);
        if (p.speed > .1) p.angle = Math.atan2(p.velocityX,p.velocityZ);
      }
    }
    if(!grounded && !launch && p.vy<=0 && p.speed>1.5 && !wasGrinding){
      // Velocity must run along the rail even when the deck is broadside.
      const rail=this._skateRail(p.x,p.y,p.z,p.angle);
      if(rail && (!board.trick || board.airTime>=TRICKS[board.trick].duration*.82)){
        const approach=Math.atan2(Math.sin(rail.angle-p.angle),Math.cos(rail.angle-p.angle));
        const deckYaw=board.spin-approach;
        const quarterTurns=Math.round(deckYaw/(Math.PI/2));
        const slideYaw=(quarterTurns%2)*(Math.PI/2);
        if(Math.abs(deckYaw-quarterTurns*Math.PI/2)<(slideYaw ? .36 : .50)){
          landTrick(board,approach+slideYaw);
          board.grind=rail;
          if(slideYaw)board.grind.label='Boardslide';
          p.x=rail.x;p.z=rail.z;p.y=rail.y;p.angle=rail.angle;p.vy=0;
          p.speed*=Math.cos(approach);p.velocityX=Math.sin(p.angle)*p.speed;p.velocityZ=Math.cos(p.angle)*p.speed;
          board.spin=slideYaw;board.manual=0;board.pitch=board.pop=board.lean=0;return;
        }
      }
    }
    this._fall(p,dt,launch);
    if(p.mode!=='skate')return;
    if(grounded && !launch && !p.grounded)board.airTime=0;
    if(p.grounded && !grounded && !launch){
      const landing=landTrick(board);
      if(!landing.clean){
        this.pushPlayer(p.velocityX*.65,p.velocityZ*.65,{fall:true,lift:.46,rest:.35});
        this._say('Bailed on landing');return;
      }
      board.landing=1;p.speed*=1-.3*landing.error;
      if(p.speed>.6)board.manual=manualPressure;
    }
    const tilt = p.grounded ? -.15*board.manual : (board.trick==='nollie' ? .27 : -.27)*clamp(p.vy/(board.takeoff||3.25),-.45,1);
    board.pop += (tilt-board.pop)*(1-Math.exp(-18*dt));
  }

  _cycle(input, dt) {
    const p=this.player,b=this.bike.motion??=mountedBike();
    const n=this._sampleSurface?.(p.x,p.z,{mode:'walk',referenceHeight:p.y,transportId:p.transportId})?.normal;
    const grade=n?.y>.5?clamp(-(n.x*Math.sin(p.angle)+n.z*Math.cos(p.angle))/n.y,-.46,.46):0;
    driveBike(p,b,input,grade,this.roadWetness,dt);
    const next=this._resolvePosition(p.x+p.velocityX*dt,p.z+p.velocityZ*dt,.55,null,p,false,dt);
    const hit=next.hit || this._nearCar(next.x,next.z,.55,null,p.y);
    if(hit){
      p.speed=p.velocityX=p.velocityZ=0;
      b.cadence=0;
    }else{
      p.x=next.x;p.z=next.z;
    }
    rollBike(b,p.speed,dt);
  }

  _walk(input, dt, jumping = false) {
    const player = this.player;
    if(this.escapeGuide)input=followEscape(this,input,jumping,dt);
    if(this.workout.active && this.workout.step(input,dt,jumping))return;
    if(this.fishing?.active && this.fishing.step(input,dt))return;
    if(this.ferry?.ride)return this.ferry.walk(input,dt);
    if(player.water?.exit)return climbOut(player,dt);
    if(player.move?.kind==='bail')return stepCarExit(this,dt,PLAYER_RADIUS);
    // A kick, a vault, a climb or a car door owns the player until it is done.
    if (player.reaction) {
      const reaction=player.reaction;
      if(reaction.train && this.subway?.journey?.impact)return this.subway.stepImpact(player,dt);
      // An airborne impulse can carry a fall across the shoreline.
      // Hand off before the ground solver plants feet on the riverbed.
      if(!this.room && !this.busPassenger && !this.subway && !this.ending && !player.standing){
        const column=this.city.waterColumn?.(player.x,player.z,player);
        if(column && (player.water || player.y<=column.level+.24 && column.level-column.bed>.6)){
          player.reaction=null;
          return swimStep(this,column,input,dt);
        }
      }
      stepImpulse(player,dt,(actor,x,z)=>this.room && allowsMelee(this.room)?
        stepInRoom(this.room,actor,x,z):this._resolvePosition(x,z,PLAYER_RADIUS,null,actor,true),
        actor=>this.room ? (this.doorway?.floor ?? this.room.floor ?? 0) : Math.max(busUnder(this,actor.x,actor.z,actor.y)?.top ?? -Infinity, carUnder(this,actor.x,actor.z,actor.y)?.top ?? -Infinity, this._footSurface(actor.x,actor.z,{referenceHeight:actor.y,mode:'walk',transportId:actor.transportId})?.elevation ?? 0));
      player.velocityX=reaction.vx;player.velocityZ=reaction.vz;player.vy=reaction.vy;player.grounded=reaction.grounded;
      player.speed=Math.hypot(reaction.vx,reaction.vz);
      if(reaction.fromHeight && reaction.landingSpeed){
        this._fallDamage(reaction.landingSpeed);
        reaction.fromHeight=false;
      }
      return;
    }
    if (this.seat) {
      const seat=this.seat;
      if(seat.propId){
        const chair=this.streetObjects.byId.get(seat.propId),motion=chair?.pose;
        if(!chair || motion?.tilt>.19 || motion?.air>.018){
          this.pushPlayer((motion?.vx||0)*.33,(motion?.vz||0)*.33,{fall:seat.weight>.39,rest:.23});
          return;
        }
        if(motion){
          const anchor=chair.seat;
          const x=anchor?.x??chair.x+motion.dx,z=anchor?.z??chair.z+motion.dz;
          if(Math.hypot(x-seat.x,z-seat.z)>.5){this.seat=null;return;}
          if(anchor){
            seat.turn+=turnDelta(seat.heading,anchor.heading);
            seat.heading=anchor.heading;
          }
          seat.x=x;seat.z=z;seat.y=anchor?.y??chair.y+motion.lift;
        }
      }
      if(seat.subway && this.subway)this.subway.walk(player,dt);
      else if(seat.bus && this.busPassenger)this.busPassenger.walk(player,dt);
      else stepSeating(player,seat,dt);
      if (this.room) Object.assign(this.room, roomLocal(this.room, player.x, player.z));
      if (this.seat.leaving && this.seat.progress === 0) this.seat = null;
      return;
    }
    // Follow a standing contact in the vehicle frame. Support velocity
    // is added once, at take-off, and never feeds the footstep clock.
    const stood = player.standing;
    const supportCar = stood && player.grounded !== false &&
      (stood.bus?sameBus(this,stood):this.cars.find(car => car.id === stood.id));
    if (stood && (!player.move || player.move.kind==='stomp')) {
      if (supportCar) {
        const turn=supportCar.angle-(stood.angle??supportCar.angle),x=player.x-stood.x,z=player.z-stood.z;
        player.x=supportCar.x+x*Math.cos(turn)+z*Math.sin(turn);player.z=supportCar.z+z*Math.cos(turn)-x*Math.sin(turn);
        player.angle+=turn;
        if(stood.bus){
          player.y+=supportCar.y-stood.y;
          stood.y=supportCar.y;stood.speed=supportCar.speed||0;
        }
        Object.assign(stood,{x:supportCar.x,z:supportCar.z,angle:supportCar.angle});
      }else if(stood.bus && player.grounded!==false){leaveBus(player,stood);player.grounded=false;}
      else player.standing = null;
    }
    if (player.cover) {
      const {nx,nz,depth,x,z}=player.cover;
      if (jumping || input.run || player.reaction || player.move || player.water || Math.hypot(player.x-x,player.z-z)>.8 ||
          input.moveX*nx+input.moveZ*nz<-.25) player.cover=null;
      else {
        const along=input.moveX*nz-input.moveZ*nx;
        input={...input,moveX:along*nz*.45,moveZ:-along*nx*.45,jog:false};
        const wallX=player.x+nx*depth,wallZ=player.z+nz*depth;
        if (!this.isBlocked(wallX,wallZ,.24,{ignoreWater:true,baseHeight:player.y+.75,height:0}) && !this._nearCar(wallX,wallZ,.24,null,player.y))player.cover=null;
        else {player.cover.x=player.x;player.cover.z=player.z;}
      }
    }
    if(player.move?.platformPull && this.subway){
      stepMove(this,dt);
      return this.subway.walk(player,dt,true);
    }
    if (stepMove(this, dt) || player.mode !== 'walk') return;
    if(this.subway?.guiding)input=this.subway.steer(input,dt,jumping);
    if (jumping && !player.armed && Number.isFinite(input.aimYaw)) {
      this.dodge(input.moveX*Math.cos(player.angle)-input.moveZ*Math.sin(player.angle));
      return;
    }
    if(this.moves && !player.water && !this.subway && !this.busPassenger){
      if(jumping && tryVault(this,input))return;
      if(!jumping && player.grounded && !this.room && !this.escapeGuide && walkOntoLadder(this,input))return;
      if(input.handbrake && !player.grounded && player.vy>-5.5 && !this.room && !this.ending &&
          !player.reaction && !player.move && !Number.isFinite(input.aimYaw) &&
          input.moveX*Math.sin(player.angle)+input.moveZ*Math.cos(player.angle)>.3 && catchRoof(this))return;
    }
    if (this.meleeAction?.target && player.swing>0 && this.elapsed-this.meleeAction.started<meleeMoves[player.swingClip].contact+.035 && player.grounded) {
      input=STILL;
      player.velocityX=player.velocityZ=0;
    }
    const magnitude = Math.hypot(input.moveX, input.moveZ);
    const divisor = Math.max(1, magnitude);
    // Fed or with a coffee inside them, the player walks and runs a little faster.
    this.pep = Math.max(0, (this.pep || 0) - dt);
    const aiming = Number.isFinite(input.aimYaw);
    const running = input.run && !aiming;
    if(input.run || jumping || player.water || player.swing>0)player.stealth=false;
    const topSpeed = player.water ? (running ? 2.45 : 1.75) : player.stealth ? WALK_SPEED*.62 : (aiming ? WALK_SPEED : running ? RUN_SPEED*this.fitness.stride : input.jog ? JOG_SPEED : WALK_SPEED) * (this.pep > 0 ? 1.15 : 1);
    if(player.grounded || player.water || this.room || this.subway || player.standing)this._escapeJump=null;
    const stairs=this.subway?.stairs() ?? homeFlight(this.room) ?? this._escapeJump?.flight ?? this.fireFlight();
    const pace=stairSpeed(stairs,this._escapeJump?Math.min(WALK_SPEED,topSpeed):topSpeed);
    const desiredX = input.moveX / divisor * pace + (player.airCarry?.x||0);
    const desiredZ = input.moveZ / divisor * pace + (player.airCarry?.z||0);
    const air = player.grounded === false;
    const sliding = (player.slide || 0) > 0;
    if (sliding) player.slide = Math.max(0, player.slide - dt);
    if (!air && !sliding && !player.water) {
      const brakeTime=stepGroundStride(player, desiredX, desiredZ, dt, aiming ? input.aimYaw : undefined);
      // A jump pressed on the same tick as a reversal needs a braking
      // step. Otherwise it inherits a full walking stride the wrong way.
      if(jumping && brakeTime>dt && !aiming && !player.standing && !this.busPassenger){
        const takeoff=this.elapsed+Math.min(REVERSE_PLANT,brakeTime);
        this._footJump={takeoff,expires:takeoff+FIXED_STEP};
        jumping=false;
      }
    } else {
      // Air steering, swimming and recovering balance have different drag.
      const rate = player.water ? 4 : sliding ? 1.8 : magnitude > .02 ? 1.7 : .28;
      const blend = 1 - Math.exp(-rate * dt), control = sliding ? .35 : 1;
      player.velocityX += (desiredX * control - player.velocityX) * blend;
      player.velocityZ += (desiredZ * control - player.velocityZ) * blend;
      if (aiming) player.angle = input.aimYaw;
      else if (magnitude > .02 && !sliding) player.angle += turnDelta(player.angle, Math.atan2(desiredX, desiredZ)) * (1 - Math.exp(-16 * dt));
    }
    if(this.busPassenger){this.busPassenger.walk(player,dt);return;}
    if(this.subway && !this.room){
      const subway=this.subway,floor=subway.walk(player,dt);
      if(player.reaction?.train || player.move?.platformPull)return;
      this._fall(player,dt,jumping,floor);
      const headroom=subway.ceiling(floor)-(player.height||1.76);
      if(player.y>headroom && player.vy>0){player.y=headroom;player.vy=0;}
      return;
    }
    const view = this.doorway, room = this.room || view?.plan;
    if (room) {
      const at = roomLocal(room, player.x, player.z);
      const db = -(player.velocityX * room.nx + player.velocityZ * room.nz) * dt;
      const skew = room.skew || 0;
      const da = (player.velocityX * room.tx + player.velocityZ * room.tz) * dt - skew * db;
      const b = at.b + db, a = at.a + da;
      // A shoulder brushing a shopper can deflect velocity toward the
      // jamb. Check the player's intended direction before taking over
      // from street collision. Finish any crossing already in progress.
      const inward=-(input.moveX*room.nx+input.moveZ*room.nz);
      const crossing=this.room || at.b> -PLAYER_RADIUS || inward>magnitude*.17;
      const across=a+skew*b;
      const approaching=!this.room && db>0 && inward>magnitude*.8 && b<0 && Math.abs(across)<DOOR/2+.19;
      const passage = crossing && !view?.privateRoom && (!room.core||coreStreetLevel(room)) && (approaching || Math.abs(across) <= DOOR / 2 - .10) && at.b >= -1.1 && b > -1.1 && b < .65;
      if (this.room || passage && player.grounded !== false && Math.abs(player.y - view.floor - (room.core?.entryY||0)) < .34) {
        let moved = passage ? { a, b } : room.core ? walkCore(room,at,da,db) : walkAisle(room,at.a,at.b,da,db);
        if (view?.privateRoom) moved.b=Math.max(PLAYER_RADIUS,moved.b);
        if (!this.room && view?.closed) moved.b=Math.min(moved.b,-.01);
        // A brush can leave the shoulder just outside the handle.
        // Ease back within the jamb while the player is walking straight
        // in. Leave oblique feet and anyone passing on the sidewalk alone.
        if (passage && approaching && b<=-PLAYER_RADIUS) {
          const limit=DOOR/2-PLAYER_RADIUS+(-b-PLAYER_RADIUS)*.74;
          const shift=Math.min(db*.86,Math.max(0,Math.abs(across)-limit));
          moved.a-=Math.sign(across)*shift;
        }
        if (passage && Math.abs(b) < PLAYER_RADIUS) {
          const gap = DOOR / 2 - Math.sqrt(PLAYER_RADIUS ** 2 - b ** 2);
          moved.a = clamp(a + skew * b, -gap, gap) - skew * b;
        }
        if (passage && approaching) {
          const acrossStep=moved.a-at.a+skew*db;
          const budget=Math.hypot(da+skew*db,db);
          const scale=budget/Math.hypot(acrossStep,db);
          if(scale<1){
            moved.a=at.a+(moved.a-at.a)*scale;
            moved.b=at.b+db*scale;
          }
        }
        let [x, z] = roomPoint(room, moved.a, moved.b);
        if(view && (view.plan===room || room.place && view.plan?.place?.id===room.place.id)){
          const contact={};
          if(!room.core || Math.abs(player.y-view.floor)<.78)[x,z]=clipRoomWalk(view,player,x,z,contact);
          if(contact.person){
            if(!contact.person.reservedSpace)this._bumpPerson(contact);
            moved=roomLocal(room,x,z);
          }
          view.door?.push(at.a + skew*at.b,at.b,moved.a + skew*moved.b,moved.b,PLAYER_RADIUS,dt);
        }
        player.speed = Math.hypot(x - player.x, z - player.z) / dt;
        Object.assign(player, { x, z });
        const floor = moved.b < 0 ? undefined : room.core ? (view?.floor??room.floor)+coreLevel(room,moved) :
          view?.walkFloor?.(at,moved,this) ?? view?.floor ?? this.room?.floor ?? player.y;
        if (floor !== undefined && player.grounded !== false) player.y = floor;
        this._fall(player, dt, jumping, floor);
        if (!this.room && moved.b >= 0) this.enterRoom(room, moved);
        if (this.room) {
          this.room.a = moved.a; this.room.b = moved.b;
          if (moved.b < 0) this.leaveRoom();
        }
        return;
      }
    }
    let next = this._resolvePosition(player.x + player.velocityX * dt, player.z + player.velocityZ * dt, PLAYER_RADIUS, null, player, true, dt);
    const platforms=this.streetObjects.platforms;
    const takingOff=jumping || this._footJump?.takeoff<=this.elapsed+1e-10;
    if(player.grounded && !supportCar){
      const support=platforms.floor(player.x,player.z,player.y);
      const deck=support?.deck;
      if(deck?.guard && Math.abs(support.elevation-player.y)<.24){
        if(!takingOff)platforms.limit(deck,next,player);
        else if(deck.kind==='escape' && platforms.stayOnEscape(support,player,input))this._escapeJump=support;
      }
    }
    if(this._escapeJump)this._escapeJump=platforms.jumpStep(this._escapeJump,next,player);
    // On a vehicle, follow the shell beneath the feet. Its side collider spans
    // the entire cabin and would push a walker on the windshield out to the road.
    if (supportCar) {
      const top = carTop(supportCar,next.x,next.z,.12);
      if (top !== null && top > player.y + STEP_DROP) {
        next.x = player.x; next.z = player.z;
        player.velocityX = player.velocityZ = 0;
      }
    }
    const carHit = this._nearCar(next.x, next.z, PLAYER_RADIUS, player.standing?.id, player.y);
    // High enough to be on it or over it, a car is not in the way.
    if (carHit && !feetClearCar(carHit,next.x,player.y,next.z)) {
      next = this._resolvePosition(next.x + carHit.nx * (carHit.depth + 0.001), next.z + carHit.nz * (carHit.depth + 0.001), PLAYER_RADIUS, null, player, true);
      const {nx,nz,car}=carHit, closing=-(player.velocityX*nx+player.velocityZ*nz);
      if(closing>0){player.velocityX+=nx*closing;player.velocityZ+=nz*closing;}
      if(closing>4.8 && !(player.bumpUntil>this.elapsed)){
        this.rockVehicle(car,-nx,-nz,closing);
        player.x=next.x;player.z=next.z;player.bumpUntil=this.elapsed+.7;
        this.pushPlayer(nx*closing*.26,nz*closing*.26,{fall:closing>7.4,lift:.25,rest:.18});
        return;
      }
    }
    player.speed = Math.hypot(next.x - player.x, next.z - player.z) / dt;
    if (next.hit) {
      if(next.hit.person)this._bumpPerson(next.hit);
      const inward = player.velocityX * next.hit.nx + player.velocityZ * next.hit.nz;
      if (inward < -3.4 && player.grounded && !(player.bumpUntil>this.elapsed) &&
          ['building','prop','bicycle'].includes(next.hit.kind)) {
        const {nx,nz}=next.hit;
        player.x=next.x;player.z=next.z;player.bumpUntil=this.elapsed+.7;
        this.pushPlayer(-nx*inward*.28,-nz*inward*.28,{fall:inward < -7.4,lift:.16,rest:.2});
        return;
      }
      if (inward < 0) { player.velocityX -= inward * next.hit.nx; player.velocityZ -= inward * next.hit.nz; }
    }
    const column=this.city.waterColumn?.(next.x,next.z,player);
    if (player.water && !column) {
      if(reachBank(this,next,PLAYER_RADIUS))return;
      player.speed=player.velocityX=player.velocityZ=0;
      return swimStep(this,player.water,input,dt);
    }
    player.x = next.x;
    player.z = next.z;
    if(column && !player.standing){
      if(player.water)return swimStep(this,column,input,dt);
      // The water surface is a crossing, never a hard landing. Preserve
      // the actual downward speed for the plunge and splash.
      if(player.grounded && jumping)player.vy=JUMP_SPEED;
      player.grounded=false;
      player.transportId=null;
      player.vy=Math.max(-32,(player.vy||0)-GRAVITY*dt);
      player.y+=player.vy*dt;
      player.airGap=Math.max(0,player.y-column.level);
      if(player.vy<=0 && player.y<=column.level+.05)swimStep(this,column,input,dt);
      return;
    }
    this._fall(player, dt, jumping);
    if(player.grounded || player.reaction)this._escapeJump=null;
    if(player.vy>0 && player.grounded===false){
      const limit=this.streetObjects.platforms.ceiling(player.x,player.z,player.y)-(player.height||1.76);
      if(player.y>limit && limit>=player.y-player.vy*dt-.04){
        player.y=limit;player.vy=0;
      }
    }
  }

  /** Jump, step down a curb, or fall off a ledge. Grounded feet are seated by updateGrounding. */
  _fall(player, dt, jumping, roomFloor) {
    const surface = roomFloor !== undefined ? { elevation: roomFloor } : this._footSurface(player.x, player.z, {
      referenceHeight: Number.isFinite(player.y) ? player.y : 0,
      mode: 'walk',
      transportId: player.transportId || null,
    });
    let ground = Number.isFinite(surface?.elevation) ? surface.elevation : (this._sampleSurface ? null : 0);
    // A vehicle roof can also carry the feet. Never let an overhead
    // bus lift a pedestrian from another level of a viaduct.
    const stood=player.standing;
    const under = roomFloor === undefined && this.moves && Number.isFinite(player.y) ? busUnder(this,player.x,player.z,player.y) || carUnder(this, player.x, player.z, player.y) : null;
    if (under && (ground === null || under.top > ground)) ground = under.top;
    else if (player.grounded !== false) player.standing = null;
    const onFoot=player.mode==='walk' && !player.water;
    const timing=this._footJump;
    // Only stepping off a surface earns grace. A deliberate jump, a
    // vault, a tumble or a dismount cannot be turned into a double jump.
    const late=jumping && timing?.ledge && player.vy<=0;
    if (player.grounded !== false || late) {
      if(timing?.takeoff<=this.elapsed+1e-10)jumping=true;
      if(jumping || !timing?.takeoff)this._footJump=null;
      if (under && ground === under.top && !jumping && Math.abs(ground - player.y) <= STEP_DROP) {
        player.y = ground;
        if (player.standing?.id !== under.car.id) player.standing = under.car.bus ? busStance(under.car) : { id: under.car.id, x: under.car.x, z: under.car.z, angle:under.car.angle };
      }
      if (jumping) {
        if(stood?.bus)leaveBus(player,stood);
        const rail=!this._escapeJump && surface?.deck?.guard && ground===surface.elevation ? surface.deck.guard:0;
        player.vy = player.mode === 'skate' ? (player.board.takeoff||3.25) :
          rail ? Math.max(JUMP_SPEED,Math.sqrt(2*GRAVITY*(rail+.15))) : JUMP_SPEED;
        player.grounded = false;
        player.y = (Number.isFinite(player.y) ? player.y : ground || 0) + player.vy * dt;
        player.airGap=ground===null?null:player.y-ground;
        return;
      }
      if (ground !== null && Number.isFinite(player.y) && ground < player.y - (player.mode==='skate' ? .095 : STEP_DROP)) {
        if(onFoot)this._footJump={ledge:true,expires:this.elapsed+LEDGE_GRACE};
        if(stood?.bus)leaveBus(player,stood);
        player.grounded = false;
        player.transportId = null;
        player.vy = player.mode==='skate' ? -Math.tan(player.board.pitch)*player.speed :
          Math.min(0,player.vy || 0);
        player.vy-=GRAVITY*dt;
        player.y += player.vy * dt;
        player.airGap=player.y-ground;
      }
      return;
    }
    if(onFoot && jumping && player.vy<=0)this._footJump={buffered:true,expires:this.elapsed+LANDING_BUFFER};
    player.vy = Math.max(-32, (player.vy || 0) - GRAVITY * dt);
    player.y = (Number.isFinite(player.y) ? player.y : 0) + player.vy * dt;
    player.airGap=ground===null?null:Math.max(0,player.y-ground);
    if(player.mode==='walk' && !player.water && ground!==null && player.vy < -7 && player.y>ground+.25 &&
        player.vy**2+2*GRAVITY*(player.y-ground)>HARD_LANDING**2){
      this.pushPlayer(player.velocityX,player.velocityZ,{fall:true,rest:.4,impact:-player.vy});
      if(player.reaction)beginDrop(player.reaction,player.y-ground);
      return;
    }
    if (ground === null || player.vy > 0 || player.y > ground) return;
    const impact = -player.vy;
    this._footJump=this._footJump?.buffered && impact<7.5
      ? {takeoff:this.elapsed+PLANT_TIME,expires:this.elapsed+PLANT_TIME+FIXED_STEP}
      : null;
    player.y = ground;
    player.vy = 0;
    player.grounded = true;
    player.transportId = surface?.transportId || null;
    player.standing = under && ground === under.top ? under.car.bus ? busStance(under.car) :
      { id: under.car.id, x: under.car.x, z: under.car.z, angle:under.car.angle } : null;
    // A whole plant and push-off can fit between two rendered frames.
    // Preserve the impact speed and contact point for pose, sound and camera.
    if(onFoot && impact>1.2){
      player.touchdown={age:0,impact,x:player.x,y:ground,z:player.z,metal:Boolean(player.standing),
        floor:this.room ? this.room.finish?.floor==='wood'?'wood':'tile' : null};
    }
    if(player.airCarry && player.standing?.id===player.airCarry.id){
      player.velocityX-=player.airCarry.x;player.velocityZ-=player.airCarry.z;
    }
    player.airCarry=null;
    if (impact > FALL_HURT) {
      this._fallDamage(impact);
      if (impact > 13) this.pushPlayer(player.velocityX*.75,player.velocityZ*.75,{fall:true,rest:.4,impact});
      else player.slide = Math.max(player.slide || 0, 0.35);
    }
  }

  _fallDamage(impact){
    if(impact<=FALL_HURT)return;
    this.health = Math.max(0, this.health - (impact - (FALL_HURT - 1)) * 3.5);
    if (this.health <= 0) this._downed = 'fall';
    else this._say(impact > 16 ? 'That was a bad fall.' : 'You landed hard.');
  }

  _drive(input, dt) {
    const car = this.cars.find(item => item.id === this.player.vehicleId);
    if (!car) { this.reset(); return; }
    if(car.flood)return;
    const previousAngle = car.angle;
    if (car.destroyed) resetVehicleDynamics(car);
    else {
      const factor = car.burningSince != null || car.damage >= 1 ? 0 : 1 - Math.max(0, (car.damage || 0) - .45) * 1.4;
      stepVehicleDynamics(car, factor === 1 || car.speed * input.forward < 0 ? input : { ...input, forward: input.forward * factor }, dt, this.roadWetness);
    }
    const next = this._resolvePosition(car.x + car.velocityX * dt, car.z + car.velocityZ * dt, CAR_RADIUS, car.angle, car, false, dt);
    if (next.hit) {
      const approach = -(car.velocityX * next.hit.nx + car.velocityZ * next.hit.nz);
      const loadingBoundary = next.hit.kind === 'boundary' || next.hit.kind === 'loading' || next.hit.kind === 'water' || next.hit.kind === 'surface';
      if (approach > 0.3) {
        // Lateral impacts count too. Loading and geographic limits never cause
        // damage or heat, and must not store motion that launches after loading.
        if (!loadingBoundary) this._impact(approach, 'building');
        else if (this.elapsed - this._lastBoundaryNotice > 6) {
          this._lastBoundaryNotice = this.elapsed;
          this._say(next.hit.kind === 'loading' ? 'Loading the next streets. Please wait.' : next.hit.kind === 'water' ? 'Water ahead. Stay on the mapped shore or road.' : next.hit.kind === 'surface' ? 'Deck edge. Stay on the supported road.' : 'New York City map edge.', 4);
        }
      }
      const inward = Math.max(0, approach);
      // Missing coverage rejects the entire pose. Rolling back only position
      // could leave the rotated front or rear capsule inside an unloaded tile.
      if (next.hit.kind === 'loading' || next.hit.kind === 'surface') car.angle = previousAngle;
      if (loadingBoundary) stopVehicleRotation(car);
      else if (inward > 0) {
        const tangent=car.velocityX*next.hit.nz-car.velocityZ*next.hit.nx;
        const impulse=collisionImpulse(car,null,next.hit,inward,tangent,false);
        car.velocityX += impulse.x;
        car.velocityZ += impulse.z;
        car.yawRate=clamp(car.yawRate+impulse.yaw,-1.35,1.35);
        commitVelocity(car);
      }
    }
    car.x = next.x;
    car.z = next.z;
    const collision = this._vehicleHit(car);
    if (collision) {
      const other = collision.car, loose = other._loose > 0;
      const otherX = loose ? other.velocityX : Math.sin(other.angle) * (other.speed||0);
      const otherZ = loose ? other.velocityZ : Math.cos(other.angle) * (other.speed||0);
      const relativeSpeed = Math.max(0, -((car.velocityX - otherX) * collision.nx + (car.velocityZ - otherZ) * collision.nz));
      this.onVehicleContact?.('crash',car,collision.car,relativeSpeed);
      impactVehicle(car, relativeSpeed*collisionLoad(car,collision.car), collision.nx, collision.nz, this.elapsed, collision);
      const corrected = this._resolvePosition(car.x + collision.nx * (collision.depth + 0.01), car.z + collision.nz * (collision.depth + 0.01), CAR_RADIUS, car.angle, car);
      car.x = corrected.x;
      car.z = corrected.z;
      const approach=-(car.velocityX*collision.nx+car.velocityZ*collision.nz);
      this._impact(relativeSpeed,other.type==='police'?'police':'vehicle',car,approach>Math.max(3,relativeSpeed*.55));
      if(car.controlled)this._bumped(other,relativeSpeed);
      // Transfer momentum along the normal. The tire and panel friction impulse
      // is bounded so a sideswipe can carry on along the struck car.
      const movable = !collision.bus && !other.destroyed && (loose || relativeSpeed >= 4.5);
      const tangent = (car.velocityX-otherX)*collision.nz - (car.velocityZ-otherZ)*collision.nx;
      const impulse = collisionImpulse(car,other,collision,relativeSpeed,tangent,movable);
      let velocityX = car.velocityX + impulse.x;
      let velocityZ = car.velocityZ + impulse.z;
      if (corrected.hit) {
        // A vehicle can push us against a wall or a streaming limit. Keep the
        // corrected position and velocity consistent within this same tick.
        if (corrected.hit.kind === 'loading' || corrected.hit.kind === 'boundary' || corrected.hit.kind === 'water' || corrected.hit.kind === 'surface') {
          velocityX = 0; velocityZ = 0;
        } else {
          const inward = Math.min(0, velocityX * corrected.hit.nx + velocityZ * corrected.hit.nz);
          velocityX -= corrected.hit.nx * inward; velocityZ -= corrected.hit.nz * inward;
        }
      }
      const reverse = {...collision,nx:-collision.nx,nz:-collision.nz};
      if(!collision.bus)impactVehicle(other,relativeSpeed*collisionLoad(other,car),reverse.nx,reverse.nz,this.elapsed,collision);
      if (movable && relativeSpeed>0) this._shove(other,otherX,otherZ,collisionImpulse(other,car,reverse,relativeSpeed,tangent));
      if (corrected.hit) stopVehicleRotation(car,velocityX,velocityZ);
      else {
        car.velocityX=velocityX; car.velocityZ=velocityZ;
        car.yawRate=clamp(car.yawRate+impulse.yaw,-1.35,1.35);
        commitVelocity(car);
      }
    }
    carWater(this,car);
    Object.assign(this.player, { x: car.x, z: car.z, angle: car.angle, speed: car.speed, velocityX: car.velocityX, velocityZ: car.velocityZ, vy: 0, grounded: true });
  }

  /**
   * What being driven into does to a car: it is dented by how hard, and hit
   * hard enough it is shoved off its line and turned, to roll to a stop where
   * it will. Whoever was driving it sits a while before going on, and a car
   * hit too often does not go on at all.
   */
  _shove(car,vx,vz,impulse) {
    const moving=Boolean(car._edge) && !car.parked && !car._kerb;
    if (!car.controlled && !(car._loose>0)) resetVehicleDynamics(car);
    car.velocityX=vx+impulse.x;
    car.velocityZ=vz+impulse.z;
    if (car.controlled) {
      car.yawRate=clamp(car.yawRate+impulse.yaw,-1.35,1.35);
      commitVelocity(car);
      return;
    }
    car.speed=Math.hypot(car.velocityX,car.velocityZ);
    car._spin=clamp((car._spin || 0)+impulse.yaw,-1.7,1.7);
    car._loose=2.4;
    if (moving || car._shoved) {
      car._shoved=true;
      car._restUntil=this.elapsed+5+(car.damage || 0)*9;
    }
  }

  /** The player's car loses some of its speed to something soft it has hit. */
  brush(factor) {
    const car = this.player.mode === 'drive' && this.cars.find(item => item.id === this.player.vehicleId);
    if (car) stopVehicleRotation(car, car.velocityX * factor, car.velocityZ * factor);
  }

  /** A car that was knocked off the road and has sat long enough goes on its way, if it still can. */
  _recover(car) {
    if (car.damage >= 1) { car._shoved = false; car._wrecked = true; car._edge = null; car._route = []; return; }
    if (this.elapsed < car._restUntil || distance(car, this.player) < 5) return;
    car._shoved = false; car.parked = false;
    this.police._rebind(car);
  }

  _impact(speed, kind, at = this.player, atFault = true) {
    if (this._impactCooldown > 0 || speed < 4) return;
    this._impactCooldown = 0.8;
    this.health = Math.max(0, this.health - Math.max(1, (speed - 3) * 0.75));
    if(!atFault)return;
    const location={x:at.x,y:at.y,z:at.z};
    if(kind==='police'&&speed>=8)this.offence('ramPatrol',{...location,message:'You rammed a patrol car.'});
    else if(kind==='vehicle'&&speed>=10)this.offence('collision',{...location,severity:speed/10,message:'A serious collision was reported.'});
    else if(kind!=='police'&&kind!=='vehicle'&&speed>=15)this.offence('reckless',{...location,message:'Dangerous driving was reported.'});
  }

  _pickNextEdge(car,edge=car._edge,approachLane=car._lane||0) {
    if (car.hired) return car._route.shift() || null;
    if (car._response?.turns.has(edge))return car._response.turns.get(edge);
    if (car.type === 'police' && this.police.responding(car) && car._route.length) {
      const next = car._route.shift();
      if (next.from.id === edge.to.id) return next;
      car._route = [];
    }
    let options = edge.to.edges.filter(option => option.to.id !== edge.from.id);
    if (!options.length) return edge.to.edges[0] || null;
    // At a narrow fork the opposite carriageway or tunnel ramp can
    // share a node with the approach. Prefer a forward route over an
    // almost complete reversal. Keep the only way out of a cul-de-sac.
    if(options.length>1){
      const onward=options.filter(next=>Math.abs(turnDelta(edge.angle,next.angle))<=2.5);
      if(onward.length)options=onward;
    }
    if(options.length>1){
      const through=options.filter(next=>next.to.edges.length || next.length>=12);
      if(through.length)options=through;
    }
    // Nobody turns into a block that a standing car has shut, if there is another way.
    const open = options.filter(option => !(this.elapsed - option._blockedAt < BLOCK_MEMORY));
    if (open.length) options = open;
    // Where there are several lanes a turn is made from the lane on that side,
    // and the lanes between carry on. A patrol goes where it likes.
    if (edge.lanes > 1 && car.type !== 'police') {
      const lane = Math.min(approachLane, edge.lanes - 1), last = lane === edge.lanes - 1;
      const right = edge.step < 0 ? lane === 0 : last, left = edge.step < 0 ? last : lane === 0;
      const lawful = options.filter(option => { const turn = turnDelta(edge.angle, option.angle); return Math.abs(turn) < STRAIGHT_ON || (turn < 0 ? right : left); });
      if (lawful.length) options = lawful;
    }
    // As rush hour ends, send surplus traffic toward the edge of the visible
    // area. Cars can then retire out of sight even when queues move slowly.
    if (this._trafficSurplus > 0 && car.type !== 'police') {
      return options.reduce((best, next) => distance(next.to,this.player) > distance(best.to,this.player) ? next : best);
    }
    let total = 0;
    const weighted = options.map(option => {
      const turn = Math.abs(turnDelta(edge.angle, option.angle));
      // Most traffic goes straight on, and more of it turns onto a wide street than off one.
      const weight = (turn < 0.25 ? 3 : 1) * clamp(finite(option.road.width, 10) / finite(edge.road.width, 10), .5, 2.5);
      total += weight;
      return { edge: option, weight };
    });
    let pick = this._random() * total;
    for (const option of weighted) { pick -= option.weight; if (pick <= 0) return option.edge; }
    return options[0];
  }

  _atBoundary(point, margin = 5) {
    return point.x < this.bounds.minX + margin || point.x > this.bounds.maxX - margin || point.z < this.bounds.minZ + margin || point.z > this.bounds.maxZ - margin;
  }

  _recycleTraffic(car) {
    if(car._response || car._crewOut || car._abandoned || car.type==='police' &&
       (car.siren || this.police.responding(car)) && distance(car,this.player)<this._joinDistance(car))return false;
    if (distance(car, this.player) < 95) return false;
    // Once the game has said how much traffic there should be, it is kept near the player.
    if (this._trafficMix) return distance(car,this.player)>=this._joinDistance(car)+this._trafficFocus().buffer && this._joinTraffic(car);
    // The OSM extract clips streets at its borders. Let cars leave and enter
    // outside the player's view so finite one-way streets do not fill with
    // permanently stopped traffic. Both locations remain on legal road lanes.
    let entrances = this._graph.edges.filter(edge => this._atBoundary(edge.from, 8) && !this._atBoundary(edge.to, 8));
    if (!entrances.length) entrances = this._graph.edges.filter(edge => edge.length > 20);
    for (let i = 0; i < Math.min(30, entrances.length * 2); i++) {
      const edge = entrances[Math.floor(this._random() * entrances.length)];
      const point = this._lanePoint(edge, clamp(9 / edge.length, 0.15, 0.75));
      if (distance(point, this.player) < 120 || this._carContact(point.x, point.z, edge.angle) || this._nearCar(point.x, point.z, 6, car.id)) continue;
      Object.assign(car, { x: point.x, z: point.z, y: undefined, transportId: null, angle: edge.angle, speed: car._cruise * 0.6, _edge: edge, _route: [], _stuckTime: 0, _bypass:null, _jam:0, _contactUntil:0, _retryPass:0, _steering: 0, _shiftHold: 0, _yellowEdge: null, _merge: null, _turn: null, _nextTurn: null, _finishingTurn: null, _tree: null, _treeScan: 0, indicator: 0, _launchDelay: 0, _halted: null });
      resetVehicleDynamics(car, car.speed);
      return true;
    }
    return false;
  }

  _mergeClear(car, edge, to, station) {
    const center = this._lanePoint(edge, station, to);
    const sin = Math.sin(edge.angle), cos = Math.cos(edge.angle);
    for (const other of this.cars) {
      if (other === car) continue;
      // A car joining this very carriageway may still await its first wheel-height sample.
      const sameRoad = other._edge === edge && (!Number.isFinite(other.y) || !Number.isFinite(car.y));
      if (!sameRoad && !trafficAtHeight(other, car.y)) continue;
      const dx = other.x - center.x, dz = other.z - center.z;
      const along = dx * sin + dz * cos;
      const separation = ((car.identity?.asset?.design?.L ?? 4.6) + (other.identity?.asset?.design?.L ?? 4.6)) / 2 + 2.5;
      if (along > separation + 2 || along < -separation - 1.2 * Math.abs(other.speed)) continue;
      // A driver who has started crossing already occupies the destination lane.
      const entering = other._edge === edge && other._merge?.committed && other._lane === to;
      if (entering || Math.abs(dx*cos - dz*sin) < 2.2) return false;
    }
    return true;
  }

  planShopStops(spaces, stores) {
    if (!spaces.length || !stores.length) return;
    const reserved=new Set(this.cars.map(car=>car.errand?.space.id??car.cabBay?.space.id));
    for (const car of this.cars) {
      const edge=car._edge;
      if (!edge || car.errand || car.finishedErrand || car.type!=='sedan' || car.parked || car.controlled ||
          car.hired || car.burningSince!=null || !hasDriver(car) || !motorist(car).shops ||
          car._merge || distance(car,this.player)>80 || Math.abs(turnDelta(car.angle,edge.angle))>.2) continue;
      const sin=Math.sin(edge.angle), cos=Math.cos(edge.angle);
      for (const space of spaces) {
        const dx=space.x-car.x, dz=space.z-car.z, ahead=dx*sin+dz*cos, side=dx*cos-dz*sin;
        if (ahead<10 || ahead>30 || Math.abs(side)<1.9 || Math.abs(side)>5 ||
            Math.abs(turnDelta(space.angle,edge.angle))>.2 || distance(car,edge.to)<ahead+10 ||
            reserved.has(space.id) || this._nearCar(space.x,space.z,3.5,car.id,car.y)) continue;
        const shop=stores.find(shop=>distance(space,shop)<13 && Math.abs(shop.y-car.y)<1.5 &&
          (space.x-shop.x)*shop.nx+(space.z-shop.z)*shop.nz>1 &&
          (shop.nx*cos-shop.nz*sin)*Math.sign(side)<-.65);
        if (!shop) continue;
        car.errand={space,shop,phase:'approach',side:Math.sign(side),since:this.elapsed};
        reserved.add(space.id);
        break;
      }
    }
  }

  _leaveParking(car) {
    const trip=car.errand||car.cabBay;
    trip.boardedAt ??= this.elapsed;
    const waiting=this.elapsed-trip.boardedAt;
    car.indicator=waiting % .8 < .4 ? -trip.side : 0;
    if (waiting<.8) return;
    const edge=car._edge;
    if (!edge) return;
    const station=closestOnSegment(car.x,car.z,edge.from.x,edge.from.z,edge.to.x,edge.to.z).t;
    if (!this._mergeClear(car,edge,car._lane||0,station)) return;
    car.parked=false;
    if(car.cabBay)car.cabBay=null;
    else {car.errand=null;car.finishedErrand=true;}
  }

  _driverHorn(car, startled = false) {
    if (this.elapsed < (car.hornUntil ?? -1) || distance(car,this.player)>60) return;
    const driver = motorist(car);
    const waiting = car.blockedForHorn || 0;
    const impatient = driver.confronts || driver.patience < 7.5;
    let gesture = impatient ? 'impatient' : startled || driver.patience < 10 ? 'ordinary' : 'courteous';
    if (waiting > driver.patience + 10) {
      gesture = impatient ? 'insistent' : driver.patience < 10 ? 'impatient' : 'ordinary';
    }
    car.hornUntil = this.elapsed + (impatient ? 12 : 18);
    this.moveEvents.push({kind:'driverHorn',car,gesture,at:this.elapsed,x:car.x,z:car.z,y:car.y});
  }

  _traffic(car, dt,drivers,index) {
    if (!car._edge) return;
    car.siren = car.type==='police' ? this.police.responding(car) :
      Boolean(car.unit==='medical' && car._response && !car._response.brake);
    if(car._bypass && driveDetour(this,car,dt))return;
    car._wait = Math.max(0, car._wait - dt);
    let edge = car._edge, lane = car._lane || 0;
    let end = this._lanePoint(edge, 1, lane);
    let projection = this._laneProjection(edge,lane,car);
    if (!car.hired && this._atBoundary(edge.to) && distance(car,end)<7 && this._recycleTraffic(car)) return;
    // Pick the exit on approach so the signal and entry speed match the
    // turn the driver actually takes. Hired cars already have a booked route.
    const guided=!car.siren && !car.rideHurry && !car._ridePlan?.offset;
    let terminal=car.hired?!car._route.length:!edge.to.edges.length;
    let turn=planTrafficTurn(this,car,edge,lane,end,guided);
    const preview=car._nextTurn;
    let arc=guided && ((car._finishingTurn?.edge===edge && car._finishingTurn.arc) || preview?.arc || turn?.arc);
    const station=arc?cornerStation(arc,car):0;
    const rounded=arc && turn?.arc===arc;
    const reachedEnd=rounded?station>=arc.length*.5:distance(car,end)<(projection.t>.96?5:2.8);
    if(!terminal && (reachedEnd || (arc && arc===preview?.arc && station>=arc.length*.41))){
      const next = !car.hired && turn ? turn.next : this._pickNextEdge(car);
      car._turn = null;
      if(turn && turn.next===next && (turn.arc || Math.abs(turn.angle)>=STRAIGHT_ON)){
        const side=Math.abs(turn.angle)>=STRAIGHT_ON?Math.sign(turn.angle):0;
        car._finishingTurn={edge:next,side,since:turn.since,arc:turn.arc};
      }
      if((!rounded || turn.next!==next) && arc!==preview?.arc)arc=null;
      turn = null;
      if (next) {
        if(car._yellowEdge!==(next.approach?.edge.id??next.id))car._yellowEdge=null;
        lane = car._lane = this._laneOnto(edge, next, lane);
        edge = car._edge = next;
        terminal=car.hired?!car._route.length:!edge.to.edges.length;
        end = this._lanePoint(edge, 1, lane);
        projection = this._laneProjection(edge,lane,car);
      }
    }
    if (car._merge?.edge !== edge || car.siren) car._merge = null;
    const lookAhead=guided?Math.max(3.09,2.26+Math.abs(car.speed)*.303):Math.max(3.5,Math.abs(car.speed)*.7);
    const target=this._lanePoint(edge,clamp(projection.t+lookAhead/edge.length,0,1),lane);
    if(arc && (arc!==preview?.arc || station+lookAhead>0)){
      // On an unmodified street the turn's tangents are the lane.
      // Where the kerb curves, blend onto each tangent only at the junction.
      const at=station+lookAhead, gap=Math.max(-at,at-arc.length);
      if(!edge.kerbFit || gap<=0)cornerTarget(arc,at,target);
      else if(gap<5){
        const x=target.x,z=target.z,t=gap/5,weight=t*t*(3-2*t);
        cornerTarget(arc,at,target);
        target.x+=(x-target.x)*weight;
        target.z+=(z-target.z)*weight;
      }
    }
    let parkingSpeed=Infinity;
    const errand=car.errand||car.cabBay;
    if (errand?.phase==='approach') {
      const {space}=errand, sin=Math.sin(edge.angle),cos=Math.cos(edge.angle);
      const remaining=(space.x-car.x)*sin+(space.z-car.z)*cos;
      if (remaining < -.7 || this.elapsed-errand.since>32 || this._nearCar(space.x,space.z,2.4,car.id,car.y)) {
        if(car.cabBay)car.cabBay=null;
        else car.errand=null;
      } else if (distance(car,space)<.65 && car.speed<.45) {
        car.angle=space.angle; car.parked=true; car.finishedErrand=!!car.errand; car.onPhone=false;
        resetVehicleDynamics(car); errand.phase='parked'; car.indicator=0;
        return;
      } else {
        const shift=(space.x-target.x)*cos-(space.z-target.z)*sin;
        const blend=clamp((20-remaining+lookAhead)/16,0,1);
        target.x+=cos*shift*blend; target.z-=sin*shift*blend;
        parkingSpeed=Math.min(4,Math.max(0,remaining)*.9);
      }
    }
    const ridingFast=car.hired && (car.rideHurry || car._ridePlan?.offset);
    const rideLimit=ridingFast?steerHiredCab(this,car,edge,lane,projection,target):Infinity;
    // A patrol held up behind traffic goes round it on the wrong side of the road.
    if (car._passing > 0) { car._passing -= dt; target.x += Math.cos(edge.angle) * 2.7; target.z -= Math.sin(edge.angle) * 2.7; }
    // Leave room for the front wheels to steer around a trunk or pole
    // before contact. A blocked nose cannot pivot the whole body free.
    if(!car._tree && this.streetObjects.grid.size && guided && !errand && !(car._treeScan>this.elapsed)){
      car._treeScan=this.elapsed+.232;
      const range=Math.min(18,8+car.speed,edge.length*(1-projection.t));
      car._tree=this.streetObjects.laneObstacle(car.x,car.z,car.y,Math.sin(edge.angle),Math.cos(edge.angle),range,CAR_RADIUS);
    }
    let treeLimit=Infinity;
    if (car._tree) {
      const {body,side}=car._tree, dx=Math.sin(edge.angle), dz=Math.cos(edge.angle);
      const along=(body.x-car.x)*dx+(body.z-car.z)*dz;
      if(along < -3 || body.loaded===false || body.pose || Math.hypot(body.x-car.x,body.z-car.z)>19) car._tree=null;
      else {
        const offset=(body.x-target.x)*dz-(body.z-target.z)*dx + side*(CAR_RADIUS+body.radius+.65);
        const blend=clamp((12-along)/5,0,1);
        target.x+=dz*offset*blend;target.z-=dx*offset*blend;
        treeLimit=Math.sqrt(8.4+5.1*Math.max(0,along-5.6));
      }
    }
    const desiredAngle = Math.atan2(target.x - car.x, target.z - car.z);
    const delta = turnDelta(car.angle, desiredAngle);
    const curvature=guided?guideTraffic(car,target,delta,dt):0;
    if(!guided)car.angle+=clamp(delta,-1.9*dt,1.9*dt);
    const pace=car._pace??.5,wet=clamp(this.roadWetness,0,1);
    let desiredSpeed=guided?Math.min(car._cruise,Math.sqrt((2.63+.64*pace)/Math.max(.001,Math.abs(curvature)))):
      (car.siren && car.type==='police'?this.police.cruise():car._cruise)/(1+Math.abs(delta)*1.8);
    if(arc && station<arc.length-1){
      const entry=(2.01+.77*pace)*arc.r;
      desiredSpeed=Math.min(desiredSpeed,Math.sqrt(entry+3.85*Math.max(0,-station-2.45)));
    }else if(turn && Math.abs(turn.angle)>=STRAIGHT_ON){
      const entrySpeed = 3.5 + pace;
      const room = Math.max(0,(1-projection.t)*edge.length - 4);
      desiredSpeed = Math.min(desiredSpeed,Math.sqrt(entrySpeed**2 + 3.6*room));
    }
    if(guided)desiredSpeed*=1-wet*(.155-.042*pace);
    desiredSpeed=Math.min(desiredSpeed,parkingSpeed,rideLimit,treeLimit);
    if (car._wait > 0 || car.siren && car._sceneBrake) desiredSpeed = 0;
    // Signals and stop signs. A patrol answering a call goes through.
    const glance = car.type === 'police' || car.hired || car._response || car.errand ? -1 : phoneGlance(car,this.elapsed);
    car.onPhone = glance >= 0;
    const halfLength = (car.identity?.asset?.design?.L ?? 4.6) / 2;
    // Stop the nose just short of the actual end of the booked route
    // or one-way street. Keep moving while the brakes shed speed.
    if(terminal){
      const room=Math.max(0,distanceToEnd(car,edge,end)-halfLength-.34);
      if(!car.hired && room<.65 && car.speed<.3 && this._recycleTraffic(car))return;
      desiredSpeed=Math.min(desiredSpeed,Math.sqrt(4.7*room+1)-1,room*1.1);
    }else if(arc && arc===turn?.arc && (car.hired?car._route.length===1:!turn.next.to.edges.length)){
      const beyond=(turn.next.to.x-arc.bx)*arc.vx+(turn.next.to.z-arc.bz)*arc.vz;
      const room=Math.max(0,arc.length-station+beyond-halfLength-.34);
      desiredSpeed=Math.min(desiredSpeed,Math.sqrt(4.7*room+1)-1);
    }
    const control=junctionSpeed(this,car,edge,lane,end,pace,halfLength);
    desiredSpeed=Math.min(desiredSpeed,control);
    // Gunfire in the street. A driver heading into it stops well short of it and gets down behind the wheel; one
    // level with it or already past puts their foot down. A patrol is on its way to it, and a cab is on its fare's clock.
    const shots=this.gunfire;
    let ducking=0;
    // Shot in the arm and still at the wheel: head down and foot down, whatever is going on round them.
    const hurt=car.panicUntil>this.elapsed;
    if(hurt){ducking=1;desiredSpeed*=1.55;}
    if(!hurt && shots && this.elapsed<shots.until && car.type!=='police' && !car.hired && !car.errand){
      const gx=shots.x-car.x, gz=shots.z-car.z, gap=Math.hypot(gx,gz);
      if(gap<46 && (!Number.isFinite(car.y) || trafficAtHeight(car,shots.y))){
        const ahead=gap>.5?(gx*Math.sin(car.angle)+gz*Math.cos(car.angle))/gap:0;
        // The patient keep a little less distance than the jumpy.
        const short=13+10*(1-motorist(car).patience/13);
        ducking=gap<34?1:.5;
        if(ahead>.4 && gap>11)desiredSpeed=Math.min(desiredSpeed,Math.max(0,(gap-short)*.55));
        else if(ahead<.2)desiredSpeed*=1.3;
      }
    }
    car.duck=clamp((car.duck||0)+clamp(ducking-(car.duck||0),-dt/.9,dt/.25),0,1);
    let leader=null,seenLeader=null,seenLimit=Infinity,yieldRoom=Infinity;
    const distracted = car.onPhone && car.speed > 2;
    const headway=1.68-.36*pace+.56*wet,stoppedGap=2.66-.32*pace;
    const decel=(1.85+.54*pace)*(1-.18*wet);
    const sight=halfLength+4+stoppedGap+Math.max(headway*Math.max(car.speed,desiredSpeed),
      car.speed*(.54+car.speed/(2*decel)));
    const sin = Math.sin(car.angle), cos = Math.cos(car.angle), reach = Math.max(sight + 2, 14 + car.speed * car.speed / 5), level = Number.isFinite(car.y);
    for (const other of drivers?.around(index,reach)??this.cars) {
      if (other === car) continue;
      const dx = other.x - car.x, dz = other.z - car.z;
      if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
      if (level && !trafficAtHeight(other, car.y)) continue;
      const along = dx * sin + dz * cos;
      const across = Math.abs(dx * cos - dz * sin);
      // Treat a signalling neighbour ahead as a prospective leader only if
      // this driver can make room with comfortable braking.
      const request = other._merge;
      if (!car.siren && request?.edge === edge && request.to === lane && along > 0 &&
          !other.controlled && !other.parked && !other.destroyed) {
        const room = along - halfLength - (other.identity?.asset?.design?.L ?? 4.6)/2 - 4;
        if (room >= car.speed * car.speed / 5) desiredSpeed = Math.min(desiredSpeed, room / 2.8);
      }
      // Stay behind a leader on the same curve after it has cleared the
      // straight sight line. A driver leaving this lane for another street
      // can release the queue once the rear bumper is clear.
      const aheadArc=other._finishingTurn?.arc || other._nextTurn?.arc || other._turn?.arc;
      if(arc && aheadArc && arc.ax===aheadArc.ax && arc.az===aheadArc.az &&
          arc.bx===aheadArc.bx && arc.bz===aheadArc.bz){
        const lead=cornerStation(arc,other)-station;
        if(lead>0){
          const gap=lead-halfLength-(other.identity?.asset?.design?.L??4.6)*.5;
          const limit=followingSpeed(gap,Math.max(0,other.speed||0),stoppedGap,headway+.24,decel);
          if(limit<desiredSpeed){desiredSpeed=limit;leader=other;}
          continue;
        }
      }
      if (along > 0 && along < sight && across < 1.95) {
        if(guided && other.parked && car.speed<3.1 && clearsKerb(car,other,arc && station>0?Math.atan2(arc.vx,arc.vz):edge.angle,curvature)){
          desiredSpeed=Math.min(desiredSpeed,2.6);
          continue;
        }
        if(car._merge?.committed && other.parked){
          // The merge already reserved enough room to pull out. A stopped
          // car cannot pivot away from the old lane without rolling first.
          const offset=(other.x-projection.x)*Math.cos(edge.angle)-(other.z-projection.z)*Math.sin(edge.angle);
          if(Math.abs(offset)>2.42){
            desiredSpeed=Math.min(desiredSpeed,2.71);
            continue;
          }
        }
        // From two stars a patrol does not brake for the car it is chasing.
        if (car.type==='police' && car.siren && other.controlled && this.police.rams) continue;
        // Nor, once it has pulled out to pass, for the queue it is squeezing by.
        if (car._passing > 0 && !other.controlled && other.type !== 'police') continue;
        const bumperGap = along - halfLength - (other.identity?.asset?.design?.L ?? 4.6) / 2;
        // Crossing traffic only occupies the lane briefly. Use the longer
        // following interval for a leader travelling in our direction.
        const following = other.parked || Math.cos(other.angle - car.angle) > .7;
        if (!following && along >= 6 + car.speed * .55) continue;
        const lead=other.parked?0:Math.max(0,(other.speed||0)*Math.cos(other.angle-car.angle));
        const limit=following?followingSpeed(bumperGap,lead,stoppedGap,headway,decel)
          : Math.max(0,(along-5)*1.2);
        if (distracted && following && other._edge && !other.controlled && !other.parked) {
          if (limit<seenLimit) {seenLimit=limit;seenLeader=other;}
        }else{
          if(following)yieldRoom=Math.min(yieldRoom,closingRoom(car.speed,lead,bumperGap));
          if(limit<desiredSpeed){desiredSpeed=limit;leader=other;}
        }
      }
    }
    let crossing=null,closest=Infinity;
    const halfWidth=(car.identity?.asset?.design?.W??1.92)*.5;
    for(const bus of this._roadBuses || []){
      const dx=bus.x-car.x,dz=bus.z-car.z;
      if(Math.abs(dx)>reach+BUS_HALF_LENGTH || Math.abs(dz)>reach+BUS_HALF_LENGTH || (level && !trafficAtHeight(bus,car.y)))continue;
      const conflict=crossingBus(car,bus,halfLength,halfWidth);
      if(conflict && conflict.gap<closest){
        closest=conflict.gap;crossing=bus;
        const room=Math.max(0,closest-1.1);
        desiredSpeed=Math.min(desiredSpeed,Math.sqrt(4.6*room+1)-1,room*1.6);
        yieldRoom=Math.min(yieldRoom,room);
      }
      const along=dx*sin+dz*cos,across=Math.abs(dx*cos-dz*sin),turn=bus.angle-car.angle;
      const forward=Math.abs(Math.cos(turn)),side=Math.abs(Math.sin(turn));
      const bumper=along-halfLength-BUS_HALF_LENGTH*forward-BUS_HALF_WIDTH*side;
      if(along<=0 || across>CAR_RADIUS+BUS_HALF_WIDTH*forward+BUS_HALF_LENGTH*side || bumper>=sight)continue;
      const lead=Math.max(0,(bus.speed||0)*Math.cos(turn));
      const limit=followingSpeed(bumper,lead,stoppedGap,headway,decel);
      yieldRoom=Math.min(yieldRoom,closingRoom(car.speed,lead,bumper));
      if(limit<desiredSpeed){desiredSpeed=limit;leader=bus;}
    }
    if(crossing && closest<.68 && Math.abs(crossing.speed||0)<.18 && car.speed<.16){
      car._crossWait=(car._crossWait||0)+dt;
      if(car._crossWait>1.24 && backFromBus(this,car,crossing,closest,dt))return;
    }else car._crossWait=0;
    if(car.reversing && car.speed<0){
      car.speed=0;car._launchDelay=.44;
    }
    // Sample the whole traffic scene on each look up, including an empty
    // lane. A cut-in between looks can leave too little room to brake.
    if (distracted) {
      if (!(car._lookAgain > this.elapsed)) {
        car._noticedLimit=seenLimit;car._noticedCar=seenLeader;car._lookAgain=this.elapsed+.85;
      }
      if (car._noticedLimit<desiredSpeed) {desiredSpeed=car._noticedLimit;leader=car._noticedCar;}
    } else {
      car._lookAgain=0;car._noticedCar=null;
    }
    if (car.siren) {
      car._queued = leader && car.speed < 3 ? (car._queued || 0) + dt : 0;
      if (car._queued > 0.7 && !(car._passing > 0)) { car._passing = 4; car._queued = 0; }
      if (car._passing > 0) desiredSpeed = Math.min(desiredSpeed, 9);
    }
    const range=Math.min(53,halfLength+7+car.speed*(.79+car.speed/4.22));
    let afoot=false;
    if(this.player.mode!=='drive' && this.player.mode!=='passenger' && !this.room && trafficAtHeight(car,this.player.y)){
      const wait=crossingLimit(car,this.player,sin,cos,halfLength,halfWidth,range);
      if(wait){
        yieldRoom=Math.min(yieldRoom,wait.room);
        if(wait.limit<desiredSpeed){desiredSpeed=wait.limit;afoot=true;}
      }
    }
    // Standing behind something that is going nowhere (a car left in the lane,
    // the player on foot, or a car itself standing behind one of those) shuts
    // the block: others turn off before it.
    // A gun on them (threatenDriver). With their hands up they sit where they are; when it has been off them for
    // a couple of seconds they do not wait to see whether it comes back.
    const threat=car.threat;
    if(threat){
      if(this.elapsed-threat.seen>2.2){
        if(threat.kind==='surrender')car.panicUntil=this.elapsed+9;
        car.threat=null;
      }else if(threat.kind==='surrender' || threat.kind==='bail')desiredSpeed=0;
    }
    car.handsUp=clamp((car.handsUp||0)+(car.threat?.kind==='surrender' ? dt/.28 : -dt/.3),0,1);
    // Run into by the player, and the kind to have it out: they pull up, and wait to see whether the player does.
    if(car.bumped?.angry && this.elapsed-car.bumped.at<6 && distance(car,this.player)<28)desiredSpeed=0;
    if(car.threat?.kind==='bail')this._bail(car);
    if(!car._edge)return;
    const obstruction = afoot || leader?.parked || leader?._held>BLOCK_PATIENCE;
    if (obstruction && car.speed < .3 && motorist(car).honks) {
      car.blockedForHorn=(car.blockedForHorn || 0)+dt;
      if (car.blockedForHorn>=motorist(car).patience) this._driverHorn(car);
    } else car.blockedForHorn=0;
    const shut = car.speed < .3 && (afoot || (leader && (leader.parked || leader._crewOut || (leader.controlled && Math.abs(leader.speed) < .5) || leader._held > BLOCK_PATIENCE)));
    car._held = shut ? (car._held || 0) + dt : 0;
    let merge = car._merge;
    if (merge?.committed) {
      if (distance(car,projection) < .35) car._merge = null;
    } else if (car._held > PULL_OUT && edge.lanes > 1 && !car.siren && !ridingFast) {
      const candidates = [lane + 1, lane - 1].filter(to => to >= 0 && to < edge.lanes);
      const clearLane = candidates.find(to => this._mergeClear(car,edge,to,projection.t));
      const to = clearLane ?? merge?.to ?? candidates[0];
      if (!merge || merge.to !== to) {
        merge = car._merge = { edge, to, side: -Math.sign(edge.step*(to-lane)), since:this.elapsed, committed:false };
      }
      if (clearLane === to && this.elapsed - merge.since >= 1) {
        car._lane = to;
        car._held = 0;
        merge.committed = true;
      }
    } else car._merge = null;
    const finishing=car._finishingTurn;
    if(finishing && (car.siren || finishing.edge!==edge ||
      Math.abs(turnDelta(car.angle,edge.angle))<(finishing.side?.18:.065)))car._finishingTurn=null;
    const signal = car.errand || car.cabBay || car._merge || car._finishingTurn || (preview && Math.abs(preview.angle)>=STRAIGHT_ON?preview:null) || (turn && Math.abs(turn.angle) >= STRAIGHT_ON ? turn : null);
    car.indicator = signal && (this.elapsed-signal.since) % .8 < .4 ? (signal.side ?? Math.sign(signal.angle)) : 0;
    if (car._held > BLOCK_PATIENCE) edge._blockedAt = this.elapsed;
    let blockingWalker=afoot?this.player:null;
    for(const walker of drivers?.crosswalk(index,range)??this._walkers??[]){
      const wait=crossingLimit(car,walker,sin,cos,halfLength,halfWidth,range);
      if(wait && trafficAtHeight(car,walker.y)){
        yieldRoom=Math.min(yieldRoom,wait.room);
        if(wait.limit<.7)blockingWalker=walker;
        desiredSpeed=Math.min(desiredSpeed,wait.limit);
      }
    }
    noteBlockage(this,car,leader,blockingWalker,crossing?0:control,dt);
    // A driver committed to backing up and passing may leave before
    // their normal queue timer expires. Warn the stationary pedestrian
    // once, still respecting temperament and the per-driver cooldown.
    if(car._bypass && blockingWalker && car.blockedForHorn>1){
      const driver=motorist(car);
      if(driver.honks && (driver.confronts || driver.patience<7.5))this._driverHorn(car,true);
    }
    // A stopped queue starts in a wave as each driver sees space open up.
    if (!car.siren && car.speed < .12 && desiredSpeed < .12 && car._wait <= 0) {
      car._launchDelay = .35 + .45 * (1 - pace) + (car.onPhone ? .65 : 0);
    } else if (car._launchDelay > 0 && !car.siren && car.speed < .2) {
      if (desiredSpeed >= .12) car._launchDelay = Math.max(0, car._launchDelay - dt);
      desiredSpeed = 0;
    } else car._launchDelay = 0;
    const beforeSpeed=car.speed;
    if(car._response)desiredSpeed=Math.min(desiredSpeed,car._response.limit);
    if(car.siren)car.speed+=(desiredSpeed-car.speed)*(1-Math.exp(-2.8*dt));
    else trafficSpeed(car,desiredSpeed,pace,dt,yieldRoom);
    // Distinguish lifting off from service braking and keep the pedal
    // down at a red light or in a stopped queue. Hysteresis filters
    // small changes from the driver ahead.
    const braking=beforeSpeed-car.speed;
    car.braking=braking>dt*(car.braking ? .32 : .78) || (desiredSpeed<.28 && car.speed<.66);
    car.reversing=false;
    if(guided){
      car.yawRate=curvature*car.speed;
      car.lateralAcceleration=car.speed*car.yawRate;
      car.angle+=car.yawRate*dt;
    }
    const heading=guided?car.angle-.5*car.yawRate*dt:car.angle;
    let x=car.x+Math.sin(heading)*car.speed*dt,z=car.z+Math.cos(heading)*car.speed*dt,hit=null;
    car._unchecked = (car._unchecked || 0) + Math.abs(car.speed) * dt;
    if (car._touching || car._unchecked >= TRAFFIC_CHECK) {
      const resolved = this._resolvePosition(x, z, CAR_RADIUS, car.angle, car, false, dt);
      x = resolved.x; z = resolved.z; hit = resolved.hit;
      car._unchecked = 0; car._touching = Boolean(hit);
    }
    car.x = x; car.z = z;
    if(roadsidePost(hit?.body) && car._tree?.body!==hit.body){
      const side=Math.sign(hit.nx*Math.cos(edge.angle)-hit.nz*Math.sin(edge.angle)) || 1;
      car._tree={body:hit.body,side};
    }
    if (hit) { car.speed *= 0.9; car._stuckTime += dt; }
    else car._stuckTime = Math.max(0, car._stuckTime - dt);
  }

  _patrolRoutes(target) {
    const cached=this._responseRoutes;
    if(cached?.graph===this._graph && cached.x===target.x && cached.z===target.z)return cached;
    return this._responseRoutes=patrolRoutes(this._graph,target,this._nearestEdge(target.x,target.z));
  }

  _routePolice(car,target=this.player) {
    car._route=this._patrolRoutes(target).route(car);
  }

  _hasSight(a, b) {
    const steps = Math.max(2, Math.ceil(distance(a, b) / 1.25));
    const fromY=a.y??this.groundHeight(a.x,a.z), toY=b.y??this.groundHeight(b.x,b.z);
    for (let i = 1; i < steps; i++) {
      const fraction=i/steps;
      if (this.isBlocked(a.x+(b.x-a.x)*fraction,a.z+(b.z-a.z)*fraction,.05,{ignoreWater:true,baseHeight:fromY+(toY-fromY)*fraction+1.45,height:0}))return false;
    }
    return true;
  }

  canDropPaper(){
    const m=this.mission,p=this.player;
    return m.kind==='paper' && m.phase==='active' && !this.room && !this.seat && !this.subway && !this.ending &&
      (p.mode==='walk' || p.mode==='bike') && !p.armed && distance(p,m.target)<4 && playerTravelSpeed(p)<2 &&
      Math.abs((p.y??0)-this.groundHeight(m.target.x,m.target.z))<3;
  }

  dropPaper(){
    if(!this.canDropPaper())return false;
    const m=this.mission;
    if(m.index+1<m.stops.length){
      m.target=m.stops[++m.index];this._say('Bundle delivered. Next stop: '+m.target.name+'.',5);
    }else{
      m.payout=m.reward+Math.round(12*m.timeLeft/m.totalTime);
      m.phase='complete';this.cash+=m.payout;this.deliveries++;this.onTripPaid?.('Newspaper round');
      this._say('Paper round complete. +$'+m.payout+'.',6);
    }
    return true;
  }

  _updateMission(dt, ridingSubway=false) {
    if (this.mission.phase !== 'active') return;
    this.mission.timeLeft = Math.max(0, this.mission.timeLeft - dt);
    if (this.mission.timeLeft <= 0) {
      this.mission.phase = 'failed';
      this._say(this.mission.kind==='driver'?'The rider canceled the late trip.':'Delivery timed out. Open Work for another offer.', 6);
      return;
    }
    if (this.mission.kind==='driver' || this.mission.kind==='courier') {stepDriverTrip(this,dt);return;}
    if (this.mission.kind==='paper' || ridingSubway || this.player.mode === 'transport' && !this.player.grounded) return;
    if (distance(this.player, this.mission.target) < 10 && playerTravelSpeed(this.player) < 3) {
      if (this.mission.meal && this.room) return;
      if (this.mission.stage === 'pickup') {
        this.mission.target = this.mission.dropoff;
        this.mission.stage = 'dropoff';
        this._say(`Order collected. Deliver to ${this.mission.target.name}.`, 6);
        return;
      }
      const bonus = this.mission.meal ? Math.round(12 * this.mission.timeLeft / this.mission.totalTime) :
        Math.round(this.mission.timeLeft / this.mission.totalTime * 50 / 5) * 5;
      const payout = this.mission.reward + bonus;
      this.cash += payout;
      this.deliveries += 1;
      this.mission.phase = 'complete';
      this.mission.payout = payout;
      this._say(this.mission.meal ? `Food delivered. +$${payout} including a $${bonus} tip.` :
        `Delivery complete. +$${payout}.`, 7);
    }
  }
}
