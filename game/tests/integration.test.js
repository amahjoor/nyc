import {addCorePlaces,coreNearby,coreArrivalDoor,installCoreStores,showroomWalls,openShowroom} from '../dist/core-stores.js';
import {ownedPhone} from '../dist/core-products.js';
import { Ownership } from '../dist/ownership.js';
import { RENDEZVOUS } from '../dist/lobby-protocol.js';
import { meetupSpot } from '../dist/sidewalk-arrival.js';
import { createPatioStops } from '../dist/patio-stops.js';
import { frozenGrip } from '../dist/frozen-servings.js';
import { fitCornerWindows } from '../dist/block-shops.js';
import { instanceSlot } from '../dist/street-instances.js';
import { createHotelStays } from '../dist/hotel-stay.js';
import { createPropertyLife } from '../dist/property-life.js';
import { createHousing,createAutoMarket } from '../dist/property-market.js';
import { carPortrait } from '../dist/home-interiors.js';
import { createSkateParks } from '../dist/skate-parks.js';
import { addSkatePlaces, skateArrival } from '../dist/skate-sites.js';
import { createSportsCourts, addCourtPlaces } from '../dist/sports-courts.js';
import { createPizzaShift } from '../dist/slice-shift.js';
import { pizzaVenue } from '../dist/slice-venue.js';
import { createPickupPlay } from '../dist/pickup-play.js';
import { withTeamShirt } from '../dist/human-looks.js';
import { fitBasketballHands } from '../dist/basketball-motion.js';
import { PICKUP_NAMES } from '../dist/pickup-match.js';
import { interactWithTrip, tripAction, courierBag } from '../dist/driver-work.js';
import { parkCab } from './fixtures/parked-cab.js';
import { createStatueOfLiberty, STATUE } from '../dist/liberty.js';
import * as vehicleDamage from '../dist/vehicle-damage.js';
import * as vehicleDetail from '../dist/vehicle-detail.js';
import { headlightSetting } from '../dist/vehicle-lights.js';
import { renderStats, performanceName } from '../dist/vehicle-stats.js';
import { availableCents, formatMoney, payFor, purchaseLimit } from '../dist/money.js';
import { createShopLens, seesStreet, renderEnclosedShop, doorwayFraming, createRoomCamera } from '../dist/shop-view.js';
import { chaseVehicle } from '../dist/car-camera.js';
import { updateChaseHeight, clearTraffic } from '../dist/vehicle-presentation.js';
import { neighborhoodShops } from '../dist/block-shops.js';
import { mercerShops, MERCER_STREET } from '../dist/mercer.js';
import { createRearView } from '../dist/rear-view.js';
import { cabinVisit } from '../dist/car-door.js';
import { fitDoorPose, doorwayRoot } from '../dist/car-door-pose.js';
import {streetTraces} from '../dist/street-traces.js';
import {updateRestraints,disposeRestraints} from '../dist/restraints.js';
import {patrolCarbine,fitPatrol,placePatrol} from '../dist/patrol-pose.js';
import {createGun} from '../dist/sidearm.js';
import {StreetEncounters} from '../dist/street-encounters.js';
import {CabinAim} from '../dist/cabin-aim.js';
import { cabinSeatPoint, placeDriverCamera, throughDoorCamera, seatPlayer } from '../dist/driver-cabin.js';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import vm from 'node:vm';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createCar, createParkedCars, createDistantTraffic, createPerson, updateCarVisuals, setVehicleLamps } from '../dist/world.js';
import { Simulation, TRAFFIC_SIGHT } from '../dist/simulation.js';
import { OFFICER_LOOK } from '../dist/police.js';
import { createPoliceScene } from '../dist/police-scene.js';
import { createCarSmoke } from '../dist/car-smoke.js';
import { beforeDrop } from '../dist/drop-pose.js';
import { fitCarExit } from '../dist/exit-pose.js';
import { fitFallPose } from '../dist/fall-pose.js';
import { fitPitchFeet } from '../dist/soccer-pose.js';
import { receiveImpulse } from '../dist/character-physics.js';
import { GUN, carTop, setCarShell } from '../dist/player-moves.js';
import { nearestShotActor, shotObstruction, shotPose, traceShopShot } from '../dist/weapon-aim.js';
import { shared, ROOM_LAYER } from '../dist/gfx-common.js';
import { resetVehicleDynamics } from '../dist/vehicle-dynamics.js';
import { Input } from '../dist/input.js';
import { HUD } from '../dist/hud.js';
import { CityAudio } from '../dist/audio.js';
import { createCityStream } from '../dist/city-stream.js';
import { createCityGround, geographicToWorld, worldToGeographic, atlasZoomFor } from '../dist/city-ground.js';
import { createRoadStream, nearestStreet, localDestinations, cellsAround } from '../dist/road-stream.js';
import { createCityNavigation } from '../dist/city-navigation.js';
import { createStreetDetail } from '../dist/street-detail.js';
import { Landscape } from '../dist/landscape.js';
import { createCentralPark } from '../dist/central-park.js';
import { RoadPilot } from '../dist/road-pilot.js';
import { GameMap, bindMapZoom } from '../dist/game-map.js';
import { createRoutePlanner } from '../dist/route-planner.js';
import { createStreetIndex, createPlaceIndex, matchPresets, searchLocal, title } from '../dist/local-search.js';
import { buildCityDirectory } from '../dist/city-directory.js';
import {advanceHours} from '../dist/city-clock.js';
import { createGraphics } from '../dist/gfx.js';
import { createStreetscape, ROAD_LIFT, SIDEWALK_LIFT } from '../dist/streetscape.js';
import { createCityBirds } from '../dist/city-birds.js';
import {distantLights} from '../dist/distant-lights.js';
import { createStreetLife } from '../dist/streetlife.js';
import { createWater, WATER_LEVEL } from '../dist/water.js';
import { BOARDINGS, TRANSPORT, transportDestination } from '../dist/transport-catalog.js';
import { TransportFleet } from '../dist/transport.js';
import { createTransportScene } from '../dist/transport-models.js';
import { createTaxiTalk } from '../dist/taxi-talk.js';
import { FISHING_SPOTS, PierFishing } from '../dist/fishing.js';
import { stationBusy, stationPath } from '../dist/training-stations.js';
import { showWorkout } from '../dist/training-gear.js';
import { createGym } from '../dist/workout-ui.js';
import { createFishingGear } from '../dist/fishing-gear.js';
import { fishingCamera, rodButton, showFishing } from '../dist/fishing-view.js';
import { LANDINGS, ferryDestination } from '../dist/harbor-route.js';
import { createHarborService } from '../dist/harbor-service.js';
import { createHarborScene } from '../dist/harbor-scene.js';
import { createCityLife, manhattanCore, characterAt } from '../dist/citylife.js';
import { createStreetSigns } from '../dist/street-signs.js';
import { createCrowd, dress, seeded, KIT } from '../dist/crowd.js';
import { createHumanShop } from '../dist/human-shop.js';
import { loadPerson, savePerson } from '../dist/human-designs.js';
import { createCafeQuestions } from '../dist/cafe-questions.js';
import { foodPreviewOptions,openFoodCounter,openInventory } from '../dist/food-counter.js';
import { stepCounterOrder } from '../dist/facility-visits.js';
import { promptTableService } from '../dist/table-service.js';
import { browseShop, changeClothes, displayInReach } from '../dist/shop-preview.js';
import { createStreetLitter } from '../dist/street-litter.js';
import { createStreetSites } from '../dist/street-sites.js';
import { createStreetScans } from '../dist/street-scans.js';
import { favoriteGift } from '../dist/city-gifts.js';
import { fittedLook, ownedWearables, wearing } from '../dist/shop-stock.js';
import { castWalkStyle, patrolAppearance, OFFICERS } from '../dist/human-cast.js';
import { carriedItems,createFoodHand,createContainerTosses } from '../dist/carried-items.js';
import {fitPlayerBite} from '../dist/dining-motion.js';
import {fitSubwayTip} from '../dist/subway-tip.js';
import {fitFareTap} from '../dist/fare-tap.js';
import {fitPurchase,fitExchange} from '../dist/gift-motion.js';
import {carryPizzaBox} from '../dist/box-motion.js';
import {fitPlayerReading} from '../dist/reading-motion.js';
import { createHumanMesh, outfitMaps } from '../dist/human-mesh.js';
import { createMotion, createAnimator, fitPose, gripOffsetFor } from '../dist/body-motion.js';
import { coffeeVessel, fitDrink } from '../dist/drink-motion.js';
import { createClubDance } from '../dist/club-dance.js';
import { fitJump } from '../dist/jump-motion.js';
import { beforeBrace, fitBrace } from '../dist/street-balance.js';
import { createPlayerAttention } from '../dist/player-attention.js';
import { homeFlight } from '../dist/home-stairs.js';
import { climbStride } from '../dist/stair-flight.js';
import { createFootwork } from '../dist/stride-contacts.js';
import { streetStance } from '../dist/street-stance.js';
import { writeMovements } from '../dist/body-moves.js';
import { streetSight } from '../dist/street-sight.js';
import { createFigures } from '../dist/people-figures.js';
import { createStreetProps } from '../dist/street-props.js';
import { isOpen, setOpeningHours, createPlaceSource, placeName, joinPlaceSources, indexFootprints, solveFrontages } from '../dist/places.js';
import {visitTogether,leaveMeetingSeat} from '../dist/companion-seat.js';
import { roomPoint, roomLocal, behindPartition, crossesFixture, roomRayDistance, roomHasSight, roomOccupants, roomUnderFire } from '../dist/room.js';
import { pathsFromDoor } from '../dist/room-walk.js';
import { seatApproach, seatEyeOffset, seatHeight } from '../dist/seating.js';
import { beginRegisterTake, updateClerk, registerAction } from '../dist/register.js';
import { fleeShop, inviteCustomer, populateShop, roomOccupantHit } from '../dist/shop-life.js';
import { createStorefronts } from '../dist/storefronts.js';
import { Work } from '../dist/work.js';
import { talkDestination } from '../dist/street-intent.js';
import { warmStreetModel } from '../dist/street-talk.js';
import { streetKey } from '../dist/npc-character.js';
import { createInteraction } from '../dist/interaction.js';
import { createATM } from '../dist/atm.js';
import { CityRides, PhoneBank } from '../dist/phone-services.js';
import { fingerPose, pinchOffset } from '../dist/hand-poses.js';
import { setHandSource } from '../dist/view-hand.js';
import { createPhoneHand } from '../dist/phone-hand.js';
import { createPhone, describePlace, ROWS as PHONE_ROWS } from '../dist/phone.js';
import { createConversationCamera } from '../dist/conversation-camera.js';
import { createPhoneLens } from '../dist/phone-camera.js';
import { createFleet, vehicleName } from '../dist/fleet.js';
import { createVehicleMeshLibrary } from '../dist/vehicle-assets.js';
import { designFor } from '../dist/vehicle-designs.js';
import { createSwitchShot, LEVELS, levelsFor, ceilingFor, groundReach, SHOT_FOV, DRIFT } from '../dist/switch-shot.js';
import { detailView, viewFromAbove } from '../dist/detail-view.js';
import { createPickerFlight } from '../dist/picker-flight.js';
import { createTileStore } from '../dist/tile-store.js';
import { offersAt, shopRows, vehicleHandling } from '../dist/garage.js';
import { planRoom, buildRoom, roomKind, hasRoom } from '../dist/interiors.js';
import {isServiceUnit} from '../dist/incident-vehicles.js';
import { doorBlips } from '../dist/map-blips.js';
import { plateFor } from '../dist/license-plates.js';
import { createDemographics } from '../dist/demographics.js';
import { busClock, busFare } from '../dist/passenger-bus.js';
import { createStreetBuses } from '../dist/street-buses.js';
import { worldPoint } from '../dist/subway-space.js';
import { createTransitNetwork } from '../dist/transit-network.js';
import { clockTime } from '../dist/subway-service.js';
import { createBuses, createBusStops } from '../dist/bus.js';
import { createSheds, planSheds, createShedMesh } from '../dist/sheds.js';
import { createDining, planDining, createDiningMesh } from '../dist/dining.js';
import { planStands, vendorOf, createStandMesh } from '../dist/stands.js';
import { createCollection, planTrash, createTrashMesh } from '../dist/trash.js';
import { aboveTheStreet } from '../dist/aloft.js';
import { cycleBalance, fitCyclist, placeCycle, PEDAL_PERIOD } from '../dist/cycling.js';
import { indexBikeLanes, createLaneMarkings, bikeLaneParking } from '../dist/bike-lanes.js';
import { createBikeTraffic } from '../dist/bike-traffic.js';
import {fitBoardRecovery} from '../dist/skate-recovery.js';
import { createSkateboard } from '../dist/skateboard.js';
import { createBikeShare, planBikeDocks, createBikeDocks } from '../dist/bikes.js';
import { menuFor } from '../dist/menu.js';
import { createSubway, createSubwayEntrances, SUBWAY_LAYER, FARE } from '../dist/subway.js';
import { indexKerbs, snapToKerb, grindCurb } from '../dist/street-props.js';
import { formatDistance } from '../dist/phone.js';

// This is application integration QA, not a browser/GPU rendering test. The
// actual city geometry, physics, input and HUD run; browser primitives are fake.
// The route index yields between chunks. If the next page starts building
// immediately its synchronous setup can starve earlier pages' background
// tasks, keeping dozens of cloned cities alive in a full-suite run.
const indexing=new Set();
function trackBikeLanes(data) {
  const ready=indexBikeLanes(data);
  indexing.add(ready);
  return ready;
}
afterEach(async()=>{
  const outstanding=Array.from(indexing);
  indexing.clear();
  await Promise.all(outstanding);
});

const index = JSON.parse(readFileSync(new URL('../dist/city-index.json', import.meta.url), 'utf8'));
const fixtureResources = new Map([[4341,'soho'],[4,'brooklyn'],[301,'queens'],[2264,'bronx'],[2737,'staten-island']]);
const fixtureBuffers = new Map([...fixtureResources].map(([resource, name]) => {
  const bytes = gunzipSync(readFileSync(new URL(`./fixtures/i3s-${name}.bin.gz`, import.meta.url)));
  return [resource, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)];
}));
// Keep each borough's real coordinates and geometry. Only the streaming tree is
// reduced so integration tests remain offline without copying the entire city.
const fixtureNodes = index.nodes.filter(node => fixtureResources.has(node.resource)).map(node => ({...node, parent:-1}));
const fixtureIndex = {...index, root:-1, roots:fixtureNodes.map(node=>node.id), nodes:[
  {...index.nodes.find(node=>node.id===index.root), id:-1, parent:null, children:fixtureNodes.map(node=>node.id)},
  ...fixtureNodes,
]};
const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('../dist/main.js', import.meta.url), 'utf8');

class EventTarget {
  listeners = new Map();
  addEventListener(name, listener) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(listener);
  }
  removeEventListener(name, listener) {
    this.listeners.set(name,(this.listeners.get(name)||[]).filter(candidate=>candidate!==listener));
  }
  dispatch(name, detail = {}) {
    const event = { target: this, button:0, preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped=true; }, stopImmediatePropagation() { this.propagationStopped=true; }, ...detail, currentTarget:this };
    for (const listener of this.listeners.get(name) || []) listener(event);
    if(event.bubbles&&!event.propagationStopped&&this.parentElement)this.parentElement.dispatch(name,event);
    return event;
  }
}

function canvasContext() {
  const context = {};
  for (const method of ['setTransform', 'quadraticCurveTo', 'bezierCurveTo', 'ellipse', 'drawImage', 'fillRect', 'strokeRect', 'clearRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'roundRect', 'arc', 'fill', 'stroke', 'fillText', 'save', 'restore', 'translate', 'rotate', 'scale', 'rect', 'clip', 'setLineDash']) {
    context[method] = () => {};
  }
  context.createImageData=(width,height)=>({width,height,data:new Uint8ClampedArray(4*width*height)});
  context.putImageData=()=>{};
  context.createPattern=(tile,repeat)=>({tile,repeat});
  context.createLinearGradient = context.createRadialGradient = () => ({ addColorStop() {} });
  context.measureText = text => ({ width: text.length * 12 });
  return context;
}

class Element extends EventTarget {
  constructor(tag, attributes = '') {
    super();
    this.tagName = tag.toUpperCase();
    this.style = {};
    this.attributes = new Map();
    this.dataset = {};
    this.children = [];
    this.textContent = '';
    this.hidden = /\shidden(?:\s|$)/.test(attributes);
    this.disabled = /\sdisabled(?:\s|$)/.test(attributes);
    this.width = Number(attributes.match(/width="(\d+)"/)?.[1] || 300);
    this.height = Number(attributes.match(/height="(\d+)"/)?.[1] || 150);
    this.open = false;
    this.value = attributes.match(/value="([^"]*)"/)?.[1] ?? '';
    this.classes = new Set();
    this.classList = {
      add: name => this.classes.add(name),
      remove: name => this.classes.delete(name),
      toggle: (name, force) => {
        const shouldAdd = force ?? !this.classes.has(name);
        if (shouldAdd) this.classes.add(name); else this.classes.delete(name);
        return shouldAdd;
      },
    };
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  getContext(kind) { assert.equal(kind, '2d'); return this.context ||= canvasContext(); }
  setPointerCapture() {}
  releasePointerCapture() {}
  getBoundingClientRect() { return {left:0,top:0,right:1440,bottom:900,width:1440,height:900}; }
  append(...nodes) { for(const node of nodes){node.parentElement=this;this.children.push(node);} }
  appendChild(node) { this.append(node);return node; }
  remove() {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter(child => child !== this);
    this.parentElement = null;
  }
  prepend(...nodes) { for(const node of nodes)node.parentElement=this;this.children.unshift(...nodes); }
  replaceChildren(...nodes) { for(const child of this.children)child.parentElement=null;this.children=[];this.append(...nodes); }
  contains(node) { return node===this||this.children.some(child=>child.contains(node)); }
  closest(selector) { return selector.toUpperCase()===this.tagName?this:this.parentElement?.closest(selector)||null; }
  click() { if(!this.disabled)this.dispatch('click',{bubbles:true}); }
  focus() { this.focused = true;if(this.ownerDocument)this.ownerDocument.activeElement=this; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatch('close'); }
  querySelector(selector) {
    if(this.id==='phone'){
      if(selector==='#phone-photo img, .photo-tile:not([hidden]) img')return this.ownerDocument.getElementById('phone-photo-image');
      if(/^#phone-[a-z-]+$/.test(selector)){
        const element=this.ownerDocument.getElementById(selector.slice(1));
        assert.ok(element,'missing handset preview source '+selector);
        return element;
      }
    }
    assert.ok(selector === 'span' || selector === 'kbd' || selector === '.thumb-hand', 'the DOM stub should not silently accept an unimplemented selector');
    return this[selector] ||= new Element(selector);
  }
}

function makeDocument() {
  const document = new EventTarget();
  const elements = new Map(), touchButtons = [], layoutLabels=[];
  for (const match of html.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi)) {
    const [, tag, attributes] = match;
    const id = attributes.match(/\bid="([^"]+)"/)?.[1];
    const control = attributes.match(/\bdata-control="([^"]+)"/)?.[1];
    const psLabel=attributes.match(/data-ps5="([^"]+)"/)?.[1];
    if (!id && !control && !psLabel) continue;
    const element = new Element(tag, attributes);
    element.ownerDocument = document;
    if (id) { element.id=id;assert.ok(!elements.has(id), `duplicate DOM id ${id}`); elements.set(id, element); }
    if(psLabel){element.dataset.ps5=psLabel;element.textContent=html.slice(match.index+match[0].length).split('<',1)[0];layoutLabels.push(element);}
    if (control) { element.dataset.control = control; touchButtons.push(element); }
  }
  document.getElementById = id => elements.get(id) || null;
  document.createElement = tag => Object.assign(new Element(tag), { ownerDocument: document });
  document.createElementNS = (_namespace,tag) => document.createElement(tag);
  document.querySelectorAll = selector => {
    if(selector==='[data-ps5]')return layoutLabels;
    assert.equal(selector, '[data-control]');
    return touchButtons;
  };
  document.hidden = false;
  return { document, elements };
}

async function bootHarness({ stored = null, displayStored = null, unavailableStorage = false, fetchOK = true, geometryOK = true, imageryOK = true, streetFailure = null, landscapeFailure = false, roadPilotFailure = false, navigationFailure = false, baseWaterFailure = false, terrainElevation = 0, coarsePointer = false, figureWorker = false, holdRoads = () => false, holdLandscape = () => false, beforePlaceNames = null, measuredLandscape = false, extraGeometry = [], geocodeFetch = null, beforeBootReady } = {}) {
  const { document, elements } = makeDocument();
  const window = new EventTarget();
  const pads = [];
  const storage = new Map(stored === null ? [] : [['nyc-after-hours-v1', stored]]);
  if(displayStored!==null)storage.set('nyc-after-hours-display-v1',displayStored);
  const frames = [], errors = [], requests = [], imageRequests = [], roadWaiters = [], landscapeWaiters = [];
  const geometryBuffers=new Map(fixtureBuffers),extraNodes=[];
  for(const fixture of extraGeometry){
    const resource=typeof fixture==='number'?fixture:fixture.resource;
    const name=typeof fixture==='number'?`prospect-${resource}`:fixture.name;
    const bytes=gunzipSync(readFileSync(new URL(`./fixtures/i3s-${name}.bin.gz`,import.meta.url)));
    geometryBuffers.set(resource,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    extraNodes.push({...index.nodes.find(node=>node.resource===resource),parent:-1});
  }
  const geometryIndex={...fixtureIndex,roots:[...fixtureIndex.roots,...extraNodes.map(node=>node.id)],nodes:[...fixtureIndex.nodes,...extraNodes]};
  const rendererInstances = [], timers=new Set();
  let timestamp = 1000;
  class RendererStub {
    constructor() {
      this.shadowMap = {};
      this.info = { render: { calls: 0, triangles: 0 } };
      this.renderCount = 0;
      rendererInstances.push(this);
    }
    setPixelRatio(value) { this.pixelRatio = value; }
    setSize(width, height) { this.size = [width, height]; }
    render(scene, camera) {
      assert.ok(scene.isScene && camera.isPerspectiveCamera);
      assert.ok(Number.isFinite(camera.position.x + camera.position.y + camera.position.z));
      scene.updateMatrixWorld();camera.updateMatrixWorld();
      // Traverse real geometry once to catch invalid source coordinates and
      // broken factory contracts without pretending to compile GPU shaders.
      if (!this.renderCount) {
        let meshes = 0;
        scene.traverse(object => {
          if (!object.isMesh) return;
          meshes++;
          const positions = object.geometry?.attributes?.position?.array;
          if (positions) for (const coordinate of positions) assert.ok(Number.isFinite(coordinate));
          if (object.isInstancedMesh) for (const coordinate of object.instanceMatrix.array) assert.ok(Number.isFinite(coordinate));
        });
        assert.ok(meshes > 30, 'actual world and vehicle meshes should reach the renderer');
        this.info.render.calls = meshes;
      }
      this.renderCount++;
    }
  }
  const navigator = { userAgent: 'NYC integration test', getGamepads: () => pads };
  class ImageStub {
    set src(url) {
      this.url=url;
      if(!url)return;
      if(url===new URL('../dist/assets/menu-photographs.webp',import.meta.url).href){
        this.naturalWidth=this.naturalHeight=1254;queueMicrotask(()=>this.onload?.());return;
      }
      if(url===new URL('../dist/assets/counter-menu.jpg',import.meta.url).href){
        this.naturalWidth=1152;this.naturalHeight=768;queueMicrotask(()=>this.onload?.());return;
      }
      // Local land and airfield masks load separately from streamed imagery.
      if(url===new URL('../dist/assets/airfield-surfaces.png',import.meta.url).href){queueMicrotask(()=>this.onload?.());return;}
      if(url.startsWith('./assets/context/')){queueMicrotask(()=>this.onload?.());return;}
      assert.match(url,/^https:\/\/tiles\.arcgis\.com\/.+\/NYC_Orthos_2024\/MapServer\/tile\//);
      imageRequests.push(url);
      queueMicrotask(()=>{if(this.url===url)(imageryOK?this.onload:this.onerror)?.();});
    }
  }
  const fetcher = async function(url,options={}) {
    // Match native fetch: unqualified calls work, unrelated method receivers fail.
    if(this!=null&&this!==globalThis)throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
    url=String(url);requests.push(url);
    if(!fetchOK)return {ok:false,status:503};
    if(url==='./place-names.json')await beforePlaceNames?.();
    if(roadPilotFailure&&url==='./road-pilot.json')return {ok:false,status:503};
    if(navigationFailure&&url==='./navigation-roads.json')return {ok:false,status:503};
    if(baseWaterFailure&&url==='./landscape/nyc-water.json')return {ok:false,status:503};
    if(landscapeFailure&&url==='./landscape-index.json')return {ok:false,status:503};
    if(streetFailure==='stalled-index'&&url==='./street-detail-index.json')return new Promise(()=>{});
    if(streetFailure==='index'&&url==='./street-detail-index.json')return {ok:false,status:503};
    if(streetFailure==='chunks'&&url.startsWith('./street-detail/'))return {ok:false,status:503};
    if(url.startsWith('https://geosearch.planninglabs.nyc/v2/search')){
      assert.ok(geocodeFetch,'address requests must have an explicit offline fixture');
      return geocodeFetch(new URL(url),options);
    }
    if(url.startsWith(index.source.service)) {
      if(!geometryOK)return {ok:false,status:503};
      const resource=Number(url.match(/\/nodes\/(\d+)\/geometries\/0$/)?.[1]);
      assert.ok(geometryBuffers.has(resource),`unexpected external geometry request: ${url}`);
      return {ok:true,arrayBuffer:async()=>geometryBuffers.get(resource).slice(0)};
    }
    assert.ok(!/^https?:/.test(url),`integration test attempted an external request: ${url}`);
    const localRoot=new URL('../dist/',import.meta.url).href;
    if(url.startsWith(localRoot))url='./'+url.slice(localRoot.length);
    // Packed terrain, tree records and landmark models are read as bytes.
    if(url.endsWith('.bin') || url.endsWith('.glb')){const bytes=readFileSync(new URL(`../dist/${url.replace(/^\.\//,'')}`,import.meta.url));return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};}
    let data=JSON.parse(readFileSync(new URL(`../dist/${url.replace(/^\.\//,'')}`,import.meta.url),'utf8'));
    // Geometry/source tests verify the complete DEMs. This application's offline
    // fixture keeps their real bounds with a known elevation to expose flat-Y
    // integration bugs without allocating every citywide grid in every UI test.
    if(url.startsWith('./landscape/')&&measuredLandscape){
      // Keep actual terrain and mapped water for destination safety. Crown
      // rendering has its own tests and is unrelated to collision readiness.
      if(data.canopies)data={...data,canopies:[]};
    }else if(url.startsWith('./landscape/'))data=data.heights||data.heightsUrl
      ?{...data,width:2,height:2,heights:Array(4).fill(terrainElevation),heightsUrl:undefined}
      :{...data,water:[],canopies:[]};
    if(Array.isArray(data.roads)&&holdRoads(url))await new Promise(resolve=>roadWaiters.push(resolve));
    if(holdLandscape(url))await new Promise(resolve=>landscapeWaiters.push(resolve));
    return {ok:true,json:async()=>structuredClone(data)};
  };
  class PathStub {
    constructor(source){this.source=source;}
    moveTo(){} lineTo(){} closePath(){} arc(){} rect(){} bezierCurveTo(){} quadraticCurveTo(){}
  }
  const globals = { document, window, navigator, Image: ImageStub, Path2D:PathStub, fetch:fetcher };
  if(figureWorker)globals.Worker=class {
    constructor(url){if(!url.pathname.endsWith('/human-worker.js'))throw new Error('Worker unavailable in fixture');}
    // Keep model generation pending while the real street figure renderer starts drawing.
    postMessage(){}
    terminate(){}
  };
  const original = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true });
  const context = vm.createContext({
    ...globals, performance:{now:()=>timestamp},
    THREE: { ...THREE, WebGLRenderer: RendererStub },
    addCorePlaces,coreNearby,coreArrivalDoor,installCoreStores,showroomWalls,openShowroom,ownedPhone,
    createPatioStops, frozenGrip, fitCornerWindows, RENDEZVOUS, meetupSpot,
    Ownership,createHotelStays,createPropertyLife,createHousing,createAutoMarket,carPortrait,headlightSetting,
    createSportsCourts, addCourtPlaces, createPickupPlay, withTeamShirt, fitBasketballHands, createClubDance, createPizzaShift, PICKUP_NAMES,
    vehicleName, pizzaVenue,
    interactWithTrip,tripAction,courierBag,createCar, createParkedCars, createDistantTraffic, createPerson, updateCarVisuals, Simulation, TRAFFIC_SIGHT, Input, HUD, CityAudio, GameMap, bindMapZoom, Work, talkDestination, warmStreetModel, streetKey, createStreetIndex, createPlaceIndex, matchPresets, searchLocal, title, buildCityDirectory, createRoutePlanner,
    lotsReady:async()=>false,lots:()=>null,
    createCityStream:(fullIndex,options)=>{
      assert.equal(fullIndex.stats.buildingFeatures,index.stats.buildingFeatures);
      return createCityStream(geometryIndex,options);
    },
    chaseVehicle, updateChaseHeight, clearTraffic, createCafeQuestions, createShopLens, seesStreet, renderEnclosedShop, doorwayFraming, createRoomCamera, MERCER_STREET, mercerShops, neighborhoodShops, createGun, StreetEncounters, CabinAim, cabinSeatPoint, createRearView, placeDriverCamera, throughDoorCamera, seatPlayer, fitDoorPose, doorwayRoot, streetTraces, updateRestraints, disposeRestraints, patrolCarbine, fitPatrol, placePatrol, cabinVisit, createCityGround, worldToGeographic, atlasZoomFor, createRoadStream, nearestStreet, localDestinations, createCityNavigation,
    createStreetDetail:(manifest,options)=>createStreetDetail(manifest,{...options,now:()=>timestamp}),
    renderStats, performanceName, availableCents, formatMoney, payFor, purchaseLimit, vehicleHandling, createStreetSites, ...vehicleDetail, ...vehicleDamage, createCarSmoke, createCentralPark, GUN, carTop, setCarShell, nearestShotActor, shotObstruction, shotPose, traceShopShot, beforeDrop, fitCarExit, fitFallPose, fitPitchFeet, shared, ROOM_LAYER,
    fitPlayerBite, fitPurchase, fitExchange, carryPizzaBox, fitPlayerReading, fitSubwayTip, fitFareTap, fingerPose, pinchOffset, setHandSource, isOpen, setOpeningHours, visitTogether,leaveMeetingSeat, roomPoint, roomLocal, behindPartition, crossesFixture, roomRayDistance, roomHasSight, roomOccupants, roomUnderFire, seatApproach, seatEyeOffset, seatHeight, beginRegisterTake, updateClerk, registerAction, fleeShop, inviteCustomer, populateShop, roomOccupantHit, createHumanShop:(meta,options)=>createHumanShop(meta,{...options,base:'./human/'}), createHumanMesh, outfitMaps, createMotion, createAnimator, fitPose, streetStance, homeFlight, climbStride, createFootwork, createPlayerAttention, fitJump, beforeBrace, fitBrace, coffeeVessel, fitDrink, gripOffsetFor, writeMovements, streetSight, createFigures, loadPerson, savePerson, foodPreviewOptions,openFoodCounter,openInventory,stepCounterOrder,promptTableService,browseShop, changeClothes, displayInReach, ownedWearables, wearing, createStreetLitter, createStreetScans, favoriteGift, fittedLook, patrolAppearance, carriedItems,createFoodHand,createContainerTosses,
    createSkateParks, addSkatePlaces, skateArrival, createSportsCourts, addCourtPlaces, createStatueOfLiberty, STATUE, castWalkStyle, OFFICERS, Landscape, RoadPilot, AbortSignal, createGraphics, distantLights, createStreetLife, createCityBirds, createWater, WATER_LEVEL, BOARDINGS, TRANSPORT, transportDestination, TransportFleet, createTransportScene, createHarborScene, createHarborService, LANDINGS, ferryDestination, createTaxiTalk, PierFishing, FISHING_SPOTS, createGym, showWorkout, createFishingGear, fishingCamera, rodButton, showFishing, advanceHours, setVehicleLamps, OFFICER_LOOK, createPoliceScene, createCityLife, manhattanCore, createStreetSigns, createCrowd, dress, seeded, KIT, createStreetProps, createPlaceSource, placeName, joinPlaceSources, indexFootprints, solveFrontages, createStorefronts, createInteraction, createATM, CityRides, PhoneBank, createPhoneHand, createPhone, describePlace, createFleet, createVehicleMeshLibrary, designFor, createSwitchShot, createPickerFlight, createTileStore, offersAt, shopRows, planRoom, buildRoom, roomKind, hasRoom, doorBlips, isServiceUnit, plateFor, createDemographics, characterAt, createTransitNetwork, busClock, busFare, createStreetBuses, clockTime, createBuses, createBusStops, createSheds, planSheds, createShedMesh, createDining, planDining, createDiningMesh, planStands, vendorOf, createStandMesh, createCollection, planTrash, createTrashMesh, aboveTheStreet, indexBikeLanes:trackBikeLanes, createLaneMarkings, bikeLaneParking, createBikeTraffic, cycleBalance, fitCyclist, placeCycle, PEDAL_PERIOD, fitBoardRecovery, createSkateboard, createBikeShare, planBikeDocks, createBikeDocks, menuFor, createSubway, createSubwayEntrances, SUBWAY_LAYER, FARE, indexKerbs, snapToKerb, grindCurb, formatDistance,
    // Bundled survey cells only: these tests stay offline.
    createStreetscape:options=>createStreetscape({...options,live:false,now:()=>timestamp}),
    createPhoneLens,createConversationCamera,
    LEVELS, levelsFor, ceilingFor, groundReach, SHOT_FOV, DRIFT, detailView, viewFromAbove,
    setTimeout(callback, delay) {
      const timer=setTimeout(()=>{timers.delete(timer);callback();},delay).unref();
      timers.add(timer);
      return timer;
    },
    console: { error: error => errors.push(error), warn: () => {}, log: () => {} },
    matchMedia: () => ({ matches: coarsePointer }),
    innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2,
    requestAnimationFrame: callback => frames.push(callback),
    localStorage: {
      getItem: key => { if (unavailableStorage) throw new Error('Storage disabled'); return storage.get(key) ?? null; },
      setItem: (key, value) => { if (unavailableStorage) throw new Error('Storage disabled'); storage.set(key, value); },
    },
  });
  function close() {
    // A fresh VM owns each page. Pending canvas fades and travel timeouts
    // otherwise retain an entire disposed city until their callbacks run.
    for(const timer of timers)clearTimeout(timer);
    timers.clear();
    frames.length=0;
    vm.runInContext('if(typeof gameMap!=="undefined")gameMap?.dispose?.();if(typeof navigation!=="undefined")navigation?.dispose?.();if(typeof roadPilot!=="undefined")roadPilot?.dispose();sportsCourts?.dispose();centralPark?.dispose();landscape?.dispose();streetDetail?.dispose();streetscape?.dispose();streetLife?.dispose();cityBirds?.dispose();parkedCars?.dispose();distantTraffic?.dispose();signs?.dispose();crowd?.dispose();props?.dispose();storefronts?.dispose();streetBuses?.dispose();subwayView?.dispose();subwayStairs?.dispose();busStops?.dispose();shedMesh?.dispose();diningMesh?.dispose();standMesh?.dispose();trashMesh?.dispose();bikeDocks?.dispose();water?.dispose();world?.dispose();ground?.dispose();gfx?.dispose();',context);
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
  try {
    // The imported modules above are the production modules. Only main's static
    // imports are replaced by those same bindings to run it without VM flags.
    vm.runInContext(main.replace(/^import .*;\s*$/gm, ''), context, { filename: 'main.js' });
    async function until(predicate,message='application state did not settle') {
      for(let i=0;i<400;i++) {
        if(predicate())return;
        await new Promise(resolve=>setTimeout(resolve,5));
      }
      assert.fail(message);
    }
    if(beforeBootReady)await beforeBootReady({elements,until,roadWaiters,context});
    await until(()=>vm.runInContext('bootReady',context)||!elements.get('load-error').hidden,'production boot did not finish');
    // Getting into a car takes as long as the movement drawn for it (player-moves.js, tested in people.test.js).
    // These flows press the key and go straight on, so here it is immediate. So is what follows a death or an
    // arrest: the pause in which it is watched (Simulation.end) is tested in police.test.js.
    vm.runInContext('if(sim){sim.moves=false;sim.endingSeconds=0;}',context);
    return {
      close, errors, elements, storage, pads, window, document, rendererInstances, requests, imageRequests, until,
      setStreetFailure:value=>{streetFailure=value;},
      setBaseWaterFailure:value=>{baseWaterFailure=value;},
      advanceTime:milliseconds=>{timestamp+=milliseconds;},
      releaseRoads:()=>roadWaiters.splice(0).forEach(resolve=>resolve()),
      waitingRoads:()=>roadWaiters.length,
      releaseLandscape:()=>landscapeWaiters.splice(0).forEach(resolve=>resolve()),
      waitingLandscape:()=>landscapeWaiters.length,
      state: () => window.nycGame.getState(),
      driveUntil(done,maxSteps) {
        // Only the vehicle simulation advances here. The renderer's last crossing actors would stay frozen in the lane.
        vm.runInContext('sim.setWalkers([])',context);
        const tick=vm.runInContext('()=>{sim.step({},1/60);cityRides.update();}',context);
        for(let i=0;i<maxSteps && !done();i++)tick();
      },
      simulation: () => vm.runInContext('sim', context),
      setShopStreet: vm.runInContext('(front,neighbors=[])=>{fronts=[front,...neighbors];placeTimer=300;storefronts.update(fronts,front,gfx.hours);}',context),
      face: vm.runInContext('(heading)=>{yaw=heading;sim.player.angle=heading;headAnchor=null;}',context),
      gameMap: () => vm.runInContext('gameMap', context),
      camera: () => vm.runInContext('({position:camera.position.clone(),quaternion:camera.quaternion.clone(),yaw,near:camera.near,far:camera.far,fov:camera.fov})',context),
      renderState: () => vm.runInContext('({scene,localOrthophoto:ground.localOrthophoto,roofUniforms:world.orthoUniforms})',context),
      parkedModels: () => vm.runInContext('sim.cars.filter(car=>car._kerb && carModels.has(car.id)).length',context),
      vehicleVisual() {
        const simulation=vm.runInContext('sim',context),mesh=vm.runInContext('carModels',context).get(simulation.player.vehicleId);
        assert.ok(mesh,'the controlled vehicle must have a production scene model');
        mesh.updateWorldMatrix(true,true);
        const axle=front=>{
          const wheels=mesh.userData.wheels.filter(wheel=>wheel.userData.front===front);
          assert.equal(wheels.length,2);
          return wheels.reduce((sum,wheel)=>sum.add(wheel.getWorldPosition(new THREE.Vector3())),new THREE.Vector3()).multiplyScalar(.5);
        };
        return {forward:axle(true).sub(axle(false)).normalize(),frontSteering:mesh.userData.wheels.filter(wheel=>wheel.userData.front).map(wheel=>wheel.rotation.y)};
      },
      roadIndex: () => vm.runInContext('roadIndex', context),
      screenPoint(x,z) {
        const camera=vm.runInContext('camera',context).clone();camera.updateMatrixWorld();
        const point=new THREE.Vector3(x,0,z).project(camera);
        return {clientX:(point.x+1)*720,clientY:(1-point.y)*450};
      },
      click: id => elements.get(id).click(),
      key: (code, down = true) => window.dispatch(down ? 'keydown' : 'keyup', { code, repeat: false, target: elements.get('world') }),
      wheel: deltaY => elements.get('world').dispatch('wheel', { deltaY, deltaMode: 0 }),
      press: key => window.dispatch('keydown', { key, code: '', repeat: false, target: elements.get('world') }),
      frames(count = 1, milliseconds = 1000/60) {
        for (let i = 0; i < count; i++) {
          assert.equal(frames.length, 1, errors[0]?.stack || 'one animation loop should be scheduled');
          timestamp += milliseconds;
          frames.shift()(timestamp);
        }
      },
    };
  } catch (error) { console.log('BOOTERR',error); close(); throw error; }
}

function spawnAtPreset(app, name) {
  if(!app.state().cityView)app.click('city-button');
  const address=app.elements.get('address-input');
  address.value=name;address.dispatch('input');
  const option=app.elements.get('address-results').children.find(button=>
    button.textContent===name||button.textContent.startsWith(name+' · '));
  assert.ok(option,'missing preset: '+name);
  option.click();
  app.click('spawn-button');
}

function interactionChoice(app,label){
  app.key('KeyM');app.key('KeyM',false);
  const row=app.elements.get('interaction-options').children.find(button=>button.children[0].textContent===label);
  assert.ok(row,'missing interaction menu option: '+label);row.click();
}

async function finishArrival(app) {
  for (let i = 0; i < 500 && app.state().switching; i++) {
    app.frames(1, 50);
    if (i % 10 === 0) await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(app.state().switching, false, 'the arrival camera should reach street level');
}

test('a crash in the occupied cab keeps rendering through ignition, explosion and recovery', async () => {
  const app=await bootHarness();
  try {
    app.click('start-button'); app.click('view-button'); await finishArrival(app);
    const sim=app.simulation(), scene=app.renderState().scene;
    parkCab(sim); app.key('KeyF'); app.key('KeyF',false); app.frames();
    assert.equal(sim.player.mode,'drive');
    const cab=sim.vehicle, smoke=scene.getObjectByName('Car smoke');
    const pointLights=()=>scene.children.filter(child=>child.isPointLight).length;
    const lightsBefore=pointLights();
    sim.endingSeconds=.5;
    vehicleDamage.impactVehicle(cab,38,-Math.sin(cab.angle),-Math.cos(cab.angle),sim.elapsed,
      {x:cab.x+2*Math.sin(cab.angle),z:cab.z+2*Math.cos(cab.angle)});
    app.frames(4,50);
    assert.ok(cab.burningSince!=null && shared.uNycFire.value.w>0);
    assert.equal(pointLights(),lightsBefore);
    assert.ok(smoke.geometry.drawRange.count>0 && smoke.geometry.drawRange.count<=360);
    app.click('first-person-button'); app.frames();
    assert.equal(app.state().firstPersonView,true);
    for (let i=0; i<40 && !cab.destroyed; i++) app.frames(1,250);
    assert.ok(cab.destroyed && sim.ending?.kind==='wasted');
    assert.ok(shared.uNycFire.value.w>20,'the explosion lights the street');
    app.frames(32,50);
    assert.equal(sim.ending,null);
    await app.until(()=>!app.state().traveling);
    assert.equal(sim.health,100);
    assert.equal(sim.player.mode,'walk');
    assert.equal(shared.uNycFire.value.w,0);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally { app.close(); }
});

test('the street advances a real second in ten rendered frames and K toggles the skateboard', async () => {
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(), before=sim.elapsed;
    app.frames(10,100);
    assert.ok(Math.abs(sim.elapsed-before-1)<.017);
    await finishArrival(app);
    app.frames(8,50);
    const foot=app.camera();
    app.key('KeyK');app.key('KeyK',false);app.frames();
    assert.equal(sim.player.mode,'skate');
    const skating=app.camera();
    assert.ok(foot.position.distanceTo(skating.position)<.19,'taking out the board preserves the street camera');
    assert.ok(foot.quaternion.angleTo(skating.quaternion)<.037);
    assert.ok(app.renderState().scene.getObjectByName('Skateboard').visible);
    app.key('KeyK');app.key('KeyK',false);app.frames();
    assert.equal(sim.player.mode,'walk');
    assert.ok(app.camera().position.distanceTo(skating.position)<.19,'no cut when stowing');
    assert.equal(app.renderState().scene.getObjectByName('Skateboard').visible,false);
    const time=app.state().time;
    app.key('KeyT');app.key('KeyT',false);assert.equal(app.state().time,time);
    app.key('Escape');assert.match(app.elements.get('street-performance').textContent,/\d+ FPS/);
    app.click('time-button');assert.notEqual(app.state().time,time);
    app.click('controller-sprint');
    assert.equal(app.storage.get('nyc.controller-sprint'),'hold');
  } finally {app.close();}
});

test('city sound starts with the game and the horn works from keyboard, pad and touch', async t => {
  t.mock.method(CityAudio.prototype, 'setEnabled', async function (enabled) {
    this.enabled = enabled;
    return enabled;
  });
  const horn = t.mock.method(CityAudio.prototype, 'horn', () => {});
  const release = t.mock.method(CityAudio.prototype,'releaseHorn',()=>{});
  const app = await bootHarness({ coarsePointer: true });
  try {
    app.click('start-button');
    await app.until(() => app.elements.get('sound-value').textContent === 'ON');
    app.click('view-button');
    app.key('KeyE'); app.key('KeyE', false);
    assert.equal(horn.mock.callCount(), 0, 'the horn belongs to the vehicle');

    parkCab(app.simulation());
    app.key('KeyF'); app.key('KeyF', false);
    app.frames(6);
    assert.equal(app.elements.get('touch-horn').hidden, false);
    const car = app.simulation().vehicle;
    const tap = () => { app.key('KeyH'); app.key('KeyH',false); };
    tap(); assert.equal(car.headlights,'high');
    tap(); assert.equal(car.headlights,'off');
    app.key('KeyH'); app.frames(20); assert.equal(car.highBeamFlash,true);
    app.key('KeyH',false); app.frames();
    assert.equal(car.highBeamFlash,false); assert.equal(car.headlights,'off');
    tap(); assert.equal(car.headlights,'normal');
    const lights = app.elements.get('touch-lights');
    assert.equal(lights.hidden,false);
    lights.dispatch('pointerdown',{pointerId:8,button:0});
    app.frames(20); assert.equal(car.highBeamFlash,true);
    lights.dispatch('pointercancel',{pointerId:8});
    app.frames(); assert.equal(car.highBeamFlash,false); assert.equal(car.headlights,'normal');
    app.key('KeyE');app.frames(4);
    assert.equal(horn.mock.callCount(),1);assert.equal(horn.mock.calls[0].arguments[1],'hold');
    assert.equal(release.mock.callCount(),0);app.key('KeyE',false);assert.equal(release.mock.callCount(),1);
    const pad = { axes: [0,0,0,0], buttons: Array.from({length:16}, () => ({pressed:false,value:0})) };
    app.pads.push(pad);
    pad.buttons[15].pressed = true; app.frames(20);
    assert.equal(car.highBeamFlash,true);
    pad.buttons[15].pressed = false; app.frames();
    assert.equal(car.highBeamFlash,false); assert.equal(car.headlights,'normal');
    pad.buttons[15].pressed = true; app.frames();
    pad.buttons[15].pressed = false; app.frames(); assert.equal(car.headlights,'high');
    pad.buttons[10].pressed = true;
    app.frames();
    app.pads.pop();app.frames();
    assert.equal(horn.mock.callCount(), 2);assert.equal(release.mock.callCount(),2);
    app.click('touch-horn');
    assert.equal(horn.mock.callCount(), 3);
    const button=app.elements.get('touch-horn');
    const pointer=type=>button.dispatch(type,{pointerId:3,button:0});
    pointer('pointerdown');app.frames(4);assert.equal(horn.mock.calls.at(-1).arguments[1],'hold');
    pointer('pointercancel');assert.equal(release.mock.callCount(),3);

    app.key('Escape'); app.key('Escape', false);
    app.click('sound-button');
    await app.until(() => app.elements.get('sound-value').textContent === 'OFF');
    assert.equal(app.storage.get('nyc.city-sound'), 'off');
    assert.deepEqual(app.errors, []);
  } finally { app.close(); }
});

test('five-borough app boots, walks, enters a cab, delivers, saves and pauses through production UI', async () => {
  let holdStartupRoads=true;
  const app = await bootHarness({ stored: JSON.stringify({ version: 1, cash: 225, deliveries: 2 }), coarsePointer:true,
    holdRoads:url=>holdStartupRoads&&url.startsWith('./roads/'),
    beforeBootReady:async({elements,until,roadWaiters})=>{
      const loading=elements.get('startup-loading'),start=elements.get('start-button');
      assert.equal(loading.hidden,false);
      assert.equal(start.hidden,true);
      await until(()=>roadWaiters.length>0);
      {const shown=elements.get('startup-progress').value;assert.ok(shown>=.35&&shown<.6,`the bar is part way: ${shown}`);}
      assert.match(elements.get('startup-stage').textContent,/streets and buildings/);
      assert.equal(loading.hidden,false);assert.equal(start.disabled,true);
      assert.equal(elements.get('start-online').hidden,false,'sign-in can overlap street loading');
      holdStartupRoads=false;roadWaiters.splice(0).forEach(resolve=>resolve());
    }
  });
  try {
    assert.equal(app.errors.length, 0, app.errors[0]?.stack);
    assert.equal(app.elements.get('start-button').disabled, false);
    // The solo map stays behind the progress bar until the city is on screen.
    assert.equal(app.elements.get('start-button').hidden,true);
    assert.equal(app.elements.get('startup-loading').hidden,false);
    assert.ok(app.elements.get('startup-progress').value<1);
    for(let i=0;i<60&&app.elements.get('start-button').hidden;i++){app.frames(10);await new Promise(resolve=>setTimeout(resolve,50));}
    assert.equal(app.elements.get('startup-progress').value,1);
    assert.equal(app.elements.get('start-button').hidden,false);
    assert.equal(app.elements.get('startup-loading').hidden,true);
    assert.ok(app.state().buildings>=280,'actual SoHo I3S ground surfaces reach the simulation');
    assert.equal(app.state().totalBuildings,1083529);
    assert.ok(app.state().ground.loaded>0);
    assert.equal(app.state().bootReady,true);
    // The original vehicle roster is joined by local traffic before
    // the loading screen lifts. Its size depends on the hourly mix.
    const arrivals=app.simulation().cars.filter(c=>/^traffic-\d{3,}$/.test(c.id));
    assert.equal(app.state().cars-arrivals.length,15);
    assert.ok(arrivals.length>0 && arrivals.every(c=>c._edge));
    assert.equal(app.state().cash, 225);
    app.frames(2);
    parkCab(app.simulation());
    app.click('start-button');
    assert.equal(app.state().started, true);
    assert.equal(app.elements.get('intro').hidden, true);
    assert.equal(app.elements.get('world').focused, true);
    assert.equal(app.state().cityView,true,'entering the game first exposes all five boroughs');
    assert.equal(app.elements.get('touch-controls').hidden,true,'city overview hides driving controls on touch devices');
    const overviewState=app.state(),overviewNotice=app.simulation().notice,overviewCars=app.simulation().cars;
    for(const code of ['KeyE','KeyN','KeyL']){
      app.key(code);app.key(code,false);
      assert.deepEqual(app.state().player,overviewState.player,`${code} cannot change the player from city overview`);
      assert.deepEqual(app.state().mission,overviewState.mission,`${code} cannot start or reset a job from city overview`);
      assert.equal(app.simulation().cars,overviewCars,`${code} cannot replace vehicles from city overview`);
      assert.equal(app.simulation().notice,overviewNotice,`${code} cannot trigger a gameplay notice from city overview`);
    }
    app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    assert.equal(app.state().stream.visibleChunks,5,'all five real borough fixtures reach the city overview');
    app.click('view-button');assert.equal(app.state().cityView,false);
    assert.equal(app.elements.get('touch-controls').hidden,false,'street view restores touch controls');
    app.key('F6');app.key('F6',false);app.frames(2);assert.equal(app.state().aerialView,true);
    app.key('F6');app.key('F6',false);assert.equal(app.state().cityView,true);
    assert.equal(app.elements.get('touch-controls').hidden,true,'returning to city overview hides touch controls again');
    app.click('city-button');assert.equal(app.state().cityView,false);assert.equal(app.state().aerialView,false);
    const health = app.elements.get('health-display');
    const healthBar = app.elements.get('health-bar');
    const balance = app.elements.get('cash-display');
    const radar = app.elements.get('map-panel');
    assert.equal(app.elements.has('speed'), false);
    assert.equal(health.hidden, true);
    assert.equal(balance.hidden, true);
    app.simulation().hurt(12);
    app.frames(6);
    assert.equal(health.hidden, false, 'damage reveals health without a key press');
    assert.equal(healthBar.value, 88);
    const healthValue=app.elements.get('health-value');
    assert.equal(healthValue.textContent,'88');
    app.simulation().hurt(67);
    app.frames(2);
    assert.equal(healthBar.value,21);
    assert.equal(healthValue.textContent,'21');
    assert.ok(health.classes.has('low'));
    assert.equal(balance.hidden, true);
    assert.equal(radar.classes.has('radar-expanded'), false);
    app.simulation().health = 100;
    app.frames(6);
    assert.equal(healthBar.value, 100, 'healing updates the health bar');
    assert.equal(healthValue.textContent,'100');
    assert.ok(!health.classes.has('low'));
    app.key('KeyZ');app.key('KeyZ', false);
    assert.equal(health.hidden, false);
    assert.equal(healthBar.value, 100);
    assert.equal(balance.hidden, false);
    assert.equal(app.elements.get('cash').textContent, '$225');
    assert.equal(radar.classes.has('radar-expanded'), true);
    assert.equal(app.state().map.open, false);
    assert.equal(app.state().paused, false);
    assert.equal(app.key('Escape').defaultPrevented,true);
    app.key('Escape',false);
    assert.equal(app.elements.get('pause-map').hidden,false,'the pause menu opens on the map tab');
    app.key('KeyE');app.key('KeyE',false);
    assert.deepEqual([app.elements.get('pause-map').hidden,app.elements.get('pause-player').hidden],[true,false],'E moves to the next tab');
    app.key('KeyQ');app.key('KeyQ',false);
    assert.equal(app.elements.get('pause-map').hidden,false,'Q moves back');
    app.click('sources-button');
    assert.equal(app.state().paused,true);
    assert.equal(app.elements.get('sources-dialog').open,true);
    app.key('Escape');app.key('Escape',false);
    assert.equal(app.elements.get('sources-dialog').open,false);
    assert.equal(app.elements.get('pause-dialog').open,true);
    assert.equal(app.state().paused,true);
    app.click('resume-button');
    const initial = app.state().player;
    app.key('KeyW');
    app.key('ArrowUp'); app.key('ArrowUp', false);
    app.click('phone-app-bank');
    app.frames(20);
    assert.equal(app.elements.get('phone-bank').hidden, false);
    app.key('KeyW', false);
    const walked = app.state().player;
    assert.ok(Math.hypot(walked.x - initial.x, walked.z - initial.z) > 0.2, 'held movement continues through opening the phone and browsing Bank');
    app.key('Escape'); app.key('Escape', false);
    app.key('Escape'); app.key('Escape', false); app.click('recover-button');
    app.key('KeyF'); app.key('KeyF', false);
    assert.equal(app.state().player.mode, 'drive');
    app.simulation().hurt(26);
    app.key('KeyZ');app.key('KeyZ', false);
    assert.equal(health.hidden, false);
    assert.equal(balance.hidden, false);
    assert.equal(healthBar.value, 74, 'the bar shows player health even in a car');
    app.simulation().hurt(9);
    app.frames(6);
    assert.equal(healthBar.value, 65);
    const pad = { axes: [0,0,0,0], buttons: Array.from({length:16}, () => ({pressed:false,value:0})) };
    app.pads.push(pad);
    pad.buttons[13].pressed = true;
    app.frames();
    app.pads.pop();
    assert.equal(health.hidden, false, 'checking status keeps the health indicator visible');
    assert.equal(balance.hidden, false);
    assert.equal(radar.classes.has('radar-expanded'), true);
    assert.equal(app.elements.get('cash').textContent, '$225');
    app.key('ArrowUp');app.key('ArrowUp', false);
    app.click('phone-close');interactionChoice(app,'Delivery job');
    app.frames(6);
    assert.equal(app.state().mission.phase, 'active');
    assert.equal(app.elements.get('phone').hidden, true);
    assert.equal(app.elements.get('mission-title').textContent, app.state().mission.target.name);
    app.click('map-button');
    assert.equal(app.elements.get('game-map').hidden,false);
    assert.equal(app.state().map.open,true);
    app.click('game-map-close');
    app.key('ArrowUp'); app.key('ArrowUp', false);
    app.key('KeyW'); app.frames(20);
    const phoneSpeed = app.state().player.speed;
    assert.ok(phoneSpeed > 1, 'the accelerator works while browsing the phone');
    app.key('Escape'); app.key('Escape', false);
    app.frames(6); app.key('KeyW', false);
    assert.ok(app.state().player.speed > phoneSpeed, 'closing the phone preserves held throttle');

    app.key('Escape'); app.key('Escape', false);
    assert.equal(app.state().paused, true);
    assert.equal(app.elements.get('pause-dialog').open, true);
    const paused = app.state();
    app.key('KeyW'); app.frames(30); app.key('KeyW', false);
    assert.equal(app.state().player.x, paused.player.x);
    assert.equal(app.state().player.z, paused.player.z);
    assert.equal(app.state().mission.timeLeft, paused.mission.timeLeft);
    app.click('resume-button');
    assert.equal(app.state().paused, false);
    assert.equal(app.elements.get('pause-dialog').open, false);

    // Place the real car at its real destination to test completion integration
    // deterministically, leaving route-driving behavior to simulation tests.
    const simulation = app.simulation();
    const vehicle = simulation.cars.find(car => car.id === simulation.player.vehicleId);
    Object.assign(vehicle, { x: simulation.mission.target.x, z: simulation.mission.target.z, speed: 0 });
    app.frames(12);
    assert.equal(app.state().mission.phase, 'complete');
    assert.equal(app.state().deliveries, 3);
    assert.ok(app.state().cash > 225);
    const saved = JSON.parse(app.storage.get('nyc-after-hours-v1'));
    assert.equal(saved.deliveries, app.state().deliveries);
    assert.equal(saved.cash, app.state().cash);
    assert.equal(app.elements.get('mission-kicker').textContent, 'DELIVERY COMPLETE');
    assert.equal(app.elements.has('job-button'), false);
    // Leaving the tab neither pauses the game nor opens its menu.
    app.document.hidden = true;
    app.document.dispatch('visibilitychange');
    assert.equal(app.state().paused, false);
    app.document.hidden = false;
    assert.ok(app.rendererInstances[0].renderCount > 60);
    assert.equal(app.errors.length, 0);
  } finally { app.close(); }
});

test('gamepad Start pauses and resumes without keyboard or mouse', async () => {
  const app = await bootHarness();
  try {
    assert.equal(app.errors.length, 0, app.errors[0]?.stack);
    app.click('start-button');
    const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 12 }, () => ({ pressed: false, value: 0 })) };
    app.pads.push(pad);
    app.frames(2);
    pad.buttons[9].pressed = true; app.frames();
    assert.equal(app.state().paused, true);
    pad.buttons[9].pressed = false; app.frames(2);
    pad.buttons[9].pressed = true; app.frames();
    assert.equal(app.state().paused, false, 'the paused loop must still poll controller button edges');
    assert.equal(app.elements.get('pause-dialog').open, false);
  } finally { app.close(); }
});

test('blocked local storage does not prevent the game from starting or playing', async () => {
  const app = await bootHarness({ unavailableStorage: true });
  try {
    assert.equal(app.errors.length, 0, app.errors[0]?.stack);
    app.click('start-button');
    app.frames(12);
    assert.equal(app.state().started, true);
    assert.equal(app.state().cash, 0);
    assert.equal(app.storage.size, 0);
  } finally { app.close(); }
});

test('online sign-in can retry while the city loads and joins once after the roads arrive',async()=>{
  let hold=true,attempts=0,loads=0;
  const events=[];
  const app=await bootHarness({
    holdRoads:url=>hold && url.startsWith('./roads/'),
    beforeBootReady:async({elements,until,roadWaiters,context})=>{
      await until(()=>roadWaiters.length>0);
      const button=elements.get('start-online');
      // Isolate the account and network. Leave the real city loader and
      // both production start buttons in charge of when travel can begin.
      context.onlineAccount=()=>({enter:async()=>++attempts>1});
      context.travel=async place=>{events.push(place.name);return true;};
      context.loadLobbyModules=async()=>{
        if(++loads===1)throw new Error('temporary module failure');
        return [
          {createLobbyUI:()=>({open:async(auto,signedIn)=>events.push([auto,signedIn])})},
          {createOnlineCity:()=>({})},{},{}
        ];
      };
      assert.equal(loads,0,'solo startup leaves the multiplayer scripts alone');
      button.click();
      await new Promise(resolve=>setImmediate(resolve));
      assert.equal(attempts,1);
      assert.equal(loads,1,'request the lobby while signing in');
      assert.equal(button.disabled,false);
      assert.equal(elements.get('intro').hidden,false);
      button.click();
      await until(()=>button.disabled);
      assert.equal(elements.get('start-online-label').textContent,'Joining…');
      button.click();
      assert.equal(attempts,2);
      assert.equal(loads,2,'a failed preload does not poison the next attempt');
      assert.equal(elements.get('intro').hidden,false);
      assert.deepEqual(events,[]);
      hold=false;roadWaiters.splice(0).forEach(resolve=>resolve());
    }
  });
  try{
    await app.until(()=>events.length>=2);
    assert.deepEqual(events,[RENDEZVOUS.name,[true,true]]);
    assert.equal(loads,2,'opening the lobby reuses the successful request');
    assert.equal(app.state().started,true);
    assert.deepEqual(app.errors,[]);
  }finally{app.close();}
});

test('a failed city request displays the loading error and keeps play disabled', async () => {
  const app = await bootHarness({ fetchOK: false });
  try {
    assert.equal(app.errors.length, 1);
    assert.equal(app.elements.get('start-button').disabled, true);
    assert.equal(app.elements.get('start-online').hidden, true);
    assert.equal(app.elements.get('load-error').hidden, false);
    assert.match(app.elements.get('load-error').textContent, /city data could not load/);
    assert.equal(app.elements.get('startup-loading').hidden,true);
    assert.equal(app.elements.get('startup-retry').hidden,false);
    let reloaded=false;
    app.window.location={reload(){reloaded=true;}};
    app.click('startup-retry');assert.equal(reloaded,true);
    assert.equal(app.window.nycGame, undefined);
  } finally { app.close(); }
});

test('unavailable survey geometry exhausts bounded retries and leaves play disabled',async()=>{
  const app=await bootHarness({geometryOK:false});
  try{
    assert.equal(app.errors.length,1);
    assert.equal(app.state().bootReady,false);
    assert.equal(app.elements.get('start-online').hidden,true);
    assert.equal(app.elements.get('start-button').disabled,true);
    assert.equal(app.elements.get('load-error').hidden,false);
    assert.match(app.elements.get('load-error').textContent,/NYC geometry service returned 503/);
    assert.equal(app.requests.filter(url=>url.startsWith(index.source.service)).length,3);
    app.click('start-button');assert.equal(app.state().started,false);
  }finally{app.close();}
});

test('failed aerial images retain playable surveyed geometry and disclose missing imagery', async () => {
  const app = await bootHarness({ imageryOK: false });
  try {
    assert.equal(app.errors.length, 0, app.errors[0]?.stack);
    assert.equal(app.state().ground.loaded, 0);
    assert.ok(app.state().ground.failures>0);
    assert.match(app.elements.get('imagery-status').textContent,/unavailable/);
    assert.equal(app.elements.get('start-button').disabled,false);
    app.click('start-button');app.click('view-button');app.frames(2);
    assert.equal(app.state().started,true);
    assert.ok(app.state().buildings>=280);
  } finally { app.close(); }
});

test('street view builds surveyed SoHo street surfaces and shares source imagery with roofs and shadow receivers', async () => {
  const app = await bootHarness();
  try {
    app.frames(2);
    assert.equal(app.state().streetscape.surfaces,0);
    assert.ok(!app.requests.some(url=>url.startsWith('./street-detail/')),'city overview does not download neighborhood surface chunks');
    assert.equal(app.rendererInstances[0].shadowMap.enabled,true,'the opening skyline shot is lit with sun shadows');
    const roofMaterial=app.renderState().scene.getObjectByName('NYC survey node 4341').material;
    const openingMaterialVersion=roofMaterial.version;
    app.click('start-button');app.frames(2);
    assert.equal(app.rendererInstances[0].shadowMap.enabled,false,'the five-borough map draws no sun shadows');
    assert.ok(roofMaterial.version>openingMaterialVersion,'leaving the opening shot invalidates the shadow shader variant');
    const overviewMaterialVersion=roofMaterial.version;
    app.click('view-button');app.frames(2);
    assert.ok(roofMaterial.version>overviewMaterialVersion,'entering local view invalidates the shadow shader variant');
    const localMaterialVersion=roofMaterial.version;
    await app.until(()=>{app.frames();return app.state().streetscape.cells>0&&app.state().streetscape.loading===0&&app.state().streetDetail.loading===0&&app.state().ground.loading===0;});
    app.frames();
    assert.equal(roofMaterial.version,localMaterialVersion,'steady local rendering must not recompile materials every frame');
    const {scene,localOrthophoto,roofUniforms}=app.renderState();
    const group=scene.getObjectByName('NYC mapped street surfaces');
    assert.ok(group?.visible);
    assert.ok(group.getObjectByName('NYC measured transport decks'),'source bridge decks have a separate height batch');
    const mesh=group.children[0];
    assert.equal(mesh.visible,false,'the aerial drape gives way to built street surfaces');
    assert.equal(mesh.geometry.attributes.position?.count||0,0,'no hidden duplicate of the street polygons is built');
    // Roadbeds, sidewalks and paint are built from the bundled survey outlines.
    const streets=scene.getObjectByName('Street surfaces');
    assert.ok(streets?.visible);
    assert.ok(app.state().streetscape.surfaces>100,'bundled official outlines reach the production scene');
    const kindOf=name=>streets.children.filter(child=>child.name.startsWith(`Street ${name} `));
    const roads=kindOf('road'),walks=kindOf('walk'),paint=kindOf('marks');
    assert.ok(roads.length>0&&walks.length>0&&paint.length>0,'asphalt, sidewalks and road paint each have a batch');
    assert.ok(roads.reduce((sum,child)=>sum+child.geometry.attributes.position.count,0)>1000);
    // The offline terrain is flat at zero, so heights show exactly what was added.
    const near=(a,b)=>Math.abs(a-b)<1e-6;
    for(const child of roads){const p=child.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(near(p.getY(i),ROAD_LIFT),'roadbeds lie one fixed lift above measured ground');}
    for(const child of walks){const p=child.geometry.attributes.position;for(let i=0;i<p.count;i++){
      const y=p.getY(i);assert.ok(near(y,ROAD_LIFT)||near(y,SIDEWALK_LIFT)||near(y,SIDEWALK_LIFT+.004)||near(y,-.03),`sidewalks rise one kerb above the roadbed, not ${y}`);
    }}
    for(const child of [...roads,...walks,...paint])assert.ok(child.material.isMeshStandardMaterial&&child.receiveShadow);
    assert.ok(app.state().streetscape.lamps>10,'street lamps stand along surveyed kerbs');
    assert.ok(scene.getObjectByName('Street lamps').count>10);
    // Cars stand at those kerbs: simulated like any other, drawn together.
    app.frames(2);
    const parkedGroup=scene.getObjectByName('Parked cars');
    const batchedBodies=()=>parkedGroup.children.filter(child=>/bodies$/.test(child.name)).reduce((sum,child)=>sum+child.count,0);
    await app.until(()=>{
      app.frames();
      return batchedBodies()+parkedGroup.userData.culledCount+app.parkedModels()===app.state().parkedCars;
    },'streamed and articulated models cover every parked car');
    const parked=app.state().parkedCars,individualParked=app.parkedModels(),batched=parked-individualParked-parkedGroup.userData.culledCount;
    assert.ok(parked>20,`${parked} cars are parked around the SoHo spawn`);
    assert.equal(batchedBodies(),batched);
    // Four wheels a car: those close by in full, those down the street as plain rings.
    const fineTyres=parkedGroup.getObjectByName('Parked car tyres').count,plainTyres=parkedGroup.getObjectByName('Parked car tyres, far').count;
    assert.equal(fineTyres+plainTyres,batched*4);assert.ok(fineTyres>0&&plainTyres>0,`${fineTyres} fine and ${plainTyres} plain tyres`);
    assert.equal(parkedGroup.getObjectByName('Parked Cabin upholstery').count,fineTyres/4,'only the cars close by have their seats drawn');
    // Of the cars that move, those close by have a model of their own; the rest are drawn together too, out to where cars are drawn at all.
    const models=scene.children.filter(child=>child.userData?.chassis).length-individualParked,distant=scene.getObjectByName('Distant traffic');
    const together=distant.children.filter(child=>/bodies$/.test(child.name)&&child.visible).reduce((sum,child)=>sum+child.count,0);
    assert.ok(models>=1&&models+together<=app.state().cars-parked,`${models} models and ${together} drawn together, of ${app.state().cars-parked} that move`);
    assert.equal(distant.getObjectByName('Distant car tyres').count+distant.getObjectByName('Distant car tyres, far').count,together*4);
    const sim = app.simulation();
    const farCar = sim.cars.find(car => car._kerb && Math.hypot(car.x - sim.player.x, car.z - sim.player.z) > 52);
    const exterior = () => scene.children.find(mesh => mesh.userData.chassis && mesh.position.x === farCar.x && mesh.position.z === farCar.z);
    assert.ok(farCar && !exterior());
    farCar.dents = { [vehicleDamage.PANEL.front]: .1 };
    app.frames();
    assert.ok(exterior()?.userData.detail.pieces.windshield.visible, 'a cracked windshield keeps its individual mesh');
    farCar.brokenGlass = vehicleDamage.PANEL.front;
    app.frames();
    assert.equal(exterior()?.userData.detail.pieces.windshield.visible, false, 'a broken windshield stays missing across the street');
    farCar.dents = null;
    farCar.brokenGlass = 0;
    app.frames();
    assert.ok(!exterior(), 'a repaired car rejoins the intact batch');
    assert.equal(app.elements.get('quality-value').textContent,'BALANCED');
    assert.equal(app.rendererInstances[0].shadowMap.enabled,true,'balanced quality retains nearby shadows');
    const localGround=scene.getObjectByName('NYC 2024 aerial imagery').children.filter(child=>child.visible&&child.material.isMeshStandardMaterial);
    assert.ok(localGround.length>0);
    assert.ok(localGround.every(child=>child.receiveShadow&&child.material.map.colorSpace===THREE.SRGBColorSpace));
    assert.ok(app.imageRequests.some(url=>url.includes('/tile/19/')),'local appearance uses the actual high-resolution orthophoto service');
    assert.equal(localOrthophoto.texture.image.width,2304);
    assert.equal(localOrthophoto.texture.colorSpace,THREE.SRGBColorSpace);
    assert.equal(roofUniforms.cityUseLocalOrtho.value,true);
    assert.equal(roofUniforms.cityLocalOrtho.value,localOrthophoto.texture);
    assert.deepEqual(roofUniforms.cityLocalOrthoBounds.value.toArray(),[
      localOrthophoto.bounds.minX,localOrthophoto.bounds.maxX,localOrthophoto.bounds.minZ,localOrthophoto.bounds.maxZ,
    ]);
    // Inspect the production shader hook's bindings without claiming a GPU
    // compile. Both street and roof sampling must see the same moving atlas.
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.streetUseLocal.value,true);
    assert.equal(shader.uniforms.streetLocal.value,localOrthophoto.texture);
    assert.deepEqual(shader.uniforms.streetLocalBounds.value.toArray(),roofUniforms.cityLocalOrthoBounds.value.toArray());
    const destination=app.roadIndex().places.findIndex(place=>place.borough==='Staten Island');
    spawnAtPreset(app,app.roadIndex().places[destination].name);
    await app.until(()=>!app.state().traveling);app.frames(2);
    assert.equal(app.state().streetDetail.covered,false);
    assert.equal(app.state().streetscape.surfaces,0,'SoHo outlines do not follow the player into another borough');
    assert.ok(streets.children.every(child=>!child.visible),'street batches from the previous neighbourhood are hidden');
    assert.equal(app.elements.get('street-detail-status').textContent,'');
    assert.equal(localOrthophoto.texture,app.renderState().localOrthophoto.texture,'travel moves atlas coverage without replacing its GPU texture');
    assert.ok(localOrthophoto.bounds.minX<app.state().player.x&&localOrthophoto.bounds.maxX>app.state().player.x);
    assert.ok(localOrthophoto.bounds.minZ<app.state().player.z&&localOrthophoto.bounds.maxZ>app.state().player.z);
    const beforeCityMaterialVersion=roofMaterial.version;
    app.click('city-button');app.frames();
    assert.equal(group.visible,false);
    assert.equal(streets.visible,false);
    assert.equal(app.rendererInstances[0].shadowMap.enabled,false);
    assert.ok(roofMaterial.version>beforeCityMaterialVersion,'city overview invalidates the now-disabled shadow variant');
    const cityMaterialVersion=roofMaterial.version;app.frames();
    assert.equal(roofMaterial.version,cityMaterialVersion);
    assert.equal(app.errors.length,0);
  } finally { app.close(); }
});

test('failed or stalled optional street data keep the full city playable', async () => {
  for(const streetFailure of ['index','chunks','stalled-index']){
    const app=await bootHarness({streetFailure});
    try{
      assert.equal(app.state().bootReady,true);
      assert.equal(app.elements.get('load-error').hidden,true);
      app.click('start-button');app.click('view-button');app.frames(2);
      if(streetFailure!=='chunks'){
        assert.equal(app.state().streetDetail,null);
        if(streetFailure==='index')assert.match(app.elements.get('street-detail-status').textContent,/Mapped street data is unavailable/);
        else assert.equal(app.elements.get('street-detail-status').textContent,'','a pending optional request does not manufacture an error');
      }
      else{
        await app.until(()=>app.state().streetDetail.failures>0&&app.state().streetDetail.loading===0);
        assert.equal(app.state().streetscape.surfaces,0);
        assert.match(app.elements.get('street-detail-status').textContent,/mapped street surfaces are unavailable here/);
      }
      const before=app.state().player;
      app.key('KeyW');app.frames(20);app.key('KeyW',false);
      assert.ok(Math.hypot(app.state().player.x-before.x,app.state().player.z-before.z)>.1,'optional surface failure cannot block walking');
      const destination=app.roadIndex().places.findIndex(place=>place.borough==='Staten Island');
      spawnAtPreset(app,app.roadIndex().places[destination].name);
      await app.until(()=>!app.state().traveling);app.frames(8);
      assert.equal(app.elements.get('district-name').textContent,'STATEN ISLAND');
      assert.equal(app.state().stream.readyAtFocus,true);
      if(streetFailure==='chunks'){
        assert.equal(app.elements.get('street-detail-status').textContent,'','leaving mapped coverage clears its failed-chunk warning');
        const soho=app.roadIndex().places.findIndex(place=>place.name==='SoHo');
        assert.ok(soho>=0);
        spawnAtPreset(app,app.roadIndex().places[soho].name);
        await app.until(()=>!app.state().traveling);app.frames();
        await app.until(()=>app.state().streetDetail.failures>0&&app.state().streetDetail.loading===0);
        assert.match(app.elements.get('street-detail-status').textContent,/unavailable here/);
        app.setStreetFailure(null);app.advanceTime(5001);app.frames();
        await app.until(()=>{app.frames();return app.state().streetDetail.failures===0&&app.state().streetDetail.loading===0
          &&app.state().streetscape.failures===0&&app.state().streetscape.loading===0&&app.state().streetscape.cells>0;});
        app.frames();
        assert.ok(app.state().streetscape.surfaces>100,'street surfaces return once their source does');
        assert.equal(app.elements.get('street-detail-status').textContent,'','successful source retries clear the Sources notice');
      }
      assert.equal(app.errors.length,0);
    }finally{app.close();}
  }
});

test('borough selector loads actual Staten Island streets and geometry before moving the player',async()=>{
  const app=await bootHarness({stored:JSON.stringify({version:1,cash:375,deliveries:4})});
  try{
    app.click('start-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    const places=app.roadIndex().places;
    const destination=places.findIndex(place=>place.borough==='Staten Island');
    assert.ok(destination>=0);
    const initial={...app.state().player};
    const address=app.elements.get('address-input');
    address.value='Staten Island';
    address.dispatch('input');
    const matches=app.elements.get('address-results').children;
    assert.ok(matches.some(button=>button.textContent.includes('Clove Lake')),
      'typing a borough shows matching parks and neighborhoods in the same list');
    const option=matches.find(button=>button.textContent.startsWith(places[destination].name));
    assert.ok(option);
    option.click();
    assert.equal(app.state().traveling,false,'selecting a preset previews it before spawning');
    assert.equal(app.state().navigation.selected.name,places[destination].name);
    assert.deepEqual({...app.state().player},initial);
    app.click('spawn-button');
    assert.equal(app.state().traveling,true);
    assert.equal(app.elements.get('spawn-button').disabled,true);
    assert.equal(app.state().player.x,initial.x,'asynchronous travel retains the previous position until ready');
    await app.until(()=>!app.state().traveling);
    assert.equal(app.state().cityView,false);
    assert.ok(Math.hypot(app.state().player.x-initial.x,app.state().player.z-initial.z)>9000);
    assert.ok(Math.hypot(app.state().player.x-places[destination].x,app.state().player.z-places[destination].z)<100);
    assert.equal(app.state().stream.readyAtFocus,true);
    assert.equal(app.state().cash,375);assert.equal(app.state().deliveries,4);
    assert.ok(app.simulation().city.buildings.some(building=>building.polygon.some(([x,z])=>x < -6000 && z > 8500)),
      'the Staten Island fixture is decoded at its actual location and published to physics');
    app.frames(6);
    assert.equal(app.elements.get('district-name').textContent,'STATEN ISLAND');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('a late street refresh cannot replace the roads of a newly selected borough',async()=>{
  const held=new Set();
  const app=await bootHarness({holdRoads:url=>held.has(url)});
  try{
    app.click('start-button');app.click('view-button');
    const queens=fixtureNodes.find(node=>node.resource===301);
    for(const cell of cellsAround(app.roadIndex(),queens))held.add(cell.url);
    Object.assign(app.simulation().player,{x:queens.x,z:queens.z});
    app.frames(2);
    await app.until(()=>app.waitingRoads()>0,'the old neighborhood street request should remain in flight');
    const destination=app.roadIndex().places.findIndex(place=>place.borough==='Staten Island');
    spawnAtPreset(app,app.roadIndex().places[destination].name);
    await app.until(()=>!app.state().traveling);
    const roads=app.simulation().city.roads,arrival={...app.state().player};
    assert.ok(roads.length>0);
    app.releaseRoads();await new Promise(resolve=>setImmediate(resolve));
    assert.equal(app.simulation().city.roads,roads,'road epoch rejects the stale Queens refresh');
    assert.equal(app.state().player.x,arrival.x);assert.equal(app.state().player.z,arrival.z);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.releaseRoads();app.close();}
});

function checkWalkingEye(app) {
  const body=app.window.nycGame.playerBody, p=app.simulation().player;
  const expected=body?.mesh.visible ? body.eyePosition(new THREE.Vector3())
    : new THREE.Vector3(p.x,p.y+(body?.rig.height??1.76)-.12,p.z);
  assert.ok(app.camera().position.distanceTo(expected)<1e-6,'level view follows the current walking eye');
}

function cameraRight(app){
  const right=new THREE.Vector3(1,0,0).applyQuaternion(app.camera().quaternion);
  right.y=0;return right.normalize();
}

function orbitWalkingCamera(app,targetYaw){
  const delta=Math.atan2(Math.sin(targetYaw-app.camera().yaw),Math.cos(targetYaw-app.camera().yaw));
  const canvas=app.elements.get('world');
  canvas.dispatch('pointerdown',{clientX:0,clientY:0,pointerId:1});
  canvas.dispatch('pointermove',{clientX:-delta/.005,clientY:0,pointerId:1});
  canvas.dispatch('pointerup',{pointerId:1});
  app.frames(75);
}

function aerialPose(app){
  const camera=app.camera(),direction=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
  assert.ok(direction.y<-.1,'the aerial camera must look down toward the city');
  // Recover the viewed ground point geometrically, without depending on the
  // name or implementation of the camera's internal tracking state.
  const focus=camera.position.clone().addScaledVector(direction,-camera.position.y/direction.y);
  return {...camera,focus,distance:camera.position.distanceTo(focus)};
}

test('aerial movement and stopping translate a fixed view with sufficient ground depth precision',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    const sim=app.simulation(),spawn={...sim.player};
    const clear=sim.city.roads.flatMap(road=>road.points.slice(1).map((point,i)=>({x:(point[0]+road.points[i][0])/2,z:(point[1]+road.points[i][1])/2})))
      .find(point=>Math.hypot(point.x-spawn.x,point.z-spawn.z)<250&&!sim.isBlocked(point.x,point.z,4)
        &&sim.cars.every(car=>Math.hypot(car.x-point.x,car.z-point.z)>9));
    assert.ok(clear);
    Object.assign(sim.player,clear,{velocityX:0,velocityZ:0,speed:0});
    app.click('view-button');app.frames();
    const baseline=aerialPose(app),before={...sim.player};
    assert.ok(baseline.focus.distanceTo(new THREE.Vector3(sim.player.x,0,sim.player.z))<1e-6,
      'entering aerial view starts at the current player rather than easing from the prior camera position');
    assert.equal(baseline.position.y,240);
    const depthQuantum=baseline.distance**2*(baseline.far-baseline.near)/(baseline.far*baseline.near*(2**24-1));
    assert.ok(depthQuantum<.025/4,'24-bit depth precision must distinguish the 2.5cm aerial layer separation');
    app.key('KeyD');
    for(let frame=0;frame<48;frame++){
      if(frame===18)app.key('KeyD',false);
      app.frames();
      const pose=aerialPose(app);
      assert.ok(pose.quaternion.angleTo(baseline.quaternion)<1e-7,'following movement and deceleration must not rotate the whole city');
      assert.ok(Math.abs(pose.distance-baseline.distance)<1e-7,'camera and look target must translate together');
      assert.equal(pose.position.y,baseline.position.y);
      assert.equal(pose.fov,baseline.fov);
    }
    assert.ok(Math.hypot(sim.player.x-before.x,sim.player.z-before.z)>.4,'the fixed-view assertions must exercise actual player movement');
    assert.ok(aerialPose(app).position.distanceTo(baseline.position)>.25,'the camera still follows the moving player');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('the aerial camera zooms in and out over the same ground, within limits, by wheel or keys',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    app.click('view-button');app.frames(3);
    const sim=app.simulation(),height=()=>app.camera().position.y-(sim.player.y||0);
    const start=aerialPose(app),base=height();
    const same=pose=>{assert.ok(pose.focus.distanceTo(start.focus)<.01,'zoom keeps the ground point');assert.ok(pose.quaternion.angleTo(start.quaternion)<1e-6,'zoom keeps the angle');};
    app.wheel(400);app.frames();
    assert.ok(height()>base&&height()<base*1.4,'the camera eases out instead of jumping');
    app.frames(240);assert.ok(Math.abs(height()/base-Math.exp(.6))<.01);same(aerialPose(app));
    for(let i=0;i<12;i++)app.wheel(900);app.frames(300);
    assert.ok(Math.abs(height()/base-3)<.01,'three times as far is the widest');same(aerialPose(app));
    for(let i=0;i<24;i++)app.wheel(-900);app.frames(300);
    assert.ok(Math.abs(height()/base-.3)<.01,'and three tenths the closest');same(aerialPose(app));
    app.press('-');app.frames(300);assert.ok(Math.abs(height()/base-.375)<.01);
    app.press('=');app.frames(300);assert.ok(Math.abs(height()/base-.3)<.01);
    // Out of aerial view the wheel and keys leave the setting alone.
    app.key('KeyV');app.key('KeyV',false);app.frames(2);
    app.wheel(900);app.press('-');
    app.click('view-button');app.frames(300);
    assert.ok(Math.abs(height()/base-.3)<.01);
  }finally{app.close();}
});

test('aerial entry, recovery and large location changes reset tracking without camera travel across the map',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    const sim=app.simulation();
    app.click('view-button');app.frames();
    const fixed=aerialPose(app);
    // A location discontinuity must not animate the camera through hundreds
    // of meters of intervening buildings while looking at a distant player.
    Object.assign(sim.player,{x:sim.player.x+300,z:sim.player.z+100,velocityX:0,velocityZ:0,speed:0});
    app.frames();
    let pose=aerialPose(app);
    assert.ok(pose.focus.distanceTo(new THREE.Vector3(sim.player.x,0,sim.player.z))<1e-6,'large location change resets the aerial focus');
    assert.ok(pose.quaternion.angleTo(fixed.quaternion)<1e-7);
    app.key('Escape');app.key('Escape',false);app.click('recover-button');app.frames();
    pose=aerialPose(app);
    assert.ok(pose.focus.distanceTo(new THREE.Vector3(sim.player.x,0,sim.player.z))<1e-6,'recovery resets the aerial focus');
    app.click('view-button');assert.equal(app.state().cityView,true);app.frames(8);
    app.click('view-button');assert.equal(app.state().cityView,false);app.frames(8);
    assert.equal(app.state().aerialView,false);
    assert.ok(app.camera().near<1,'street view restores its close clipping range');
    app.click('view-button');app.frames();
    pose=aerialPose(app);
    assert.ok(pose.focus.distanceTo(new THREE.Vector3(sim.player.x,0,sim.player.z))<1e-6,'returning from city and street views starts at the current player');
    assert.ok(pose.quaternion.angleTo(fixed.quaternion)<1e-7);
    assert.ok(Math.abs(pose.distance-fixed.distance)<1e-7);
    assert.ok(pose.near>=3);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('walking A/D keys follow the visible camera right axis after orbiting',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    const sim=app.simulation(),spawn={...sim.player};
    const clear=sim.city.roads.flatMap(road=>road.points.slice(1).map((point,i)=>({x:(point[0]+road.points[i][0])/2,z:(point[1]+road.points[i][1])/2})))
      .find(point=>Math.hypot(point.x-spawn.x,point.z-spawn.z)<250&&!sim.isBlocked(point.x,point.z,4)
        &&sim.cars.every(car=>Math.hypot(car.x-point.x,car.z-point.z)>9));
    assert.ok(clear,'an actual nearby street must have room for a short lateral walking test');
    Object.assign(sim.player,clear,{velocityX:0,velocityZ:0,speed:0});
    for(const heading of [.37,1.89]){
      orbitWalkingCamera(app,heading);
      for(const [key,sign] of [['KeyD',1],['KeyA',-1]]){
        Object.assign(sim.player,{velocityX:0,velocityZ:0,speed:0});
        const before={...sim.player},right=cameraRight(app);
        app.key(key);app.frames(6);app.key(key,false);
        const delta=new THREE.Vector3(sim.player.x-before.x,0,sim.player.z-before.z);
        assert.ok(delta.dot(right)*sign>.025,`${key} must move toward its visible screen side at camera yaw ${heading}`);
      }
    }
    Object.assign(sim.player,{velocityX:0,velocityZ:0,speed:0});
    app.click('view-button');app.frames(75);
    assert.equal(app.state().aerialView,true);
    for(const [key,axis] of [['KeyD',new THREE.Vector3(1,0,0)],['KeyW',new THREE.Vector3(0,0,-1)]]){
      Object.assign(sim.player,{velocityX:0,velocityZ:0,speed:0});
      const before={...sim.player},direction=axis.applyQuaternion(app.camera().quaternion);
      direction.y=0;direction.normalize();
      app.key(key);app.frames(6);app.key(key,false);
      const delta=new THREE.Vector3(sim.player.x-before.x,0,sim.player.z-before.z);
      assert.ok(delta.length()>.025,`${key} must advance the walking simulation in aerial view`);
      assert.ok(delta.normalize().dot(direction)>.98,
        `${key} follows the aerial camera basis instead of the earlier chase-camera yaw`);
    }
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('looking behind preserves walking, strafing and diagonal sprint direction through release',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    const sim=app.simulation(), p=sim.player;
    const clear=sim.city.roads.flatMap(road=>road.points.slice(1).map(([x,z],i)=>({
      x:(x+road.points[i][0])/2,z:(z+road.points[i][1])/2
    }))).find(point=>Math.hypot(point.x-p.x,point.z-p.z)<250 && !sim.isBlocked(point.x,point.z,5));
    assert.ok(clear);sim.cars=[];
    const heading=()=>new THREE.Vector3(0,0,-1).applyQuaternion(app.camera().quaternion).setY(0).normalize();
    for(const firstPerson of [false,true]){
      if(firstPerson){app.click('first-person-button');}
      for(const keys of [['KeyW'],['KeyD'],['KeyW','KeyA','ShiftLeft']]){
        Object.assign(p,clear,{velocityX:0,velocityZ:0,speed:0});
        app.face(.8);app.frames(15,50);
        for(const key of keys)app.key(key);
        app.frames(7);
        const before=heading(), course=new THREE.Vector3(p.velocityX,0,p.velocityZ).normalize();
        app.key('KeyC');
        let sideView;
        if(firstPerson){
          app.frames(11);
          sideView=heading();
          assert.ok(Math.abs(sideView.dot(before))<.3,'the head turns past the shoulder');
        }
        app.frames(16);
        assert.ok(heading().dot(before)<-.94,'C shows the street behind the walker');
        const checkCourse=()=>{
          const from={x:p.x,z:p.z};app.frames(3);
          const travel=new THREE.Vector3(p.x-from.x,0,p.z-from.z);
          assert.ok(travel.length()>.02 && travel.normalize().dot(course)>.97,keys.join('+')+' keeps its heading');
        };
        checkCourse();app.key('KeyC',false);checkCourse();
        if(firstPerson){
          assert.ok(heading().dot(before)<-.9,'the return begins from the rear view');
          app.frames(8);
          assert.ok(heading().dot(sideView)>.95,'the head returns over the same shoulder');
          app.frames(12);
        }
        assert.ok(heading().dot(before)>.94,'releasing C restores the forward view');
        for(const key of keys)app.key(key,false);
      }
    }
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('surveyed street furniture in the live scene uses the same positions for drawing and collisions', async () => {
  const app = await bootHarness();
  try {
    app.click('start-button'); app.click('view-button');
    const sim = app.simulation(), { scene } = app.window.nycGame.graphics;
    await app.until(() => {
      app.frames();
      return sim.streetObjects.groups.get('lamp')?.length && sim.streetObjects.groups.get('basket')?.length;
    }, 'street props did not load');
    for (const [kind, mesh] of [['lamp', scene.getObjectByName('Street lamps')], ['basket', app.window.nycGame.props.meshes.baskets]]) {
      const bodies = sim.streetObjects.groups.get(kind);
      // The player view can place offscreen props after the drawn
      // prefix. Every physics object still owns a unique instance slot.
      const matrix = new THREE.Matrix4(), slots = new Set();
      assert.ok(mesh.count > 0 && mesh.count <= bodies.length);
      for (const [i,body] of bodies.entries()) {
        const slot=instanceSlot(mesh,i);
        assert.ok(slot>=0 && slot<bodies.length && !slots.has(slot));
        slots.add(slot);
        if(body.pose)continue;
        mesh.getMatrixAt(slot,matrix);
        assert.ok(Math.hypot(matrix.elements[12]-body.x,matrix.elements[14]-body.z)<.002);
      }
      const body=bodies.find(b=>!b.pose);
      assert.ok(sim.isBlocked(body.x, body.z, .1, { baseHeight: body.y }));
      if(kind==='lamp')app.window.nycGame.streetLife.submit(null);
      assert.equal(mesh.count,bodies.length);
    }
    assert.equal(app.errors.length, 0, app.errors[0]?.stack);
  } finally { app.close(); }
});

test('F takes a visible Citi Bike from its dock, rides it and leaves it available to remount',async t=>{
  const bell=t.mock.method(CityAudio.prototype,'bikeBell',()=>{});
  const app=await bootHarness({coarsePointer:true});
  try{
    app.click('start-button');app.click('view-button');
    const sim=app.simulation(),docks=app.window.nycGame.bikeDocks;
    await app.until(()=>{app.frames();return docks.available.length>0;},'no bikes at the surveyed kerbs');
    const bike=docks.available.find(at=>!sim.isBlocked(at.x,at.z,.55)&&!sim._nearCar(at.x,at.z,.55,null,at.y));
    assert.ok(bike);Object.assign(sim.player,{x:bike.x,y:bike.y,z:bike.z});
    app.key('KeyF');app.key('KeyF',false);app.frames();
    assert.equal(sim.player.mode,'bike');assert.equal(sim.bike.id,bike.id);
    app.key('KeyE');app.key('KeyE',false);app.frames(6);
    assert.equal(sim.player.mode,'bike');
    assert.equal(app.elements.get('touch-climb').textContent,'WHEELIE');
    assert.equal(app.elements.get('touch-climb').hidden,false);
    assert.equal(app.elements.get('touch-descend').hidden,true);
    assert.equal(app.elements.get('touch-horn').textContent,'BELL');
    assert.equal(app.elements.get('touch-horn').hidden,false);
    app.click('touch-horn');
    assert.equal(bell.mock.calls.filter(call=>call.arguments[1]===true).length,2);
    assert.ok(docks.rental.visible&&!docks.available.some(at=>at.id===bike.id));
    app.key('KeyW');app.frames(24);app.key('KeyW',false);
    assert.ok(Math.hypot(sim.player.x-bike.x,sim.player.z-bike.z)>.1);
    assert.equal(docks.rental.position.x,sim.player.x);
    app.key('KeyF');app.key('KeyF',false);app.frames();
    assert.equal(sim.player.mode,'walk');assert.ok(docks.rental.visible);
    Object.assign(sim.player,{x:sim.bike.x,z:sim.bike.z});
    app.key('KeyF');app.key('KeyF',false);app.frames();
    assert.equal(sim.player.mode,'bike');assert.equal(sim.bike.id,bike.id);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('F takes a passing cyclist’s bicycle and the displaced rider reacts on foot',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');
    const sim=app.simulation(),game=app.window.nycGame;
    let bike;
    await app.until(()=>{
      app.frames();
      bike=game.bikeTraffic?.bicycles.find(b=>!sim.isBlocked(b.x,b.z,.5,{baseHeight:b.y}) && !sim._nearCar(b.x,b.z,.5,null,b.y));
      return bike;
    },'a cyclist on an open stretch of bike lane');
    const rider=bike.owner;
    Object.assign(sim.player,{x:bike.x+.7*Math.cos(bike.angle),y:bike.y,z:bike.z-.7*Math.sin(bike.angle),grounded:true});
    app.key('KeyF');app.key('KeyF',false);
    assert.equal(sim.player.mode,'bike');
    assert.equal(sim.bike.id,bike.id);
    assert.equal(game.bikeTraffic.riders.includes(rider),false);
    assert.ok(game.crowd.people.some(p=>p.look===rider.look && ['flee','cower'].includes(p.state)));
    app.frames();
    assert.ok(game.bikeDocks.rental.visible);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('a shop visit keeps the same room and occupants on both sides of its swinging door',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),{scene,camera}=app.window.nycGame.graphics;
    const footprints=indexFootprints(sim.city.buildings);
    let view, entrance;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={kind:'coffee',group:'cafe',name:'Test Café',id:'cafe',x,z};
      const [front]=solveFrontages([place],footprints,()=>true);
      if(!front)continue;
      view=app.window.nycGame.storefronts.prepare(front);
      if(view){entrance=front;break;}
    }
    assert.ok(view);app.setShopStreet(entrance);
    const {plan,group:room,actors}=view, floor=view.floor;
    const at=(a,b)=>roomPoint(plan,a,b);
    const [x,z]=at(0,-.65);Object.assign(sim.player,{x,z,y:floor,mode:'walk',velocityX:0,velocityZ:0});
    app.click('first-person-button');app.face(Math.atan2(-plan.nx,-plan.nz));app.frames();
    const title=app.elements.get('entry-title');
    assert.equal(title.hidden,true);
    app.key('KeyW');
    for(let i=0;i<45&&!sim.room;i++)app.frames();
    app.key('KeyW',false);
    assert.ok(sim.room);assert.ok(view.door.angle>.3);app.frames();
    assert.equal(title.hidden,false);
    assert.equal(title.textContent,'Test Café');
    app.frames(19,250);
    assert.equal(title.hidden,true);
    app.click('first-person-button');app.frames();
    assert.equal(scene.getObjectByName('Inside '+sim.room.name),room);
    assert.strictEqual(sim.doorway.actors,actors);
    assert.ok(camera.layers.test(room.children[0].layers));
    // The street is drawn too, to be seen through the doorway and the windows, and the building's own wall is left out in front of the room.
    assert.ok(camera.layers.isEnabled(0));assert.equal(shared.uNycRoom.value.w,1,'the coplanar exterior facade is cut away');assert.equal(shared.uNycRoomSide.value.z,sim.room.width/2);
    assert.equal(shared.uNycShopDepth.value,plan.depth);
    assert.deepEqual(shared.uNycRoomEdges.value.toArray(), [plan.tx,plan.tz,
      plan.returns.find(edge=>edge.side===-1)?.length||0,plan.returns.find(edge=>edge.side===1)?.length||0]);
    assert.ok(camera.position.y>=floor+1.45&&camera.position.y<=floor+1.901);
    app.click('first-person-button');app.frames();
    checkWalkingEye(app);assert.ok(camera.layers.test(room.children[0].layers));
    app.click('city-button');app.frames();assert.ok(camera.layers.isEnabled(0)&&!camera.layers.isEnabled(1));assert.equal(shared.uNycRoom.value.w,0,'seen from above, the building is whole');
    app.click('city-button');app.frames();assert.ok(camera.layers.isEnabled(1));assert.equal(shared.uNycRoom.value.w,1);
    // Pick a free seat with standing room on the aisle side of its furniture.
    let approach;
    for(const seat of plan.seats){
      if(view.occupied.has(seat))continue;
      for(let i=0;i<16&&!approach;i++)for(const d of [.68,.94,1.22]){
        const angle=i*Math.PI/8, at={a:seat.a+d*Math.sin(angle),b:seat.b+d*Math.cos(angle)};
        if(Math.abs(at.a)>plan.width/2-.4||at.b<.4||at.b>plan.depth-.4)continue;
        if(plan.things.some(t=>t.solid&&(crossesFixture(at,at,t,.39)||
          ((seat.a!==t.a||seat.b!==t.b)&&crossesFixture(at,seat,t,.08)))))continue;
        approach=roomPoint(plan,at.a,at.b);break;
      }
      if(approach)break;
    }
    assert.ok(approach,'the café leaves a chair free beside an aisle');
    const doorPosition={x:sim.player.x,z:sim.player.z};
    // Put the player beside the chair, then use the same interaction as a controller or touch button.
    Object.assign(sim.player,{x:approach[0],z:approach[1],velocityX:0,velocityZ:0});
    app.frames();
    const standingEye=camera.position.y;
    app.key('KeyE');app.key('KeyE',false);assert.ok(sim.seat);
    app.frames(32);
    assert.ok(sim.seat.weight>0&&sim.seat.weight<1&&camera.position.y<standingEye);
    const midwayEye=camera.position.y;
    app.frames(60);
    const seated={x:sim.player.x,z:sim.player.z};
    app.key('KeyW');app.frames(4);app.key('KeyW',false);
    assert.deepEqual({x:sim.player.x,z:sim.player.z},seated);
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-contacts');app.frames(20);
    assert.ok(sim.seat && !sim.seat.leaving);assert.equal(app.elements.get('phone-contacts').hidden,false);
    const grip=app.renderState().scene.getObjectByName('Handheld phone');assert.ok(grip.visible && grip.parent.isCamera);
    app.key('Escape');app.key('Escape',false);app.frames(20);assert.equal(grip.visible,false);
    const sittingEye=camera.position.y;
    assert.ok(sittingEye<midwayEye);
    app.key('KeyE');app.key('KeyE',false);app.frames(24);
    assert.ok(sim.seat.leaving&&camera.position.y>sittingEye&&camera.position.y<standingEye);
    app.frames(70);
    assert.equal(sim.seat,null);checkWalkingEye(app);
    Object.assign(sim.player,doorPosition);
    app.face(Math.atan2(plan.nx,plan.nz));app.frames();app.key('KeyW');
    for(let i=0;i<60&&sim.room;i++)app.frames();
    app.key('KeyW',false);app.frames();
    assert.equal(sim.room,null);
    assert.strictEqual(room.parent,scene);assert.strictEqual(app.window.nycGame.storefronts.get(plan.place.id).actors,actors);
    assert.ok(camera.layers.isEnabled(0)&&!camera.layers.isEnabled(1));assert.equal(shared.uNycRoom.value.w,0);
    app.face(Math.atan2(-plan.nx,-plan.nz));app.key('KeyW');
    for(let i=0;i<60&&!sim.room;i++)app.frames();
    app.key('KeyW',false);
    assert.ok(sim.room);assert.equal(title.hidden,false);
    assert.equal(title.textContent,'Test Café');
  }finally{app.close();}
});

test('equipping the pistol indoors starts a clerk handoff and the interact control collects it',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(), footprints=indexFootprints(sim.city.buildings);
    let front,view;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={kind:'clothes',group:'shop',name:'Costume Shop',id:'costumes',x,z};
      [front]=solveFrontages([place],footprints,()=>true);
      if(!front || (planRoom(front,(a,b)=>footprints.at(a,b))?.depth||0)<7)continue;
      view=app.window.nycGame.storefronts.prepare(front);
      if(view)break;
    }
    assert.ok(view);app.setShopStreet(front);
    const {plan,clerk}=view, till=plan.register;
    const stand=(a,b)=>{
      const [x,z]=roomPoint(plan,a,b);
      Object.assign(sim.player,{x,z,y:view.floor,mode:'walk',velocityX:0,velocityZ:0,speed:0});
      if(sim.room)Object.assign(sim.room,{a,b});
    };
    stand(0,.1);sim.doorway=view;assert.ok(sim.enterRoom(plan));
    stand(till.a-till.da,till.b-till.db);
    app.click('first-person-button');app.frames();
    app.face(Math.atan2(clerk.x-sim.player.x,clerk.z-sim.player.z)+.65);app.frames();
    const before=sim.cash;
    app.key('Digit1');app.key('Digit1',false);assert.equal(sim.player.armed,true);
    for(let i=0;i<200&&view.handoff?.phase!=='offered';i++)app.frames();
    assert.equal(view.handoff?.phase,'offered');
    assert.equal(sim.cash,before);assert.equal(sim.player.rounds,GUN.rounds);
    assert.equal(view.group.getObjectByName('Cash from clerk').visible,true);
    app.key('KeyE');app.key('KeyE',false);app.frames();assert.equal(sim.cash,before);
    assert.ok(view.group.getObjectByName('Reaching hand').visible);
    for(let i=0;i<90&&view.take;i++)app.frames();
    assert.ok(sim.cash>before);
    const paid=sim.cash;app.click('touch-equip');assert.equal(sim.player.armed,false);
    stand(till.a+till.da*.85,till.b+till.db*.85);
    app.key('KeyE');app.key('KeyE',false);assert.equal(sim.cash,paid);
    assert.equal(view.group.getObjectByName('Cash from clerk').visible,false);
    stand(plan.staff[till.clerk].a,plan.staff[till.clerk].b);
    interactionChoice(app,'Nearby interactions');app.key('Enter');app.key('Enter',false);
    assert.equal(sim.cash,paid);assert.ok(view.closed);
    stand(0,-.1);assert.ok(sim.leaveRoom());app.frames();
    assert.equal(clerk.clip,'jog');assert.equal(app.window.nycGame.enter(front),false);
    app.face(Math.atan2(-plan.nx,-plan.nz));app.key('KeyW');app.frames(25);app.key('KeyW',false);
    assert.equal(sim.room,null,'the physical door stays closed to re-entry');
    stand(2,-3);
    for(let i=0;i<600&&!clerk.gone;i++)app.frames();
    const witness=app.window.nycGame.crowd.people.find(person=>person.robbery===clerk.robbery);
    assert.ok(witness,'the clerk emerges into the street crowd');
    const exit={x:witness.x,z:witness.z};
    app.frames(100);
    assert.equal(witness.state,'flee');
    assert.ok(Math.hypot(witness.x-exit.x,witness.z-exit.z)>2,'the clerk runs on from the door');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('first person follows the walker at eye level and keeps their heading while strafing',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('first-person-button');app.frames(2);
    assert.equal(app.state().firstPersonView,true);
    assert.equal(app.state().cityView,false);
    const p=app.simulation().player, canvas=app.elements.get('world');
    checkWalkingEye(app);
    app.key('ArrowUp');app.key('ArrowUp',false);
    assert.equal(app.elements.get('phone').hidden,false);
    const initial=app.camera().quaternion;
    canvas.dispatch('pointerdown',{clientX:100,clientY:200,pointerId:1});
    canvas.dispatch('pointermove',{clientX:260,clientY:150,pointerId:1});
    canvas.dispatch('pointerup',{clientX:260,clientY:150,pointerId:1});
    app.frames();
    const facing=app.camera().quaternion, right=cameraRight(app), start={...p};
    assert.ok(facing.angleTo(initial)>.7);
    assert.ok(new THREE.Vector3(0,0,-1).applyQuaternion(facing).y>.12,'dragging up raises the gaze');
    app.key('KeyD');app.frames(6);app.key('KeyD',false);
    assert.ok(new THREE.Vector3(p.x-start.x,0,p.z-start.z).dot(right)>.02);
    assert.ok(app.camera().quaternion.angleTo(facing)<1e-6);
    app.key('Space');app.frames(5);app.key('Space',false);
    assert.ok(p.y>start.y+.15,'the eye rises with a jump');checkWalkingEye(app);
    app.click('open-map-button');app.key('KeyV');assert.equal(app.state().firstPersonView,true);
    app.click('game-map-close');app.key('Escape');
    app.click('first-person-button');
    assert.equal(app.state().paused,true,'perspective changes without leaving the pause menu');
    assert.equal(app.elements.get('perspective-value').textContent,'THIRD PERSON');
    app.click('resume-button');app.frames();
    assert.equal(app.state().paused,false);assert.equal(app.state().firstPersonView,false);
    assert.ok(Math.hypot(app.camera().position.x-p.x,app.camera().position.z-p.z)>.5);
    await app.until(()=>app.window.nycGame.playerBody,'player hand skeleton');
    app.window.nycGame.phone.setOpen(true);app.frames(20);
    const phoneModel=app.renderState().scene.getObjectByName('Handheld phone');
    const body=app.window.nycGame.playerBody;
    assert.ok(phoneModel.parent===body.bones[body.rig.index.get('hand_l')],
      'the left palm holds the handset while the right hand taps the screen');
    assert.equal(app.elements.get('phone').classes.has('held-in-view'),false);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('the first-person phone selfie frames the moving player and their current pose',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('first-person-button');
    const game=app.window.nycGame, player=app.simulation().player;
    await app.until(()=>game.playerBody,'player outfit did not load');
    const body=game.playerBody, renderer=game.graphics.renderer, originalRender=renderer.render.bind(renderer);
    const rendered=[];
    let target=null;
    renderer.getRenderTarget=()=>target;
    renderer.setRenderTarget=next=>{target=next;};
    renderer.clear=()=>{};
    renderer.readRenderTargetPixels=(_target,_x,_y,_width,_height,pixels)=>pixels.fill(255);
    renderer.render=(scene,view)=>{
      originalRender(scene,view);
      if(target)rendered.push({lens:view.position.clone(),body:body.mesh.position.clone(),visible:body.mesh.visible});
    };
    const canvas=app.elements.get('phone-lens'), pixels=canvas.getContext('2d');
    pixels.createImageData=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
    pixels.putImageData=()=>{};
    canvas.toDataURL=()=>'data:image/jpeg,selfie';
    game.phone.setOpen(true);app.click('phone-app-camera');app.click('phone-camera-flip');app.frames(20);
    assert.equal(game.phone.facing,'selfie');
    const before=rendered.at(-1);
    assert.ok(before?.visible);
    assert.equal(body.mesh.visible,false,'the gameplay camera still hides the first-person body');
    app.key('KeyD');app.frames(12);app.key('KeyD',false);
    app.click('phone-shutter');
    const after=rendered.at(-1);
    assert.ok(after.visible);
    assert.ok(after.body.distanceTo(before.body)>.1 && after.lens.distanceTo(before.lens)>.1);
    assert.ok(Math.hypot(after.body.x-player.x,after.body.z-player.z)<.001);
    assert.equal(body.mesh.visible,false);
    assert.equal(app.elements.get('phone-camera-status').textContent,'Saved.');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally {app.close();}
});

test('View cycles the camera to the driver seat in the same car model',async()=>{
  const app=await bootHarness();
  try{
    const parked=parkCab(app.simulation());
    const neighbor={...parked,id:'camera-neighbor',x:parked.x+8,controlled:false};
    app.simulation().cars.push(neighbor);
    app.click('start-button');app.click('view-button');app.frames(2);
    const pad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    app.pads.push(pad);
    const cycle=()=>{pad.buttons[8].pressed=true;app.frames();pad.buttons[8].pressed=false;app.frames();};
    cycle();cycle();
    assert.equal(app.state().firstPersonView,true);
    const game=app.window.nycGame;
    await app.until(()=>game.playerBody,'the seated driver model loads');
    app.key('KeyF');app.key('KeyF',false);app.frames();
    const sim=app.simulation(), scene=app.renderState().scene;
    assert.ok(game.playerBody.mesh.visible,'keep the posed body in the seat during the eye draw');
    assert.ok(app.elements.get('hud').classes.has('in-cabin'));
    assert.equal(sim.player.mode,'drive');
    const car=sim.vehicle, exterior=scene.children.find(mesh=>mesh.userData.chassis&&Math.hypot(mesh.position.x-car.x,mesh.position.z-car.z)<.01);
    assert.ok(exterior);assert.equal(exterior.visible,true);assert.equal(exterior.userData.detail.driver.visible,false);
    assert.ok(scene.children.some(mesh=>mesh!==exterior&&mesh.userData.chassis&&mesh.visible),'nearby cars remain visible');
    const eye=exterior.worldToLocal(app.camera().position), forward=()=>new THREE.Vector3(0,0,-1).applyQuaternion(app.camera().quaternion);
    assert.ok(eye.x>.15&&eye.x<.7&&eye.y>.85&&eye.y<1.9&&Math.abs(eye.z)<.65,'eye is at the left-hand seat');
    assert.ok(forward().dot(app.vehicleVisual().forward)>.99);
    app.key('KeyW');app.key('KeyD');app.frames(25);app.key('KeyW',false);app.key('KeyD',false);
    assert.ok(Math.abs(car.speed)>1);assert.ok(forward().dot(app.vehicleVisual().forward)>.99,'the seat faces the turning car nose');
    pad.axes[2]=1;app.frames(16);pad.axes[2]=0;
    assert.ok(forward().dot(app.vehicleVisual().forward)<.95,'the driver can look out the side');
    app.click('view-button');app.frames();assert.equal(app.state().aerialView,true);
    assert.equal(exterior.visible,true);
    app.click('city-button');app.frames(4,100);
    assert.equal(app.state().cityView,true);
    app.click('view-button');app.frames();
    assert.equal(app.state().firstPersonView,true);
    app.key('KeyF');app.frames();
    assert.equal(sim.player.mode,'walk');assert.equal(exterior.visible,true);
    assert.ok(!app.elements.get('hud').classes.has('in-cabin'));
    checkWalkingEye(app);
    cycle();
    assert.equal(app.state().firstPersonView,false);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('entering a cab snaps behind its visible nose and W drives toward that nose',async()=>{
  const app=await bootHarness();
  try{
    parkCab(app.simulation());
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    const sim=app.simulation(),cab=sim.getNearbyCar();
    assert.ok(cab,'the parked fixture must be within entering distance');
    orbitWalkingCamera(app,cab.angle+Math.PI);
    const nose=new THREE.Vector3(Math.sin(cab.angle),0,Math.cos(cab.angle));
    assert.ok(app.camera().position.clone().sub(new THREE.Vector3(cab.x,0,cab.z)).dot(nose)>.3,
      'set up the walking camera in front of the cab before entry');
    app.key('KeyF');app.key('KeyF',false);
    assert.equal(sim.player.mode,'drive');
    assert.ok(app.camera().position.clone().sub(new THREE.Vector3(cab.x,0,cab.z)).dot(nose)<-3,
      'entry must place the camera behind the cab immediately, before another frame');
    await app.until(()=>app.window.nycGame.playerBody);
    cab.brokenGlass = vehicleDamage.PANEL.left;
    app.frames();
    const exterior = app.renderState().scene.children.find(mesh=>mesh.userData.chassis && Math.hypot(mesh.position.x-cab.x,mesh.position.z-cab.z)<.01);
    assert.ok(exterior && !exterior.userData.detail.driver.visible);
    assert.ok(app.window.nycGame.playerBody.mesh.visible,'the third-person driver is the player’s detailed character');
    assert.equal(exterior.userData.detail.pieces.leftGlass.visible,false);
    const visual=app.vehicleVisual(),before={x:cab.x,z:cab.z};
    assert.ok(visual.forward.dot(nose)>.99,'front and rear wheel positions establish the rendered vehicle nose');
    app.key('KeyW');app.frames(18);app.key('KeyW',false);
    const delta=new THREE.Vector3(cab.x-before.x,0,cab.z-before.z);
    assert.ok(cab.speed>1);
    assert.ok(delta.dot(visual.forward)>.15,'forward throttle moves the car along its actual rendered nose');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

async function prepareChaseReplay(app){
  parkCab(app.simulation());
  app.click('start-button');app.click('view-button');app.frames(2);
  await app.until(()=>app.state().stream.loading===0);
  app.key('KeyF');app.key('KeyF',false);app.frames();
  const sim=app.simulation(),car=sim.cars.find(candidate=>candidate.id===sim.player.vehicleId);
  assert.ok(car);
  const clear=sim.city.roads.flatMap(road=>road.points).map(([x,z])=>({x,z}))
    .find(point=>Math.hypot(point.x-car.x,point.z-car.z)<300&&!sim.isBlocked(point.x,point.z,11));
  assert.ok(clear,'the camera benchmark needs an actually unobstructed source location');
  // Replay known telemetry while simulation is paused. This isolates camera
  // response from driving tuning while retaining the production source map,
  // camera collision checks, rendered vehicle, and pointer input bindings.
  app.key('Escape');app.key('Escape',false);
  const pose=(angle,speed,travelAngle=angle)=>{
    const state={...clear,angle,speed,velocityX:Math.sin(travelAngle)*speed,velocityZ:Math.cos(travelAngle)*speed};
    Object.assign(car,state);Object.assign(sim.player,state);
  };
  return {car,pose};
}

function chasePose(app){
  const camera=app.camera(),player=app.state().player;
  const direction=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
  assert.ok(direction.y<0);
  const target=camera.position.clone().addScaledVector(direction,(1.1-camera.position.y)/direction.y);
  const lookAhead=target.sub(new THREE.Vector3(player.x,1.1,player.z));
  const behind=camera.position.clone().sub(new THREE.Vector3(player.x,camera.position.y,player.z)).normalize();
  const lag=Math.abs(Math.atan2(Math.sin(player.angle-Math.atan2(-behind.x,-behind.z)),Math.cos(player.angle-Math.atan2(-behind.x,-behind.z))));
  return {camera,lookAhead,behind,lag};
}

test('chase camera tracks sustained turns promptly and previews forward travel without flipping in reverse',async()=>{
  const app=await bootHarness();
  try{
    const {car,pose}=await prepareChaseReplay(app);
    let angle=car.angle;
    pose(angle,18);app.frames(120);
    for(const side of [-1,1]){
      let maximumLag=0;
      for(let frame=0;frame<120;frame++){
        angle+=side*.9/60;pose(angle,18);app.frames();
        const view=chasePose(app);
        if(frame>30)maximumLag=Math.max(maximumLag,view.lag);
        assert.ok(view.lookAhead.length()<=3.00001,'view target stays within three meters of the car');
      }
      assert.ok(maximumLag<.23,`sustained turn must remain readable behind the nose; lag=${maximumLag}`);
    }
    pose(angle,40,angle+.3);app.frames(150);
    const preview=chasePose(app).lookAhead;
    assert.ok(preview.length()>2.99&&preview.length()<=3.00001);
    assert.ok(preview.clone().normalize().dot(new THREE.Vector3(Math.sin(angle+.3),0,Math.cos(angle+.3)))>.999,
      'look-ahead follows actual forward travel during a slide');
    pose(angle,-7);app.frames(120);
    const reverse=chasePose(app);
    assert.ok(reverse.behind.dot(new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)))<-.99,'reverse keeps the camera behind the nose');
    assert.ok(reverse.lookAhead.length()<.001,'reverse fades the forward preview instead of aiming across the car');
    pose(angle,0);app.frames(120);
    const stopped=app.camera();app.frames(60);
    assert.ok(app.camera().position.distanceTo(stopped.position)<.001);
    assert.ok(app.camera().quaternion.angleTo(stopped.quaternion)<.001,'stopped camera settles without oscillation');
    assert.equal(app.errors.length,0);
  }finally{app.close();}
});

test('the chase camera stays put when a basket or light pole crosses the sightline',async()=>{
  const app=await bootHarness();
  try{
    const {pose}=await prepareChaseReplay(app);
    const sim=app.simulation(),p=sim.player;
    pose(0,16);app.frames(135);
    const before=app.camera();
    for(const [kind,radius,height] of [['basket',.31,.94],['lamp',.18,8.5],['bench',.6,1.1]]){
      for(let i=0;i<16;i++){
        sim.streetObjects.replace('fixtures',[{id:kind,kind,x:p.x+(i-8)*.155,z:p.z-2.4,y:p.y,radius,height}]);
        app.frames();
        const view=app.camera();
        assert.ok(view.position.distanceTo(before.position)<.002);
        assert.ok(view.quaternion.angleTo(before.quaternion)<.001);
      }
    }
    assert.equal(app.errors.length,0);
  }finally{app.close()}
});

test('manual driving orbit owns the view before chase assistance returns gradually',async()=>{
  const app=await bootHarness();
  try{
    const {car,pose}=await prepareChaseReplay(app);
    pose(car.angle,12);app.frames(120);
    const canvas=app.elements.get('world');
    canvas.dispatch('pointerdown',{clientX:0,clientY:0,pointerId:4});
    canvas.dispatch('pointermove',{clientX:-.9/.005,clientY:0,pointerId:4});
    canvas.dispatch('pointerup',{pointerId:4});app.frames();
    const manualYaw=app.camera().yaw;
    app.frames(60);
    assert.ok(Math.abs(app.camera().yaw-manualYaw)<1e-9,'automatic tracking respects the manual-orbit hold');
    app.frames(8);
    const firstReturn=Math.abs(app.camera().yaw-manualYaw);
    assert.ok(firstReturn>0&&firstReturn<.025,'tracking eases in after the hold instead of snapping back');
    app.frames(120);
    assert.ok(chasePose(app).lag<.01,'normal chase view recovers after manual orbit');
    assert.equal(app.errors.length,0);
  }finally{app.close();}
});

test('driving look-ahead stays in front of actual surveyed walls',async()=>{
  const app=await bootHarness();
  try{
    const {car}=await prepareChaseReplay(app),sim=app.simulation();
    let wall;
    for(const building of sim.city.buildings){
      const ring=building.polygon;
      for(let i=0;i<ring.length&&!wall;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
        if(length<10)continue;
        const middle={x:(a[0]+b[0])/2,z:(a[1]+b[1])/2};
        if(Math.hypot(middle.x-car.x,middle.z-car.z)>200)continue;
        for(const side of [-1,1]){
          const nx=-dz/length*side,nz=dx/length*side;
          const outside={x:middle.x+nx*2.5,z:middle.z+nz*2.5};
          if(!sim.isBlocked(outside.x,outside.z,.2)&&sim.isBlocked(middle.x-nx*.4,middle.z-nz*.4,.1)){
            wall={...outside,angle:Math.atan2(-nx,-nz)};break;
          }
        }
      }
      if(wall)break;
    }
    assert.ok(wall,'use a real source facade with open space in front');
    const pose={...wall,speed:40,velocityX:Math.sin(wall.angle)*40,velocityZ:Math.cos(wall.angle)*40};
    Object.assign(car,pose);Object.assign(sim.player,pose);app.frames(150);
    const preview=chasePose(app).lookAhead;
    assert.ok(preview.length()<2.5,'wall truncates an otherwise three-meter preview');
    assert.equal(sim.isBlocked(car.x+preview.x,car.z+preview.z,.15),false,'the final smoothed target remains outside the facade');
  }finally{app.close();}
});

test('keyboard, controller and touch handbrakes reach driving without replacing throttle or service braking',async()=>{
  const app=await bootHarness();
  try{
    parkCab(app.simulation());
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    app.key('KeyF');app.key('KeyF',false);app.frames();
    const sim=app.simulation(),car=sim.cars.find(candidate=>candidate.id===sim.player.vehicleId);
    assert.ok(car);
    const samples=[],step=sim.step.bind(sim);
    sim.step=(controls,dt)=>{samples.push({...controls});return step(controls,dt);};
    app.key('KeyW');app.frames(30);app.key('KeyD');app.key('Space');app.frames(8);
    assert.equal(samples.at(-1).handbrake,true);
    assert.equal(samples.at(-1).brake,false);
    assert.equal(samples.at(-1).forward,1);
    assert.equal(samples.at(-1).turn,1);
    assert.ok(car.speed>0,'a short handbrake tap is not an instantaneous stop');
    assert.ok(app.vehicleVisual().frontSteering.every(angle=>angle<0),'handbraking preserves right-wheel steering direction');
    app.key('Space',false);app.frames();assert.equal(samples.at(-1).handbrake,false);
    app.key('KeyW',false);app.key('KeyD',false);
    const pad={axes:[.6,0,0,0],buttons:Array.from({length:12},()=>({pressed:false,value:0}))};
    pad.buttons[7].value=.8;pad.buttons[5].pressed=true;app.pads.push(pad);app.frames();
    assert.equal(samples.at(-1).handbrake,true);
    assert.equal(samples.at(-1).forward,.8);
    assert.ok(samples.at(-1).turn>0);
    pad.buttons[5].pressed=false;pad.buttons[7].value=0;pad.buttons[6].value=.7;app.frames();
    assert.equal(samples.at(-1).handbrake,false);
    assert.equal(samples.at(-1).forward,-.7,'left trigger retains brake/reverse intent');
    app.pads.length=0;
    const brake=app.document.querySelectorAll('[data-control]').find(button=>button.dataset.control==='brake');
    brake.dispatch('pointerdown',{pointerId:9});app.frames();assert.equal(samples.at(-1).handbrake,true);
    brake.dispatch('pointerup',{pointerId:9});app.frames();assert.equal(samples.at(-1).handbrake,false);
    app.key('KeyS');app.frames();app.key('KeyS',false);
    assert.equal(samples.at(-1).forward,-1);
    assert.equal(samples.at(-1).handbrake,false,'reverse key stays separate from handbrake');
    assert.equal(app.errors.length,0);
  }finally{app.close();}
});

test('A/D steering turns the front wheels correctly in forward and reverse driving',async()=>{
  const app=await bootHarness();
  try{
    parkCab(app.simulation());
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.state().stream.loading===0);
    app.key('KeyF');app.key('KeyF',false);app.frames();
    const sim=app.simulation(),car=sim.cars.find(car=>car.id===sim.player.vehicleId);
    assert.ok(car);
    const start={x:car.x,z:car.z,angle:car.angle};
    for(const speed of [5,-5])for(const [key,side] of [['KeyD',1],['KeyA',-1]]){
      Object.assign(car,start);resetVehicleDynamics(car,speed);
      Object.assign(sim.player,start,{speed});
      const forward=new THREE.Vector3(Math.sin(start.angle),0,Math.cos(start.angle));
      // A camera behind the +Z nose has world-right = forward cross up.
      const right=forward.clone().cross(new THREE.Vector3(0,1,0)).normalize();
      // Give yaw and tire grip time to respond before checking the path's
      // sign; the new inertial handling no longer rotates velocity instantly.
      app.key(key);app.frames(16);app.key(key,false);
      const moved=new THREE.Vector3(car.x-start.x,0,car.z-start.z),visual=app.vehicleVisual();
      assert.ok(moved.dot(right)*side>.005,`${key} sends the ${speed>0?'front':'rear'} trajectory toward the requested side`);
      assert.ok(visual.forward.dot(right)*side*Math.sign(speed)>.01,
        'reversing changes nose yaw while preserving the physical steering direction');
      assert.ok(visual.frontSteering.every(angle=>angle*side<-.01),'visible front wheel yaw matches requested steering');
      assert.ok(moved.dot(forward)*Math.sign(speed)>.2,'each scenario actually moves in its selected gear');
    }
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

function addressFeature({name='10 RICHMOND TERRACE',lon=-74.076018,lat=40.642348,borough='Staten Island',id='4270085'}={}){
  return {type:'Feature',geometry:{type:'Point',coordinates:[lon,lat]},properties:{id,gid:`nycpad:venue:${id}`,
    source:'nycpad',name,borough,region_a:'NY',country_code:'US',label:`${name}, ${borough}, NY, USA`}};
}
const addressResponse=features=>({ok:true,json:async()=>({type:'FeatureCollection',features})});
function submitAddress(app,value){
  app.elements.get('address-input').value=value;
  app.elements.get('address-input').dispatch('input');
  app.elements.get('address-form').dispatch('submit');
}

test('an address result selects a spawn and waits for real destination data before travel',async()=>{
  let hold=false;
  const app=await bootHarness({geocodeFetch:async()=>addressResponse([addressFeature()]),holdRoads:()=>hold});
  try{
    app.click('start-button');app.frames(2);
    const before=app.state().player;
    app.elements.get('world').dispatch('wheel',{deltaY:-3000});app.frames(120);
    const navigation=app.elements.get('city-navigation');
    assert.equal(navigation.classes.has('has-spawn'),false);
    assert.equal(app.elements.get('spawn-button').disabled,true);
    submitAddress(app,'10 Richmond Terrace');
    await app.until(()=>!app.state().navigation.searching);
    const results=app.elements.get('address-results').children;
    assert.equal(results.length,1);
    assert.equal(app.state().navigation.selected,null,'search alone cannot choose or move the player');
    assert.deepEqual(app.state().player,before);
    results[0].click();
    assert.match(app.state().navigation.selected.name,/RICHMOND TERRACE/i);
    assert.match(app.elements.get('address-input').value,/RICHMOND TERRACE.*Staten Island/i,'the search field keeps the selected address and borough');
    assert.equal(app.elements.get('spawn-note').textContent,'');
    assert.equal(navigation.classes.has('has-spawn'),true);
    assert.equal(navigation.classes.has('is-picking'),false);
    assert.equal(app.elements.get('spawn-button').disabled,false);
    assert.deepEqual(app.state().player,before,'choosing a result only previews the location');
    app.frames(12,250);assert.equal(app.elements.get('spawn-pin').hidden,false);
    const selected=app.state().navigation.selected,projected=app.screenPoint(selected.x,selected.z);
    assert.ok(Math.abs(projected.clientX-720)<30&&Math.abs(projected.clientY-450)<30,
      'the picker flight centers the chosen address even after a close zoom');
    hold=true;app.click('spawn-button');
    await app.until(()=>app.waitingRoads()>0);
    assert.equal(app.state().traveling,true);
    assert.equal(app.elements.get('spawn-button').disabled,true);
    assert.deepEqual(app.state().player,before,'player remains in the current neighborhood while destination streets load');
    hold=false;app.releaseRoads();
    await app.until(()=>!app.state().traveling);
    const destination=app.roadIndex().places.find(place=>place.borough==='Staten Island');
    assert.ok(Math.hypot(app.state().player.x-destination.x,app.state().player.z-destination.z)<300);
    assert.equal(app.state().cityView,false);
    assert.ok(app.simulation().city.buildings.some(building=>building.polygon.some(([x,z])=>x < -6000 && z > 8500)));
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{hold=false;app.releaseRoads();app.close();}
});

test('invalid and outside-NYC address results never enable spawn or relocate the player',async()=>{
  const app=await bootHarness({geocodeFetch:async()=>addressResponse([
    addressFeature({name:'OUTSIDE NYC',lon:-118.2437,lat:34.0522}),
    {...addressFeature(),geometry:{type:'Point',coordinates:[null,40.7]}},
  ])});
  try{
    app.click('start-button');app.frames(2);
    const before=app.state().player;submitAddress(app,'outside address');
    await app.until(()=>!app.state().navigation.searching);
    assert.equal(app.elements.get('address-results').children.length,0);
    assert.equal(app.state().navigation.selected,null);
    assert.equal(app.elements.get('spawn-button').disabled,true);
    assert.ok(app.elements.get('address-status').textContent.length>0);
    app.click('spawn-button');assert.deepEqual(app.state().player,before);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('superseded address responses and canceled searches cannot restore stale results or a spawn',async()=>{
  const pending=[];
  const app=await bootHarness({geocodeFetch:(url,{signal})=>new Promise(resolve=>pending.push({url,signal,resolve}))});
  try{
    app.click('start-button');app.frames(2);
    submitAddress(app,'350 5th Avenue');await app.until(()=>pending.length===1);
    submitAddress(app,'10 Richmond Terrace');await app.until(()=>pending.length===2);
    assert.equal(pending[0].signal.aborted,true,'the replaced address request is canceled');
    pending[1].resolve(addressResponse([addressFeature()]));
    await app.until(()=>!app.state().navigation.searching);
    assert.match(app.elements.get('address-results').children[0].textContent,/RICHMOND/i);
    pending[0].resolve(addressResponse([addressFeature({name:'350 5TH AVENUE',lon:-73.9857,lat:40.7484,borough:'Manhattan',id:'old'})]));
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(app.elements.get('address-results').children.length,1);
    assert.match(app.elements.get('address-results').children[0].textContent,/RICHMOND/i);
    app.elements.get('address-results').children[0].click();
    assert.ok(app.state().navigation.selected);
    submitAddress(app,'another address');await app.until(()=>pending.length===3);
    app.click('pick-spawn-button');
    assert.equal(pending[2].signal.aborted,true,'switching to map picking cancels the pending address lookup');
    pending[2].resolve(addressResponse([addressFeature()]));await new Promise(resolve=>setImmediate(resolve));
    assert.equal(app.state().navigation.selected,null);assert.equal(app.state().navigation.picking,true);
    assert.equal(app.state().navigation.searching,false);assert.equal(app.elements.get('address-results').children.length,0);
    assert.equal(app.elements.get('spawn-button').disabled,true);assert.equal(app.elements.get('spawn-pin').hidden,true);
    submitAddress(app,'address before leaving map');await app.until(()=>pending.length===4);
    app.click('view-button');assert.equal(app.state().cityView,false);
    assert.equal(pending[3].signal.aborted,true,'leaving city view cancels the pending address lookup');
    pending[3].resolve(addressResponse([addressFeature()]));await new Promise(resolve=>setImmediate(resolve));
    assert.equal(app.state().navigation.selected,null);assert.equal(app.elements.get('address-results').children.length,0);
    app.click('city-button');assert.equal(app.state().cityView,true);
    assert.doesNotMatch(app.elements.get('address-status').textContent,/searching/i,
      'returning to city view cannot retain the canceled search progress message');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{for(const request of pending)request.resolve(addressResponse([]));app.close();}
});

test('double-clicking, dragging a pin and explicit map-pick mode preview geographic points before spawning',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.frames(180);
    await app.until(()=>app.state().stream.loading===0);
    const canvas=app.elements.get('world'),before=app.state().player;
    canvas.dispatch('pointerdown',{clientX:650,clientY:450,pointerId:4});
    canvas.dispatch('pointermove',{clientX:710,clientY:450,pointerId:4});
    canvas.dispatch('pointerup',{clientX:710,clientY:450,pointerId:4});app.frames(120);
    assert.equal(app.state().navigation.selected,null,'ordinary orbit dragging cannot select a spawn');
    const place=app.roadIndex().places.find(place=>place.borough==='Staten Island');
    const assertCentered=point=>{
      app.frames(12,250);
      const projected=app.screenPoint(point.x,point.z);
      assert.ok(Math.hypot(projected.clientX-720,projected.clientY-450)<30,'the camera centers on the preview pin');
    };
    canvas.dispatch('dblclick',app.screenPoint(place.x,place.z));
    assert.ok(Math.hypot(app.state().navigation.selected.x-place.x,app.state().navigation.selected.z-place.z)<1);
    const address=app.elements.get('address-input');
    assert.equal(address.value,app.state().navigation.selected.name);
    assert.equal(app.state().traveling,false);
    assertCentered(app.state().navigation.selected);
    const pin=app.elements.get('spawn-pin'),label=point=>({...point,clientY:point.clientY-18,pointerId:8});
    const pinDragTo=app.screenPoint(place.x+600,place.z+240);
    const beforeDrag=app.camera().quaternion;
    pin.dispatch('pointerdown',label(app.screenPoint(place.x,place.z)));
    canvas.dispatch('pointermove',label(pinDragTo));app.frames();
    assert.ok(app.camera().quaternion.angleTo(beforeDrag)<1e-5,'the camera stays still during the drag');
    canvas.dispatch('pointerup',label(pinDragTo));
    const moved=app.state().navigation.selected;
    assert.ok(Math.hypot(moved.x-place.x-600,moved.z-place.z-240)<1);
    assert.equal(address.value,moved.name);
    assert.deepEqual(app.state().player,before);
    assert.equal(app.state().traveling,false);
    assert.equal(app.elements.get('spawn-button').disabled,false);
    assertCentered(moved);
    app.click('address-input');
    assert.ok(app.elements.get('address-results').children.some(row=>row.className==='transportation-result'),
      'opening the search field after a pin selection returns to the full list');
    address.value='';address.dispatch('input');
    app.click('pick-spawn-button');assert.equal(app.state().navigation.picking,true);
    const navigation=app.elements.get('city-navigation');
    assert.equal(navigation.classes.has('is-picking'),true);assert.equal(navigation.classes.has('has-spawn'),false);
    const from=app.screenPoint(place.x,place.z),to=app.screenPoint(place.x+50,place.z+20);
    const orientation=app.camera().quaternion;
    canvas.dispatch('pointerdown',{...from,pointerId:5});
    canvas.dispatch('pointermove',{...to,pointerId:5});app.frames();
    assert.ok(app.camera().quaternion.angleTo(orientation)<1e-5,'dragging the spawn point must not also orbit the map');
    canvas.dispatch('pointerup',{...to,pointerId:5});
    const selection=app.state().navigation.selected;
    assert.ok(selection);assert.ok(Math.hypot(selection.x-place.x-50,selection.z-place.z-20)<1);
    assert.equal(app.elements.get('address-input').value,selection.name,'dragging a map pin updates the search field');
    assert.equal(app.elements.get('spawn-note').textContent,'');
    assert.equal(navigation.classes.has('is-picking'),true);assert.equal(navigation.classes.has('has-spawn'),true);
    assert.deepEqual(app.state().player,before);
    assert.equal(app.elements.get('spawn-button').disabled,false);assert.equal(app.elements.get('spawn-pin').hidden,false);
    app.click('pick-spawn-button');assert.deepEqual(app.state().navigation.selected,selection);
    assert.equal(app.state().navigation.picking,false);
    assert.equal(navigation.classes.has('is-picking'),false);assert.equal(navigation.classes.has('has-spawn'),true);
    assert.equal(app.elements.get('spawn-pin').hidden,false);
    app.click('pick-spawn-button');assert.equal(app.state().navigation.picking,true);
    app.click('view-button');assert.equal(app.state().cityView,false);assert.equal(app.state().navigation.picking,false);
    assert.equal(app.state().navigation.selected,null);assert.equal(address.value,'');
    assert.equal(navigation.classes.has('is-picking'),false);assert.equal(navigation.classes.has('has-spawn'),false);
    assert.equal(app.elements.get('spawn-pin').hidden,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});


test('measured landscape boots at elevation and supports park travel through the production UI',async()=>{
  const app=await bootHarness({terrainElevation:28});
  try{
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
    assert.equal(app.state().landscape.baseReady,true);
    assert.equal(app.state().player.y,28);
    app.click('start-button');app.click('view-button');app.frames(90);
    assert.ok(app.camera().position.y>28,'street camera must remain above measured ground');
    app.click('view-button');app.frames();
    assert.equal(app.camera().position.y,268,'aerial eye height is relative to measured ground');
    app.click('city-button');
    spawnAtPreset(app,'Central Park');
    await app.until(()=>!app.state().traveling);
    app.frames(2);
    // Street surfaces add at most a kerb to the measured ground.
    const lift=app.state().player.y-28;
    assert.ok(lift>=0&&lift<=SIDEWALK_LIFT+1e-9,`player stands ${lift} m above measured terrain`);
    assert.ok(app.state().landscape.cachedRegions>0);
    assert.equal(app.state().cityView,false);
    assert.ok(app.state().reconstruction.summary.accepted>0);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('landscape source failure leaves existing city exploration available',async()=>{
  const app=await bootHarness({landscapeFailure:true});
  try{
    assert.equal(app.state().bootReady,true);
    assert.equal(app.state().landscape,null);
    assert.match(app.elements.get('landscape-status').textContent,/unavailable/);
    app.click('start-button');
    const address=app.elements.get('address-input');
    address.value='SoHo';address.dispatch('input');
    assert.ok(app.elements.get('address-results').children.some(button=>button.textContent.startsWith('SoHo')));
    address.value='The Pond';address.dispatch('input');
    assert.equal(app.elements.get('address-results').children.length,0);
    app.click('view-button');app.frames();
    assert.equal(app.state().player.y,0);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('Prospect Lake arrival retains real building collisions while slower park data loads',async()=>{
  const app=await bootHarness({extraGeometry:[91,3464,3465],measuredLandscape:true,
    holdLandscape:url=>url==='./landscape/prospect-park-terrain.json'});
  try{
    const manifest=JSON.parse(readFileSync(new URL('../dist/landscape-index.json',import.meta.url)));
    const region=manifest.regions.find(region=>region.id==='prospect-park');
    app.click('start-button');
    const before={...app.state().player};
    spawnAtPreset(app,'Brooklyn · Prospect Lake');
    await app.until(()=>app.waitingLandscape()>0&&app.state().stream.loading===0);
    assert.equal(app.state().traveling,true);
    const roads=app.simulation().city.roads;
    assert.ok(roads.length,'the origin remains playable until the complete destination is ready');
    // Production streaming selects at 350 ms intervals. Allow an actual frame
    // at the old location after building preload has resolved but before the
    // measured terrain response resolves, reproducing the reported race.
    await new Promise(resolve=>setTimeout(resolve,360));
    app.frames(3);
    assert.deepEqual({...app.state().player},before,'loading must not move the player early');
    app.releaseLandscape();
    await app.until(()=>!app.state().traveling);
    assert.equal(app.state().cityView,false,app.elements.get('travel-note').textContent);
    const {player}=app.state(),b=region.bounds;
    assert.ok(player.x>b.minX&&player.x<b.maxX&&player.z>b.minZ&&player.z<b.maxZ);
    assert.ok(player.y>18&&player.y<30,'arrival uses actual Prospect terrain');
    assert.equal(app.simulation().isBlocked(player.x,player.z,.35),false);
    assert.equal(app.simulation().cars.includes(app.simulation().ownedCab),false);
    app.frames(3);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.releaseLandscape();await app.until(()=>!app.state().traveling);app.close();}
});

test('putting away the phone and resuming from pause restore captured mouse look',async()=>{
  const app=await bootHarness();
  try{
    const canvas=app.elements.get('world'),doc=app.document;
    const lock=element=>{doc.pointerLockElement=element;doc.dispatch('pointerlockchange');};
    canvas.requestPointerLock=()=>lock(canvas);
    doc.exitPointerLock=()=>lock(null);
    app.click('start-button');app.click('view-button');app.frames();
    app.key('ArrowUp');app.click('phone-close');await Promise.resolve();
    assert.ok(!doc.pointerLockElement,'drag-look players retain a free cursor');
    lock(canvas);
    app.key('ArrowUp');
    assert.equal(doc.pointerLockElement,null);
    app.click('phone-close');await Promise.resolve();
    assert.equal(doc.pointerLockElement,canvas);
    lock(null); // Browser Escape releases the lock and opens pause.
    assert.equal(app.state().paused,true);
    app.click('resume-button');await Promise.resolve();
    assert.equal(doc.pointerLockElement,canvas);
    assert.equal(app.state().paused,false);
    app.key('KeyP');app.click('open-map-button');await Promise.resolve();
    assert.equal(doc.pointerLockElement,null,'the map still owns the cursor');
    app.click('game-map-close');await Promise.resolve();
    assert.equal(doc.pointerLockElement,canvas);
  }finally{app.close();}
});

test('slow street frames step down through Performance to Lite and the quality button restores detail',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const label=app.elements.get('quality-value');
    app.frames(1,6000);
    assert.equal(label.textContent,'BALANCED');
    app.frames(52,100);
    assert.equal(label.textContent,'PERFORMANCE');
    app.frames(52,100);
    assert.equal(label.textContent,'LITE');
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-display-v1')).quality,'lite');
    app.frames(52,100);
    assert.equal(label.textContent,'LITE');
    app.click('quality-button');
    assert.equal(label.textContent,'PERFORMANCE');
    app.click('quality-button');
    assert.equal(label.textContent,'BALANCED');
  }finally{app.close();}
});

test('weather survives a reload, toggles in settings and preserves the display options',async()=>{
  const app=await bootHarness({displayStored:JSON.stringify({version:1,shadows:false,weather:'drying'})});
  try {
    const label=app.elements.get('weather-value');
    assert.equal(label.textContent,'AFTER RAIN');
    app.click('start-button');app.click('view-button');app.frames();
    app.click('weather-button');app.frames();
    assert.equal(label.textContent,'RAIN');
    const stored=()=>JSON.parse(app.storage.get('nyc-after-hours-display-v1'));
    assert.equal(stored().weather,'rain');
    assert.equal(stored().shadows,false);
    app.click('weather-button');app.frames();
    assert.equal(label.textContent,'CLEAR');
    assert.equal(stored().weather,undefined);
  } finally {app.close();}
});

test('shadow preference persists and survives quality changes and camera switches',async()=>{
  const app=await bootHarness({displayStored:JSON.stringify({version:1,shadows:false})});
  try{
    app.click('start-button');app.click('view-button');app.frames();
    assert.equal(app.state().shadows.enabled,false);assert.equal(app.state().shadows.active,false);
    assert.equal(app.elements.get('shadows-value').textContent,'OFF');
    app.click('quality-button');app.frames();assert.equal(app.state().shadows.active,false);
    app.click('shadows-button');app.frames();
    assert.equal(app.state().shadows.active,true);
    assert.equal(app.elements.get('shadows-button').getAttribute('aria-pressed'),'true');
    assert.deepEqual(JSON.parse(app.storage.get('nyc-after-hours-display-v1')),{version:1,shadows:true,actualHours:false,neverWanted:false,infiniteMoney:false,quality:'high'});
    app.click('city-button');app.frames();assert.equal(app.state().shadows.active,false);
    app.click('city-button');app.frames();assert.equal(app.state().shadows.active,true);
    app.click('shadows-button');app.frames();assert.equal(app.state().shadows.active,false);
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-display-v1')).shadows,false);
  }finally{app.close();}
});

test('the Never wanted setting restores on load and can be switched during play',async()=>{
  const app=await bootHarness({displayStored:JSON.stringify({version:1,neverWanted:true})});
  try{
    app.click('start-button');app.click('view-button');app.frames();
    app.key('KeyP');app.click('pause-tab-settings');
    const button=app.elements.get('never-wanted-button'), sim=app.simulation();
    assert.equal(app.elements.get('pause-settings').hidden,false);
    assert.equal(button.getAttribute('aria-pressed'),'true');
    assert.equal(sim.offence('gunfire',{seen:true}),null);
    app.click('never-wanted-button');
    assert.equal(button.getAttribute('aria-pressed'),'false');
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-display-v1')).neverWanted,false);
    sim.crime(2);
    assert.equal(sim.stars,2);
    app.click('never-wanted-button');
    assert.equal(app.elements.get('never-wanted-value').textContent,'ON');
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-display-v1')).neverWanted,true);
    assert.equal(sim.stars,0);
  }finally{app.close();}
});

test('Infinite money restores in Settings, covers purchases and switches back to the saved wallet',async()=>{
  const app=await bootHarness({displayStored:JSON.stringify({version:1,infiniteMoney:true}),
    stored:JSON.stringify({version:1,cash:1.25,bank:{checking:50}})});
  try{
    app.click('start-button');app.click('view-button');app.frames();
    app.key('KeyP');app.click('pause-tab-settings');
    const sim=app.simulation(), stand={kind:'fruitstand'}, item=menuFor(stand).find(row=>row.price>1.25);
    assert.ok(item);
    const buy=()=>sim.buy(item,{street:true,place:stand});
    assert.equal(app.elements.get('infinite-money-button').getAttribute('aria-pressed'),'true');
    assert.equal(app.elements.get('pause-cash').textContent,'$∞');
    assert.equal(buy(),true);
    sim.bank.preferredPayment='cash';
    assert.equal(buy(),true);
    assert.deepEqual([sim.cash,sim.bank.checking],[1.25,50]);
    app.click('infinite-money-button');
    assert.equal(app.elements.get('pause-cash').textContent,'$1.25');
    assert.equal(buy(),false);
    app.click('infinite-money-button');
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-display-v1')).infiniteMoney,true);
    let recovery;
    sim.end('wasted','Hospital visit',message=>{recovery=message;});
    assert.match(recovery,/kept your money/);
    const saved=JSON.parse(app.storage.get('nyc-after-hours-v1'));
    assert.deepEqual([saved.cash,saved.bank.checking],[1.25,50]);
  }finally{app.close();}
});

test('Central Park Pond arrival accepts the actual surveyed building with a raised ground cap',async()=>{
  const resources=[3136,3144,3164,3166,3216,3220,3222,3907];
  const app=await bootHarness({extraGeometry:resources.map(resource=>({resource,name:`central-park-${resource}`})),measuredLandscape:true});
  try{
    const manifest=JSON.parse(readFileSync(new URL('../dist/landscape-index.json',import.meta.url)));
    const region=manifest.regions.find(region=>region.id==='central-park');
    app.click('start-button');
    spawnAtPreset(app,region.name);await app.until(()=>!app.state().traveling);
    assert.equal(app.state().cityView,false,app.elements.get('travel-note').textContent);
    const {player}=app.state(),b=region.bounds;
    assert.ok(player.x>b.minX&&player.x<b.maxX&&player.z>b.minZ&&player.z<b.maxZ);
    assert.ok(player.y>10&&player.y<30);
    assert.equal(app.simulation().isBlocked(player.x,player.z,.35),false);
    assert.ok(app.requests.some(url=>url.includes('/nodes/3220/geometries/0')),'the failing real survey chunk must participate');
    assert.equal(app.simulation().cars.includes(app.simulation().ownedCab),false);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('road pilot loads on demand, arrives on measured pavement and toggles appearance without moving the car', async () => {
  const app=await bootHarness({measuredLandscape:true});
  try{
    assert.equal(app.requests.includes('./road-pilot.json'),false,'ordinary city startup must not allocate pilot geometry');
    app.click('start-button');spawnAtPreset(app,'Meadow Lake road reconstruction');
    assert.equal(app.state().traveling,true);
    await app.until(()=>!app.state().traveling);
    assert.equal(app.state().roadPilot.surfaces,27,app.elements.get('travel-note').textContent);
    assert.equal(app.state().roadPilot.mode,'reconstructed');assert.equal(app.state().cityView,false);
    const source=JSON.parse(readFileSync(new URL('../dist/road-pilot-index.json',import.meta.url),'utf8'));
    const sim=app.simulation();
    assert.ok(Math.hypot(sim.player.x-source.spawn.x,sim.player.z-source.spawn.z)<.01,'exact source arrival is preserved');
    assert.ok(app.state().landscape.terrainOverlays.includes(source.id));
    app.frames(2);assert.equal(app.elements.get('road-pilot-controls').hidden,false);
    const height=sim.player.y,surface=sim.city.sampleSurface(sim.player.x,sim.player.z);
    assert.ok(surface.roadPilotId,'spawn must use a reconstructed support triangle');
    app.click('road-pilot-mode-button');app.frames(2);
    assert.equal(app.state().roadPilot.mode,'aerial');assert.equal(sim.player.y,height);
    assert.deepEqual(sim.city.sampleSurface(sim.player.x,sim.player.z),surface);
    app.click('road-pilot-mode-button');
    assert.equal(sim.cars.includes(sim.ownedCab),false);
    const cab=parkCab(sim);
    // The view comes down from the sky to the player, who stands still until it lands.
    assert.equal(app.state().switching,true);assert.equal(app.elements.get('hud').classes.has('switch-shot'),true);
    const landed={x:sim.player.x,z:sim.player.z};
    app.key('KeyW');await finishArrival(app);app.key('KeyW',false);
    assert.deepEqual({x:sim.player.x,z:sim.player.z},landed);
    app.frames();assert.equal(app.elements.get('hud').classes.has('switch-shot'),false);
    orbitWalkingCamera(app,Math.atan2(cab.x-sim.player.x,cab.z-sim.player.z));
    app.key('KeyW');for(let i=0;i<180&&!sim.getNearbyCar();i++)app.frames();app.key('KeyW',false);
    sim.bikeTraffic=null;sim.dockedBikes=[];
    app.key('KeyF');app.key('KeyF',false);assert.equal(sim.player.mode,'drive');
    const before={x:sim.player.x,z:sim.player.z};
    app.key('KeyW');app.frames(45);app.key('KeyW',false);
    assert.ok(Math.hypot(sim.player.x-before.x,sim.player.z-before.z)>1,'throttle drives over reconstructed ground');
    assert.ok(Number.isFinite(sim.player.y));
    app.click('city-button');app.frames();assert.equal(app.elements.get('road-pilot-controls').hidden,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('failed road pilot data leaves the original terrain and current player intact', async () => {
  const app=await bootHarness({roadPilotFailure:true});
  try{
    app.click('start-button');const before={...app.state().player};
    spawnAtPreset(app,'Meadow Lake road reconstruction');await app.until(()=>!app.state().traveling);
    assert.equal(app.state().roadPilot.ready,false);assert.match(app.state().roadPilot.error,/could not load/);
    assert.equal(app.state().player.x,before.x);assert.equal(app.state().player.z,before.z);
    assert.equal(app.state().landscape.terrainOverlays.length,0);
    assert.equal(app.elements.get('spawn-button').disabled,false,'the user can retry without reloading the city');
    app.click('view-button');app.frames(2);app.key('KeyW');app.frames(12);app.key('KeyW',false);
    assert.notEqual(app.state().player.z,before.z,'the original neighborhood remains playable');
  }finally{app.close();}
});

test('road and bridge destinations use source-backed arrival points and disclose the actual AI review', async () => {
  const app=await bootHarness();
  try{
    const source=JSON.parse(readFileSync(new URL('../dist/street-detail-index.json',import.meta.url),'utf8'));
    const destinations=source.coverageRegions.filter(region=>region.view);
    assert.equal(app.state().roadReconstruction.summary.candidates,34);
    assert.equal(app.state().roadReconstruction.summary.accepted,0);
    assert.match(app.elements.get('road-reconstruction-status').textContent,/0 of 34/);
    app.click('start-button');
    for(const destination of destinations){
      spawnAtPreset(app,destination.exploreName||destination.name);
      assert.equal(app.state().traveling,true);
      assert.equal(app.elements.get('spawn-button').disabled,true);
      await app.until(()=>!app.state().traveling);
      const target=destination.view, player=app.state().player;
      assert.equal(app.state().cityView,false,app.elements.get('travel-note').textContent);
      assert.ok(Math.hypot(player.x-target.x,player.z-target.z)<100);
      await app.until(()=>{app.frames();return app.state().streetDetail.loading===0&&app.state().streetscape.loading===0&&app.state().streetscape.surfaces>0;});
      assert.equal(app.state().streetDetail.covered,true);
      app.click('city-button');
    }
    assert.equal(app.errors.length,0);
  }finally{app.close();}
});

test('uneven-road camera uses one elevation anchor without pitching at every bump',async()=>{
  const app=await bootHarness();
  try{
    parkCab(app.simulation());
    app.click('start-button');app.click('view-button');app.key('KeyF');
    const sim=app.simulation();assert.equal(sim.player.mode,'drive');
    let elevation=10;
    sim.setActiveCity({sampleSurface:()=>({elevation,normal:{x:0,y:1,z:0}})});
    app.frames(180);
    const pitches=[];
    for(let i=0;i<180;i++){
      elevation=10+.2*Math.sin(i/60*8*Math.PI*2);app.frames();
      const direction=new THREE.Vector3(0,0,-1).applyQuaternion(app.camera().quaternion);
      pitches.push(Math.atan2(direction.y,Math.hypot(direction.x,direction.z)));
      assert.ok(app.camera().position.y>.6,'terrain clearance remains enforced');
    }
    assert.ok(Math.max(...pitches)-Math.min(...pitches)<.0001,'vertical bumps must not nod the whole view');
    assert.equal(app.errors.length,0);
  }finally{app.close();}
});

function clickGameMapPoint(app,point){
  const view=app.state().map.view,canvas=app.elements.get('game-map-canvas');
  const clientX=(point.x-view.x)*view.width/view.span+view.width/2;
  const clientY=(point.z-view.z)*view.width/view.span+view.height/2;
  canvas.dispatch('pointerdown',{pointerId:5,clientX,clientY});
  canvas.dispatch('pointerup',{pointerId:5,clientX,clientY});
}

test('an indoor arrest and a later knockout release the player by their respective facilities',async()=>{
  let release;
  const app=await bootHarness({stored:JSON.stringify({version:1,cash:350,bank:{checking:500000,holdings:{F:{shares:2,cost:2500}}}}),beforePlaceNames:()=>new Promise(resolve=>{release=resolve;})});
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation();
    sim.cash=350;sim.deliveries=2;assert.ok(sim.startMission());
    sim.ownedCab.mods={engine:1};
    const footprints=indexFootprints(sim.city.buildings), storefronts=app.window.nycGame.storefronts;
    let view;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={kind:'clothes',group:'shop',name:'Shop',id:'arrest-test-shop',x,z};
      const [front]=solveFrontages([place],footprints,()=>true);
      if(!front)continue;
      view=storefronts.prepare(front);
      if(view){app.setShopStreet(front);break;}
    }
    assert.ok(view);
    const [x,z]=roomPoint(view.plan,0,.55),[ox,oz]=roomPoint(view.plan,0,1.25);
    Object.assign(sim.player,{x,z,y:view.floor});
    sim.doorway=view;assert.ok(sim.enterRoom(view.plan));
    sim.police.officers.push({id:'indoor-arrest',x:ox,y:view.floor,z:oz,room:view,angle:0,phase:0,fire:1,health:100});
    sim.heat=1;sim.police.report(view.plan,true,true,'walk',view);
    for(let i=0;i<230 && sim.police.arrest<=.65;i++)app.frames(1);
    assert.equal(sim.police.gripOfficer?.id,'indoor-arrest');
    for(let i=0;i<100 && !release;i++)app.frames(1);
    await app.until(()=>Boolean(release));
    assert.equal(app.state().traveling,true);
    assert.ok(Math.hypot(sim.player.x-x,sim.player.z-z)<3,'the player waits at the incident');
    app.frames(5);assert.equal(sim.cash,0);
    const saved=()=>JSON.parse(app.storage.get('nyc-after-hours-v1'));
    assert.equal(saved().bank.checking,497500,'the delayed release charges one capped fee');
    assert.equal(saved().bank.entries.filter(row=>row.name==='Booking fee').length,1);
    assert.deepEqual(saved().bank.entries.slice(0,2).map(row=>[row.account,row.amount]),[['Checking',-2500],['Cash',-35000]]);
    assert.equal(saved().bank.holdings.F.shares,2);
    release?.();await app.until(()=>!app.state().traveling);
    assert.match(sim.city.spawn.name,/DETENTION/);
    assert.ok(Math.hypot(sim.player.x-76,sim.player.z-794)<100);
    assert.match(sim.notice,/Busted.*\$350.*\$25.*Released from/i);
    assert.equal(sim.room,null);assert.equal(sim.heat,0);assert.equal(sim.mission.phase,'failed');

    sim.hurt(100);app.frames();await app.until(()=>!app.state().traveling);
    const places=createPlaceIndex(JSON.parse(readFileSync(new URL('../dist/place-names.json',import.meta.url))));
    const hospital=places.nearestRecovery('hospital',{x:76,z:794});
    assert.equal(sim.city.spawn.name,hospital.name);
    assert.ok(Math.hypot(sim.player.x-hospital.x,sim.player.z-hospital.z)<120);
    assert.match(sim.notice,/knocked out.*empty.*\$25.*Discharged from/i);
    assert.equal(sim.health,100);assert.equal(sim.player.mode,'walk');assert.equal(sim.cash,0);
    assert.equal(saved().bank.checking,495000);assert.equal(saved().bank.holdings.F.shares,2);
    assert.equal(sim.deliveries,2);assert.equal(sim.cars.includes(sim.ownedCab),false);
    assert.deepEqual(sim.ownedCab.mods,{engine:1});
    assert.equal(sim.isBlocked(sim.player.x,sim.player.z),false);
    assert.equal(app.errors.length,0);
  }finally{release?.();await app.until(()=>!app.state().traveling);app.close();}
});

test('a failed hospital transfer recovers locally and the next wreck can reach the hospital',async()=>{
  let fail=false;
  const app=await bootHarness({beforePlaceNames:()=>{if(fail)throw new Error('Places offline');}});
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(),start=sim.city.spawn;
    parkCab(sim);sim.cash=100;sim.interact();assert.equal(sim.player.mode,'drive');
    fail=true;sim.health=0;app.frames();
    await app.until(()=>!app.state().traveling);
    assert.match(sim.notice,/wrecked.*\$100.*hospital was unavailable/i);
    assert.deepEqual(sim.city.spawn,start);assert.equal(sim.player.mode,'walk');assert.equal(sim.health,100);
    assert.equal(sim.cash,0);
    fail=false;sim.interact();sim.health=0;app.frames();
    await app.until(()=>!app.state().traveling);
    assert.match(sim.notice,/wrecked.*empty.*Discharged from/i);
    assert.notEqual(sim.city.spawn.name,start.name);assert.equal(sim.cash,0);
    assert.equal(app.errors.length,0);
  }finally{app.close();}
});

test('interactive map opens from city view, zooms, pans, and pauses driving without pausing the menu',async()=>{
  const app=await bootHarness({geocodeFetch:async()=>{throw new Error('Address service unavailable');}});
  try{
    app.click('start-button');app.frames(2);app.click('open-map-button');
    assert.equal(app.state().map.open,true);assert.equal(app.elements.get('game-map').hidden,false);
    assert.equal(app.state().map.view.span,1000);
    app.elements.get('game-map-address').value='53rd & 6th, Manhattan';
    app.elements.get('game-map-search').dispatch('submit');
    const results=app.elements.get('game-map-search-results');
    await app.until(()=>results.children.length>0);
    assert.match(results.children[0].textContent,/Manhattan/);
    results.children[0].click();
    assert.ok(app.state().map.pin,'an offline intersection result places a destination pin');
    assert.equal(app.state().map.view.x,app.state().map.pin.x);
    await app.until(()=>app.state().map.route);
    clickGameMapPoint(app,app.state().map.pin);
    const map=app.gameMap();
    await app.until(()=>map.key.rows.get('place/subway').places?.length);
    const streetStations=app.window.nycGame.subway.stations.filter(s=>!s.transferOnly);
    const names=stations=>Array.from(stations,s=>s.name).sort();
    assert.deepEqual(names(map.key.rows.get('place/subway').places),names(streetStations),
      'transfer-only stops have no street destination');
    assert.equal(map.key.rows.has('door/subway'),false);
    app.elements.get('game-map-address').value='Mcdonalds';
    app.elements.get('game-map-search').dispatch('submit');
    await app.until(()=>map.searchMatches.length>0);
    assert.ok(map.searchMatches.length>100,'street map searches the entire bundled place index');
    assert.equal(results.children.length,map.searchMatches.length);
    assert.equal(new Set(map.searchMatches.map(place=>place.borough)).size,5);
    assert.ok(map.searchMatches.every(place=>/^MCDONALD'?S(?: RESTAURANT)?$/i.test(place.name)));
    clickGameMapPoint(app,map.searchMatches.at(-1));
    assert.match(map.pin.name,/McDonald/i);
    app.click('game-map-city');assert.ok(app.state().map.view.span>40000);
    app.click('game-map-zoom-in');const zoom=app.state().map.view.span;
    assert.ok(zoom<70000);app.click('game-map-recenter');assert.equal(app.state().map.view.span,1000);
    parkCab(app.simulation());app.click('game-map-close');app.click('view-button');app.key('KeyF');app.key('KeyF',false);
    app.key('KeyW');app.frames(30);app.key('KeyW',false);assert.equal(app.state().player.mode,'drive');
    app.click('open-map-button');const before=app.state().player;
    app.key('KeyW');app.frames(30);app.key('KeyW',false);
    assert.deepEqual(app.state().player,before);assert.equal(app.state().paused,false);
    app.key('Escape');app.key('Escape',false);assert.equal(app.state().map.open,false);
    assert.equal(app.elements.get('pause-dialog').open,false);
    app.key('KeyW');app.frames(12);app.key('KeyW',false);assert.notEqual(app.state().player.x,before.x);
    app.key('Escape');app.key('Escape',false);app.key('KeyV');app.key('KeyV',false);
    assert.equal(app.state().paused,true);assert.equal(app.state().map.open,false,'native pause dialogs own input until resumed');
    app.click('resume-button');app.click('open-map-button');app.document.hidden=true;app.document.dispatch('visibilitychange');
    assert.equal(app.state().map.open,true,'losing visibility leaves the map as it was');
    assert.equal(app.state().paused,false);app.document.hidden=false;
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('map pins produce real street routes, live guidance, reroutes and can be cleared',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.frames(2);app.click('open-map-button');
    const destination=app.roadIndex().places.find(place=>/times/i.test(place.name));assert.ok(destination);
    app.click('game-map-city');clickGameMapPoint(app,destination);
    await app.until(()=>app.state().map.route);
    assert.ok(app.state().map.route?.points.length>20,app.elements.get('game-map-status').textContent);
    assert.ok(app.state().map.route.distance>3000);
    assert.equal(app.elements.get('route-guide').hidden,false);assert.match(app.elements.get('route-instruction').textContent,/remaining/);
    const original=app.state().map.route.points[0];
    app.click('game-map-close');app.click('view-button');
    // Move to a known off-route street to exercise production cooldown/replan.
    const sim=app.simulation(),candidate=sim.city.roads.flatMap(road=>road.points)
      .find(([x,z])=>Math.hypot(x-original[0],z-original[1])>500&&x<original[0]-150);
    assert.ok(candidate);Object.assign(sim.player,{x:candidate[0],z:candidate[1]});app.frames(180);
    const rerouted=app.state().map.route.points[0];assert.ok(Math.hypot(rerouted[0]-original[0],rerouted[1]-original[1])>200);
    app.click('open-map-button');app.click('game-map-city');clickGameMapPoint(app,app.state().map.pin);
    assert.equal(app.state().map.route,null);assert.equal(app.state().map.pin,null);assert.equal(app.elements.get('route-guide').hidden,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('spawning from the Five Boroughs view renders the street with crowd figures enabled',async()=>{
  const app=await bootHarness({figureWorker:true});
  try{
    app.click('start-button');
    app.frames();
    assert.equal(app.state().cityView,true);
    await app.until(()=>app.renderState().scene.getObjectByName('People'),'street figure renderer did not initialize');
    spawnAtPreset(app,'Central Park');
    await app.until(()=>!app.state().traveling);
    await finishArrival(app);
    const renderer=app.rendererInstances[0], sim=app.simulation();
    const before=renderer.renderCount;
    app.frames();
    sim.player.armed=true;
    app.frames();
    assert.equal(renderer.renderCount,before+2);
    assert.equal(app.state().cityView,false);
    assert.ok(Math.abs(app.camera().position.y-sim.player.y)<5,'the camera reached the player on the street');
  }finally{app.close();}
});

test('Spawn here waits for destination data, preserves the exact pin and closes the map only on success',async()=>{
  let hold=false;const app=await bootHarness({holdRoads:url=>hold&&url.startsWith('./roads/')});
  try{
    app.click('start-button');app.frames(2);app.click('open-map-button');
    const destination=app.roadIndex().places.find(place=>place.borough==='Staten Island');assert.ok(destination);
    // Pick a clear point on that destination's actual centerline after loading
    // its source extract offline; gameplay must still fetch those cells itself.
    const stream=createRoadStream(app.roadIndex());const roads=await stream.loadAround(destination,1000);
    const target=nearestStreet(roads,destination,600);assert.ok(target);
    app.click('game-map-city');clickGameMapPoint(app,target);
    const selected=app.state().map.pin,before=app.state().player;hold=true;app.click('game-map-spawn');
    await app.until(()=>app.waitingRoads()>0);
    assert.equal(app.state().traveling,true);assert.deepEqual(app.state().player,before);assert.equal(app.state().map.open,true);
    hold=false;app.releaseRoads();await app.until(()=>!app.state().map.busy);
    assert.equal(app.state().map.open,false,app.elements.get('game-map-status').textContent);
    assert.equal(app.state().player.x,selected.x);assert.equal(app.state().player.z,selected.z);assert.equal(app.state().player.mode,'walk');
    assert.equal(app.state().cityView,false);assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{hold=false;app.releaseRoads();await app.until(()=>!app.state().traveling);app.close();}
});

test('unavailable routes and invalid water pins show useful errors without losing the player or disabling the map',async()=>{
  const app=await bootHarness({navigationFailure:true});
  try{
    app.click('start-button');app.frames(8);app.click('open-map-button');
    assert.ok(app.gameMap().roads.length>10,'loaded nearby streets survive a citywide navigation download failure');
    clickGameMapPoint(app,{x:app.state().player.x+30,z:app.state().player.z});
    await app.until(()=>/directions could not load/.test(app.elements.get('game-map-status').textContent));
    const before=app.state().player;app.click('game-map-city');clickGameMapPoint(app,{x:-1500,z:-3500});app.click('game-map-spawn');
    await app.until(()=>!app.state().map.busy);
    assert.deepEqual(app.state().player,before);assert.equal(app.state().map.open,true);
    assert.match(app.elements.get('game-map-status').textContent,/shoreline|water/);
    assert.equal(app.elements.get('game-map-spawn').disabled,false);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});


test('pin spawning requires citywide water data even when measured ground has loaded',async()=>{
  const app=await bootHarness({baseWaterFailure:true});
  try{
    app.click('start-button');app.frames(2);app.click('open-map-button');
    assert.equal(app.state().landscape.baseReady,true);
    const before=app.state().player;app.click('game-map-city');clickGameMapPoint(app,{x:8554.682909090909,z:-19372.682});
    app.click('game-map-spawn');await app.until(()=>!app.state().map.busy);
    assert.equal(app.state().map.open,true);assert.deepEqual(app.state().player,before);
    assert.match(app.elements.get('game-map-status').textContent,/water.*unavailable|water.*load/i);
    // A second attempt can recover without restarting the game or rebuilding
    // terrain. An unavailable safety layer must not become a permanent lockout.
    app.setBaseWaterFailure(false);clickGameMapPoint(app,app.state().map.pin);app.click('game-map-recenter');clickGameMapPoint(app,before);
    const selected=app.state().map.pin;
    app.click('game-map-spawn');await app.until(()=>!app.state().map.busy);
    assert.equal(app.state().landscape.baseWaterReady,true);
    assert.equal(app.state().map.open,false,app.elements.get('game-map-status').textContent);
    assert.equal(app.state().player.x,selected.x);assert.equal(app.state().player.z,selected.z);
  }finally{app.close();}
});

test('ordering at a store uses the interaction menu and leaving the counter cancels it', async () => {
  const app = await bootHarness();
  try {
    app.click('start-button'); app.click('view-button'); app.frames(2);
    const sim = app.simulation(), {x,z} = sim.player;
    sim.cash = 25;
    const place = {id:'corner-pizza',name:'Corner Pizza',kind:'pizza'};
    sim.enterRoom({name:place.name,place,x,z,nx:1,nz:0,tx:0,tz:1,width:8,depth:10,things:[],staff:[{a:0,b:1}]});
    sim.room.b = 1;
    app.frames(12);
    const panel = app.elements.get('interaction'), options = app.elements.get('interaction-options');
    const press = code => { app.key(code); app.key(code,false); };
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-bank');
    interactionChoice(app,'Nearby interactions');
    assert.equal(panel.hidden,false);
    assert.equal(app.elements.get('phone').hidden,false);
    assert.equal(app.elements.get('phone-bank').hidden,false);
    assert.equal(app.elements.get('interaction-title').textContent,place.name);
    assert.equal(options.children[1].children[1].textContent,'$8.00');
    const cash = sim.cash, previous = options.children[1];
    press('ArrowDown'); press('Enter');
    assert.equal(sim.cash,cash-8);
    assert.equal(panel.hidden,true);
    assert.equal(app.elements.get('phone-bank').hidden,false);
    previous.click();
    assert.equal(sim.cash,cash-8,'an old option cannot charge twice');
    const bank=sim.bank;
    assert.equal(bank.transfer(sim,'deposit',String(sim.cash),'Noon'),'');
    interactionChoice(app,'Nearby interactions');
    assert.equal(app.elements.get('interaction-balance').textContent,'Cash $0\nChecking $17');
    options.children[1].click();
    assert.equal(sim.cash,0);
    assert.equal(bank.checking,900);
    assert.deepEqual([bank.entries[0].name,bank.entries[0].amount,bank.entries[0].account],[place.name,-800,'Debit card']);
    const record=JSON.parse(app.storage.get('nyc-after-hours-v1'));
    assert.equal(record.bank.checking,900);assert.equal(record.work.sales[place.id],8);
    app.frames(12);
    assert.equal(app.elements.get('hud-checking').textContent,'$9');
    assert.equal(app.elements.get('cash').textContent,'$0');
    app.click('phone-bank-payment');
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-v1')).bank.preferredPayment,'cash');
    assert.equal(app.elements.get('phone-bank-preference').textContent,'Cash first');
    const pad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    app.pads.push(pad);pad.buttons[3].pressed=true;app.frames();
    assert.equal(panel.hidden,false,'Y opens the counter while the phone is out');
    pad.buttons[3].pressed=false;pad.buttons[1].pressed=true;app.frames();
    assert.equal(panel.hidden,true);
    assert.equal(app.state().paused,false);
    assert.equal(app.elements.get('phone').hidden,false);
    interactionChoice(app,'Nearby interactions');press('Escape');assert.equal(panel.hidden,true);
    interactionChoice(app,'Nearby interactions');
    assert.equal(panel.hidden,false);
    sim.room.b = 7; sim.player.x = x-7; app.frames(12);
    assert.equal(panel.hidden,true);
    assert.equal(sim.cash,0);assert.equal(bank.checking,900);
  } finally { app.close(); }
});

test('the interaction menu handles grocery checkout and reopens the saved purchase', async ()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),footprints=indexFootprints(sim.city.buildings);
    let view,front;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={id:'shop-test',group:'shop',kind:'bodega',name:'Avenue Deli',x,z};
      [front]=solveFrontages([place],footprints,()=>true);
      if(!front || (planRoom(front,(a,b)=>footprints.at(a,b))?.depth||0)<7)continue;
      view=app.window.nycGame.storefronts.prepare(front);
      if(view)break;
    }
    assert.ok(view);app.setShopStreet(front);
    const {plan}=view;
    sim.doorway=view;assert.ok(sim.enterRoom(plan,{a:0,b:.3}));
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-bank');
    const moveTo=(a,b)=>{[sim.player.x,sim.player.z]=roomPoint(plan,a,b);Object.assign(sim.room,{a,b});};
    const choose=label=>{
      const rows=app.elements.get('interaction-options').children;
      const row=rows.find(button=>button.children[0].textContent===label);assert.ok(row,label);row.click();
    };
    const key=code=>{app.key(code);app.key(code,false);};
    sim.cash=20;
    const slot=plan.grocerySlots.find(s=>s.id==='grocery-water'),balance=sim.cash;
    moveTo(slot.a+.71*slot.da,slot.b+.71*slot.db);interactionChoice(app,'Nearby interactions');choose('Ridgeline spring water');choose('Add to basket');
    assert.equal(sim.shopping.basket.units.length,1);
    const till=plan.register;moveTo(till.a+till.da*.8,till.b+till.db*.8);interactionChoice(app,'Nearby interactions');choose('Check out basket');
    assert.ok(sim.shopping.order,sim.notice);
    for(let i=0;i<300&&!sim.shopping.order.ready;i++)app.frames(1,50);
    assert.ok(sim.shopping.order.ready);app.click('first-person-button');interactionChoice(app,'Nearby interactions');choose('Pay and collect');assert.equal(sim.cash,balance-2);
    app.frames(2);
    const camera=app.window.nycGame.graphics.camera,cash=camera.getObjectByName('cash');
    assert.ok(cash?.parent.visible && cash.count===1,'the free hand shows the cash at checkout');
    assert.ok(camera.getObjectByName('Handheld phone')?.visible,'the right hand still holds the phone');
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-v1')).shopping.inventory[slot.id],1);
    interactionChoice(app,'Inventory');choose('Ridgeline spring water');choose('Take a sip');assert.ok(sim.shopping.eating);
    assert.equal(sim.shopping.inventory[slot.id],undefined);
    assert.equal(app.elements.get('phone').hidden,false);assert.equal(app.elements.get('phone-bank').hidden,false);
  }finally{app.close();}
});

test('inventory inspects purchased keepsakes, saves one display and puts it away without another charge',async()=>{
  const purchases={'nyc-train':2,'nyc-taxi':1,'nyc-folio-90':1,'crew-navy':1};
  let stored=JSON.stringify({version:1,cash:32,purchases,favoriteGift:'nyc-journal-1'});
  for(const puttingAway of [false,true]){
    const app=await bootHarness({stored});
    try{
      app.click('start-button');app.click('view-button');app.frames(2);
      const sim=app.simulation(),options=app.elements.get('interaction-options');
      assert.equal(sim.favoriteGift,puttingAway?'nyc-train':undefined);
      app.key('KeyI');app.key('KeyI',false);
      const row=name=>options.children.find(b=>b.children[0].textContent===name);
      row('Keepsakes').click();
      assert.equal(options.children.length,3);
      assert.equal(row('Stainless subway car').children[1].textContent,puttingAway?'On display':'× 2');
      row('Stainless subway car').click();
      row(puttingAway?'Put away':'Put on display').click();
      assert.equal(sim.favoriteGift,puttingAway?undefined:'nyc-train');
      stored=app.storage.get('nyc-after-hours-v1');
      const save=JSON.parse(stored);
      assert.equal(save.favoriteGift,sim.favoriteGift);
      assert.deepEqual(save.purchases,purchases);
      assert.equal(save.cash,32);
      row('Back to inventory').click();
      assert.ok(row('Keepsakes'));
      assert.equal(app.errors.length,0,app.errors[0]?.stack);
    }finally{app.close();}
  }
});

test('inventory shows icons for saved groceries, meals, legacy drinks and leftovers',async()=>{
  const inventory={
    'grocery-water':2,'grocery-apple':1,'meal-pizza-slice':1,'meal-coffee-0':1,
    'empty-grocery-water':1,'empty-meal-pizza-slice':1,'empty-meal-coffee-0':1,
  };
  const app=await bootHarness({stored:JSON.stringify({version:1,cash:25,shopping:{inventory}})});
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    app.key('KeyI');app.key('KeyI',false);
    const options=app.elements.get('interaction-options');
    const row=name=>options.children.find(button=>button.children[0].textContent===name);
    const thumb=name=>row(name)?.children[0].children[0];
    assert.equal(options.children.length,Object.keys(inventory).length);
    const water=thumb('Ridgeline spring water'),apple=thumb('Gala apple');
    assert.match(water.className,/\bpackage-thumb\b/);
    assert.equal(water.style.backgroundPosition,'0% 0%');
    assert.equal(apple.textContent,'🍎');
    assert.equal(thumb('Slice').textContent,'🍕');
    assert.equal(thumb('Coffee').textContent,'☕');
    assert.equal(thumb('Used paper plate · Slice').textContent,'🍽️');
    assert.equal(thumb('Empty drink container · Coffee').textContent,'☕');
    assert.match(thumb('Empty drink container · Coffee').className,/\bempty-item\b/);
    assert.match(thumb('Empty bottle · Ridgeline spring water').className,/\bempty-item\b/);
    assert.equal(water.getAttribute('aria-hidden'),'true');
    assert.equal(row('Ridgeline spring water').children[1].textContent,'× 2');
    row('Coffee').click();row('Take a sip').click();
    assert.ok(app.simulation().shopping.eating);
    assert.equal(app.simulation().shopping.inventory['meal-coffee-0'],undefined);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('X uses the held serving by tap or hold and the touch action finishes the same item',async()=>{
  const app=await bootHarness({coarsePointer:true});
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const bag=app.simulation().shopping;
    bag.receive('meal-coffee-coffee');bag.receive('meal-coffee-coffee');
    app.key('KeyX');app.key('KeyX',false);
    app.frames(25,60);
    assert.equal(bag.held,'partial-3-meal-coffee-coffee');
    const use=app.elements.get('touch-use');
    assert.equal(use.hidden,false);
    use.dispatch('pointerdown',{pointerId:1});
    app.frames(14,50);
    assert.equal(bag.eating.finish,true);
    use.dispatch('pointerup',{pointerId:1});app.frames(65,60);
    assert.equal(bag.held,'empty-meal-coffee-coffee');
    assert.equal(bag.inventory['meal-coffee-coffee'],1);
    app.key('KeyU');app.frames(12,50);app.key('KeyU',false);
    assert.equal(bag.eating,null);
    bag.receive('meal-donuts-glazed-doughnut');app.frames(4,60);
    assert.match(app.elements.get('use-item-hint').textContent,/bite/);
    app.key('KeyX');app.frames(85,60);app.key('KeyX',false);
    assert.equal(bag.held,'empty-meal-donuts-glazed-doughnut');
    assert.equal(bag.inventory['meal-coffee-coffee'],1);
  }finally{app.close();}
});

test('Y and the touch toss button throw only the held empty and leave its model on the ground',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const bag=app.simulation().shopping,scene=app.renderState().scene;
    const tosses=()=>scene.children.filter(obj=>obj.name==='Thrown container');
    bag.receive('meal-donuts-glazed-doughnut');app.key('KeyY');app.key('KeyY',false);
    assert.equal(tosses().length,0);assert.equal(bag.held,'meal-donuts-glazed-doughnut');
    const id='empty-togo-meal-donuts-glazed-doughnut';bag.receive(id);bag.receive(id);
    app.frames(5,60);assert.match(app.elements.get('use-item-hint').textContent,/Y to throw/);
    app.key('KeyY');app.key('KeyY',false);
    assert.equal(bag.held,null);assert.equal(bag.inventory[id],1);
    const [wrapper]=tosses(),start=wrapper.position.clone();assert.equal(wrapper.userData.item,'plate-togo-doughnut@0');
    app.frames(2,40);assert.ok(wrapper.position.y>start.y);
    app.frames(40,50);const landed=wrapper.position.clone();
    assert.ok(landed.y<start.y);assert.ok(Math.hypot(landed.x-start.x,landed.z-start.z)>.1);
    app.frames(5,50);assert.deepEqual(wrapper.position,landed);
    bag.receive('empty-grocery-water');app.frames(5,50);
    assert.equal(app.elements.get('touch-toss').hidden,false);app.click('touch-toss');
    assert.equal(tosses()[1].userData.item,'grocery-water@0');assert.equal(bag.inventory['empty-grocery-water'],undefined);
    app.frames(4,50);assert.equal(app.elements.get('touch-toss').hidden,true);
  }finally{app.close();}
});

test('the interaction menu opens the shop’s fitting catalog from the sales floor and Escape leaves the balance intact', async () => {
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(),cash=sim.cash,{x,z}=sim.player;
    const place={id:'old-navy',name:'Old Navy',kind:'clothes'};
    assert.ok(sim.enterRoom({name:place.name,place,x,z,nx:1,nz:0,tx:0,tz:1,width:6,depth:9,things:[],staff:[{a:1.7,b:7.6}]}));
    app.frames(3,250);
    assert.equal(app.elements.get('entry-title').textContent,place.name);
    assert.equal(app.elements.get('place-hint').hidden,true);
    assert.equal(app.elements.get('place-hint').textContent,'');
    interactionChoice(app,'Nearby interactions');
    assert.equal(app.elements.get('interaction').hidden,false);
    assert.equal(app.elements.get('interaction-title').textContent,'Old Navy');
    const options=app.elements.get('interaction-options');
    const choose=label=>{
      const row=options.children.find(button=>button.children[0].textContent===label);
      assert.ok(row,label);row.click();
    };
    choose('Tops');
    assert.match(options.children[0].children[0].textContent,/Everyday crew/);
    app.key('Escape');app.key('Escape',false);
    assert.equal(app.elements.get('interaction').hidden,true);assert.equal(sim.cash,cash);
    interactionChoice(app,'Nearby interactions');
    choose('Tops');choose('Everyday crew · Navy');choose('Wear it and pay at checkout');
    assert.equal(sim.cash,cash);assert.equal(sim.purchases['crew-navy'],1);
    sim.cash=25;
    choose('Pay outstanding bill');
    assert.equal(sim.cash,7);assert.equal(sim.shopping.basket,null);
  }finally{app.close();}
});

test('the haircut view orbits with the pointer and the arrows choose a cut and color',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(),p=sim.player,{x,z}=p,place={id:'village-barbers',kind:'barber',name:'Village Barbers'};
    assert.ok(sim.enterRoom({place,name:place.name,x,z,nx:1,nz:0,tx:0,tz:1,width:7,depth:9,things:[],staff:[{a:2,b:6}]}));
    Object.assign(sim.room,{a:0,b:2});p.x=x-2;sim.cash=100;
    const view=app.elements.get('haircut-view'),colour=app.elements.get('hair-colour-name');
    view.getBoundingClientRect=()=>({left:0,top:0,width:1068,height:900});
    const camera=app.window.nycGame.graphics.camera;
    const choose=name=>app.elements.get('interaction-options').children.find(button=>button.children[0].textContent===name).click();
    const press=code=>{app.key(code);app.key(code,false);};
    const enter=()=>{interactionChoice(app,'Nearby interactions');choose('Hair');app.frames(4);};
    enter();assert.equal(view.hidden,false);assert.ok(camera.view.enabled);
    const first=colour.textContent,start=camera.position.clone(),heading=p.angle;
    press('ArrowRight');app.frames(4);assert.notEqual(colour.textContent,first);
    assert.ok(camera.position.distanceTo(start)<.04);
    view.dispatch('pointerdown',{pointerId:1,clientX:500,clientY:390});
    view.dispatch('pointermove',{pointerId:1,clientX:355,clientY:410});
    view.dispatch('pointerup',{pointerId:1});app.frames(24);
    assert.ok(camera.position.distanceTo(start)>.4);assert.equal(p.angle,heading);
    press('Escape');app.frames(2);assert.equal(sim.cash,100);assert.ok(view.hidden && !camera.view.enabled);
    enter();assert.equal(colour.textContent,first);press('ArrowDown');press('Enter');
    assert.equal(app.elements.get('interaction-title').textContent,'Side part');
    press('ArrowLeft');choose('Pay for the cut');assert.equal(sim.cash,70);
    press('Escape');app.frames(2);assert.ok(view.hidden && !camera.view.enabled);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('the street interact key works a pizza shift with the same avatar, room, hand props and city wallet',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const game=app.window.nycGame,sim=game.simulation,shift=game.pizzaShift,feet=sim.player;
    game.graphics.setHours(13);
    const footprints=indexFootprints(sim.city.buildings);
    let view,front;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={id:'corner-pizza',group:'food',kind:'pizza',name:'Corner Pizza',x,z};
      [front]=solveFrontages([place],footprints,()=>true);
      if(front && (view=game.storefronts.prepare(front))?.plan.kitchen?.stations.some(s=>s.kind==='oven'))break;
    }
    assert.ok(view);
    let neighbor;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={id:'pastry-counter',group:'food',kind:'bakery',name:'Corner Bakery',x,z};
      const [f]=solveFrontages([place],footprints,()=>true);
      if(f && Math.hypot(f.x-front.x,f.z-front.z)>20 && Math.hypot(f.x-front.x,f.z-front.z)<150 &&
        !sim.isBlocked(f.x+f.nx*1.45,f.z+f.nz*1.45,.35)){neighbor=f;break;}
    }
    assert.ok(neighbor);app.setShopStreet(front,[neighbor]);sim.doorway=view;
    assert.ok(sim.enterRoom(view.plan,{a:0,b:.4}));
    const room=sim.room,venue=shift.workplace(),startCash=sim.cash;
    const till=room.register;
    const approaches=pathsFromDoor(room,.25,.35).map(n=>({...n,d:Math.hypot(n.a-till.a,n.b-till.b),
      side:(n.a-till.a)*till.da+(n.b-till.b)*till.db}));
    const customer=approaches.filter(n=>n.side<-.34 && n.d<1.65).sort((a,b)=>b.d-a.d)[0];
    const operator=approaches.find(n=>n.side>.34 && n.d<1.2);
    assert.ok(customer && operator);
    function atTill(n){
      const [x,z]=roomPoint(room,n.a,n.b);
      Object.assign(feet,{x,z,y:room.floor});Object.assign(room,{a:n.a,b:n.b});
    }
    const visit=key=>{
      const spot=venue[key];Object.assign(feet,{x:spot.sx,z:spot.sz,y:spot.floor});
      Object.assign(room,roomLocal(room,feet.x,feet.z));
    };
    const use=(key='KeyE')=>{app.key(key);app.key(key,false);};
    const doWork=(key,expected)=>{
      visit(key);assert.equal(shift.prompt()?.op,expected);
      const yaw=app.camera().yaw;
      use();shift.tick(.8);
      assert.equal(app.camera().yaw,yaw,expected+' preserves the player’s camera heading');
    };
    atTill(operator);assert.equal(registerAction(sim),'drawer');
    use('KeyG');assert.ok(app.elements.get('interaction-options').children.some(b=>b.children[0].textContent==='Take cash from the register'));
    use('Escape');assert.ok(!view.take);
    sim.heat=1;assert.match(shift.prompt().label,/wanted/);use();
    assert.ok(!shift.active && !view.take);assert.equal(app.elements.get('interaction').hidden,true);
    sim.heat=0;use();assert.ok(shift.active);use();
    assert.ok(!view.take && !view.handoff);assert.equal(sim.heat,0);
    assert.equal(app.elements.get('interaction').hidden,true);shift.leave();
    atTill(customer);use('KeyG');
    const rows=app.elements.get('interaction-options').children.map(b=>b.children[0].textContent);
    assert.equal(rows[0],'Clock in · Slice Rush');assert.ok(rows.slice(1).some(name=>/slice|pie/i.test(name)));
    assert.ok(!rows.includes('Take cash from the register'));
    use('Escape');assert.ok(!shift.active);assert.equal(app.elements.get('interaction').hidden,true);
    assert.equal(shift.prompt()?.op,'clock');use();use();assert.ok(shift.active);
    assert.equal(sim.cash,startCash);assert.ok(!view.take && !view.handoff);
    assert.equal(app.elements.get('interaction').hidden,true);
    for(const op of ['stretch','sauce','cheese','top'])doWork('board',op);
    const kitchen=game.graphics.scene.getObjectByName('Slice Rush kitchen');
    assert.ok(kitchen.children.some(c=>c.name.startsWith('Ticket 1')));
    doWork('board','lift');assert.match(shift.carry,/^pizza/);
    doWork('oven','load');shift.tick(5);doWork('oven','turn');shift.tick(5);
    doWork('oven','unload');assert.match(shift.carry,/^pizzaBaked/);
    doWork('pass','box');doWork('pass','take');assert.equal(shift.carry,'pizzaBox');
    doWork('register','serve');app.frames(2,100);
    assert.equal(shift.state.served,1);assert.equal(sim.cash,startCash+47);
    assert.equal(shift.record.served,1);assert.strictEqual(sim.room,room);assert.strictEqual(sim.player,feet);
    assert.equal(app.elements.get('kitchen-worktop').hidden,true);
    assert.equal(app.elements.get('interaction').hidden,true);
    assert.match(app.elements.get('mission-kicker').textContent,/SLICE RUSH/);
    for(const op of ['stretch','sauce','cheese','top','lift'])doWork('board',op);
    doWork('oven','load');shift.tick(11);doWork('oven','unload');doWork('pass','box');doWork('pass','take');
    assert.equal(shift.state.tickets[1].drop,0);assert.equal(shift.carry,'pizzaBox');
    atTill(customer);assert.equal(shift.prompt()?.op,'status');use();
    assert.equal(shift.state.served,1);assert.equal(shift.carry,'pizzaBox');
    const delivery=shift.state.venue.drops[0];assert.equal(delivery.name,'Corner Bakery');
    Object.assign(sim.room,{a:0,b:0});assert.ok(sim.leaveRoom());
    Object.assign(feet,{x:delivery.sx,y:delivery.floor,z:delivery.sz});
    assert.equal(shift.customer().name,shift.state.tickets[1].customer);
    assert.equal(shift.prompt().op,'serve');use();assert.equal(shift.state.served,2);
    assert.equal(sim.cash,startCash+47+65);assert.equal(shift.carry,null);
    const saved=JSON.parse(app.storage.get('nyc-after-hours-v1'));
    assert.equal(saved.cash,sim.cash);assert.equal(saved.pizzaShift.served,2);
    shift.leave();shift.restore(saved.pizzaShift);
    assert.equal(shift.state.served,2);assert.equal(shift.state.earned,112);
    shift.connected();assert.equal(shift.active,false);assert.equal(shift.record.served,2);
    shift.receive({disconnected:true});assert.equal(shift.state.served,2);assert.equal(sim.cash,saved.cash);
    assert.deepEqual(app.errors,[]);
  }finally{app.close();}
});

test('a burger restaurant accepts a courier pickup at the counter and offers its own playable kitchen',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const game=app.window.nycGame,sim=app.simulation(),footprints=indexFootprints(sim.city.buildings);
    game.graphics.setHours(13);
    let front,view;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={id:'counter-burger',group:'food',kind:'burgers',name:'Canal Burgers',x,z};
      [front]=solveFrontages([place],footprints,()=>true);
      if(front && (view=game.storefronts.prepare(front))?.plan.register)break;
    }
    assert.ok(view?.plan.register);app.setShopStreet(front);
    const key=code=>{app.key(code);app.key(code,false);};
    const {plan,clerk}=view;
    sim.doorway=view;assert.ok(sim.enterRoom(plan,{a:0,b:.3}));
    const till=plan.register,a=till.a+till.da*.8,b=till.b+till.db*.8;
    [sim.player.x,sim.player.z]=roomPoint(plan,a,b);Object.assign(sim.room,{a,b});
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-work');
    const search=app.elements.get('phone-job-search');search.value='Food courier';search.dispatch('input');
    app.click('phone-ride-0');app.click('phone-ride-0');
    const m=sim.mission;assert.equal(m.kind,'courier');assert.equal(m.pickup.name,'Canal Burgers');
    Object.assign(sim.player,{x:clerk.x,z:clerk.z});key('KeyE');assert.equal(m.stage,'dropoff');
    Object.assign(sim.room,{a:0,b:0});assert.ok(sim.leaveRoom());Object.assign(sim.player,{x:m.target.x,z:m.target.z,y:sim.groundHeight(m.target.x,m.target.z)});
    key('KeyE');assert.equal(m.phase,'complete');
    sim.doorway=view;assert.ok(sim.enterRoom(plan,{a:0,b:.3}));Object.assign(sim.room,{a,b});
    [sim.player.x,sim.player.z]=roomPoint(plan,a,b);interactionChoice(app,'Nearby interactions');
    const clockIn=app.elements.get('interaction-options').children.find(el=>el.children[0].textContent==='Clock in at Canal Burgers');
    assert.ok(clockIn);clockIn.click();
    assert.equal(app.elements.get('kitchen-worktop').hidden,false);
    const record=JSON.parse(app.storage.get('nyc-after-hours-v1'));
    assert.equal(record.work.shift.branch.id,'counter-burger');assert.equal(record.bank.entries[0].name,'Food courier');
  }finally{app.close();}
});

test('a player can clock in through the phone, finish a shift and spend the paycheck', async () => {
  const app = await bootHarness({stored:JSON.stringify({version:1,cash:12.25})});
  try {
    app.click('start-button'); app.click('view-button'); app.key('ArrowUp');app.key('ArrowUp',false);
    app.click('phone-app-work'); app.click('phone-ride-0');
    app.click('phone-ride-0'); app.click('phone-ride-0');
    assert.equal(app.elements.get('phone').hidden,true);
    assert.equal(app.elements.get('kitchen-worktop').hidden,false);
    const choose=name=>{
      const buttons=app.elements.get('interaction-options').children;
      const button=buttons.find(el=>el.children[0].textContent===name);
      assert.ok(button,'Missing '+name);button.click();
    };
    const initial=app.state().cash, gain=app.elements.get('cash-gain');
    assert.equal(gain.hidden,true,'restoring savings is silent');
    for(let block=0;block<4;block++){
      const order=app.elements.get('interaction-message').textContent.split(' · ');
      const burger=order.find(item=>item.endsWith('burger')),topping=order[1];
      const side=order.find(item=>['Fries','Onion rings'].includes(item));
      const drink=order.find(item=>['Cola','Lemonade','Iced tea'].includes(item));
      const customer=app.elements.get('interaction-title').textContent.split(' · ')[1];
      if(burger){
        choose('Flat top');choose('Take '+(burger==='Beef burger'?'Beef patty':'Black bean patty'));
        choose('Toast bun and grill patty');app.frames(13,250);choose('Flip patty');
        app.frames(13,250);choose('Lift patty onto bun');choose('Close bun with '+topping);
      }
      if(side){choose('Fryer');choose('Lower basket of '+side);app.frames(17,250);choose('Drain and portion '+side);}
      if(drink){
        choose('Drink fountain');choose('Fill cup with '+drink);app.frames(9,250);choose('Release tap and lid cup');
      }
      choose('Hand tray to '+customer);
    }
    assert.match(app.elements.get('phone-list-message').textContent, /5 PM.*Paycheck/);
    assert.ok(app.state().cash >= initial + 80);
    const received='+'+formatMoney(app.state().cash-initial);
    assert.equal(gain.hidden,false);
    assert.equal(gain.textContent,received);
    assert.equal(app.elements.get('cash-display').hidden,false);
    assert.equal(app.elements.get('map-panel').classes.has('radar-expanded'),false);
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-v1')).bank.entries[0].name,'Paycheck · Greene Street Grill');
    const search=app.elements.get('phone-job-search');search.value='coffee cart';search.dispatch('input');
    app.click('phone-ride-0'); app.click('phone-ride-0');
    assert.match(app.elements.get('phone-list-message').textContent, /6\/12 cups/);
    assert.equal(gain.textContent,received,'buying supplies does not add to the payout');
    assert.equal(app.errors.length, 0);
  } finally { app.close(); }
});

test('an older save restores a resprayed cab with a named civilian exterior',async()=>{
  const cabSave={color:'#1f3a6a',mods:{engine:2}};
  const app=await bootHarness({stored:JSON.stringify({version:1,cab:cabSave})});
  try {
    const cab=app.simulation().ownedCab;
    assert.ok(cab.identity.make && cab.identity.model && cab.identity.year);
    assert.equal(cab.type,'sedan');
    assert.equal(cab.shape,cab.identity.shape);
    assert.equal(cab.identity.asset.design.livery,undefined);
    assert.equal(cab.color,cabSave.color);
    assert.equal(cab.mods.engine,2);
  } finally { app.close(); }
});

test('street controls have no passive action overlays and briefly identify an entered vehicle',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(), cab=parkCab(sim), p=sim.player;
    sim.cars=[cab];sim.bikeTraffic=null;sim.dockedBikes=[];
    app.face(Math.atan2(cab.x-p.x,cab.z-p.z));app.frames(8);
    const title=app.elements.get('entry-title');
    assert.equal(app.elements.has('world-interact-prompt'),false);
    assert.equal(app.elements.has('interact-prompt'),false);
    assert.equal(title.hidden,true);
    app.key('KeyF');app.key('KeyF',false);app.frames(6);
    assert.equal(sim.vehicle,cab);
    assert.equal(title.hidden,false);
    assert.equal(title.textContent,vehicleName(cab.identity));
    app.frames(19,250);
    assert.equal(title.hidden,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally { app.close(); }
});

test('the destination picker, touch flight controls, camera and phone all use the playable fleet',async()=>{
  const app=await bootHarness({coarsePointer:true});
  try {
    app.click('start-button');
    const results=app.elements.get('address-results');
    assert.equal(results.hidden,true);
    app.click('address-input');
    assert.equal(results.hidden,false);
    const preset=results.children.find(row=>row.textContent.startsWith('Midtown / Times Square'));
    assert.ok(preset,'default locations open beneath the empty search field');
    preset.click();
    assert.match(app.state().navigation.selected.name,/Times Square/);
    assert.equal(results.hidden,true);
    app.click('address-input');
    const groups=results.children.filter(row=>row.className==='transportation-result');
    assert.equal(groups.length,1);
    assert.equal(results.children.at(-1),groups[0]);
    const [choice,previous]=groups[0].children;
    const [label,detail]=choice.children;
    assert.equal(label.textContent,'Transportation');
    assert.match(detail.textContent,/Tour helicopter/);
    previous.click();
    assert.ok(detail.textContent.endsWith(`${BOARDINGS.length} of ${BOARDINGS.length}`));
    assert.equal(app.state().navigation.selected.boarding,BOARDINGS.at(-1).id,'cycling previews the displayed boarding point');
    assert.equal(results.hidden,false,'cycling keeps the list open');
    assert.equal(app.state().traveling,false);
    const pad={axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
    app.pads.push(pad);
    const pressPad=index=>{pad.buttons[index].pressed=true;app.frames();pad.buttons[index].pressed=false;app.frames();};
    pressPad(12);
    assert.equal(app.document.activeElement,choice);
    pressPad(15);
    assert.match(detail.textContent,/Tour helicopter/);
    assert.equal(app.state().navigation.selected.boarding,'pier6');
    choice.dispatch('keydown',{key:'ArrowLeft',bubbles:true});
    assert.ok(detail.textContent.endsWith(`${BOARDINGS.length} of ${BOARDINGS.length}`));
    assert.equal(app.state().navigation.selected.boarding,BOARDINGS.at(-1).id);
    choice.dispatch('keydown',{key:'ArrowRight',bubbles:true});
    pressPad(0);
    app.pads.pop();
    assert.equal(app.state().navigation.selected.boarding,'pier6');
    assert.equal(results.hidden,true);
    assert.equal(app.state().traveling,false,'choosing a boarding point previews it before spawning');
    app.click('spawn-button');await app.until(()=>!app.state().traveling);
    const sim=app.simulation();
    await finishArrival(app);
    app.frames(6);assert.equal(app.elements.get('touch-enter').textContent,'BOARD');
    app.key('KeyF');app.key('KeyF',false);app.frames(6);
    assert.equal(sim.transport.active.home.id,'pier6');assert.equal(app.elements.get('touch-climb').hidden,false);
    const climb=app.elements.get('touch-climb');
    climb.dispatch('pointerdown',{pointerId:3});app.frames(48);climb.dispatch('pointerup',{pointerId:3});
    assert.ok(sim.player.y>2);
    assert.equal(app.elements.get('touch-enter').textContent,'EXIT');
    app.click('first-person-button');app.frames();assert.equal(app.state().firstPersonView,true);
    assert.ok(app.camera().position.y>sim.player.y);
    app.key('KeyF');app.key('KeyF',false);assert.equal(sim.player.mode,'transport');
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-map');app.click('phone-map-stops');
    assert.match(app.elements.get('phone-title').textContent,/boarding point/i);
    const pierIndex=LANDINGS.length+BOARDINGS.findIndex(stop=>stop.id==='pier11');
    for(let i=0;i<Math.floor(pierIndex/PHONE_ROWS);i++)app.click('phone-ride-next');
    app.click('phone-ride-'+(pierIndex%PHONE_ROWS));
    await app.until(()=>!app.state().traveling);
    assert.equal(sim.player.mode,'walk');assert.equal(sim.transport.active,null);
    await finishArrival(app);
    app.key('KeyF');app.key('KeyF',false);app.frames(8);assert.equal(sim.transport.active.home.id,'pier11');
    assert.equal(app.elements.get('touch-climb').hidden,true);
    const start={...sim.player};app.key('KeyW');app.frames(50);app.key('KeyW',false);
    assert.ok(Math.hypot(sim.player.x-start.x,sim.player.z-start.z)>.4);assert.equal(sim.player.y,WATER_LEVEL);
    app.key('Escape');app.key('Escape',false);app.click('recover-button');await app.until(()=>!app.state().traveling);
    assert.equal(sim.player.mode,'walk');assert.equal(sim.transport.nearby().home.id,'pier11');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally {app.close();}
});

test('subway stairs lead to a fare gate, an R train, a Union Square transfer and a real street exit',async()=>{
  const app=await bootHarness({terrainElevation:12});
  try {
    app.click('start-button');
    const game=app.window.nycGame, sim=app.simulation();
    assert.ok(await game.travel({name:'Prince St stairs',x:306,z:-95,exact:true}));
    app.frames(8);
    const stairs=game.subwayStairs;
    const entrance=stairs.entrances.find(e=>e.station.name==='Prince St' && Math.hypot(e.x-306,e.z+95)<4);
    assert.ok(entrance);
    const tread=stairs.surfaceAt(entrance.x,entrance.z);
    const sidewalk=sim.groundHeight(entrance.x,entrance.z);
    assert.ok(tread.elevation < sidewalk-.9);
    assert.equal(sim.city.sampleSurface(entrance.x,entrance.z,{mode:'walk'}).elevation,tread.elevation);
    assert.equal(sim.city.sampleSurface(entrance.x,entrance.z,{mode:'drive'}).elevation,sidewalk);
    sim.travelTo({...entrance,exact:true});
    app.frames(50);
    assert.equal(sim.player.y,tread.elevation);
    game.weekday=2;game.graphics.setHours(12);sim.cash=10;
    const press=code=>{app.key(code);app.key(code,false);};
    const walkUntil=(code,condition,limit=500)=>{
      app.key(code);
      for(let n=0;n<limit && !condition();n++)app.frames(1,100);
      app.key(code,false);assert.ok(condition(),code+' reached its target ('+[sim.subway?.section,game.subwayJourney?.x,game.subwayJourney?.z].join(', ')+')');
    };
    const choose=pattern=>{
      const row=app.elements.get('interaction-options').children.find(button=>pattern.test(button.children[0].textContent));
      assert.ok(row,pattern.toString());row.click();
    };
    const p=sim.player,scene=app.renderState().scene;
    const platform=scene.getObjectByName('Station platform');
    assert.ok(platform && game.graphics.camera.layers.isEnabled(0));
    platform.traverse(obj=>{if(obj.isMesh)assert.equal(obj.layers.isEnabled(0),false,'station geometry stays below the sidewalk');});
    assert.ok(stairs.group.getObjectByName('Subway railing panels').layers.isEnabled(0));
    app.face(entrance.angle);app.frames(10);
    const elapsed=sim.elapsed;
    walkUntil('KeyW',()=>game.subwayJourney);
    const j=game.subwayJourney,view=scene.getObjectByName('Subway concourse and trains');
    assert.equal(j.station.name,'Prince St');assert.ok(view?.visible);
    const concourseClock=game.graphics.hours;
    app.key('KeyG');app.key('KeyG',false);assert.ok(sim.subway.guiding);
    app.key('KeyW');app.frames(1,100);app.key('KeyW',false);
    assert.equal(sim.subway.guiding,false,'normal walking takes over from the guide');
    assert.ok(Math.abs(game.graphics.hours-advanceHours(concourseClock,.1))<1e-9,'subway timetable cannot overwrite the city clock');
    assert.equal(view.parent,scene);assert.equal(app.elements.get('hud').hidden,false);
    assert.equal(app.state().firstPersonView,false);
    walkUntil('KeyW',()=>j.z>=-6.86);
    assert.ok(p.y<sidewalk-4);assert.ok(sim.elapsed>elapsed+5);
    assert.equal(game.graphics.camera.layers.isEnabled(0),false);
    assert.ok(game.graphics.camera.layers.isEnabled(SUBWAY_LAYER));
    assert.ok(sim.subway.actors.every(a=>a.look && Number.isFinite(a.look.member)));
    press('KeyV');app.frames();assert.ok(app.state().firstPersonView);
    press('KeyV');app.frames();assert.equal(app.state().firstPersonView,false);
    assert.ok(Math.hypot(app.camera().position.x-p.x,app.camera().position.z-p.z)>.1);
    press('KeyE');choose(/Tap to pay/);assert.equal(sim.cash,7);
    walkUntil('KeyW',()=>j.inside);
    // Exit the paid area on foot. A regular jump over the gate works even with cash.
    walkUntil('KeyS',()=>!j.inside);
    walkUntil('KeyW',()=>j.z>=-6.86);
    app.key('Space');walkUntil('KeyW',()=>j.inside);app.key('Space',false);
    assert.equal(sim.cash,7);assert.equal(p.grounded,false);
    walkUntil('KeyW',()=>j.z>=11.7);
    press('KeyE');choose(/R  Forest Hills/);
    walkUntil('KeyD',()=>j.x<=-2.15);
    if(j.phase==='waiting' && j.remaining>4){press('KeyE');choose(/Wait for selected/);}
    const wait=condition=>{
      for(let n=0;n<600 && !condition();n++){
        if(j.phase==='running'){
          for(let k=0;k<6 && j.phase==='running' && !condition();k++)sim.step({},.15);
        }
        app.frames(1,100);
      }
      assert.ok(condition());
    };
    wait(()=>j.doorsOpen);walkUntil('KeyD',()=>j.aboard);
    const aboard={x:p.x,z:p.z};
    wait(()=>j.phase==='running' && j.remaining<j.duration*.5);
    const train=view.getObjectByName('Scheduled train');
    const checkCar=()=>{
      const feet=train.worldToLocal(new THREE.Vector3(p.x,p.y,p.z));
      assert.ok(Math.hypot(feet.x-j.x,feet.y,feet.z-j.z)<.02);
      const eye=train.worldToLocal(game.graphics.camera.position.clone());
      assert.ok(Math.abs(eye.x+5.05)<1.40 && eye.y>0 && eye.y<2.63);
    };
    checkCar();press('KeyV');app.frames();checkCar();press('KeyV');app.frames();
    assert.ok(Math.hypot(p.x-aboard.x,p.z-aboard.z)>100);
    assert.ok(Math.hypot(app.camera().position.x-p.x,app.camera().position.z-p.z)<5);
    const atStop=name=>wait(()=>j.platform.name===name && j.doorsOpen);
    atStop('8 St-NYU');atStop('14 St-Union Sq');app.face(platform.rotation.y);walkUntil('KeyA',()=>!j.aboard);
    app.face(platform.rotation.y);app.frames(2,100);
    walkUntil('KeyA',()=>j.x>-.4);
    press('KeyE');choose(/L  /);
    walkUntil('KeyS',()=>sim.subway.section==='transfer');
    walkUntil('KeyS',()=>sim.subway.section==='station' && j.service?.pattern.route==='L',1400);
    app.face(platform.rotation.y);app.frames(2,100);
    walkUntil('KeyW',()=>j.z>=5.8);
    assert.equal(j.service.pattern.route,'L');
    walkUntil('KeyD',()=>j.x<=-2.1);
    if(j.phase==='waiting' && j.remaining>4){press('KeyE');choose(/Wait for selected/);}
    wait(()=>j.doorsOpen);walkUntil('KeyD',()=>j.aboard);
    const next=j.nextPlatform.name;atStop(next);app.face(platform.rotation.y);walkUntil('KeyA',()=>!j.aboard);
    const destination=j.station;assert.equal(sim.cash,7);
    app.face(platform.rotation.y);app.frames(2,100);
    walkUntil('KeyA',()=>j.x>-.4);
    walkUntil('KeyS',()=>!game.subwayJourney,1400);
    assert.equal(sim.player,p);assert.equal(app.state().traveling,false);
    assert.equal(app.elements.get('subway-status').hidden,true);
    assert.ok(destination.exits.some(([x,z])=>Math.hypot(p.x-x,p.z-z)<7));
    assert.ok(Math.abs(p.y-sim.groundHeight(p.x,p.z))<.4);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally { app.close(); }
});

test('the player can aim and fire a pistol from both perspectives indoors',async()=>{
  const app=await bootHarness({coarsePointer:true});
  try {
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(),p=sim.player,footprints=indexFootprints(sim.city.buildings);
    let view;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={kind:'clothes',group:'shop',name:'Shop',id:'indoor-shot-test',x,z};
      const [front]=solveFrontages([place],footprints,()=>true);
      if(!front || (planRoom(front,(a,b)=>footprints.at(a,b))?.depth||0)<6)continue;
      view=app.window.nycGame.storefronts.prepare(front);
      if(view){app.setShopStreet(front);break;}
    }
    assert.ok(view);
    const {plan}=view;
    plan.things.length=0;
    view.actors.length=0;
    view.clerk=null;
    const stand=(a,b)=>{
      const [x,z]=roomPoint(plan,a,b);
      Object.assign(p,{x,y:view.floor,z});
      if(sim.room)Object.assign(sim.room,{a,b});
    };
    stand(0,.15);sim.doorway=view;assert.ok(sim.enterRoom(plan));
    stand(0,2.7);
    app.face(Math.atan2(-plan.nx,-plan.nz));
    app.click('touch-equip');app.frames();
    app.click('touch-aim');app.frames(6);
    assert.equal(app.state().firstPersonView,false);
    assert.equal(app.elements.get('aim-dot').classes.has('focused'),true);
    assert.equal(app.elements.get('touch-fire').hidden,false);
    const shield={a:0,b:4.3,w:plan.width-.1,d:.14,h:2.5,y:0,solid:true};
    plan.things.push(shield);
    app.click('touch-fire');app.frames(1,0);
    const blocked=sim.police.shots.at(-1);
    assert.equal(p.rounds,GUN.rounds-1);
    assert.equal(blocked.hit,false);
    assert.ok(Math.abs(roomLocal(plan,blocked.tx,blocked.tz).b-4.23)<.01);
    assert.equal(view.gunfireAt,sim.elapsed);

    plan.things.pop();
    app.click('first-person-button');app.frames(1,0);
    assert.equal(app.state().firstPersonView,true);
    p.fireWait=0;
    const [x,z]=roomPoint(plan,0,4.8);
    const officer={id:'indoors-shot-target',room:view,x,y:view.floor,z,health:100,angle:0,speed:0,phase:0,stride:0,fire:1};
    sim.police.officers.push(officer);
    app.click('touch-fire');app.frames(1,0);
    assert.equal(p.rounds,GUN.rounds-2);
    assert.ok(officer.health<100);
    assert.equal(sim.police.shots.at(-1).hit,true);

    // Leave the body in this shop and aim downward across it. The
    // second impact must stop before the floor, without replaying a
    // death or counting the same person twice. Keep time frozen so
    // both shots have exactly the same target.
    if(!officer.dead)sim.police.hitByShot(officer,'head');
    assert.ok(sim.police.downOfficers.includes(officer));
    const [baseX,baseZ]=roomPoint(plan,-1,4.8);
    Object.assign(officer,{x:baseX,z:baseZ,angle:Math.atan2(-plan.tz,plan.tx)});
    Object.assign(officer.reaction,{grounded:true,angle:Math.PI/2,side:1,forward:0,recover:0});
    const hits=officer.wounds,fall=officer.reaction;
    const reports=[],record=sim.offence;
    sim.offence=function(kind,detail){reports.push(kind);return record.call(this,kind,detail);};
    const origin=new THREE.Vector3(p.x,p.y+1.47,p.z);
    const direction=new THREE.Vector3(x,view.floor+.33,z).sub(origin).normalize();
    p.fireWait=0;
    assert.ok(sim.fire({origin,direction,muzzle:origin.clone().addScaledVector(direction,.31)}));
    app.frames(1,0);
    const follow=sim.police.shots.at(-1);
    assert.ok(follow.hit && follow.ty>view.floor+.18);
    assert.equal(officer.wounds,hits);
    assert.equal(officer.reaction,fall);
    assert.equal(sim.police.downOfficers.filter(o=>o===officer).length,1);
    assert.deepEqual(reports,['gunfire']);
    sim.offence=record;

    // With the same active room and loaded city, a visible target outside
    // must remain reachable through the pane, even near the muzzle.
    const paneA=Math.min(1.2,plan.width/2-.36);
    const [px,pz]=roomPoint(plan,paneA,-2.4);
    const outside={id:'street-target',x:px,y:view.floor,z:pz,health:100,angle:0,speed:0,phase:0,stride:0,fire:1};
    sim.police.officers.push(outside);
    stand(paneA,.3);
    p.fireWait=0;p.angle=Math.atan2(plan.nx,plan.nz);
    assert.ok(sim.fire());
    app.frames(1,0);
    assert.ok(outside.health<100,'a clear line from the room through the glass reaches the street');
    assert.equal(sim.police.shots.at(-1).hit,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally {app.close();}
});

test('the equipped pistol can be aimed, fired and reloaded through the on-foot controls',async()=>{
  const app=await bootHarness({coarsePointer:true});
  try {
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(),p=sim.player,canvas=app.elements.get('world');
    const press=code=>{app.key(code);app.key(code,false);};
    const rounds=GUN.rounds, reticle=app.elements.get('aim-dot');
    await app.until(()=>app.window.nycGame.playerBody);
    app.frames(20);
    const chase=app.camera();
    press('Digit1');app.frames(1,0);
    assert.ok(app.camera().position.distanceTo(chase.position)<.01,'drawing starts from the chase camera');
    app.frames(5);
    const drawing=app.camera();
    app.frames(18);
    assert.ok(drawing.position.distanceTo(chase.position)>.05);
    assert.ok(drawing.position.distanceTo(app.camera().position)>.1,'drawing eases through an intermediate view');
    assert.equal(p.rounds,rounds);
    const hip=app.camera();
    assert.equal(reticle.hidden,false);
    const body=app.window.nycGame.playerBody, heldPistol=body.mesh.getObjectByName('Held pistol');
    assert.equal(heldPistol.parent.name,'hand_r');
    app.click('touch-fire');app.frames();assert.equal(p.rounds,rounds-1);
    app.frames(20);
    canvas.dispatch('pointerdown',{button:2,pointerId:1,clientX:60,clientY:60});
    canvas.dispatch('mousedown',{button:2});app.frames(12);
    assert.equal(app.state().firstPersonView,false);
    assert.ok(app.window.nycGame.playerBody.mesh.visible);
    assert.ok(app.camera().fov<hip.fov-5);
    assert.equal(reticle.classes.has('focused'),true);
    const aimed=app.camera();
    const behind=aimed.position.clone().sub(new THREE.Vector3(p.x,p.y,p.z));
    assert.ok(behind.x*Math.sin(aimed.yaw)+behind.z*Math.cos(aimed.yaw)<-.4);
    assert.ok(behind.x*-Math.cos(aimed.yaw)+behind.z*Math.sin(aimed.yaw)>.1);
    const face=()=>new THREE.Vector3(0,0,-1).applyQuaternion(app.camera().quaternion);
    const oldDirection=face();
    canvas.dispatch('pointermove',{pointerId:1,clientX:197,clientY:-116});
    // Test the real muzzle and camera rays against an elevated target in open air.
    const mapCollision=sim.isBlocked.bind(sim);
    let cover=null;
    sim.isBlocked=(x,z,r,options)=>options?.height===0 ? Boolean(cover?.(x,z,options.baseHeight)) : mapCollision(x,z,r,options);
    sim.cars=[];app.frames();
    const sight=face(), eye=app.camera().position;
    assert.ok(sight.y>.25 && Math.abs(sight.x-oldDirection.x)>.1 && Math.abs(sight.z-oldDirection.z)>.1);
    const point=eye.clone().addScaledVector(sight,15);
    const officer={id:'aim-test',x:point.x,y:point.y-1,z:point.z,health:100,angle:0,speed:0,phase:0,stride:0};
    sim.police.officers.push(officer);
    const before=sim.police.shotsFired;
    canvas.dispatch('mousedown',{button:0});app.frames(1,0);
    assert.equal(p.rounds,rounds-2);assert.equal(sim.police.shotsFired,before+1);
    assert.equal(officer.health,40);
    const shot=sim.police.shots.at(-1);
    assert.ok(shot.hit && shot.ty>shot.y+2,'the shot reaches the elevated target');
    assert.ok(new THREE.Vector3(shot.tx,shot.ty,shot.tz).sub(eye).normalize().dot(sight)>.998);
    sim.police.officers=[];sim.player.fireWait=0;
    const shield=eye.clone().addScaledVector(sight,9);
    cover=(x,z,y)=>Math.hypot(x-shield.x,z-shield.z)<1 && Math.abs(y-shield.y)<1;
    app.click('touch-fire');app.frames(1,0);
    const blocked=sim.police.shots.at(-1);
    assert.equal(blocked.hit,false);
    assert.ok(Math.hypot(blocked.tx-shield.x,blocked.ty-shield.y,blocked.tz-shield.z)<1.5);
    cover=null;
    app.window.dispatch('mouseup',{button:2});canvas.dispatch('pointerup',{pointerId:1,clientX:60,clientY:60});app.frames(6);
    assert.equal(reticle.classes.has('focused'),false);
    const initial={x:p.x,z:p.z};
    press('KeyR');assert.ok(p.reloading>0);assert.equal(p.rounds,rounds-3);
    app.click('touch-fire');app.frames();assert.equal(p.rounds,rounds-3);
    assert.equal(app.elements.get('weapon-status').textContent,'Reloading…');
    for(let i=0;i<140&&p.reloading>0;i++)app.frames();
    assert.equal(p.rounds,rounds);assert.ok(Math.hypot(p.x-initial.x,p.z-initial.z)<.15);
    app.click('touch-aim');app.frames();assert.equal(reticle.classes.has('focused'),true);
    app.click('touch-fire');app.frames();assert.equal(p.rounds,rounds-1);
    app.click('touch-aim');app.frames(7);app.click('touch-reload');assert.ok(p.reloading>0);
    const shoulder=app.camera();
    press('Digit0');app.frames(1,0);
    assert.ok(app.camera().position.distanceTo(shoulder.position)<.01,'holstering starts from the shoulder camera');
    app.frames(5);
    const holstering=app.camera();
    app.frames(18);
    assert.ok(holstering.position.distanceTo(shoulder.position)>.05);
    assert.ok(holstering.position.distanceTo(app.camera().position)>.1,'holstering eases back to the chase view');
    assert.equal(reticle.hidden,true);
    const pad={axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))};
    app.pads.push(pad);
    pad.buttons[4].pressed=true;app.frames();pad.buttons[4].pressed=false;app.frames(18);
    const padDirection=face();
    pad.axes[3]=1;pad.buttons[6].value=1;app.frames(24);pad.axes[3]=0;
    assert.equal(reticle.classes.has('focused'),true);
    assert.ok(face().y<padDirection.y-.15);
    const remaining=p.rounds;
    pad.buttons[7].value=1;app.frames(28);assert.equal(p.rounds,remaining-1);
    pad.buttons[7].value=0;pad.buttons[1].pressed=true;app.frames();assert.ok(p.reloading>0);
    pad.buttons[6].value=0;app.frames();assert.equal(reticle.classes.has('focused'),false);
    app.click('first-person-button');app.frames();
    assert.equal(app.state().firstPersonView,true);
    assert.ok(body.mesh.visible && heldPistol.visible);
    pad.buttons[1].pressed=false;
    for(let i=0;i<140&&p.reloading>0;i++)app.frames();
    assert.equal(p.rounds,rounds);
    assert.ok(body.mesh.visible && heldPistol.visible && reticle.hidden);
    const unaimedFov=app.camera().fov;
    app.click('touch-aim');app.frames(1,0);
    assert.equal(app.camera().fov,unaimedFov);
    app.frames(20);
    assert.ok(app.camera().fov<unaimedFov-10,'first-person aim eases into its narrower field of view');
    assert.ok(body.mesh.visible && heldPistol.visible && !reticle.hidden);
    const eyeCamera=app.window.nycGame.graphics.camera;
    const muzzle=heldPistol.localToWorld(new THREE.Vector3(0,.025,.185));
    const barrel=muzzle.clone().sub(heldPistol.localToWorld(new THREE.Vector3(0,.025,0))).normalize();
    const projected=muzzle.clone().project(eyeCamera);
    assert.ok(Math.abs(projected.x)<1 && Math.abs(projected.y)<1 && Math.abs(projected.z)<1,
      'the pistol on the character’s wrist is in the first-person view while aiming');
    assert.ok(barrel.dot(face())>.95,'the visible barrel follows the first-person aim');
    assert.equal(eyeCamera.getObjectByName('First-person pistol'),undefined);
    app.click('touch-aim');app.frames();
    app.click('touch-fire');app.frames();
    assert.equal(p.rounds,rounds-1);
    assert.equal(heldPistol.visible,true);
    app.frames(19,50);
    assert.ok(body.mesh.visible && heldPistol.visible && reticle.hidden);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('D Ride driver requests use the street controls for both doors and deposit the quoted fare',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const key=code=>{app.key(code);app.key(code,false);};
    const sim=app.simulation();parkCab(sim);key('KeyF');const car=sim.vehicle;
    assert.ok(car);
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-rides');app.click('phone-drive');
    assert.equal(app.elements.get('phone-title').textContent,'D Ride driver');
    app.click('phone-back');assert.equal(app.elements.get('phone-rides').hidden,false);
    app.click('phone-drive');app.click('phone-ride-1');app.click('phone-ride-0');
    const m=sim.mission, cash=sim.cash;assert.equal(m.kind,'driver');
    function parkAt(stop){
      const at={x:stop.x,z:stop.z,y:sim.groundHeight(stop.x,stop.z),speed:0,velocityX:0,velocityZ:0};
      Object.assign(car,at);Object.assign(sim.player,at);
    }
    parkAt(m.pickup);key('KeyE');assert.equal(m.stage,'boarding');assert.equal(car.doorSide,-1);
    app.frames(10,240);assert.equal(m.stage,'dropoff');assert.equal(sim.cash,cash);
    parkAt(m.dropoff);key('KeyE');app.frames(10,240);assert.equal(m.phase,'complete');
    assert.equal(sim.cash,cash+m.reward);
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-v1')).bank.entries[0].name,'D Ride fare');
  }finally{app.close();}
});

test('street cab entry distinguishes riding, canceling, and taking the driver seat',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(), p=sim.player;
    const stop=sim._pinTaxiPlacement(p);
    const cab=sim._makeCar('street-cab','taxi',stop.point,stop.angle,stop.edge);
    sim.cars=[cab];sim.bikeTraffic=null;sim.dockedBikes=[];
    const beside=()=>Object.assign(p,{x:cab.x+1.6*Math.cos(cab.angle),z:cab.z-1.6*Math.sin(cab.angle),y:cab.y});
    sim.updateGrounding();beside();sim.cash=80;
    const press=(down,timeStamp)=>app.window.dispatch(down?'keydown':'keyup',{code:'KeyF',timeStamp,target:app.elements.get('world')});
    press(true,0);app.window.dispatch('blur');press(false,700);
    assert.equal(p.mode,'walk');
    press(true,1000);press(false,1080);
    assert.equal(p.mode,'passenger');assert.equal(p.vehicleId,cab.id);assert.ok(cab.passengerSeat.along<0);
    assert.equal(app.elements.get('interaction-title').textContent,cab.rideDriver.name);
    assert.equal(app.elements.get('phone').hidden,true);
    assert.match(app.elements.get('interaction-message').textContent,/Where to/);
    assert.equal(sim.cash,80);
    app.key('KeyF');app.key('KeyF',false);
    assert.equal(p.mode,'walk');assert.equal(cab.hired,false);assert.equal(sim.cash,80);
    app.click('phone-close');beside();
    press(true,2000);const initial=cab.x;cab.x+=20;press(false,2700);cab.x=initial;
    assert.equal(p.mode,'walk');
    sim.moves=true;cab._wait=3;press(true,3000);app.frames(3,200);
    assert.equal(p.move?.kind,'carjack');press(false,3600);
    assert.equal(p.move?.kind,'carjack');
    app.driveUntil(()=>p.mode==='drive',300);
    assert.equal(p.vehicleId,cab.id);assert.equal(cab.driverEjected,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('Triangle boards a street cab and starts the quoted ride in that same car',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(), stop=sim._pinTaxiPlacement(sim.player);
    const car=sim._makeCar('yellow-cab','taxi',stop.point,stop.angle,stop.edge);
    sim.cars=[car];sim.bikeTraffic=null;sim.dockedBikes=[];sim.cash=100;
    sim.updateGrounding();
    Object.assign(sim.player,{x:car.x+1.6*Math.cos(car.angle),z:car.z-1.6*Math.sin(car.angle),y:car.y});
    app.gameMap().setPin({...geographicToWorld(-74.00026,40.72377),name:'Spring Street'});
    const pad={id:'DualSense',index:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))};
    app.pads.push(pad);pad.buttons[3].pressed=true;app.frames();
    assert.equal(sim.player.mode,'walk');
    pad.buttons[3].pressed=false;app.frames();
    assert.equal(sim.player.vehicleId,car.id);assert.equal(sim.player.mode,'passenger');
    assert.equal(app.elements.get('phone').hidden,true);
    const first=()=>app.elements.get('interaction-options').children[0];
    assert.match(first().children[0].textContent,/My pin/);
    first().click();
    await app.until(()=>/Spring Street/.test(first()?.children[0]?.textContent||''));
    const amount=Number(app.elements.get('interaction-message').textContent.match(/\$([0-9.]+)/)[1]);
    first().click();
    assert.equal(car.parked,false);assert.equal(sim.cash,100);assert.equal(sim.rideHoldCents,amount*100);
    app.driveUntil(()=>sim.player.mode!=='passenger',25000);
    assert.equal(sim.cash,100-amount);assert.equal(car.hired,false);
    assert.match(sim.notice,/Arrived at Spring Street/);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('holding the touch entry button takes a booked cab without billing or removing it',async()=>{
  const app=await bootHarness({coarsePointer:true});
  try {
    app.click('start-button');app.click('view-button');const sim=app.simulation();sim.cash=100;
    app.gameMap().setPin({...geographicToWorld(-74.00026,40.72377),name:'Spring Street'});
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-rides');app.click('phone-destination-pin');
    await app.until(()=>!app.elements.get('phone-ride-request').hidden);
    app.click('phone-ride-request');app.click('phone-close');
    const car=sim.cars.find(car=>car.hired);assert.ok(car);
    app.driveUntil(()=>car.parked,10000);
    Object.assign(sim.player,{x:car.x+1.5*Math.cos(car.angle),z:car.z-1.5*Math.sin(car.angle),y:car.y});
    sim.moves=true;const enter=app.elements.get('touch-enter');
    enter.dispatch('pointerdown',{pointerId:2,timeStamp:1000});
    enter.dispatch('pointerup',{pointerId:2,timeStamp:1700});enter.dispatch('click',{detail:1});
    assert.equal(sim.player.move?.kind,'carjack');assert.equal(car.hired,false);
    app.driveUntil(()=>sim.player.mode==='drive',300);
    assert.equal(sim.player.vehicleId,car.id);assert.equal(sim.cash,100);assert.ok(car.driverEjected);
    assert.equal(sim.rideHoldCents || 0,0);assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('D Ride quotes a street route, dispatches a separate cab and records the fare after drop-off', async()=>{
  const app=await bootHarness({geocodeFetch:async()=>addressResponse([addressFeature({name:'135 SPRING STREET',lon:-74.00026,lat:40.72377,borough:'Manhattan'})]),stored:JSON.stringify({version:1,cash:100,deliveries:0})});
  try{
    app.click('start-button');app.click('view-button');
    app.gameMap().setPin({...geographicToWorld(-74.00026,40.72377),name:'Meet on Spring Street'});
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-rides');
    assert.equal(app.elements.get('phone-destination-pin').hidden,false);
    assert.match(app.elements.get('phone-destination-pin-note').textContent,/Meet on Spring Street/);
    const search=app.elements.get('phone-ride-search');
    search.value='135 Spring Street';search.dispatch('input');
    await app.until(()=>app.elements.get('phone-destination-0-name').textContent==='135 SPRING STREET');
    assert.equal(app.elements.get('phone-destination-0').hidden,true,'the matching address is already listed as the pin');
    app.click('phone-destination-pin');
    await app.until(()=>!app.elements.get('phone-ride-request').hidden);
    assert.equal(app.elements.get('phone-ride-destination').textContent,'Meet on Spring Street');
    const quote=app.elements.get('phone-ride-summary').textContent;
    const fare=Number(quote.match(/\$([\d.]+)/)[1]);
    app.click('phone-ride-request');
    assert.equal(app.elements.get('phone-driver').hidden,false,app.elements.get('phone-ride-summary').textContent);
    assert.match(app.elements.get('phone-driver-rating').textContent,/★ 4/);
    const sim=app.simulation();
    const cab=sim.cars.find(car=>car.hired);assert.ok(cab);assert.equal(sim.cars.includes(sim.ownedCab),false);
    const start={x:cab.x,z:cab.z};
    app.driveUntil(()=>cab.parked || !sim.cars.includes(cab),10000);
    assert.ok(sim.cars.includes(cab) && cab.parked,'booked car reaches pickup in traffic');
    assert.ok(Math.hypot(start.x-cab.x,start.z-cab.z)>15);
    const speedButton=app.elements.get('ride-speed');
    assert.ok(speedButton.hidden);
    // Approach the rear door directly behind the driver on this cab's heading.
    Object.assign(sim.player,{x:cab.x+1.3*Math.cos(cab.angle)-Math.sin(cab.angle),
      z:cab.z-1.3*Math.sin(cab.angle)-Math.cos(cab.angle),y:cab.y});
    app.key('KeyF');app.key('KeyF',false);
    assert.equal(sim.player.mode,'passenger');assert.equal(sim.cash,100);
    app.click('first-person-button');app.frames(2);
    assert.equal(app.state().firstPersonView,true);
    const exterior=app.renderState().scene.children.find(mesh=>mesh.userData.chassis && Math.hypot(mesh.position.x-cab.x,mesh.position.z-cab.z)<.1);
    const driver=exterior.userData.detail.driver,eye=driver.worldToLocal(app.camera().position);
    assert.ok(Math.abs(eye.x)<.05 && eye.z<-.6 && eye.y>1,'the camera rides behind the driver');
    assert.equal(app.elements.get('phone').hidden,false);
    assert.equal(app.elements.get('phone-title').textContent,'D Ride');
    assert.equal(app.elements.has('phone-ride-hurry'),false);
    app.frames(8);
    assert.equal(speedButton.hidden,false);
    app.click('ride-speed');assert.ok(cab.rideHurry);app.frames(8);
    assert.equal(app.elements.get('ride-speed-label').textContent,'ASK FOR NORMAL SPEED');
    app.click('ride-speed');assert.equal(cab.rideHurry,false);
    const pad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    app.pads.push(pad);pad.buttons[15].pressed=true;app.frames(2);assert.ok(cab.rideHurry);
    pad.buttons[15].pressed=false;
    app.driveUntil(()=>sim.player.mode!=='passenger',25000);
    assert.equal(sim.player.mode,'walk');
    app.frames(8);assert.ok(speedButton.hidden);
    assert.equal(app.elements.get('phone').hidden,false);
    assert.equal(app.elements.get('phone-title').textContent,'D Ride');
    assert.equal(sim.cash,100-fare);assert.match(sim.notice,/Arrived/);
    assert.equal(JSON.parse(app.storage.get('nyc-after-hours-v1')).bank.entries[0].name,'Ride fare');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('Bank invests checking money and restores the shares on the next game launch',async()=>{
  let stored;
  for(const returning of [false,true]){
    const app=await bootHarness({stored:stored||JSON.stringify({version:1,cash:40,bank:{savings:10000}})});
    try{
      app.click('start-button');app.click('view-button');app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-bank');
      app.click('phone-bank-invest');app.click('phone-quote-0');
      if(!returning){
        const input=app.elements.get('phone-order-shares');input.value='2';input.dispatch('input');
        app.click('phone-order-buy');
        stored=app.storage.get('nyc-after-hours-v1');
        const record=JSON.parse(stored);
        assert.equal(record.bank.holdings.F.shares,2);
        assert.equal(record.cash,40);
        assert.equal(record.bank.checking,10000-record.bank.holdings.F.cost);
        assert.equal(record.bank.entries[0].name,'Bought 2 F');
      }else{
        assert.match(app.elements.get('phone-order-position').textContent,/2 shares held/);
        app.click('phone-order-sell');
        const record=JSON.parse(app.storage.get('nyc-after-hours-v1'));
        assert.equal(record.bank.holdings.F.shares,1);
        assert.equal(record.bank.entries[0].name,'Sold 1 F');
      }
      assert.equal(app.errors.length,0,app.errors[0]?.stack);
    }finally{app.close();}
  }
});

test('both palms plant on the visible panels from the sides, ends and corner of a vehicle',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),game=app.window.nycGame,cab=parkCab(sim),p=sim.player;
    await app.until(()=>game.playerBody,'player skeleton');
    const body=game.playerBody,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
    sim.moves=true;
    const approachStart={x:p.x,y:p.y,z:p.z,standing:null,grounded:true};
    for(const [make,model,year,shape,approach] of [
      ['Toyota','Camry',2019,'sedan','front'],['Honda','CR-V',2018,'suv','rear'],
      ['Ford','F-150',2018,'pickup','right'],['Ford','F-150',2018,'pickup','bed'],
      ['Honda','Civic',2019,'hatch','corner'],['Honda','Accord',2018,'sedan','imported'],['Ford','Mustang',2018,'coupe','side']]){
      const asset=approach==='imported'?JSON.parse(readFileSync(new URL('../dist/assets/vehicles/index.json',import.meta.url))).models.find(m=>m.id==='honda-accord-2018'):designFor(make,model,year,shape);
      Object.assign(p,approachStart);
      cab.identity={make,model,year,shape,asset};
      let exterior;
      await app.until(()=>{
        app.frames();exterior=game.graphics.scene.children.find(m=>m.userData.chassis && m.userData.model?.id===asset.id && Math.hypot(m.position.x-cab.x,m.position.z-cab.z)<.1);
        return exterior;
      },model+' visible exterior');
      const bounds=exterior.userData.detail.bounds,L=bounds.max.z-bounds.min.z,W=bounds.max.x-bounds.min.x;
      const x=['side','imported'].includes(approach)?W/2+.35:approach==='right'?-W/2-.37:approach==='bed'?W/2+.37:approach==='corner'?W/2+.22:0;
      const z=approach==='front'?L/2+.37:approach==='rear'?-L/2-.37:approach==='bed'?-L*.27:approach==='corner'?L/2+.22:0;
      const localYaw={front:Math.PI,rear:0,right:Math.PI/2,bed:-Math.PI/2,corner:-Math.PI*.75,imported:-Math.PI/2,side:-Math.PI/2}[approach];
      const at=exterior.localToWorld(new THREE.Vector3(x,0,z));
      Object.assign(p,{x:at.x,y:cab.y,z:at.z,angle:cab.angle+localYaw,standing:null,grounded:true,velocityX:0,velocityZ:0});
      app.key('Space');app.frames();app.key('Space',false);
      assert.equal(p.move?.kind,'climb',model+' '+approach);
      const anchors={},panels=Object.values(exterior.userData.detail.pieces).filter(m=>m.visible && m.parent.visible);
      // Contact checks alone miss a torso folding below the waist, a
      // knee flipping on the way over, or a shoe snapping onto a bed rail.
      const previous=new Map();
      let samples=0;
      while(p.move){
        if(approach==='bed'){cab.angle+=.001;cab.z+=.007;}
        app.frames();
        for(const name of ['Head','pelvis','hand_l','hand_r','lowerarm_l','lowerarm_r','calf_l','calf_r','foot_l','foot_r']){
          const joint=body.bones[body.rig.index.get(name)];
          const point=joint.getWorldPosition(new THREE.Vector3()),last=previous.get(name);
          const cap=name==='Head'?.128:.18;
          if(last)assert.ok(point.distanceTo(last)<cap,model+' '+approach+' '+name+' jumped '+point.distanceTo(last));
          previous.set(name,point);
          const top=carTop(cab,point.x,point.z);
          if(top!==null && (name==='Head' || name.startsWith('foot') || name.startsWith('calf'))){
            const gap=name==='Head'?.315:name.startsWith('foot')?.05:-.02;
            assert.ok(point.y>=top+gap,model+' '+approach+' '+name+' clearance '+(point.y-top));
          }
        }
        if(!p.move || p.move.t/p.move.T<.20 || p.move.t/p.move.T>.66)continue;
        for(const side of (p.move.t/p.move.T>.59 ? ['l'] : ['l','r'])){
          const hand=body.bones[body.rig.index.get('hand_'+side)];
          const palm=new THREE.Vector3().fromArray(body.rig.bones[body.rig.index.get('middle_01_'+side)].t).multiplyScalar(.72);
          palm.x+=(side==='l'?1:-1)*.014;
          hand.localToWorld(palm);
          ray.ray.origin.copy(palm).y+=.09;ray.ray.direction.copy(down);
          const hit=ray.intersectObjects(panels,false)[0],label=model+' '+approach+' '+side;
          assert.ok(hit && hit.point.distanceTo(palm)<.025,label+' palm missed the panel');
          const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
          const downPalm=new THREE.Vector3(side==='l'?1:-1,0,0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
          assert.ok(downPalm.dot(normal)<-.9,label+' palm did not face the panel');
          const local=hit.object.worldToLocal(palm);
          if(anchors[side])assert.ok(local.distanceTo(anchors[side])<.025,label+' palm slid');
          else anchors[side]=local;
        }
        samples++;
      }
      assert.ok(samples>12);
    }
  }finally{app.close();}
});

test('knees and soles clear the bodywork while climbing and vaulting different vehicles',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),p=sim.player,game=app.window.nycGame;
    await app.until(()=>game.playerBody,'player skeleton');
    const body=game.playerBody,cab=parkCab(sim);
    sim.moves=true;
    const approachStart={x:p.x,y:p.y,z:p.z,standing:null,grounded:true};
    for(const [make,model,year,shape,run] of [['Toyota','Camry',2019,'sedan'],['Honda','CR-V',2018,'suv'],
      ['Ford','F-150',2018,'pickup'],['Honda','Civic',2019,'hatch',true]]){
      const asset=designFor(make,model,year,shape);
      Object.assign(p,approachStart);
      cab.identity={make,model,year,shape,asset};
      await app.until(()=>{
        app.frames();return game.graphics.scene.children.some(m=>m.userData.model?.id===asset.id && Math.hypot(m.position.x-cab.x,m.position.z-cab.z)<.1);
      },model+' visible exterior');
      const offset=asset.design.W/2+.45;
      Object.assign(p,{x:cab.x+offset*Math.cos(cab.angle),z:cab.z-offset*Math.sin(cab.angle),y:cab.y,
        angle:cab.angle-Math.PI/2,standing:null,grounded:true,velocityX:0,velocityZ:0});
      if(run){p.velocityX=-7*Math.cos(cab.angle);p.velocityZ=7*Math.sin(cab.angle);}
      app.key('Space');app.frames();app.key('Space',false);
      assert.equal(p.move?.kind,run?'vault':'climb',model);
      let measured=0,deepest=0,penetrating;
      const previous=new Map();
      for(let i=0;i<130;i++){
        app.frames();
        for(const side of ['l','r'])for(const joint of ['foot','ball','calf']){
          const index=body.rig.index.get(joint+'_'+side),at=body.bones[index].getWorldPosition(new THREE.Vector3());
          const key=joint+side;
          if(previous.has(key)){
            const travel=previous.get(key).distanceTo(at);
            assert.ok(travel<(run?.23:.18),model+' '+key+' jumped '+travel+' m in frame '+i+' phase '+(p.move?.t/p.move?.T));
          }
          previous.set(key,at);
          const top=carTop(cab,at.x,at.z);
          if(top===null)continue;
          measured++;
          const thickness=joint==='foot' ? body.rig.world[index].p[1] : joint==='ball' ? .025 : 0;
          if(top+thickness-at.y>deepest){deepest=top+thickness-at.y;penetrating=[i,key,p.move?.t/p.move?.T];}
        }
        if(!p.move)break;
      }
      if(run)assert.equal(p.standing,null);
      else assert.equal(p.standing?.id,cab.id);
      assert.ok(measured>10);
      assert.ok(deepest<.025,model+' penetration in metres: '+deepest+' at '+penetrating);
      app.frames(2);
    }
  }finally{app.close();}
});

test('DualSense on PC selects its own prompts and uses the same melee and vehicle simulation as the keyboard',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),p=sim.player,game=app.window.nycGame;
    await app.until(()=>game.playerBody);sim.cars=[];app.face(0);
    const pad={id:'Wireless Controller (Vendor: 054c Product: 0ce6)',mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:18},()=>({value:0,pressed:false}))};
    app.pads.push(pad);app.frames();
    const set=(i,down)=>{pad.buttons[i].pressed=down;pad.buttons[i].value=Number(down);};
    const press=i=>{set(i,true);app.frames();set(i,false);app.frames();};
    assert.equal(app.elements.get('pad-help-heading').textContent,'PS5');
    assert.ok(app.document.querySelectorAll('[data-ps5]').some(node=>node.textContent==='TAP / HOLD SQUARE'));
    press(17);assert.equal(app.gameMap().open,true);press(17);assert.equal(app.gameMap().open,false);
    press(1);assert.ok(p.stealth);press(1);assert.equal(p.stealth,false);
    const target={x:p.x,z:p.z+.74,y:p.y,heading:Math.PI,state:'cower',mad:8,
      look:dress('casual',seeded(23)),shove:[0,0],age:2,time:0,sample:1,phase:0,hp:6};
    game.crowd.people.push(target);app.face(0);
    interactionChoice(app,'Grab nearby pedestrian');app.frames(3);assert.equal(target.grappled,true);
    app.key('KeyE');app.key('KeyE',false);app.frames();assert.equal(target.grappled,false);
    app.key('KeyJ');app.frames();assert.ok(target.grappled);
    app.key('KeyJ',false);app.frames();assert.equal(target.grappled,false);
    set(7,true);app.frames(12);assert.equal(target.grappled,true);
    press(2);assert.equal(target.grappled,false);assert.equal(sim.meleeAction.target,target);
    set(7,false);app.frames(40);assert.ok(target.hp<6);
    app.key('Digit1');app.key('Digit1',false);const rounds=p.rounds;
    set(7,true);app.frames();set(7,false);app.frames();assert.equal(p.rounds,rounds-1);
    press(2);assert.ok(p.reloading>0);app.key('Digit0');app.key('Digit0',false);
    parkCab(sim);press(3);assert.equal(p.mode,'drive');
    press(1); assert.equal(sim.vehicle.headlights,'high');
    press(1); assert.equal(sim.vehicle.headlights,'off');
    set(1,true); app.frames(32); assert.equal(sim.vehicle.highBeamFlash,true);
    set(1,false); app.frames(); assert.equal(sim.vehicle.highBeamFlash,false);
    assert.equal(sim.vehicle.headlights,'off');
    set(15,true);app.frames(32);assert.ok(p.duckAmount>.9);set(15,false);app.frames(24);
    assert.ok(p.duckAmount<.02);
    set(14,true);app.frames(27);set(14,false);app.frames();
    assert.equal(app.elements.get('interaction-title').textContent,'Vehicle controls');press(1);
    press(3);assert.equal(p.mode,'walk');
    app.click('controller-layout');app.click('controller-layout');app.frames();
    assert.equal(app.storage.get('nyc.controller-layout'),'classic');
    assert.equal(app.elements.get('pad-help-heading').textContent,'Controller');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('street inputs lock onto an opponent, dodge, select a weapon and return to city interactions',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),p=sim.player,world=app.elements.get('world');
    const press=code=>{app.key(code);app.key(code,false);};
    press('KeyB');press('KeyX');assert.equal(app.state().firstPersonView,false);assert.ok(!p.armed);
    press('KeyV');assert.equal(app.state().firstPersonView,false);
    press('KeyV');assert.equal(app.state().firstPersonView,true);
    press('KeyV');assert.equal(app.state().firstPersonView,false);
    sim.cars=[];
    app.face(0);
    const game=app.window.nycGame;
    await app.until(()=>game.playerBody,'player skeleton');
    app.frames(3);
    const forward=new THREE.Vector3(0,0,-1).applyQuaternion(app.camera().quaternion);
    const heading=Math.atan2(forward.x,forward.z);
    const person={x:p.x+Math.sin(heading)*.8,z:p.z+Math.cos(heading)*.8,y:p.y,heading:heading+Math.PI,
      state:'cower',mad:8,look:dress('casual',seeded(23)),shove:[0,0],age:2,time:0,sample:1,phase:0,hp:6};
    game.crowd.people.push(person);
    world.dispatch('mousedown',{button:2});app.frames();
    assert.equal(app.elements.get('melee-lock').hidden,false);
    press('KeyQ');
    assert.equal(sim.meleeAction?.target,person);
    assert.equal(sim.meleeAction.heavy,true,'a close heavy strike uses the hands');
    for(let i=0;i<45 && person.hp===6;i++)app.frames();
    assert.equal(person.hp,4);
    const heavy=sim.meleeAction;
    while(p.swing>.16)app.frames();
    press('KeyR');assert.equal(sim.meleeAction,heavy);
    app.frames(7);
    assert.ok(sim.meleeAction && sim.meleeAction!==heavy && !sim.meleeAction.heavy,'a late light input chains once after recovery');
    app.frames(38);
    const origin={x:p.x,z:p.z};
    app.key('KeyD');app.key('Space');app.frames(2);
    assert.equal(p.move?.kind,'dodge');
    app.frames(18);app.key('KeyD',false);
    assert.ok(Math.hypot(p.x-origin.x,p.z-origin.z)>.3);
    assert.equal(p.grounded,true);
    app.frames(12);assert.equal(p.meleeBlock,true);
    app.key('Space',false);app.window.dispatch('mouseup',{button:2});app.frames();
    assert.equal(p.meleeBlock,false);
    assert.equal(app.elements.get('melee-lock').hidden,true);
    press('Digit2');assert.equal(Boolean(p.armed),false,'an empty slot leaves fists selected');
    const slot=sim.acquireWeapon('test-sidearm');
    assert.equal(slot,2);assert.equal(sim.acquireWeapon('test-sidearm'),slot);
    press('Digit2');assert.equal(sim.equippedSlot,2);
    press('Digit1');press('Digit1');assert.equal(sim.equippedSlot,1);
    app.key('Tab');assert.equal(app.elements.get('weapon-wheel').hidden,false);
    press('Digit0');app.key('Tab',false);assert.equal(p.armed,false);
    assert.equal(app.elements.get('weapon-wheel').hidden,true);
    app.wheel(120);assert.equal(p.armed,true);
    press('Tab');assert.equal(p.armed,false);
    press('ControlLeft');app.frames();assert.equal(p.stealth,true);
    press('KeyM');assert.equal(app.elements.get('interaction-title').textContent,'Interaction menu');
    app.elements.get('interaction-options').children[0].click();
    assert.equal(app.gameMap().open,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally {app.close();}
});

test('unarmed controls put a fist and shoe on the intended pedestrian and allow a clean miss',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),p=sim.player,game=app.window.nycGame;
    await app.until(()=>game.playerBody,'player skeleton');
    const body=game.playerBody,origin={x:p.x,y:p.y,z:p.z};
    sim.cars=[];
    const actors=game.crowd.people;
    const target=height=>({x:p.x,z:p.z+.86,y:p.y,heading:Math.PI,state:'cower',mad:8,
      look:{...dress('casual',seeded(23)),height},shove:[0,0],age:2,time:0,sample:1,phase:0,hp:6});
    const press=key=>{app.key(key);app.key(key,false);};
    const strikes=[
      ['KeyR',1.57,16,.86,'bodyHook','middle_01_r'],
      ['KeyQ',1.93,41,1.09,'kick','ball_r'],
      ['KeyR',1.81,33,1.13,'jab','middle_01_l'],
      ['KeyR',1.77,16,.72,'slap','middle_01_r'],
      ['KeyR',1.70,33,.72,'elbowTurn','lowerarm_r'],
      ['KeyQ',1.63,16,1.06,'sideKick','ball_r'],
      ['KeyQ',1.75,33,1.05,'leadKick','ball_l'],
      ['KeyR',1.63,16,.80,'shovelLeft','middle_01_l'],
      ['KeyR',1.80,33,.82,'palmPush','middle_01_r'],
      ['KeyQ',1.70,16,.69,'lowKick','ball_r'],
    ];
    for (const [key,height,ms,gap,clip,bone] of strikes) {
      Object.assign(p,origin,{angle:0,speed:0,velocityX:0,velocityZ:0});
      const person=target(height);person.z=p.z+gap;actors.push(person);
      if (clip==='lowKick') {
        person.state='down';
        const fall=receiveImpulse(person,0,0,{fall:true,rest:2});
        fall.angle=Math.PI/2;
      }
      press(key);
      const attack=sim.meleeAction;
      assert.equal(attack.target,person);assert.equal(attack.clip,clip);
      const knuckle=body.bones[body.rig.index.get(bone)];
      for(let i=0;i<40 && !attack.committed;i++){
        app.frames(1,ms);
        if(clip==='jab' && !attack.committed){
          const at=knuckle.getWorldPosition(new THREE.Vector3());
          assert.ok(at.z<person.z-.1,'no early extension through the target during wind-up');
        }
      }
      const tip=knuckle.getWorldPosition(new THREE.Vector3());
      if(clip==='jab'){
        const elbow=body.bones[body.rig.index.get('lowerarm_l')].getWorldPosition(new THREE.Vector3());
        assert.ok(elbow.y<tip.y,'the elbow stays under the jab');
        assert.ok(elbow.x>p.x,'the elbow stays outside the rib cage');
      }
      assert.ok(attack.presented && attack.touched,'contact on '+attack.clip+' '+JSON.stringify({point:attack.point,tip:tip.toArray()}));
      const contact=new THREE.Vector3().copy(attack.point);
      if(clip==='palmPush')contact.x-=.095;
      assert.ok(tip.distanceTo(contact)<.09,'visible limb touches the receiving surface');
      assert.equal(person.hp,key==='KeyQ'?4:5);
      assert.ok(person.reaction && person.reaction.vz>0);
      const impactZ=person.z;
      app.frames(6,ms);assert.ok(person.z>impactZ+.06,'receiver recoils from the contact');
      assert.equal(person.hp,key==='KeyQ'?4:5,'one hit through follow-through');
      actors.splice(actors.indexOf(person),1);app.frames(45);
    }
    Object.assign(p,origin,{angle:0,speed:0,velocityX:0,velocityZ:0});
    const original=target(1.75), bystander=target(1.75);
    actors.push(original);press('KeyR');const miss=sim.meleeAction;
    original.z+=2;actors.push(bystander);
    app.frames(20);
    assert.equal(miss.target,original);assert.equal(miss.point,null);
    assert.equal(original.hp,6);assert.equal(bystander.hp,6);
    actors.splice(actors.indexOf(original),1);actors.splice(actors.indexOf(bystander),1);app.frames(24);
    Object.assign(p,origin,{angle:0,speed:0,velocityX:0,velocityZ:0});
    p.strikeCounts={};
    const other=target(1.76);other.z=p.z+1.13;actors.push(other);
    press('KeyR');
    const jab=sim.meleeAction;
    for(let i=0;i<12 && !jab.committed;i++)app.frames(1);
    assert.ok(jab.touched);
    press('KeyR');press('KeyR');
    app.frames(10);
    const cross=sim.meleeAction;
    assert.equal(cross.clip,'cross','a buffered return uses the other arm');
    assert.equal(cross.target,other);
    app.frames(36);
    assert.ok(cross.touched);
    assert.equal(other.hp,4,'only one follow-up even if the key was mashed');
    assert.equal(sim.meleeAction,null);
    actors.splice(actors.indexOf(other),1);
    Object.assign(p,origin,{angle:0,speed:0,velocityX:0,velocityZ:0});
    const atKickRange=target(1.75);atKickRange.z=p.z+1.28;actors.push(atKickRange);
    const canvas=app.elements.get('world'),mouse={button:0,pointerType:'mouse',pointerId:5,clientX:100,clientY:100};
    canvas.dispatch('pointerdown',mouse);canvas.dispatch('mousedown',mouse);canvas.dispatch('pointerup',mouse);
    assert.equal(p.move?.kind,'kick','the main attack clicks directly into a kick at range');
    assert.equal(sim.meleeAction.target,atKickRange);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally {app.close();}
});

test('the normal attack key kicks a nearby car at the animation contact',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(), cab=parkCab(sim);
    Object.assign(sim.player,{x:cab.x+1.25*Math.cos(cab.angle),z:cab.z-1.25*Math.sin(cab.angle),angle:cab.angle-Math.PI/2,y:cab.y});
    app.key('KeyR'); app.key('KeyR',false);
    assert.equal(sim.player.move?.vehicleId,cab.id);
    assert.equal(cab.bodyRock,undefined);
    app.frames(25);
    assert.ok(cab.bodyRock && Math.abs(cab.bodyRock.roll)>.02);
    app.frames(30);
    sim.moves=true;
    Object.assign(sim.player,{x:cab.x,z:cab.z,y:carTop(cab,cab.x,cab.z),grounded:true});
    app.frames(2);
    assert.equal(sim.player.standing?.id,cab.id);
    app.key('KeyR');app.key('KeyR',false);
    assert.equal(sim.player.move?.clip,'stompRight');
    app.frames(25);
    assert.ok(cab.bodyRock.heave<0);
  } finally {app.close();}
});

test('transit map and curbside boarding follow a scheduled bus to its downstream stop',async()=>{
  const app=await bootHarness({terrainElevation:12});
  try{
    app.click('start-button');
    const game=app.window.nycGame,sim=app.simulation();
    assert.ok(game,app.errors[0]?.stack || app.elements.get('load-error').textContent);
    game.map.setOpen(true);app.click('game-map-transit');
    await app.until(()=>game.map.transit.network);
    const network=game.map.transit.network;
    const pattern=network.patterns.find(p=>p.line.id==='bus:M1'&&p.stops.length>20);
    const stops=pattern.stops.map(id=>network.stops[id]);
    const first=stops.find(stop=>stop.name==='BROADWAY/W 3 ST');
    const last=stops.find(stop=>stop.name==='BROADWAY/SPRING ST');
    assert.ok(first && last);
    game.map.setPlayer(first);game.map.setPin(last);
    assert.ok(game.map.transit.trip?.legs.length);
    assert.match(app.elements.get('transit-itinerary').textContent,/Board /);
    game.map.setOpen(false);
    assert.ok(await game.travel({...first,exact:true}));
    app.frames(8);
    const pole=game.busStops.stops.find(p=>p.stop.networkIndex===first.index);
    assert.ok(pole);
    sim.travelTo({...pole,exact:true});app.frames(50);
    assert.match(app.elements.get('place-hint').textContent,/\bM1\b/);
    game.weekday=2;game.graphics.setHours(12);sim.cash=10;
    app.key('KeyE');app.key('KeyE',false);
    await app.until(()=>app.elements.get('interaction-options').children.some(b=>b.children[0]?.textContent.startsWith('M1 toward')));
    const options=app.elements.get('interaction-options');
    options.children.find(b=>b.children[0].textContent.startsWith('M1 toward')).click();
    const vehicle=()=>[...game.streetBuses.vehicles].find(b=>b.stops[b.index]===first && b.canBoard && b.service.pattern.line.name==='M1');
    for(let n=0;!vehicle() && n<140;n++)app.frames(1,100);
    const bus=vehicle();assert.ok(bus,'scheduled M1 opens at its mapped curb');
    const drivers=[];
    game.streetBuses.drawActors(drivers,[],true);
    assert.ok(drivers.some(driver=>driver.clip==='drive' && Number.isInteger(driver.look.member) &&
      Math.hypot(driver.x-bus.frame.x,driver.z-bus.frame.z)<6),'the live bus has a driver from the regular cast');
    const {frame}=bus,curb=worldPoint(frame,-1.77,0,4);
    assert.equal(game.map.open,false);
    assert.ok(Math.hypot(curb.x-pole.x,curb.z-pole.z)<17);
    const sidewalk=worldPoint(frame,-2.12,0,4);
    assert.ok(game.crowd.busSidewalk(sidewalk,frame.angle),'the front door connects to the mapped sidewalk');
    sim.travelTo({...curb,exact:true});app.face(frame.angle+Math.PI/2);
    app.key('KeyW');
    for(let n=0;!sim.busPassenger && n<25;n++)app.frames(1,100);
    app.key('KeyW',false);assert.equal(sim.busPassenger?.bus,bus);
    assert.equal(sim.cash,10);
    app.key('KeyG');app.key('KeyG',false);
    const question=name=>options.children.find(row=>row.children[0]?.textContent===name);
    assert.ok(question('Say hello'));
    question('What’s the next stop?').click();
    assert.equal(app.elements.get('interaction-message').textContent,`Next stop is ${bus.next.name}.`);
    app.key('KeyG');app.key('KeyG',false);
    app.key('KeyE');app.key('KeyE',false);assert.equal(sim.cash,7);
    const seatedRider=()=>{
      const passengers=[];
      bus.actors.draw([],passengers);
      return passengers.find(rider=>rider.sitting);
    };
    for(let n=0;!seatedRider() && bus.canBoard && n<160;n++)app.frames(1,100);
    assert.ok(seatedRider(),'a Broadway pedestrian boards the same scheduled bus as the player');
    const ride=sim.busPassenger;
    const walkTo=(angle,there)=>{
      app.face(bus.frame.angle+angle);app.key('KeyW');
      for(let n=0;n<44 && !there();n++)app.frames(1,50);
      app.key('KeyW',false);
      assert.ok(there(),[angle,ride.x,ride.z].join(' '));
    };
    walkTo(Math.PI/2,()=>ride.x>-.15);
    walkTo(Math.PI,()=>ride.z<.69);
    const aisleClock=game.graphics.hours;
    app.frames(6,30);
    assert.ok(Math.abs(game.graphics.hours-advanceHours(aisleClock,.18))<1e-9,'time keeps moving while a bus is at the curb');
    assert.equal(ride.seatAction(),'SIT',[ride.x,ride.z,sim.player.angle,bus.frame.angle].join(' '));
    app.key('KeyG');app.key('KeyG',false);app.frames(19,70);
    const {anchor}=sim.seat.bus;
    assert.equal(sim.seat.weight,1);
    assert.equal(ride.seatAction(),'STAND');
    app.key('KeyE');app.key('KeyE',false);
    assert.ok(bus.requested);
    assert.equal(sim.cash,7);
    const next=bus.index+1;
    // Advance the city clock to the next published call without skipping
    // the normal bus update, passenger movement, or door checks.
    game.graphics.setHours(((bus.arrivals[next]+2)%86400)/3600);
    app.frames(2,100);
    assert.equal(bus.index,next);assert.ok(bus.canExit);
    assert.ok(Math.hypot(ride.x-anchor.x,ride.z-anchor.z)<1e-5);
    app.key('KeyG');app.key('KeyG',false);app.frames(18,70);
    assert.equal(sim.seat,null);
    walkTo(Math.PI,()=>ride.z<-1.69);
    app.face(bus.frame.angle-Math.PI/2);app.key('KeyW');
    for(let n=0;sim.busPassenger && n<35;n++)app.frames(1,100);
    app.key('KeyW',false);assert.equal(sim.busPassenger,null);
    assert.ok(Math.hypot(sim.player.x-bus.stops[next].x,sim.player.z-bus.stops[next].z)<20);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('first person keeps the relaxed arms, tracks the posed eyes through turns, and shows the kicking foot',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames();
    const game=app.window.nycGame;
    await app.until(()=>game.playerBody,'player outfit did not load');
    const body=game.playerBody, camera=game.graphics.camera, player=app.simulation().player;
    const joint=name=>body.bones[body.rig.index.get(name)];
    const armNames=['upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'];
    app.frames(55);
    const resting=armNames.map(name=>joint(name).quaternion.clone());
    const checkEyes=()=>assert.ok(camera.position.distanceTo(body.eyePosition(new THREE.Vector3()))<1e-6,
      'the camera reaches the current eye position on the same frame');
    function inView(name) {
      const point=joint(name).getWorldPosition(new THREE.Vector3()).project(camera);
      return Math.abs(point.x)<1 && Math.abs(point.y)<1 && Math.abs(point.z)<1;
    }
    function drag(dx,dy){
      const canvas=app.elements.get('world');
      canvas.dispatch('pointerdown',{clientX:0,clientY:0,pointerId:1});
      canvas.dispatch('pointermove',{clientX:dx,clientY:dy,pointerId:1});
      canvas.dispatch('pointerup',{pointerId:1});
    }
    app.click('first-person-button');app.frames(1,0);
    checkEyes();
    assert.ok(body.mesh.visible);
    assert.ok(armNames.every((name,i)=>joint(name).quaternion.equals(resting[i])));
    drag(420,600);app.frames();
    assert.equal(body.mesh.rotation.y,player.angle);
    assert.ok(inView('hand_l') && inView('hand_r'),'looking down reveals both relaxed wrists');
    app.key('Digit1');app.key('Digit1',false);app.frames();
    const pistol=body.mesh.getObjectByName('Held pistol');
    const prop=pistol.getWorldPosition(new THREE.Vector3()).project(camera);
    assert.ok(pistol.visible && Math.abs(prop.x)<1 && Math.abs(prop.y)<1 && Math.abs(prop.z)<1,
      'looking down reveals the lowered pistol in the right hand');
    app.key('Digit0');app.key('Digit0',false);app.frames();

    const skin=body.meshes.find(m=>m.name==='skin/body'), full=skin.geometry.index.count;
    const countFor=cam=>{
      skin.onBeforeRender(null,null,cam);
      const count=skin.geometry.drawRange.count;
      skin.onAfterRender();
      return Math.min(count,full);
    };
    const belowNeck=countFor(camera);
    assert.ok(belowNeck>0 && belowNeck<full);
    assert.equal(countFor(new THREE.PerspectiveCamera()),full,'the mirror draws the head');

    drag(0,-Math.PI/2/.003);app.frames();
    app.key('KeyW');app.key('ShiftLeft');
    for(let i=0;i<10;i++){app.frames(1,65);checkEyes();}
    drag(-550,0);app.frames(1,16);checkEyes();
    assert.equal(body.mesh.rotation.y,player.angle);
    app.key('KeyW',false);app.key('ShiftLeft',false);app.frames(45);
    app.key('KeyQ');app.key('KeyQ',false);
    while(player.move && player.move.t<.27)app.frames();
    assert.ok(player.move && inView('foot_r'),'the extended foot is visible at contact');
    app.click('first-person-button');app.frames();
    assert.ok(body.mesh.visible);
    assert.equal(countFor(camera),full,'third person restores the head');
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally {app.close();}
});

test('the phone closes and stays unavailable during Wasted and Busted', async () => {
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');await finishArrival(app);
    const sim=app.simulation(), phone=app.window.nycGame.phone;
    const toggle=()=>{app.key('ArrowUp');app.key('ArrowUp',false);};
    sim.endingSeconds=2;
    for(const kind of ['wasted','busted']){
      toggle();
      assert.equal(phone.open,true);
      sim.end(kind,'Test encounter',()=>{});
      app.frames(4);
      assert.equal(phone.open,false);
      toggle();
      assert.equal(phone.open,false);
      phone.openList('Jobs',[],()=>{});
      assert.equal(phone.open,false);
      assert.equal(phone.screen,'home');
      app.frames(125,50);
      assert.equal(sim.ending,null);
    }
    toggle();
    assert.equal(phone.open,true);
  } finally {app.close();}
});

test('first person follows the Wasted fall and Busted pose with their usual overlays and cues', async t => {
  const heard=[];
  t.mock.method(CityAudio.prototype,'sceneCue',kind=>heard.push(kind));
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');await finishArrival(app);
    const sim=app.simulation(), game=app.window.nycGame;
    await app.until(()=>game.playerBody,'player outfit did not load');
    app.click('first-person-button');app.frames(4);
    assert.equal(app.state().firstPersonView,true);
    sim.endingSeconds=2;
    for (const kind of ['wasted','busted']) {
      const upright=app.camera();
      sim.end(kind,'Test encounter',()=>{});
      app.frames(4);
      assert.equal(app.elements.get('ending').hidden,false);
      assert.equal(app.elements.get('ending-word').textContent,kind.toUpperCase());
      assert.ok(app.camera().position.y>upright.position.y-.25,'the pose does not jump on the first frame');
      app.frames(95,50);
      assert.ok(sim.ending.t>1.7 && sim.ending.t<1.8,'the sequence advances in slow motion');
      assert.equal(app.state().firstPersonView,true);
      assert.ok(game.playerBody.mesh.visible);
      const posed=app.camera();
      assert.ok(posed.quaternion.angleTo(upright.quaternion)>.2,'the view turns with the posed head');
      if(kind==='wasted')assert.ok(posed.position.y-sim.player.y<.55,'the view falls to the ground');
      else {
        const forward=new THREE.Vector3(0,0,-1).applyQuaternion(posed.quaternion);
        assert.ok(forward.y<-.2,'the view bows as the player is cuffed');
      }
      assert.equal(heard.filter(cue=>cue===kind).length,1);
      app.frames(30,50);
      assert.equal(sim.ending,null);
      assert.equal(app.elements.get('ending').hidden,true);
      app.frames(12,50);
    }
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  } finally {app.close();}
});

test('an ATM deposits and withdraws physical cash only while the player is at its machine', async()=>{
  const app=await bootHarness({stored:JSON.stringify({version:1,cash:100})});
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const sim=app.simulation(), {x,z}=sim.player;
    const place={id:'test-branch',name:'CHASE',kind:'bank',group:'shop',x,z};
    const room=planRoom({place,x,z,nx:0,nz:1,tx:1,tz:0,width:8});
    assert.ok(sim.enterRoom(room));
    const machine=room.things.find(thing=>thing.shape==='branchATM');
    const standAt=(a,b)=>{[sim.player.x,sim.player.z]=roomPoint(room,a,b);Object.assign(sim.room,{a,b});};
    const use=()=>{app.key('KeyE');app.key('KeyE',false);};
    const amount=app.elements.get('atm-amount'),screen=app.elements.get('atm-screen');
    const saved=()=>JSON.parse(app.storage.get('nyc-after-hours-v1'));
    standAt(machine.a+1,machine.b);use();
    assert.equal(screen.hidden,false);
    assert.equal(app.window.nycGame.phone.open,false);
    app.frames();
    const cam=app.camera(), [glassX,glassZ]=roomPoint(room,machine.a+machine.w/2-.05,machine.b);
    assert.ok(cam.position.x>glassX && Math.abs(cam.position.z-glassZ)<.001);
    assert.ok(Math.abs(cam.position.y-(sim.room.floor+1.265))<.001);
    const forward=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
    assert.ok(forward.x<-.999 && Math.abs(forward.y)<.001);
    const before={x:sim.player.x,z:sim.player.z};
    app.key('KeyW');app.key('ArrowUp');app.frames(3);app.key('KeyW',false);app.key('ArrowUp',false);
    assert.ok(Math.hypot(before.x-sim.player.x,before.z-sim.player.z)<.001);
    assert.equal(app.window.nycGame.phone.open,false);
    app.click('atm-deposit');amount.value='200';app.click('atm-confirm');
    assert.equal(sim.cash,100);
    assert.match(app.elements.get('atm-error').textContent,/not enough/i);
    amount.value='';app.click('atm-keypad');
    for(const id of ['digit-3','digit-5','decimal','digit-2','digit-6','delete','digit-5'])app.click('atm-'+id);
    app.click('atm-accept');assert.equal(amount.value,'35.25');
    app.key('Enter');app.key('Enter',false);app.click('atm-confirm');
    assert.deepEqual([sim.cash,saved().bank.checking],[64.75,3525]);
    assert.equal(app.elements.get('atm-receipt').hidden,false);
    app.click('atm-again');assert.equal(app.elements.get('atm-checking').textContent,'$35.25');
    app.click('atm-withdraw');app.click('atm-20');assert.equal(amount.value,'20');app.click('atm-confirm');
    assert.deepEqual([sim.cash,saved().bank.checking],[84.75,1525]);
    assert.equal(saved().bank.entries[0].name,'ATM cash withdrawal');
    app.key('Escape');app.key('Escape',false);assert.equal(screen.hidden,true);
    use();app.click('atm-deposit');amount.value='20';
    standAt(0,room.depth-2);app.click('atm-confirm');
    assert.deepEqual([sim.cash,saved().bank.checking],[84.75,1525]);
    assert.equal(screen.hidden,true);
    assert.equal(app.window.nycGame.phone.open,false);

    standAt(0,0);assert.ok(sim.leaveRoom());
    const generic=planRoom({place:{...place,name:'Neighborhood Bank'},x,z,nx:0,nz:-1,tx:1,tz:0,width:8,skew:.18});
    assert.ok(sim.enterRoom(generic));
    const second=generic.things.find(thing=>thing.shape==='cashMachine');
    [sim.player.x,sim.player.z]=roomPoint(generic,second.a-1,second.b);
    Object.assign(sim.room,{a:second.a-1,b:second.b});use();app.frames();
    assert.equal(screen.hidden,false);
    const other=app.camera(),[gx,gz]=roomPoint(generic,second.a-(second.w*.23+.009),second.b);
    const aim=new THREE.Vector3(gx,sim.room.floor+second.h-.545+.14,gz).sub(other.position).normalize();
    assert.ok(aim.dot(new THREE.Vector3(0,0,-1).applyQuaternion(other.quaternion))>.9999);
    app.click('atm-exit');app.frames();assert.equal(screen.hidden,true);
    assert.equal(app.camera().fov,57);
    const pad={index:0,id:'Standard controller',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
    app.pads.push(pad);
    const tap=i=>{pad.buttons[i].pressed=true;app.frames();pad.buttons[i].pressed=false;app.frames();};
    tap(15);assert.equal(screen.hidden,false);
    tap(15);tap(0);assert.equal(app.elements.get('atm-entry').hidden,false);
    assert.equal(app.elements.get('atm-confirm').textContent,'Withdraw cash');
    app.click('atm-all');
    sim.end('busted','Test encounter',()=>{});app.click('atm-confirm');
    assert.equal(screen.hidden,true);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('G opens a conversation with one pedestrian and can address a closer seated guest',async t=>{
  const spoken=[];
  const street=t.mock.method(Work.prototype,'street');
  t.mock.method(CityAudio.prototype,'reply',(person,line)=>spoken.push({person,line}));
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames(2);
    const game=app.window.nycGame,p=game.simulation.player;
    const person={x:p.x+.1,y:p.y,z:p.z,state:'rest',wait:30,heading:0,look:dress('casual',seeded(414))};
    game.crowd.people.unshift(person);
    app.key('KeyG');app.key('KeyG',false);
    const row=app.elements.get('interaction-options').children.find(b=>b.children[0].textContent==='Talk for a while');
    assert.ok(row);row.click();
    assert.equal(app.elements.get('street-talk').hidden,false);
    assert.equal(person.talkingTo,p);
    assert.ok(app.elements.get('street-choices').children.length>=2);
    app.key('Escape');app.key('Escape',false);
    assert.equal(app.elements.get('interaction').hidden,true);
    assert.equal(person.talkingTo,undefined);
    const seat={x:p.x+.02,z:p.z,heading:0,seatKind:'chair'};
    const guest={id:'patio/test',x:seat.x,z:seat.z,y:p.y,seat,sitting:true,look:dress('casual',seeded(811))};
    game.simulation.bystanders.push(guest);
    app.key('KeyG');app.key('KeyG',false);
    assert.equal(guest.talkingTo,p);assert.equal(person.talkingTo,undefined);
    const interaction=street.mock.calls.at(-1);
    assert.equal(interaction.arguments[1],guest);
    interaction.this.random=()=>0;
    const ask=app.elements.get('interaction-options').children.find(b=>b.children[0].textContent==='Ask for spare change');
    const cash=game.simulation.cash;
    ask.click();assert.equal(spoken.at(-1).person,guest);
    assert.equal(game.simulation.cash,cash);
    assert.equal(game.simulation.notice,'“'+spoken.at(-1).line+'”');
    assert.equal(guest.sitting,true);assert.equal(guest.seat,seat);
    assert.equal(guest.talkingTo,undefined);
  }finally {app.close();}
});

test('a phone walk meets the named friend outside and G opens their existing conversation',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames(2);
    const game=app.window.nycGame,phone=game.phone,p=game.simulation.player;
    const front={x:p.x-.8,z:p.z-1,nx:1,nz:0,tx:0,tz:1,
      place:{id:'walk-test',kind:'coffee',group:'cafe',name:'Canal Coffee',x:p.x,z:p.z}};
    game.fronts.unshift(front);
    phone.openPlans('maya');app.click('phone-plan-walk');phone.setOpen(false);
    assert.equal(phone.outing.place.id,front.place.id);
    game.fronts.splice(game.fronts.indexOf(front),1);
    app.frames(2);
    const pressG=()=>{app.key('KeyG');app.key('KeyG',false);};
    const choose=name=>{
      const button=app.elements.get('interaction-options').children.find(b=>b.children[0].textContent===name);
      assert.ok(button,name);button.click();
    };
    assert.equal(phone.canJoinOuting(),true);pressG();assert.equal(phone.outing.walk.mode,'together');app.frames();
    pressG();choose('Wait here a minute');assert.equal(phone.outing.walk.mode,'wait');
    pressG();choose('Talk for a while');
    assert.equal(app.elements.get('street-talk').hidden,false);
    assert.equal(app.elements.get('interaction-title').textContent,'Maya');
    const draft=app.elements.get('street-line');draft.value='What’s been on your mind lately?';
    app.elements.get('street-compose').onsubmit({preventDefault(){}});
    await app.until(()=>phone.contactHistory('maya').memories.length>0);
    app.key('Escape');app.key('Escape',false);
    pressG();choose('Walk with me');assert.equal(phone.outing.walk.mode,'together');
    pressG();choose('Say goodbye');app.frames();assert.equal(phone.outing,null);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally {app.close();}
});

test('mapped basketball and soccer courts both launch playable pickup games against the cast',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(4);
    const game=app.window.nycGame,sim=app.simulation();
    await app.until(()=>game.pickup);
    const {courts}=JSON.parse(readFileSync(new URL('../dist/courts.json',import.meta.url)));
    for(const [park,sport,count] of [['Grand Canal Court','basketball',6],['James J Walker Park','soccer',10]]){
      const court=courts.find(c=>c.park===park && c.sport===sport);
      const point={x:court.x,z:court.z,exact:true};
      sim.travelTo(point);sim.updateGrounding();app.frames(4);
      const practiceBall=game.graphics.scene.getObjectByName('Soccer practice ball');
      if(sport==='soccer'){
        assert.ok(practiceBall?.visible,'a regular visit starts with practice on the field');
        assert.equal(game.pickup.active,false);
        assert.equal(app.elements.get('pickup-hud').hidden,true);
        const ball=practiceBall.position.clone(), angle=Math.PI/2;
        sim.travelTo({x:ball.x-.72,z:ball.z,angle,exact:true});
        game.graphics.camera.position.set(ball.x-7,ball.y+2.4,ball.z);
        app.face(angle);app.frames(2);
        app.key('KeyW');app.frames(5,100);app.key('KeyW',false);
        assert.ok(practiceBall.position.x>ball.x+.25,'walking into the park ball moves it');
      }
      app.key('KeyE');app.key('KeyE',false);
      const options=app.elements.get('interaction-options');
      const start=options.children.find(row=>row.children[0]?.textContent==='Play with NPCs');
      assert.ok(start,park);start.click();
      if(sport==='basketball')await app.until(()=>game.playerBody?.meshes.some(m=>m.name==='garment/relay-polo' && m.material.color.getHex()===0x60aeec));
      app.frames(14,100);
      assert.equal(game.pickup.state?.phase,'play');
      assert.equal(game.pickup.state.players.length,count);
      assert.equal(app.elements.get('pickup-hud').hidden,false);
      const group=game.graphics.scene.getObjectByName('Pickup match');
      assert.equal(group.children.filter(m=>m.name==='Pickup teammate' && m.visible).length,count/2-1);
      assert.equal(group.children.filter(m=>m.name==='Pickup opponent' && m.visible).length,count/2);
      assert.equal(new Set(game.pickup.actors.map(a=>a.look.top)).size,2);
      const closeFov=game.graphics.camera.fov;
      for(const expectedFirst of [false,true,false]){
        app.key('KeyV');app.key('KeyV',false);app.frames(5);
        assert.equal(game.getState().firstPersonView,expectedFirst,sport);
        assert.ok(game.pickup.active);
        if(sport==='basketball' && expectedFirst){
          const camera=game.graphics.camera,forward=camera.getWorldDirection(new THREE.Vector3());
          assert.ok(forward.x*Math.cos(court.angle)+forward.z*Math.sin(court.angle)>.94,'the first-person opening faces the basket');
          assert.ok(camera.position.y>sim.player.y+1 && camera.position.y<sim.player.y+2.2,'the camera is at player eye level');
          assert.ok(camera.position.distanceTo(game.playerBody.eyePosition(new THREE.Vector3()))<.03,'the eye stays ahead of the collar when the handler leans');
        }
      }
      app.frames(14,100);
      assert.ok(Math.abs(game.graphics.camera.fov-closeFov)<1);
      app.key('KeyZ');app.key('KeyZ',false);assert.equal(app.elements.get('pickup-help').hidden,false);
      app.key('KeyZ');app.key('KeyZ',false);assert.equal(app.elements.get('pickup-help').hidden,true);
      if(sport==='soccer'){
        assert.equal(practiceBall.visible,false,'the practice ball clears for the match');
        const markers=game.graphics.scene.getObjectsByProperty('name','Pickup team marker');
        assert.equal(markers.filter(marker=>marker.visible).length,10);
        assert.ok(markers.every(marker=>marker.userData.draped));
        const camera=game.graphics.camera;
        assert.equal(sim.player.inPickup,true);
        assert.ok(Math.hypot(sim.player.velocityX,sim.player.velocityZ)<.01,'the kickoff teleport adds no velocity');
        assert.equal(camera.near,.15,'soccer enters with the regular chase camera');
        const from=camera.position.clone(), at=sim.player;
        sim.streetObjects.replace('test-low-camera-prop',[{id:'low-prop-under-camera',x:(from.x+at.x)/2,z:(from.z+at.z)/2,
          y:at.y,radius:.7,height:.85,fixed:true}]);
        app.frames(3);
        assert.ok(camera.position.distanceTo(from)<.2,'low pitch furniture does not yank the chase camera in');
        sim.streetObjects.replace('test-low-camera-prop',[]);
        const close=camera.fov;
        app.key('KeyV');app.key('KeyV',false);app.frames(6);
        assert.equal(game.pickup.active,true);
        assert.equal(camera.near,.15);
        assert.notEqual(camera.fov,close,'V cycles the existing perspectives');
        const p=sim.player;
        sim.streetObjects.replace('test-field-prop',[{id:'street-prop-inside-pickup',x:p.x,z:p.z,y:p.y,radius:2.4,height:1.8,fixed:true}]);
        assert.ok(sim.isBlocked(p.x,p.z,.3,{baseHeight:p.y}));
      }
      const before={x:sim.player.x,z:sim.player.z};
      app.key('ShiftLeft');app.key('KeyW');app.frames(7,100);app.key('KeyW',false);app.key('ShiftLeft',false);
      assert.ok(Math.hypot(sim.player.x-before.x,sim.player.z-before.z)>1);
      assert.ok(app.elements.get('pickup-energy').value<1);
      if(sport==='soccer'){
        assert.equal(sim.player.reaction,null,'street collision never knocks the player down on the pitch');
        assert.equal(sim.player.grounded,true);
        sim.streetObjects.replace('test-field-prop',[]);
        app.key('KeyV');app.key('KeyV',false);app.frames(3);
        assert.equal(game.getState().firstPersonView,true);
        const facing=app.camera().quaternion,eye=app.camera().position.clone();
        app.key('KeyA');
        for(let i=0;i<36;i++){
          app.frames();
          assert.ok(app.camera().quaternion.angleTo(facing)<1e-5,'moving on the field keeps the first-person horizon steady');
        }
        app.key('KeyA',false);
        assert.ok(app.camera().position.distanceTo(eye)>.3,'the steady first-person camera still follows movement');
      }
      app.key('Escape');app.key('Escape',false);
      assert.equal(game.pickup.active,false);
      assert.equal(app.elements.get('pickup-hud').hidden,true);
      assert.equal(group.visible,false);assert.equal(sim.player.pickupHands,undefined);
      if(sport==='soccer'){
        assert.equal(sim.player.inPickup,undefined);
        app.frames(2);
        assert.ok(game.graphics.scene.getObjectByName('Soccer practice ball')?.visible);
      }
    }
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('Homes signs a lease through the phone and Autos delivers a purchased car to its garage in the same save',async()=>{
  const balance=7500000,app=await bootHarness({stored:JSON.stringify({version:1,cash:balance})});
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.window.nycGame.propertyMarket);
    const game=app.window.nycGame,el=id=>app.elements.get('phone-estate-'+id);
    const choose=(where,label)=>{
      const button=el(where).children.find(b=>b.children[0]?.textContent.startsWith(label));
      assert.ok(button,'Missing choice '+label);button.click();
    };
    app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-homes');app.click('phone-estate-garage');
    assert.equal(el('garage').getAttribute('aria-pressed'),'true');
    el('items').children[0].click();
    choose('actions','Review lease');choose('actions','Sign lease');
    const [id]=game.ownership.homes.keys(),home=game.propertyMarket.housing.byId.get(id);
    assert.ok(home.spaces);assert.equal(game.simulation.cash,balance-2*home.rent);
    game.phone.setOpen(false);app.key('ArrowUp');app.key('ArrowUp',false);app.click('phone-app-autos');
    el('items').children[0].click();choose('actions','Review purchase');choose('actions','Deliver to '+home.name);choose('actions','Buy car');
    const saved=JSON.parse(app.storage.get('nyc-after-hours-v1'));
    assert.equal(saved.ownership.homes[id].deposit,home.rent);
    assert.equal(saved.ownership.cars.length,1);
    assert.equal(saved.ownership.cars[0].location,id);
    assert.equal(saved.cash,balance-2*home.rent-saved.ownership.cars[0].price);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('shooting a cyclist hits the rider drawn on the bicycle and leaves one injured pedestrian',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const game=app.window.nycGame, sim=app.simulation(), p=sim.player;
    await app.until(()=>game.bikeTraffic);
    const bikes=game.bikeTraffic, crowd=game.crowd;
    const look=dress('casual',seeded(42)), rider={x:p.x+6,y:p.y+3,z:p.z,heading:0,look};
    rider.leaveBike=()=>{rider.abandoned=true;};
    bikes.update=()=>{
      bikes.riders.splice(0,bikes.riders.length,rider);
      bikes.figures.length=0;
      if(!rider.abandoned)bikes.figures.push({...rider,contactActor:rider,cycling:true,clip:'cycle'});
    };
    sim.cars=[];sim.isBlocked=()=>false;
    app.frames(1,0);
    const origin=new THREE.Vector3(p.x,rider.y+look.height*.95,p.z);
    p.armed=true;p.fireWait=0;
    assert.ok(sim.fire({origin,direction:new THREE.Vector3(1,0,0),muzzle:origin.clone()}));
    app.frames(1,0);
    assert.equal(sim.police.shots.at(-1).hit,true);
    assert.equal(rider.abandoned,true);
    const injured=crowd.people.filter(person=>person.look===look);
    assert.equal(injured.length,1);
    assert.equal(injured[0].dead,true);
    app.frames(1,0);
    assert.equal(bikes.figures.length,0);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('a loose wire basket ahead is kicked into the street once the foot arrives',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),p=sim.player;
    const basket={x:p.x+Math.sin(p.angle)*.96,z:p.z+Math.cos(p.angle)*.96,y:p.y,height:.94,radius:.3,id:'test-basket'};
    basket.kind='basket';
    sim.streetObjects.replace('test-baskets',[basket]);
    app.key('KeyR');app.key('KeyR',false);
    assert.equal(p.move?.propId,basket.id);
    assert.ok(!sim.streetObjects.damage.has(basket.id));
    app.frames(27);
    const pose=sim.streetObjects.damage.get(basket.id);
    assert.ok(pose && pose.tilt>0 && Math.hypot(pose.dx,pose.dz)>.06);
  }finally{app.close()}
});

test('record bins reserve the sleeve for the register and purchased editions survive putting away and reloading',async()=>{
  const app=await bootHarness({stored:JSON.stringify({version:1,cash:100,purchases:{'folio-7':1}})});
  const title='Night Train · Jazz LP';
  const pick=(app,name)=>{
    const rows=app.elements.get('interaction-options').children;
    const row=rows.find(button=>button.children[0].textContent===name);
    assert.ok(row,name+' missing from '+rows.map(row=>row.children[0]?.textContent).join(', '));
    row.click();
  };
  let stored;
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),footprints=indexFootprints(sim.city.buildings);
    let view,front;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={id:'shop-record',group:'shop',kind:'music',name:'Downtown Records',x,z};
      [front]=solveFrontages([place],footprints,()=>true);
      if(!front || (planRoom(front,(a,b)=>footprints.at(a,b))?.depth||0)<7)continue;
      view=app.window.nycGame.storefronts.prepare(front);
      if(view?.plan.register)break;
    }
    assert.ok(view?.plan.register);app.setShopStreet(front);
    const {plan}=view;
    sim.doorway=view;assert.ok(sim.enterRoom(plan,{a:0,b:.3}));
    const options=app.elements.get('interaction-options');
    interactionChoice(app,'Nearby interactions');pick(app,title);
    assert.ok(!options.children.some(b=>b.children[0].textContent==='Buy item'));
    pick(app,'Pick up');
    assert.equal(sim.cash,100);assert.equal(sim.player.carry,'lp-0');
    assert.equal(sim.shopping.charges(plan.place),18);
    assert.equal(sim.shopping.payCharges(plan.place),false);
    const {a,b,da,db}=plan.register;
    Object.assign(sim.room,{a:a+da*.85,b:b+db*.85});
    [sim.player.x,sim.player.z]=roomPoint(plan,sim.room.a,sim.room.b);
    interactionChoice(app,'Nearby interactions');
    assert.equal(options.children[0].children[0].textContent,'Pay outstanding bill');
    pick(app,'Pay outstanding bill');
    assert.equal(sim.cash,82);assert.equal(sim.shopping.basket,null);
    assert.equal(sim.purchases['lp-0'],1);
    app.key('KeyI');app.key('KeyI',false);pick(app,'Put away held item');
    assert.equal(sim.player.carry,null);
    stored=app.storage.get('nyc-after-hours-v1');
  }finally{app.close();}
  const reopened=await bootHarness({stored});
  try{
    reopened.click('start-button');reopened.click('view-button');reopened.frames();
    const sim=reopened.simulation();
    reopened.key('KeyI');reopened.key('KeyI',false);
    const rows=reopened.elements.get('interaction-options').children;
    const book=rows.find(row=>row.children[1]?.textContent.startsWith('Book ·'));
    assert.ok(book);
    pick(reopened,title);pick(reopened,'Hold in hand');
    assert.equal(sim.player.carry,'lp-0');
    reopened.key('KeyI');reopened.key('KeyI',false);
    pick(reopened,book.children[0].textContent);pick(reopened,'Hold in hand');
    assert.equal(sim.player.carry,'folio-7');
    assert.equal(sim.cash,82);
  }finally{reopened.close();}
});

test('unarmed focus follows a conversation through a joke, a slight, an apology and a threat',async()=>{
  const app=await bootHarness();
  try {
    app.click('start-button');app.click('view-button');app.frames(3);
    const game=app.window.nycGame,sim=game.simulation,p=sim.player;
    const press=key=>{app.key(key);app.key(key,false)};
    const box=app.elements.get('social-prompts'),canvas=app.elements.get('world');
    const person={x:p.x,y:p.y,z:p.z+1.45,age:0,s:3,side:0,stride:0,phase:0,run:{length:6,lengths:[0,6],points:[[p.x-3,p.z+1.45],[p.x+3,p.z+1.45]],normals:[[0,1]],width:3},state:'rest',wait:30,heading:Math.PI,look:dress('casual',seeded(414))};
    game.crowd.people.unshift(person);
    app.face(0);app.frames(24,100);
    canvas.dispatch('pointerdown',{button:2,pointerId:1,clientX:60,clientY:60});
    canvas.dispatch('mousedown',{button:2});
    app.frames(3);
    assert.equal(box.hidden,false);
    assert.match(box.innerHTML,/Greet.*Insult.*Intimidate.*More/);
    const say=key=>{press(key);app.frames(30,100);};
    say('KeyE');
    assert.equal(person.exchange.beat,1);
    assert.match(box.innerHTML,/Follow up/);
    assert.match(box.innerHTML,/bond-panel/);
    const opening=app.elements.get('social-words').textContent;
    assert.ok(opening);
    say('KeyE');
    assert.equal(person.exchange.beat,2);
    assert.notEqual(app.elements.get('social-words').textContent,opening);
    say('KeyT');
    assert.ok(person.exchange.change.tension>0);
    say('KeyE');
    assert.ok(person.exchange.change.tension<0);
    say('KeyB');
    assert.equal(person.exchange.sharp,true);
    assert.equal(sim.heat,0);
    const stranger={...person,x:p.x,z:p.z+1.4,s:3,wait:4,state:'rest',fear:null,exchange:null};
    person.gone=true;
    game.crowd.people.unshift(stranger);
    app.frames(4);say('KeyE');
    assert.equal(stranger.exchange,null,'losing this person does not send the reply to a stranger');
    assert.ok(box.hidden);
    assert.deepEqual(app.errors,[]);
  }finally{app.close();}
});

test('a coffee invitation seats the contact inside and opens the same friendship across the table',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames();
    const sim=app.simulation(),game=app.window.nycGame,{phone}=game;
    const footprints=indexFootprints(sim.city.buildings);
    game.graphics.setHours(13);
    let view;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={kind:'coffee',group:'cafe',name:'Canal Coffee',id:'cafe',x,z};
      const [front]=solveFrontages([place],footprints,()=>true);
      if(!front)continue;
      const next=game.storefronts.prepare(front);
      if(next?.plan.seats.length-next?.occupied.size>=3){view=next;app.setShopStreet(front);break;}
    }
    assert.ok(view);
    const {plan,floor}=view;
    const move=(a,b)=>{
      const [x,z]=roomPoint(plan,a,b);
      Object.assign(sim.player,{x,z,y:floor,mode:'walk',velocityX:0,velocityZ:0,grounded:true});
      if(sim.room)Object.assign(sim.room,{a,b});
    };
    move(0,-1);
    phone.openPlans('maya');app.click('phone-plan-coffee');phone.setOpen(false);
    assert.equal(phone.outing.place.id,plan.place.id);
    app.frames(1,50);assert.ok(!phone.canJoinOuting());
    sim.doorway=view;assert.ok(sim.enterRoom(plan,{a:0,b:.4}));move(-.52,.82);
    app.frames(2,100);
    const friend=view.companion;
    assert.equal(friend.socialContact.id,'maya');assert.ok(view.companionPlace);
    for(let i=0;i<180 && friend.backToSeat;i++)app.frames(1,100);
    app.frames(2);
    assert.ok(friend.sitting && !friend.backToSeat);
    assert.equal(friend.carry,'drink-cappuccino');
    const spot=view.companionPlace;
    const [x,z]=roomPoint(plan,spot.a,spot.b),[fx,fz]=roomPoint(plan,spot.a+spot.da,spot.b+spot.db);
    move(spot.a-Math.sign(spot.a)*.7,spot.b);
    assert.ok(sim.sit({...spot,x,z,y:floor,heading:Math.atan2(fx-x,fz-z)}));
    app.frames(24,100);
    assert.equal(sim.seat.weight,1);assert.equal(phone.canJoinOuting(),true);
    app.key('KeyG');app.key('KeyG',false);
    assert.equal(friend.talkingTo,sim.player);
    const buttons=app.elements.get('interaction-options').children;
    buttons.find(b=>b.children[0].textContent==='Talk for a while').click();
    assert.ok(!app.elements.get('street-talk').hidden);
    const greeting=app.elements.get('street-history').children.at(-1).children[1].textContent;
    assert.doesNotMatch(greeting,/nice to meet you/i);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('a quiet escape keeps the reputation ring after the game is saved and reopened',async()=>{
  let stored;
  for(const loading of [false,true]){
    const app=await bootHarness({stored});
    try{
      app.click('start-button');app.click('view-button');app.frames(2);
      const sim=app.simulation();
      if(!loading){
        assert.equal(sim.reputation.score,0);
        sim.police.neverWanted=true;
        for(let i=0;i<3;i++)sim.offence('killing',{impactTarget:{}});
        sim.reputation.help('tip');
        sim.police.clear();
      }
      app.frames(9,100);
      assert.equal(sim.stars,0);
      assert.equal(sim.reputation.score,59);
      assert.match(app.elements.get('map-rep-label').textContent,/Dangerous · 59\/100/);
      stored=app.storage.get('nyc-after-hours-v1');
      assert.equal(JSON.parse(stored).reputation.goodTurns,1);
      assert.deepEqual(app.errors,[]);
    }finally{app.close();}
  }
});

test('a friend at home rings downstairs, comes through the hall and sits before G opens the visit',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.window.nycGame.propertyMarket);
    const g=app.window.nycGame,s=g.simulation,phone=g.phone,h=g.propertyMarket.housing.homes.find(h=>h.offer==='rent');
    const b=g.propertyMarket.housing.buildings.find(b=>b.id===h.building);
    s.cash=1000000;
    Object.assign(s.player,{x:b.x+b.nx*.95,z:b.z+b.nz*.95});
    assert.equal(g.ownership.acquire(h,'rent'),'');
    assert.equal(g.ownership.furnishAsStaged(h,0),'');
    Object.assign(phone.relationshipFor('maya'),{closeness:7,trust:7});
    assert.match(phone.inviteOut('maya','home'),/downstairs/);
    await g.propertyLife.visit(h);
    assert.equal(phone.canJoinOuting(),false);
    app.frames(2);
    assert.ok(!s.doorway.companion);
    phone.outing.wait=0;
    app.frames(2);
    assert.equal(phone.canJoinOuting(),true);
    app.key('KeyG');app.key('KeyG',false);app.frames(2);
    const guest=s.doorway.companion;
    assert.ok(phone.outing.admitted && guest?.socialContact.name==='Maya');
    assert.equal(phone.canJoinOuting(),false);
    const {roomPoint}=await import('../dist/room.js');
    const [x,z]=roomPoint(s.room,.03,1.41);
    Object.assign(s.room,{a:.03,b:1.41});
    Object.assign(s.player,{x,z,y:s.doorway.floor,grounded:true});
    for(let i=0;i<160 && guest.backToSeat;i++)app.frames(1,100);
    assert.ok(guest.sitting && phone.canJoinOuting());
    app.key('KeyG');app.key('KeyG',false);app.frames(2);
    assert.equal(app.elements.get('interaction-title').textContent,'Maya');
    assert.match(app.elements.get('interaction-message').textContent,/your place/);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('Harbor Line appears in the city picker, takes a fare and carries a seated player ashore',async()=>{
  const app=await bootHarness({coarsePointer:true});
  const press=code=>{app.key(code);app.key(code,false);};
  try{
    app.click('start-button');
    spawnAtPreset(app,ferryDestination(LANDINGS[0]).name);
    await app.until(()=>!app.state().traveling);await finishArrival(app);
    const sim=app.simulation(),service=sim.ferry;
    sim.cash=110;
    app.frames(3);
    assert.equal(service.near(),LANDINGS[0]);
    if(service.departure(LANDINGS[0]).wait)press('KeyE');
    assert.match(service.prompt().action,/Board/);
    press('KeyE');app.frames(4);
    assert.ok(service.ride);
    for(let i=0;i<28;i++)sim.step({},.25);
    app.frames(4);
    assert.ok(app.elements.get('subway-service').textContent.includes('The Battery'));
    assert.equal(app.elements.get('touch-shop').textContent,'SIT');
    press('KeyG');
    for(let i=0;i<170;i++)sim.step({},.25);
    app.frames();
    assert.equal(sim.seat.weight,1);
    assert.match(app.elements.get('subway-service').textContent,/Liberty Island/);
    press('KeyE');
    assert.ok(service.ride.request);
    while(service.ride && sim.elapsed<500)sim.step({},.25);
    app.frames(5);
    assert.equal(service.ride,null);
    assert.equal(service.near(),LANDINGS[1]);
    assert.equal(sim.cash,86);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('Maps opens a dry fishing spot and the rod, phone log and saved record follow the same catch',async()=>{
  const app=await bootHarness({coarsePointer:true});
  const press=code=>{app.key(code);app.key(code,false);};
  let saved;
  try{
    app.click('start-button');app.click('view-button');await finishArrival(app);
    press('ArrowUp');app.click('phone-app-map');app.click('phone-map-fishing');
    assert.match(app.elements.get('phone-title').textContent,/Fishing/);
    app.click('phone-ride-0');
    await app.until(()=>!app.state().traveling);await finishArrival(app);
    const sim=app.simulation(),f=sim.fishing,p=sim.player;
    assert.ok(Math.hypot(p.x-FISHING_SPOTS[0].x,p.z-FISHING_SPOTS[0].z)<.3);
    // The harness has no pier bathymetry.
    f.nearWater=()=>true;f.waterAt=()=>({level:p.y-1,bed:p.y-5});f.cache=null;
    app.frames(8);
    assert.equal(app.elements.get('touch-enter').textContent,'FISH');
    press('KeyE');app.frames(4);
    assert.equal(f.active.stage,'ready');
    app.click('touch-shop');assert.equal(f.bait,1);
    app.key('KeyE');app.frames(14,42);app.key('KeyE',false);app.frames(2);
    const rod=app.renderState().scene.getObjectByName('Pier fishing');
    assert.equal(rod.visible,true);
    const r=f.active;
    assert.equal(r.stage,'cast');
    for(let i=0;i<400 && r.stage!=='bite';i++)sim.step({},1/30);
    app.frames(6);assert.equal(app.elements.get('fish-title').textContent,'Strike!');
    app.click('touch-enter');app.frames(3);
    assert.equal(r.stage,'fight');
    for(let i=0;i<1800 && r.stage==='fight';i++){
      if(r.reeling===r.activeRun){f.press();f.release();}
      sim.step({turn:r.activeRun?-r.side:0},1/30);
    }
    assert.equal(r.stage,'lift');
    for(let i=0;i<50;i++)sim.step({},1/30);
    app.frames(8);
    assert.equal(r.stage,'landed');
    assert.ok(app.elements.get('fish-title').textContent.includes(r.fish.species.name));
    saved=app.storage.get('nyc-after-hours-v1');
    const item=JSON.parse(saved).fishing[r.fish.species.id];
    assert.equal(item.count,1);assert.equal(item.length,r.fish.length);
    press('KeyE');assert.equal(r.stage,'release');
    app.frames(32,50);
    press('KeyF');app.frames(4);
    assert.equal(f.active,null);assert.equal(rod.visible,false);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
  const next=await bootHarness({stored:saved});
  try{
    assert.ok(next.simulation().fishing.journal().some(row=>row.note.startsWith('1 landed')));
  }finally{next.close();}
});

test('owned houses retain their furniture and street exit across continuous stairs, a visit and a save',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    await app.until(()=>app.window.nycGame.propertyMarket);
    const game=app.window.nycGame,s=game.simulation,keys=game.ownership,living=game.propertyLife;
    const homes=game.propertyMarket.housing.homes;
    const house=homes.find(h=>h.stories>=3 && h.offer==='buy');
    const flat=homes.find(h=>h.unit && h.offer==='buy');
    const price=house.price+flat.price;
    s.cash=price+510;
    assert.equal(keys.acquire(house,'buy'),'');
    assert.equal(keys.acquire(flat,'buy'),'');
    assert.equal(s.cash,510);
    assert.ok(keys.acquire(house,'buy'));
    const saved=JSON.parse(app.storage.get('nyc-after-hours-v1'));
    keys.restore(saved.ownership);
    for(const h of [house,flat])assert.equal(keys.homes.get(h.id).type,'owned');
    const outside={x:house.x+house.nx,z:house.z+house.nz};
    Object.assign(s.player,outside);
    await living.visit(house);app.frames(2);
    const y0=s.player.y;
    const ground=living.active,door=ground.plan.stairs;
    const go=(a,b)=>{
      for(let i=0;i<360;i++){
        const r=s.room,da=a-r.a,db=b-r.b,gap=Math.hypot(da,db);
        if(gap<.024)break;
        if(i===359)assert.fail('Could not reach '+[a,b]+' from '+[r.a,r.b]);
        const norm=Math.max(.16,gap),y=s.player.y;
        s._walk({moveX:(da*r.tx-db*r.nx)/norm,moveZ:(da*r.tz-db*r.nz)/norm},1/45);
        assert.ok(Math.abs(s.player.y-y)<.08);
      }
      for(let i=0;i<10;i++)s._walk({moveX:0,moveZ:0},1/45);
      app.frames(2);
      assert.equal(s.doorway,living.active);
    };
    go(s.room.entry.a,s.room.depth-.72);go(door.portal,s.room.depth-.72);
    go(door.portal,door.start-.68);
    for(const dir of [1,-1])for(let i=0;i<2;i++){
      const from=dir===1?door.up:door.down,to=dir===1?door.down:door.up;
      const next=s.room.level+dir;
      go(from,door.start-.68);go(from,door.turn+.65);go(to,door.turn+.65);go(to,door.start-.68);
      assert.equal(living.active.level,next);
      assert.equal(s.room.place.id,'home-'+house.id+'-'+next);
      assert.ok(Math.abs(s.player.y-y0-next*house.rise)<.0001);
      assert.deepEqual(living.decorToShare(),saved.ownership.homes[house.id].decor.levels[next]);
    }
    go(door.portal,door.start-.68);go(door.portal,s.room.depth-.72);
    const oldGroup=living.active.group;
    assert.equal(living.exit(),true);assert.equal(oldGroup.parent,null);
    assert.equal(s.room,null);
    assert.ok(Math.hypot(s.player.x-outside.x,s.player.z-outside.z)<.001);
    assert.equal(s.cash,510);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('a moving driver can aim out a side window without rotating the car, and duck cancels a shot',async()=>{
  const app=await bootHarness({coarsePointer:true});
  try{
    const s=app.simulation(),car=parkCab(s),p=s.player;
    app.click('start-button');app.click('view-button');app.frames(2);
    const tap=code=>{app.key(code);app.key(code,false);};
    tap('KeyF');
    const game=app.window.nycGame,el=id=>app.elements.get(id);
    await app.until(()=>game.playerBody && p.mode==='drive','the seated driver loads');
    app.frames(4);
    const pistol=game.playerBody.mesh.getObjectByName('Held pistol');
    const forward=()=>new THREE.Vector3(0,0,-1).applyQuaternion(app.camera().quaternion);
    assert.equal(el('touch-equip').hidden,false);
    tap('Digit1');app.frames(7);
    assert.equal(p.armed,true);
    assert.equal(el('touch-brake').hidden,false);
    assert.equal(el('touch-fire').hidden,false);
    assert.equal(el('aim-dot').hidden,true);
    const canvas=el('world');
    canvas.dispatch('pointerdown',{button:2,pointerId:1,clientX:500,clientY:200});
    canvas.dispatch('mousedown',{button:2});
    const start=car.angle;
    canvas.dispatch('pointermove',{pointerId:1,clientX:46,clientY:200});
    app.frames(26);
    assert.ok(pistol.visible);
    assert.equal(el('aim-dot').hidden,false);
    assert.ok(el('aim-dot').classes.has('focused'));
    assert.ok(Math.abs(car.angle-start)<.01 && Math.abs(p.angle-start)<.01,'orbit leaves heading alone');
    const gaze=forward();
    assert.ok(Math.abs(gaze.dot(app.vehicleVisual().forward))<.12);
    assert.ok(gaze.dot(pistol.getWorldDirection(new THREE.Vector3()))>.996);
    for(const firstPerson of [true,false]){
      tap('KeyV');app.frames(3);
      assert.equal(app.state().firstPersonView,firstPerson);
      assert.ok(gaze.dot(forward())>.999,'keep the side window and sightline across both camera changes');
    }
    const muzzle=pistol.localToWorld(new THREE.Vector3(0,.025,.185));
    canvas.dispatch('mousedown',{button:0});app.frames();
    assert.equal(p.rounds,GUN.rounds-1);
    const shot=s.police.shots.at(-1);
    assert.ok(shot && muzzle.distanceTo(new THREE.Vector3(shot.x,shot.y,shot.z))<.075,'round begins at the posed hand after clearing the glass');
    assert.ok(s.police.armed && s.gunfire);
    app.key('KeyW');app.key('KeyD');tap('KeyR');
    assert.ok(p.reloading>0);
    app.frames(35);app.key('KeyD',false);app.key('KeyW',false);
    assert.ok(car.speed>.4 && Math.abs(car.angle-start)>.003,'the pedals and wheel still work');
    assert.equal(p.angle,car.angle);
    app.frames(74);
    assert.equal(p.rounds,GUN.rounds);
    app.key('KeyX');app.frames(7);
    canvas.dispatch('mousedown',{button:0});app.frames();
    assert.equal(el('aim-dot').hidden,true);
    assert.equal(p.rounds,GUN.rounds);
    canvas.dispatch('pointerup',{pointerId:1,button:2});app.key('KeyX',false);app.frames(15);
    assert.equal(p.rounds,GUN.rounds,'a cancelled shot stays cancelled');
    tap('Digit0');app.frames();
    assert.equal(pistol.visible,false);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('a passenger firing through a rear window interrupts the correct taxi and drops its fare hold',async()=>{
  const app=await bootHarness();
  try{
    app.click('start-button');app.click('view-button');app.frames(2);
    const s=app.simulation(),p=s.player,stop=s._pinTaxiPlacement(p);
    const cab=s._makeCar('ride-shot','taxi',stop.point,stop.angle,stop.edge);
    s.cars=[cab];s.bikeTraffic=null;s.dockedBikes=[];s.cash=100;
    s.updateGrounding();
    Object.assign(p,{x:cab.x+1.6*Math.cos(cab.angle),z:cab.z-1.6*Math.sin(cab.angle),y:cab.y});
    app.gameMap().setPin({...geographicToWorld(-74.00026,40.72377),name:'Spring Street'});
    const tap=code=>{app.key(code);app.key(code,false);};
    tap('KeyF');app.frames();
    assert.equal(p.mode,'passenger');
    const first=()=>app.elements.get('interaction-options').children[0];
    first().click();
    await app.until(()=>/Spring Street/.test(first()?.children[0]?.textContent||''));
    first().click();
    await app.until(()=>app.window.nycGame.playerBody);
    app.driveUntil(()=>cab.speed>1,360);
    assert.ok(s.rideHoldCents>0);
    const driver=cab.rideDriver;
    app.click('first-person-button');app.frames(3);
    tap('Digit1');
    const canvas=app.elements.get('world');
    canvas.dispatch('pointerdown',{button:2,pointerId:1,clientX:500,clientY:200});
    canvas.dispatch('mousedown',{button:2});
    canvas.dispatch('pointermove',{pointerId:1,clientX:500-482*cab.passengerSeat.side,clientY:200});
    app.frames(20);
    const gun=app.window.nycGame.playerBody.mesh.getObjectByName('Held pistol');
    assert.ok(gun.visible && !app.elements.get('aim-dot').hidden);
    canvas.dispatch('mousedown',{button:0});app.frames();
    assert.equal(p.rounds,GUN.rounds-1);
    assert.ok(cab.shotGlass>0,'shoot through the actual rear door window');
    assert.ok(s.notice.includes(driver.name),s.notice);
    app.driveUntil(()=>p.mode==='walk',200);
    assert.equal(cab.hired,false);assert.equal(s.cash,100);assert.equal(s.rideHoldCents,0);
    assert.equal(p.armed,false);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
});

test('a free gym set, day pass and training log work with touch and keyboard and persist after a reload',async()=>{
  const app=await bootHarness({coarsePointer:true});
  let saved;
  try{
    app.click('start-button');app.click('view-button');await finishArrival(app);
    const sim=app.simulation(),footprints=indexFootprints(sim.city.buildings);
    let view,front;
    for(const building of sim.city.buildings){
      const [x,z]=building.polygon[0],place={id:'gym-test',group:'shop',kind:'gym',name:'Club Pilates',x,z};
      [front]=solveFrontages([place],footprints,()=>true);
      if(!front || (planRoom(front,(a,b)=>footprints.at(a,b))?.depth||0)<7)continue;
      view=app.window.nycGame.storefronts.prepare(front);
      if(view)break;
    }
    assert.ok(view);app.setShopStreet(front);
    const {plan}=view,p=sim.player;
    sim.doorway=view;assert.ok(sim.enterRoom(plan,{a:0,b:.4}));
    const move=(a,b,target)=>{
      const [x,z]=roomPoint(plan,a,b),[xx,zz]=roomPoint(plan,target.a,target.b);
      Object.assign(p,{x,z,y:view.floor,speed:0,velocityX:0,velocityZ:0});
      Object.assign(sim.room,{a,b});app.face(Math.atan2(xx-x,zz-z));app.frames(8);
    };
    const choose=name=>{
      const row=app.elements.get('interaction-options').children.find(b=>b.children[0].textContent===name);
      assert.ok(row,name);assert.ok(!row.disabled);row.click();
    };
    const rigs=plan.things.filter(t=>t.shape==='reformer');
    assert.ok(rigs.some(t=>stationBusy(view,t)));
    const item=rigs.find(t=>!stationBusy(view,t));
    assert.ok(item,'a visitor can take a free reformer while the regular trains');
    const {end}=stationPath(view,item,{a:0,b:.91},p);
    move(end.a,end.b,item);
    assert.equal(app.elements.get('touch-enter').textContent,'TRAIN');
    const cash=sim.cash=100;
    app.click('touch-enter');choose('Footwork');
    assert.ok(sim.workout.active);
    app.frames(4);
    assert.equal(app.elements.get('workout').hidden,false);
    for(let i=0;i<200 && sim.workout.active?.stage!=='set';i++)sim.step({},1/30);
    assert.equal(sim.workout.active?.stage,'set');
    app.frames(7);
    assert.equal(app.elements.get('touch-enter').textContent,'REP');
    for(let i=0;i<800 && sim.workout.active;i++){
      const a=sim.workout.active;
      if(a.phase>=.53 && !a.pressed)app.click('touch-enter');
      sim.step({},1/30);
    }
    app.frames(8);
    assert.equal(sim.workout.active,null);
    assert.equal(app.elements.get('workout').hidden,true);
    assert.equal(sim.fitness.reps,6);
    assert.equal(sim.cash,cash);
    const till=plan.register;
    move(till.a-till.da*.86,till.b-till.db*.86,till);
    app.key('KeyG');app.key('KeyG',false);choose('Day pass');
    assert.equal(sim.cash,75);
    app.click('touch-shop');choose('Training log');
    assert.equal(app.elements.get('interaction-title').textContent,'Training log');
    saved=app.storage.get('nyc-after-hours-v1');
    assert.equal(JSON.parse(saved).fitness.stats.strength,7);
    assert.equal(app.errors.length,0,app.errors[0]?.stack);
  }finally{app.close();}
  const next=await bootHarness({stored:saved});
  try{
    const f=next.simulation().fitness;
    assert.equal(f.sets,1);assert.equal(f.reps,6);
    assert.ok(f.remaining({kind:'gym',id:'gym-test'})>0);
  }finally{next.close();}
});
