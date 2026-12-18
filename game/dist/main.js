import { createHousing, createAutoMarket } from './property-market.js';
import { Ownership } from './ownership.js';
import { createHotelStays } from './hotel-stay.js';
import { createPropertyLife } from './property-life.js';
import { carPortrait } from './home-interiors.js';
import { onlineAccount } from './online-account.js';
import { RENDEZVOUS } from './lobby-protocol.js';
import { meetupSpot } from './sidewalk-arrival.js';
import { createATM } from './atm.js';
import { createSkateParks } from './skate-parks.js';
import {addCorePlaces,coreNearby,coreArrivalDoor,installCoreStores,showroomWalls,openShowroom} from './core-stores.js';
import { addSkatePlaces, skateArrival } from './skate-sites.js';
import { createSportsCourts, addCourtPlaces } from './sports-courts.js';
import { createPickupPlay } from './pickup-play.js';
import {frozenGrip} from './frozen-servings.js';
import {coffeeVessel,fitDrink} from './drink-motion.js';
import {createClubDance} from './club-dance.js';
import {fitJump} from './jump-motion.js';
import {beforeBrace,fitBrace} from './street-balance.js';
import { withTeamShirt } from './human-looks.js';
import { fitBasketballHands } from './basketball-motion.js';
import { PICKUP_NAMES } from './pickup-match.js';
import { interactWithTrip, tripAction, courierBag } from './driver-work.js';
import { renderStats, performanceName } from './vehicle-stats.js';
import { availableCents, formatMoney, payFor, purchaseLimit } from './money.js';
import {isServiceUnit} from './incident-vehicles.js';
import { createDoorDebris, doorGlassCenter, hasAlteredGlazing, vehicleShotContacts } from './vehicle-detail.js';
import { PANEL, strikeVehicleGlass } from './vehicle-damage.js';
import { headlightSetting } from './vehicle-lights.js';
import { chaseVehicle } from './car-camera.js';
import { updateChaseHeight, clearTraffic } from './vehicle-presentation.js';
import { fitCornerWindows, neighborhoodShops } from './block-shops.js';
import { mercerShops, MERCER_STREET } from './mercer.js';
import { createRearView } from './rear-view.js';
import { createGun } from './sidearm.js';
import { StreetEncounters } from './street-encounters.js';
import { CabinAim } from './cabin-aim.js';
import { cabinSeatPoint, placeDriverCamera, throughDoorCamera, seatPlayer } from './driver-cabin.js';
import { createSwitchShot, LEVELS, levelsFor, ceilingFor, groundReach, SHOT_FOV, DRIFT } from './switch-shot.js';
import { detailView, viewFromAbove } from './detail-view.js';
import { createPickerFlight } from './picker-flight.js';
import { createTileStore } from './tile-store.js';
import * as THREE from './vendor/three.module.min.js';
import { createCar, createParkedCars, createDistantTraffic, createPerson, updateCarVisuals, setVehicleLamps } from './world.js';
import { plateFor } from './license-plates.js';
import { Simulation, TRAFFIC_SIGHT } from './simulation.js';
import { createPoliceScene } from './police-scene.js';
import { shared, ROOM_LAYER } from './gfx-common.js';
import { createCarSmoke } from './car-smoke.js';
import { GUN, carTop, setCarShell } from './player-moves.js';
import { shotObstruction, shotPose, traceShopShot } from './weapon-aim.js';
import { Input } from './input.js';
import { HUD } from './hud.js';
import { CityAudio } from './audio.js';
import { lots, lotsReady, createCityStream } from './city-stream.js';
import { createCityGround, worldToGeographic, atlasZoomFor } from './city-ground.js';
import { createStreetDetail } from './street-detail.js';
import { Landscape } from './landscape.js';
import { createCentralPark } from './central-park.js';
import { createStatueOfLiberty, STATUE } from './liberty.js';
import { RoadPilot } from './road-pilot.js';
import { createRoadStream, nearestStreet, localDestinations } from './road-stream.js';
import { createCityNavigation } from './city-navigation.js';
import { GameMap, bindMapZoom } from './game-map.js';
import { createRoutePlanner } from './route-planner.js';
import { createStreetIndex, matchPresets, searchLocal, title } from './local-search.js';
import { buildCityDirectory } from './city-directory.js';
import { createGraphics } from './gfx.js';
import { createStreetscape } from './streetscape.js';
import { createCityBirds } from './city-birds.js';
import {distantLights} from './distant-lights.js';
import { createStreetLife } from './streetlife.js';
import { createWater, WATER_LEVEL } from './water.js';
import { BOARDINGS, TRANSPORT, transportDestination } from './transport-catalog.js';
import { TransportFleet } from './transport.js';
import { createTransportScene } from './transport-models.js';
import { advanceHours } from './city-clock.js';
import { createTaxiTalk } from './taxi-talk.js';
import { FISHING_SPOTS, PierFishing } from './fishing.js';
import { showWorkout } from './training-gear.js';
import { createGym } from './workout-ui.js';
import { createFishingGear } from './fishing-gear.js';
import { fishingCamera, rodButton, showFishing } from './fishing-view.js';
import { LANDINGS, ferryDestination } from './harbor-route.js';
import { createHarborService } from './harbor-service.js';
import { createHarborScene } from './harbor-scene.js';
import { createCityLife, manhattanCore, characterAt } from './citylife.js';
import { createStreetSigns } from './street-signs.js';
import { createCrowd, dress, seeded, KIT, figureOf } from './crowd.js';
import { createHumanShop } from './human-shop.js';
import { createHumanMesh, outfitMaps } from './human-mesh.js';
import {createCafeQuestions} from './cafe-questions.js';
import { foodPreviewOptions,openFoodCounter,openInventory } from './food-counter.js';
import { stepCounterOrder } from './facility-visits.js';
import { promptTableService } from './table-service.js';
import { browseShop, changeClothes, displayInReach } from './shop-preview.js';
import { createStreetLitter } from './street-litter.js';
import { createStreetSites } from './street-sites.js';
import { createStreetScans } from './street-scans.js';
import { ownedPhone } from './core-products.js';
import { favoriteGift } from './city-gifts.js';
import { fittedLook, ownedWearables, wearing } from './shop-stock.js';
import { loadPerson, savePerson } from './human-designs.js';
import { beforeDrop } from './drop-pose.js';
import { cabinVisit } from './car-door.js';
import { fitDoorPose, doorwayRoot } from './car-door-pose.js';
import {streetTraces} from './street-traces.js';
import {updateRestraints,disposeRestraints} from './restraints.js';
import {patrolCarbine,fitPatrol,placePatrol} from './patrol-pose.js';
import { fitCarExit } from './exit-pose.js';
import { fitFallPose } from './fall-pose.js';
import { createMotion, createAnimator, fitPose, gripOffsetFor } from './body-motion.js';
import { createPlayerAttention } from './player-attention.js';
import { homeFlight } from './home-stairs.js';
import { climbStride } from './stair-flight.js';
import { createFootwork } from './stride-contacts.js';
import { streetStance } from './street-stance.js';
import { fitPitchFeet } from './soccer-pose.js';
import { writeMovements } from './body-moves.js';
import { streetSight } from './street-sight.js';
import { createFigures } from './people-figures.js';
import { createConversationCamera } from './conversation-camera.js';
import { castWalkStyle, dressStaff, patrolAppearance, OFFICERS } from './human-cast.js';
import { carriedItems,createFoodHand,createContainerTosses } from './carried-items.js';
import {fitPlayerBite} from './dining-motion.js';
import {fitSubwayTip} from './subway-tip.js';
import {fitFareTap} from './fare-tap.js';
import {fitPurchase,fitExchange} from './gift-motion.js';
import {carryPizzaBox} from './box-motion.js';
import {fitPlayerReading} from './reading-motion.js';
import { createStreetProps } from './street-props.js';
import { createPlaceSource, placeName, isOpen, setOpeningHours, joinPlaceSources, indexFootprints, solveFrontages } from './places.js';
import {visitTogether,leaveMeetingSeat} from './companion-seat.js';
import { roomPoint, roomLocal, behindPartition, crossesFixture, roomRayDistance, roomHasSight, roomOccupants, roomUnderFire } from './room.js';
import { seatApproach, seatEyeOffset, seatHeight } from './seating.js';
import { beginRegisterTake, updateClerk, registerAction } from './register.js';
import { fleeShop, inviteCustomer, populateShop, roomOccupantHit } from './shop-life.js';
import { createStorefronts } from './storefronts.js';
import {allowsMelee,indoorTarget} from './room-combat.js';
import { seatedListener } from './table-company.js';
import { createShopLens, seesStreet, renderEnclosedShop, doorwayFraming, streetShoulder, createRoomCamera } from './shop-view.js';
import { talkDestination } from './street-intent.js';
import { warmStreetModel } from './street-talk.js';
import { streetKey } from './npc-character.js';
import { Work } from './work.js';
import { createPizzaShift } from './slice-shift.js';
import { pizzaVenue } from './slice-venue.js';
import { createInteraction } from './interaction.js';
import { CityRides, PhoneBank } from './phone-services.js';
import { setHandSource } from './view-hand.js';
import { fingerPose, pinchOffset } from './hand-poses.js';
import { createPhoneHand } from './phone-hand.js';
import { createPhone, describePlace } from './phone.js';
import { createPhoneLens } from './phone-camera.js';
import { createFleet, vehicleName } from './fleet.js';
import { createVehicleMeshLibrary } from './vehicle-assets.js';
import { designFor } from './vehicle-designs.js';
import { offersAt, shopRows, vehicleHandling } from './garage.js';
import { planRoom, roomKind, hasRoom } from './interiors.js';
import { doorBlips } from './map-blips.js';
import { createDemographics } from './demographics.js';
import { busClock, busFare } from './passenger-bus.js';
import { createStreetBuses } from './street-buses.js';
import { createTransitNetwork } from './transit-network.js';
import { clockTime } from './subway-service.js';
import { createBuses, createBusStops } from './bus.js';
import { createSheds, planSheds, createShedMesh } from './sheds.js';
import { createPatioStops } from './patio-stops.js';
import { createDining, planDining, createDiningMesh } from './dining.js';
import { planStands, vendorOf, createStandMesh } from './stands.js';
import { marketTrade } from './market-trade.js';
import { pugPostcard } from './pug-postcard.js';
import { fitPetHand } from './pug-stroke.js';
import { garageStops } from './parking-record.js';
import { marketDoor, marketKind, marketPoint, marketPitches, marketStops, planMarkets, selling, vendorAt } from './street-market.js';
import { createCollection, planTrash, createTrashMesh } from './trash.js';
import { aboveTheStreet } from './aloft.js';
import { cycleBalance, fitCyclist, placeCycle, PEDAL_PERIOD } from './cycling.js';
import { indexBikeLanes, createLaneMarkings, bikeLaneParking } from './bike-lanes.js';
import { createBikeTraffic } from './bike-traffic.js';
import {fitBoardRecovery} from './skate-recovery.js';
import { createSkateboard } from './skateboard.js';
import { createBikeShare, planBikeDocks, createBikeDocks } from './bikes.js';
import { menuFor } from './menu.js';
import { createSubway, createSubwayEntrances, SUBWAY_LAYER } from './subway.js';
import { indexKerbs, snapToKerb, grindCurb } from './street-props.js';
import { formatDistance } from './phone.js';

const $ = id => document.getElementById(id);
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const angleDifference = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
const SAVE_KEY = 'nyc-after-hours-v1';
const DISPLAY_KEY = 'nyc-after-hours-display-v1';
let sim, city, renderer, scene, camera, world, hud, avatar, marker, markerDiamond, navigation, gfx, policeScene;
let started=false, paused=false, farCamera=false, aerialView=false, aerialTracking=false, savedEarnings='';
const graphicsTiers=['lite','performance','balanced','high'];
let graphicsQuality='balanced';
let shadowsEnabled=true;
let cityIndex, roadIndex, roadStream, ground, streetDetail, bootReady=false, traveling=false;
let viewOverride=null;
// The satellite shot that carries the view from one place to the next (switch-shot.js).
const switchShot=createSwitchShot();let switchShotLive=false;
// The spawn picker's map travelling from one chosen place to the next (picker-flight.js).
const pickerFlight=createPickerFlight();
// What an arrival looks down on. Each picture of the descent has its buildings at the level of detail that height
// shows (buildingView), and the ground is photographed at the zoom each height wants (arrivalZooms, coarsest first).
// All of it is fetched before the camera moves: see prepareDescent and arrivalSettled.
let arrivalZooms=[], arrivalHeld=false;
// Whether frames are running freely: none much longer than this machine's usual for half a second. A place being built stalls them.
const frameCalm={quiet:0,usual:1/60,get calm(){return this.quiet>=.5;},
  note(seconds){
    if(seconds>Math.max(.05,this.usual*2.2))this.quiet=0;else this.quiet+=seconds;
    // The usual frame is learned from every frame, a stall counting for no more than a slow one.
    this.usual+=(Math.min(seconds,this.usual*2.2,.25)-this.usual)*.06;
  }};
// The opening is shown whole. The city is fetched and built behind a veil, and the picture fades up once the
// skyline is all there and frames are running freely: nobody watches it being assembled. It never waits for ever.
// What only the street needs (routes, bicycle lanes, trains and buses, the cast of people) is fetched once the city itself
// is up: before that it would only take the page's attention from the buildings and ground the title is waiting for.
let cityUp;const afterCityUp=new Promise(resolve=>{cityUp=resolve;});
let openingVeiled=false, openingSince=0;
function veilOpening(){openingVeiled=true;openingSince=0;canvas.style.opacity='0';}
function showOpening(now){
  openingSince||=now;
  climbStartup(now);
  if(!bootReady)return;
  const whole=frameCalm.calm&&!world.getStatus().loading&&!ground.getStatus().loading;
  if(!started&&!whole&&now-openingSince<20000)return;
  openingVeiled=false;canvas.style.transition='opacity 1.2s ease-out';canvas.style.opacity='1';
  $('startup-art').classList.add('is-leaving');
  // The map picker needs the skyline. Account setup can run while it streams.
  startupPhase(1,'City ready');$('startup-progress').value=1;
  setTimeout(()=>{$('startup-loading').hidden=true;$('start-button').hidden=false;},450);
  // The fade done, the canvas goes back to the stylesheet's own transitions.
  setTimeout(()=>{canvas.style.transition='';canvas.style.opacity='';$('startup-art').hidden=true;},1300);
}
/** The heights the shot hangs at on a journey that climbs to `ceiling`, highest first: each step as it arrives there and as it leaves. */
const shotHeights=ceiling=>LEVELS.filter(level=>level*1.02<=ceiling).reverse().flatMap(level=>[level*(1+DRIFT),level*(1-DRIFT)]);
// Keep the CSS height supplied to the renderer. Asking the canvas for
// clientHeight after HUD changes forces layout during every visibility pass.
let viewportHeight = innerHeight;
/** The picture the shot has looking straight down on `place` from `height`, for choosing the buildings' level of detail (detail-view.js). */
const shotView=(place,height)=>viewFromAbove(place,height,SHOT_FOV,camera.aspect,viewportHeight);
/** Fetch what the shot will show on its way down to `target`, and on its way up from `leaving` if there is such a place. */
function prepareDescent(target,leaving){
  const ceiling=leaving?Math.max(switchShot.ceiling,ceilingFor(levelsFor(Math.hypot(target.x-leaving.x,target.z-leaving.z)))):ceilingFor(LEVELS.length);
  arrivalZooms=[...new Set(LEVELS.filter(level=>level*1.02<=ceiling).map(level=>atlasZoomFor(level*1.06)).concat(atlasZoomFor(0)))].sort((a,b)=>a-b);
  arrivalHeld=true;
  if(leaving){
    ground.prepare(leaving,arrivalZooms);
    // The pictures of the climb are asked for at once: it hangs a step lower for the highest of them (climbReady).
    world.prepareViews(shotHeights(ceiling).map(height=>({focus:leaving,altitude:height,view:shotView(leaving,height)}))).catch(()=>null);
  }
  // The buildings each picture of the descent needs at the level of detail it will be drawn in, the highest first, and then the street the player lands on.
  const views=shotHeights(ceiling).map(height=>({focus:target,altitude:height,view:shotView(target,height)})).concat({focus:target,altitude:0,view:null});
  const ready=Promise.all([world.prepareViews(views),ground.prepare(target,arrivalZooms)]);
  // Worth waiting for, but an arrival is never held up for good by a slow server.
  return Promise.race([ready,new Promise(resolve=>setTimeout(resolve,15000))]).catch(()=>null);
}
/** Whether the step a climb is about to pull back to has its picture: the buildings at that height's level of detail, and the ground. */
function climbReady(){
  const height=switchShot.climbingTo,over=switchShot.over;
  if(!height||!over)return true;
  const zoom=arrivalZooms.filter(each=>each<=atlasZoomFor(height)).at(-1)??arrivalZooms[0];
  return world.viewsReady([{focus:over,altitude:height,view:shotView(over,height)}])&&(zoom===undefined||ground.has(over,zoom));
}
/** Whether the place the player has been put down in is built: nothing still loading, and frames running freely. */
function arrivalSettled(){
  if(traveling||!frameCalm.calm)return false;
  return !(world.getStatus().loading||ground.getStatus().loading||streetDetail?.getStatus().loading||streetscape?.getStatus().loading||landscape?.getStatus().loading);
}
/**
 * The picture the buildings are chosen for (detail-view.js), or null on the street, where distance decides.
 * The camera's own, except while the shot is on its steps: there it is the picture of the step it is at or
 * leaving, the one that was fetched for it, so that a fast move between two steps asks for nothing new.
 */
function buildingView(){
  if(switchShot.active&&switchShot.stage!=='land'){
    const over=switchShot.over,step=shotHeights(switchShot.ceiling).filter(height=>height>=viewHeight*.9).at(-1);
    if(over&&step&&Math.hypot(camera.position.x-over.x,camera.position.z-over.z)<step*.25)return shotView(over,step);
  }
  camera.updateMatrixWorld();
  // The shot's camera does not turn until it lands, so nothing outside its picture is drawn for it.
  return detailView(camera.matrixWorld.elements,camera.fov,camera.aspect,camera.position.y-viewHeight,viewportHeight,switchShot.active&&switchShot.stage!=='land');
}
// What can be made out from the height the shot hangs at: the city's own shapes, its ground and its water. Everything
// else in the scene is the size of a street's furniture: people, cars, signs, shop fronts.
let streetGlow;
const CITY_SCALE=new Set(['Distant street lights','Streamed official NYC survey','Measured NYC landscape reconstruction','Park trees','Surveyed waterfront','Harbor and river water',
  'NYC 2024 aerial imagery','Sky','Statue of Liberty','NYC mapped street surfaces','Street surfaces','NYC DOT bike lanes','City transport']);
/** Whether the shot is too high over the street for anything of a street's size to show: a person is under three pixels. */
const shotIsHigh=()=>switchShot.active&&viewHeight>700;
/**
 * Leave the street's own things out of this frame, and give back the ones that were hidden so that they can be shown again
 * after it. They are a third of the picture's cost from where none of them can be seen. One frame in sixteen draws them all
 * the same: what is new among them is then sent to the graphics card while the camera waits, not on its way down.
 */
function hideStreetScale(){
  if(gfx.frame%16===0)return null;
  const hidden=[];
  for(const thing of scene.children)if(thing.visible&&!thing.isLight&&!CITY_SCALE.has(thing.name)&&(thing.isMesh||thing.isGroup||thing.isPoints||thing.isLine||thing.isSprite)&&thing!==avatar){thing.visible=false;hidden.push(thing);}
  return hidden;
}
/** The zoom to paint the ground at for the shot's camera: the sharpest fetched one that still covers the picture. */
function arrivalZoom(over){
  const best=atlasZoomFor(viewHeight),ready=arrivalZooms.filter(zoom=>ground.has(over,zoom));
  return ready.filter(zoom=>zoom<=best).at(-1)??ready[0];
}
// The place last chosen on the picker's map, `{x, z}`, and the height below which the map shows it from sharper photographs.
let cityPicked=null;const PICKER_SHARP=14000;
let cityView=false, cityZoom=1, cityOrbit=0, cityFocus=null, roadCell='', roadEpoch=0, roadBusy=false, buildings=[], boroughs=[];
let streetscape=null, streetLife=null, cityBirds=null, water=null, parkedCars=null, distantTraffic=null, signs=null, crowd=null, props=null, cityLife=createCityLife(null), lifeTimer=0;
const noStreetFurniture=[], crowdAhead=new THREE.Vector3();
let cameraFlashing=false;
let transportScene,harborScene,harborPanel=false,fishingGear;
// What is at each address (places.js), and the street fronts of those near the player.
const streetView=streetSight();
let placeSource=null, storefronts=null, footprints=indexFootprints([]), fronts=[], frontsFor=null, placeTimer=0;
// The doors that can be walked through near the player, as the radar and the map mark them: fronts with a room behind them, and the subway's stairs.
let doors=[], doorsFor=null;
// The phone, and where a delivery can be sent: the streets around, and the places with a street front.
const phoneBank=new PhoneBank();
let gym,ownership,propertyLife,hotelStays,propertyCatalog,propertyRequest;
const marketFiles=new Map();
function marketFile(file){
  if(!marketFiles.has(file))marketFiles.set(file,loadData(file).catch(error=>{marketFiles.delete(file);throw error;}));
  return marketFiles.get(file);
}
function loadPropertyMarket(){
  propertyRequest ||= Promise.all(['residential-lots.json','dealerships.json','vehicle-catalog.json','assets/homes/furniture.json'].map(marketFile))
    .then(([lots,places,cars,furniture])=>{
      propertyCatalog={housing:createHousing(lots),auto:createAutoMarket(places,cars),furniture};
      propertyLife?.attach(propertyCatalog);frontsFor=null;return propertyCatalog;
    }).catch(error=>{propertyRequest=null;throw error;});
  return propertyRequest;
}
function marketDirections(item){
  gameMap.setPin({name:item.name,x:item.x,z:item.z});
  announce('Destination set · '+item.name);
}

let cityRides=null,taxiTalk=null, phoneHand=null, phoneLens=null;
const lensEye=new THREE.Vector3();
const phonePalm=new THREE.Vector3(), phoneTarget=new THREE.Vector3();
let atmTerminal=null, phone=null, interaction=null, work=null, roadDestinations=[], placeDestinations=[], shopHere=null;
let pizzaShift=null, cityPizzerias=[];
// The front the player is standing at if it has a room to go into, and the room they are in.
// The player and shop staff as the crowd's modelled figures, once those have loaded: where in their stride the player is.
let playerStride=0, strideClock=0;
// The player's own body (grown from the design saved by the character page), what moves it, and the street's figures.
let sessionAppearance=null;
let playerBody=null, playerDesign='', animator=null, moves=null, figures=null, bodyShop=null;
let playerHairColour=null;
let gunSeen=0, brandished=-99, carriedOpenly=-99;
let foodHand=null;
let traces;
function woundContact(actor,name,out){
  const body=officerModels.get(actor.id)?.body;
  if(body?.mesh.visible)return body.bones[body.rig.index.get(name)]?.getWorldPosition(out);
  return figures?.posedJoint(actor.contactActor || actor,name,out);
}
let doorDebris=null, carSmoke=null, playerGun=null, gunWatch=0, endingShown=null;
const smoking=[], struckSeen=new WeakMap(), blastSeen=new WeakMap();
const clubDance=createClubDance();
const playerSeen={swing:0,move:null,grounded:true,vy:0,fired:0,reloading:0}, playerFitted={q:[],pelvis:[0,0,0]};
let playerItems=null;
const officerModels=new Map(), uniformBuilds=new Map();
const driverSeat=new THREE.Vector3(), driverRotation=new THREE.Quaternion();
function driverAppearance(car){
  if(car.type==='police' && car.driverAppearance?.unit!==(car.unit || 'patrol'))
    return car.driverAppearance=patrolAppearance(car.id,0,car.unit);
  if(car.driverAppearance && (!car.rideDriver || car.driverAppearance.member===car.rideDriver.member))return car.driverAppearance;
  let seed=17;
  for(const c of String(car.id)) seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
  const look=dress('office',seeded(seed));
  if(car.rideDriver)look.member=car.rideDriver.member;
  return car.driverAppearance=look;
}
const PLAYER_LOOK={top:0xd7774e,bottom:0x1c1d22,skin:0xb98563,hair:0x14110f,kit:0,height:1.76};
let doorHere=null, roomGroup=null, musicHere=false, meetingHere=false;
const HANDHELD_LAYER=2;
const roomSightline=new THREE.Ray(),roomBounds=new THREE.Box3(),roomHit=new THREE.Vector3();
// The subway: its stations, the stair entrances drawn nearby, the one the player is standing at, and the kerbs they line up with.
// Who lives where (demographics.js): one even range of faces until the survey has loaded.
let demographics=createDemographics(null);
// The buses: their stops, those drawn nearby, and the one the player is waiting at.
let buses=null, busStops=null, stopHere=null;
let transitNetwork=null, transitRequest=null, busTimesRequest=null, streetBuses=null, curbTime=null, curbRevision=0, busRetryAt=0;
const loadData=async file=>{const response=await fetch('./'+file,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error('The city data could not load. Reload to try again.');return response.json();};
function loadTransitNetwork(){
  if(!transitRequest)transitRequest=loadData('transit-network.json').then(data=>{
    transitNetwork=createTransitNetwork(data);
    buses=createBuses(transitNetwork.busData);
    return transitNetwork;
  }).catch(error=>{transitRequest=null;throw error;});
  return transitRequest;
}

function loadBusTimes(){
  if(!busTimesRequest)busTimesRequest=loadData('bus-timetable.json').then(data=>{
    if(data.week!==transitNetwork.week||data.profiles.length!==transitNetwork.patterns.length)throw new Error('Timetable version mismatch');
    return data;
  }).catch(error=>{busTimesRequest=null;throw error;});
  return busTimesRequest;
}

function streetBusService(network,times){
  return streetBuses ||= createStreetBuses({network,timetable:times,scene,sim,
    kerb:(x,z,angle)=>kerbIndex&&snapToKerb(kerbIndex,x,z,14,edge=>edge.nx*Math.cos(angle)-edge.nz*Math.sin(angle)>.5),
    heightAt:(x,z)=>streetSurface(x,z,{mode:'drive',referenceHeight:groundHeight(x,z)})?.elevation??groundHeight(x,z),
    turnCamera:delta=>{yaw+=delta;},paid:()=>{saveProgress('Bus fare');announce('Bus fare paid');},
    onExit:()=>{if(!subwayVisit)$('subway-status').hidden=true;chaseHeight=null;snapChase=true;}});
}
function nearbyBusDriver(){
  const ride=sim?.busPassenger;
  if(ride && !sim.seat && ride.z>2.8 && !sim.player.armed && !sim.ending && !crowd?.roleHurt(ride.bus.actors.driver))return ride.bus.actors.driver;
  return null;
}
function seatedStreetGuest(person) {
  return person.sitting && person.seat && !person.stand && !subwayVisit && !onlineCity?.replica &&
    !(person.absentUntil>sim.elapsed || person.downUntil>sim.elapsed);
}
function guestReady(person){
  return !person.look || !person.shopIdentity || !figures || figures.ready(person.member??figureOf(person.look));
}
function canTalkTo(person) {
  const p=sim.player;
  if(person.streetRole)return false;
  if(person.drivingBus)return person===nearbyBusDriver();
  if(person.patioStop && (person.seat?.progress!==1 || person.seat.leaving || person.tableGlass?.toHand))return false;
  if(p.mode!=='walk' || p.armed || person.gone || person.dead || person.out || person.reaction || person.calling?.active ||
     Math.hypot(person.x-p.x,person.z-p.z,(person.y??0)-(p.y??0))>=5)return false;
  if(sim.room)return guestReady(person) && !sim.doorway?.handoff && !person.escape && !person.serviceOwner && !person.piano &&
    roomOccupants(sim.doorway).includes(person) && roomHasSight(sim.doorway,p,person);
  if(person===meetingActor && person.plan.walk)return phone?.outing===person.plan && phone.canJoinOuting();
  if(person.post?.unit)return !sim.heat && !subwayVisit && policeScene.isPosted(person) && sim._hasSight(p,person);
  if(seatedStreetGuest(person) && sim.bystanders.includes(person))return sim._hasSight(p,person);
  return ['walk','rest','wait'].includes(person.state) && crowd?.people.includes(person) && sim._hasSight(p,person);
}
// The subway also writes this shared panel directly between bus rides.
function setTransitText(id,value){
  const field=$(id);
  if(field.textContent!==value)field.textContent=value;
}
function setTransitClock(now){
  // Online the city clock is the lobby's, the same for every player. It is not this game's to move.
  if(sim.onlineClock!=null)return;
  gfx.hours=((now%86400)+86400)%86400/3600;weekday=((Math.floor(now/86400)%7)+7)%7;clockWas=gfx.hours;
}
// The time the bus and subway timetables are read at, in seconds of the week.
// Near a bus, advance its timetable in real seconds so the player has
// time to board. This never changes how fast the sun moves. A deliberate
// time skip reanchors the timetable, as does leaving the bus behind.
// Online, departures share real seconds from the lobby. Advancing to a
// chosen bus applies to everyone except people already in transit.
const ONLINE_TRANSIT_START=2*86400+19.55*3600;
let transitAhead=0;
function transitNow(bus=true){
  if(sim.onlineClock!=null)return ONLINE_TRANSIT_START+sim.onlineClock+transitAhead;
  if(bus && curbTime!=null && curbRevision===gfx.clockRevision)return curbTime;
  return weekday*86400+gfx.hours*3600;
}
async function openBusDepartures(pole){
  const available=()=>!mapOpen&&!paused&&!traveling&&!sim.busPassenger&&!sim.room&&sim.player.mode==='walk'&&Math.hypot(sim.player.x-pole.x,sim.player.z-pole.z)<3;
  try{
    const network=await loadTransitNetwork(),times=await loadBusTimes();
    if(!available())return;
    const stop=network.stops[pole.stop.networkIndex]||network.nearby(pole.stop,20).find(s=>s.id.startsWith('bus:')&&s.name===pole.stop.name);
    if(!stop){announce('No scheduled service at this stop.');return;}
    const now=transitNow(),plan=gameMap.transit.trip?.legs[0];
    const rows=network.departures(stop,now,times).map(service=>{
      const {pattern,time}=service,days=Math.floor(time/86400)-Math.floor(now/86400);
      return {service,name:pattern.line.name+' toward '+pattern.head,note:clockTime(time)+(days?' · '+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][Math.floor(time/86400)%7]:'')+' · next '+network.stops[pattern.stops[service.k+1]].name+' · '+(busFare(pattern.line.name)?'$'+busFare(pattern.line.name).toFixed(2):'Fare-free')};
    });
    interaction.openList(stop.name,rows,({service})=>{
      const fleet=streetBusService(network,times);
      const clock=busClock(transitNow(),now);
      if(clock>service.time){announce('That bus has departed. Check the next departure.');return;}
      if(sim.onlineClock!=null){
        // The lobby's timetable is everyone's: it is brought forward to this bus for all of them.
        const ahead=fleet.due(service)-clock;
        if(ahead>0 && !onlineLobby?.skipTransit(ahead)){announce('The lobby could not be reached. Try the departure again.');return;}
      }else{
        curbTime=Math.max(clock,fleet.waitFor(service));
        curbRevision=gfx.clockRevision;
        // A bus that kept real time may be behind the watch by now.
        if(curbTime>busClock(transitNow(false),clock))setTransitClock(curbTime);
      }
      announce(service.pattern.line.name+' toward '+service.pattern.head+' · Wait at the front door');
    },{available,cash:sim.cash,message:rows.length?'Choose a scheduled departure to advance the wait.':'No departures from this stop.',index:rows.findIndex(r=>r.service.pattern===plan?.pattern)});
  }catch{if(available())announce('The bus timetable could not load. Press E to retry.');}
}

// Sidewalk sheds: the buildings permitted one, and those standing nearby.
let sheds=null, shedMesh=null;
// Sidewalk cafes: the addresses licensed for one, and the tables set out nearby.
let dining=null, diningMesh=null, diners=[], patioSeats=[];
const patioStops=createPatioStops(isOpen,p=>figures?.carryingCoffee(p));
// Newsstands and fruit stands at the kerb, and whoever minds each.
let standMesh=null, vendors=[], standHere=null, market=null;
// How high the view is above the ground, and whether it is above the street (aloft.js).
let viewHeight=0, aloft=false;
// Trash night: which days each block is collected, the heaps of bags near the player, and what day of the week it is.
// The week starts on today's real weekday and moves on a day each time the game's clock passes midnight.
let collection=null, trashMesh=null, weekday=(new Date().getDay()+6)%7, clockWas=null;
// Citi Bike: the stations, and the docks drawn nearby.
let bikePedal=0,bikeStopPose;
const bikeStance={bank:0,footDown:1,balanceHeading:null};
let boardMesh=null, bikeLanes=null, bikeTraffic=null, cycleRoutes=null, laneSurfaceRevision=0;
let bikeShare=null, bikeDocks=null, bikeRows=[], borrowedDock=null;
let subwayVisit=null, subwayView=null, previewPortal=null, subway=null, subwayStairs=null, stairHere=null, kerbIndex=null, kerbsFor=null;
// Which cars are registered where (fleet.js): the whole city's mix until the counts by ZIP code have loaded.
let fleet=createFleet(null);
const vehicleMeshes=createVehicleMeshLibrary();
const destinationsFor=(roads,focus)=>{roadDestinations=localDestinations(roads,focus);return [...roadDestinations,...placeDestinations];};
const trafficAhead=new THREE.Vector3();
let landscape=null, landscapeRevision=0, landscapeDirty=false, landscapeManifest=null, reconstructionReview=null, roadReconstructionReview=null, streetManifest=null;
// The opening shot: a slow sweep around the Financial District from the harbor.
const INTRO={x:-420,z:1760,radius:2700,height:150,aim:150,aside:620,bearing:-.82,sweep:.38};
let introTime=0;
let centralPark=null, statue=null, sportsCourts=null, skateParks=null, courtData=null, pickup=null;
function loadCourts() {
  courtData ||= loadData('courts.json').then(({ courts }) => {
    sportsCourts = createSportsCourts(courts, { scene, heightAt: groundHeight, physics: sim.streetObjects,
      sound:(...args)=>audio.pickupContact(...args) });
    pickup=createPickupPlay({courts,scene,floorAt:sportsCourts.floorAt,turfAt:sportsCourts.turfAt,swish:sportsCourts.swish,$,sim,notice:announce,lobby:()=>onlineLobby,
      sound:(...args)=>audio.pickupContact(...args),onTeamChange:dressPlayer});
    return courts;
  }).catch(error => {
    courtData = null;
    throw error;
  });
  return courtData;
}
function pickupCourt(){
  const p=sim.player;
  return pickup && !pickup.active && !account?.open && !$('lobby-dialog')?.open && streetControls() && p.mode==='walk' && p.grounded && !sim.room && !sim.seat &&
    !p.armed && !p.move && !p.reaction && !p.standing && !p.swing && !p.water ? pickup.nearby() : null;
}
function openPickup(target){
  // Online, the game that friends at this court share comes first.
  const options=onlineLobby?.supportsPickup?[{name:'Play with friends online',shared:true},{name:'Play with NPCs',shared:false}]:
    [{name:'Play with NPCs',shared:false}];
  if(!onlineLobby?.joined)options.push({name:'Sign in for online pickup',signIn:true});
  interaction.openList(PICKUP_NAMES[target.court.sport],options,({shared,signIn})=>{
    if(signIn){void openOnlineLobby();return;}
    if(pickupCourt()?.id===target.id){
      input.clear();pickup.enter(target,shared);snapChase=true;
      if(pickup.active && target.court.sport==='basketball'){
        yaw=Math.PI/2-target.court.angle;headTurn=0;lookIdle=0;
      }
    }
  });
}
const terrainHeight=(x,z)=>landscape?.sampleHeight(x,z)??0;
// Where actors stand: the bare terrain plus the street surface laid on it.
const roadHeight=(x,z)=>streetscape?.roadHeightAt(x,z);
const groundHeight=(x,z)=>terrainHeight(x,z)+(streetscape?.offsetAt(x,z)||0);
const pavingHeight=(x,z)=>streetscape?.pavingHeightAt?.(x,z)??groundHeight(x,z);
function groundSurface(x,z){
  const surface=landscape?.sampleSurface(x,z);
  return surface && streetscape ? streetscape.surfaceOnGround(x,z,surface) : surface;
}
function waterColumn(x,z,actor) {
  if(!water || water.waterfront.deckAt(x,z))return null;
  // A walker may cross the river on a surveyed deck or inside a tunnel.
  if(actor){
    const options={mode:'walk',referenceHeight:actor.y,transportId:actor.transportId};
    const deck=roadPilot?.sampleSurface(x,z,{...options,kind:'bridge'}) ?? streetDetail?.sampleSurface(x,z,options);
    if(deck && Math.abs(deck.elevation-actor.y)<1.2)return null;
  }
  if(water.isTidal(x,z))return {level:WATER_LEVEL,bed:water.waterfront.bed(x,z),tidal:true};
  const pond=landscape?.waterAt(x,z);
  if(!pond)return null;
  const bed=terrainHeight(x,z);
  return {level:Number.isFinite(pond.elevation)?pond.elevation+.04:bed+.07,bed};
}
function audibleShore(player) {
  if(!water)return 0;
  for(const distance of [22,65])for(let i=0;i<8;i++){
    const angle=i*Math.PI/4,x=player.x+Math.cos(angle)*distance,z=player.z+Math.sin(angle)*distance;
    if(water.isTidal(x,z)||landscape?.waterAt(x,z))return distance===22?1:.4;
  }
  return 0;
}
function streetSurface(x,z,options) {
  const walking=options?.mode==='walk';
  const deck=roadPilot?.sampleSurface(x,z,{...options,kind:'bridge'}) ?? streetDetail?.sampleSurface(x,z,options)
    ?? (walking ? subwayStairs?.surfaceAt(x,z) : null);
  if(deck)return deck;
  const premises=sim?.sites?.surfaceAt(x,z,options);
  if(premises)return premises;
  const skateFloor=walking && skateParks?.surfaceAt(x,z);
  if(skateFloor)return skateFloor;
  const courtFloor=walking && sportsCourts?.surfaceAt(x,z);
  if(courtFloor)return courtFloor;
  const pier=water?.waterfront.deckAt(x,z);
  if(pier)return {elevation:pier.y+.035,normal:{x:0,y:1,z:0},kind:'pier'};
  const ground=roadPilot?.sampleSurface(x,z,{...options,kind:'ground'}) ?? groundSurface(x,z);
  const redStep=walking ? world?.timesSquare?.stepAt(x,z) : null;
  if(redStep!=null)return {elevation:redStep,normal:{x:0,y:1,z:0},kind:'plaza-step'};
  if(walking && propertyLife && ground){
    const stoop=propertyLife.stoopAt(x,z,ground.elevation);
    if(stoop>ground.elevation)return {elevation:stoop,normal:{x:0,y:1,z:0},kind:'stoop'};
  }
  const step=walking ? storefronts?.stepHeightAt(x,z,options.referenceHeight) : null;
  return step!=null && step>=(ground?.elevation??-Infinity)
    ? {elevation:step,normal:{x:0,y:1,z:0},kind:'shop-step'} : ground;
}
function audibleBoardSurface(p) {
  const pier=water?.waterfront.deckAt(p.x,p.z);
  if(pier && Math.abs(p.y-pier.y)<.5)return 'deck';
  const paving=streetscape?.surfaceAt(p.x,p.z);
  return paving || audibleFooting(p);
}
function audibleFooting(person) {
  if (streetscape?.surfaceAt(person.x, person.z) === 'road' || person.y > terrainHeight(person.x,person.z) + 2.2) return 'hard';
  for (const park of centralPark?.parks || []) {
    const material = park.footingAt(person);
    if (material) return material;
  }
  return 'hard';
}
let roadPilot=null, roadPilotIndex=null, roadPilotLoading=null, roadPilotError=null, roadPilotRetryAt=0;
// Public streets near the sights, in the bundled NYC road index's local meters.
const landmarkArrivals=[
  MERCER_STREET,
  {name:'Empire State Building',borough:'Manhattan',x:1312,z:-2741},
  {name:'Grand Central Terminal',borough:'Manhattan',x:1992,z:-3154},
  {name:'Rockefeller Center',borough:'Manhattan',x:1890,z:-3893},
  {name:'Coney Island',borough:'Brooklyn',x:1700,z:16400,keywords:'boardwalk luna park'},
  {name:'Yankee Stadium',borough:'Bronx',x:6405,z:-11687},
  {name:'Flushing Meadows–Corona Park',borough:'Queens',x:13014,z:-2443,keywords:'unisphere'},
];
const featuredDestinations=[
  'Midtown / Times Square','Central Park','Statue of Liberty','Empire State Building','Brooklyn Bridge approaches',
  'Grand Central Terminal','Rockefeller Center','SoHo','Mercer Street','DUMBO','Coney Island','Prospect Park',
  'Yankee Stadium','Flushing Meadows–Corona Park','St. George',
];
function cityPresets(){
  const parks=landscape?.getStatus().baseReady?landscapeManifest.regions:[];
  const streets=streetManifest?.coverageRegions.filter(region=>region.view)||[];
  const places=[
    ...roadIndex.places,
    ...landmarkArrivals,
    ...BOARDINGS.map(transportDestination),
    ...LANDINGS.map(ferryDestination),
    ...FISHING_SPOTS,
    ...parks.flatMap(region=>[{...region.view,name:region.name,borough:region.borough},...(region.presets||[])]),
    {...STATUE.arrival,name:'Statue of Liberty',borough:'Manhattan',exact:true},
    ...streets.map(region=>({...region.view,name:region.exploreName||region.name,borough:region.borough})),
  ];
  if(roadPilotIndex&&landscape?.getStatus().baseReady){
    places.push({...roadPilotIndex.spawn,name:roadPilotIndex.name,borough:'Queens',exact:true,roadPilot:true});
  }
  return places;
}
function defaultCityPresets(){
  const places=cityPresets();
  const byName=new Map(places.map(place=>[place.name,place]));
  const featured=featuredDestinations.map(name=>byName.get(name)).filter(Boolean);
  return [...featured,...places.filter(place=>!featuredDestinations.includes(place.name))];
}
let chaseHeight=null, chaseEyeOffset=null;
let pitchEye=null;
const pitchEyeMotion=new THREE.Vector3(),pitchEyeTarget=new THREE.Vector3();
let seatedEyeStart=null;
let firstPerson=false, headAnchor, doorLook, headTurn=0, headPitch=0, snapChase=false, ownBody=false;
const LOOK_BACK_SECONDS=.36;
let lookBackProgress=0;
const cabinAim=new CabinAim();
let shoulderActive=false, shoulderPitch=0, shoulderFocus=0, fireRequested=false;
let shoulderCamera=false, shoulderBlend=null, eyeFocus=0;
const eyeGoal=new THREE.Vector3();
const eyeRotation=new THREE.Quaternion();
const sampleLook=new THREE.Quaternion();
let sampleWeight=0, sampleFov=70;
let gameMap, mapOpen=false, routePlanner=null, plannerReady=null, activeRoute=null, routeDestination=null, routeGuidance=null, routeEpoch=0, rerouteAt=0;
let sampledSeconds=0, sampledFrames=0, recentFrameMs=0;
let yaw=0, pitch=.38, lookIdle=0, elapsed=0, lastFrame=0, hudTime=0, qualityTimer=0, slowSeconds=0;
const carModels = new Map(), distantCars=[];
// Cars are drawn as far as the simulation keeps traffic in sight. Traffic
// nearer than MODEL_RANGE gets a model of its own and keeps it out to
// MODEL_KEPT, so that none flickers between the two at the boundary.
const CAR_SIGHT=TRAFFIC_SIGHT, MODEL_RANGE=42, MODEL_KEPT=52;
const audio = new CityAudio();
const CITY_SOUND_KEY='nyc.city-sound';
const INTERFACE_SOUND_KEY='nyc.interface-sounds';
let citySoundWanted=true;
try{citySoundWanted=localStorage.getItem(CITY_SOUND_KEY)!=='off';}catch{}
try{audio.interfaceEnabled=localStorage.getItem(INTERFACE_SOUND_KEY)!=='off';}catch{}
const interfaceAreas='#intro, #pause-dialog, #sources-dialog, #city-navigation, #game-map, #interaction, #road-pilot-controls, #map-button';
const interfaceControls='button, a[href], select, input:not([type="hidden"]), textarea';
function interfaceControl(target){
  const control=target?.closest?.(interfaceControls);
  if(control?.closest(interfaceAreas) && !control.closest(':disabled, [aria-disabled="true"], [hidden], [inert]'))return control;
}
let pointerNavigation=false;
document.addEventListener('pointerdown',()=>{pointerNavigation=true;},true);
document.addEventListener('keydown',()=>{pointerNavigation=false;},true);
document.addEventListener('pointerover',event=>{
  if(event.pointerType==='touch' || event.buttons)return;
  const control=interfaceControl(event.target);
  if(control && !control.contains(event.relatedTarget))audio.interfaceCue('select');
});
document.addEventListener('focusin',event=>{
  if(!pointerNavigation && interfaceControl(event.target))audio.interfaceCue('select');
});
document.addEventListener('click',event=>{
  const control=interfaceControl(event.target);
  if(control && control.id!=='interface-sound-button' && control.matches('button, a[href]'))audio.interfaceCue('confirm');
},true);
document.addEventListener('change',event=>{
  if(interfaceControl(event.target)?.matches('select'))audio.interfaceCue('confirm');
},true);
const canvas=$('world');
let account=null;
function interfaceKey(event){
  if(account?.open)return true;
  if(homeDesigner?.open)return homeDesigner.key(event);
  if(atmTerminal?.active)return atmTerminal.key(event);
  if(taxiTalk?.open && event.code==='KeyF'){
    if(!event.repeat){interaction.close();action('vehicle',event);}
    return true;
  }
  if(interaction?.open && (event.code==='KeyM' || sim?.busPassenger && event.code==='KeyG') && event.target?.id!=='street-line'){
    if(!event.repeat)interaction.close();
    return true;
  }
  if(interaction?.open && phone?.open && $('phone').contains(document.activeElement))return phone.handleKey(event);
  return interaction?.handleKey(event) || phone?.handleKey(event);
}
const input=new Input(canvas, action, interfaceKey, weaponControls, index=>{
  pointerNavigation=false;
  if($('pause-dialog').open)return pausePad(index);
  if(homeDesigner?.open)return homeDesigner.pad(index);
  if(atmTerminal?.active)return atmTerminal.pad(index);
  if(input.ps5 && index===9 && (phone?.open || interaction?.open || mapOpen)){
    phone?.setOpen(false);interaction?.close();if(mapOpen)gameMap.setOpen(false);
    action('pause');return true;
  }
  if(input.ps5 && index===input.psControls.mapButton){action('map');return true;}
  if(mapOpen && (index===8 || index===17)){action('map');return true;}
  if (mapOpen && (index === 14 || index === 15)) {
    if(gameMap.key.stepTarget(index === 14 ? -1 : 1))audio.interfaceCue('select');
    return true;
  }
  // The shoulder buttons step through the online players on the map.
  if (mapOpen && (index === 4 || index === 5) && gameMap.onlinePlayers.length) {
    if(gameMap.stepPlayer(index === 4 ? -1 : 1))audio.interfaceCue('select');
    return true;
  }
  if(interaction?.open){
    if(index===8){interaction.close();return true;}
    const key=({0:'Enter',1:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'})[index];
    if(key)interaction.handleKey({key,preventDefault(){}});
    return true;
  }
  if(!input.ps5 && index===15 && sim?.player.mode==='drive' && (tripAction(sim) || sim.canDropPaper())){action('interact',{fromPad:true});return true;}
  if(index===15 && sim?.player.mode==='passenger'){action('driverSpeed');return true;}
  if(phone?.open){
    if(index===11){action('interact');return true;}
    if(index===3){action(input.ps5?'psInteract':sim.room?'shop':'vehicle',{fromPad:true});return true;}
    return phone.handlePad(index);
  }
  if(cityView && !mapOpen && navigation?.handlePad(index))return true;
  if(sim?.fishing?.active && !mapOpen && !paused && !interaction?.open && !phone?.open){
    if(index===13){action('shop',{fromPad:true});return true;}
    if(index===(input.ps5?3:15)){action('interact',{fromPad:true});return true;}
  }
  if(!input.ps5 && index===15 && sim?.player.mode!=='skate' && streetControls() && !interactionPrompt() && (standHere || shopHere || sim?.room)){action('shop');return true;}
  return false;
},()=>pickup?.active?'pickup':!account?.open && (streetControls() || (subwayVisit || sim?.busPassenger || sim?.fishing?.active) && !paused && !mapOpen && !interaction?.open && !phone?.open) ? sim.player.mode : 'menu', activeHeadlightCar);
const cameraTarget=new THREE.Vector3(), desiredCamera=new THREE.Vector3(), cameraForward=new THREE.Vector3();
let conversationCamera;
const conversationEye=new THREE.Vector3(),listenerEye=new THREE.Vector3();
const conversationFace=(actor,out)=>figures?.facePosition?.(actor,out);
const conversationClearance=(from,dir,reach)=>sim.room ? roomRayDistance(sim.room,from,dir,reach) : shotObstruction(from,dir,reach,streetSightBlocked);
let walkingLookBackYaw=null;
function walkingControlYaw(){
  if(walkingLookBackYaw!==null)return walkingLookBackYaw;
  camera.getWorldDirection(cameraForward);
  return Math.atan2(cameraForward.x,cameraForward.z);
}
const aerialTarget=new THREE.Vector3(), aerialOffset=new THREE.Vector3(-95,240,180);
// How far back the aerial camera stands, as a multiple of that offset: 1 is
// the initial aerial view. The wheel sets the goal and the camera eases to it.
const AERIAL_ZOOM_MIN=.3, AERIAL_ZOOM_MAX=3;
let aerialZoom=1, aerialZoomGoal=1;
const zoomAerial=factor=>{const next=clamp(aerialZoomGoal*factor,AERIAL_ZOOM_MIN,AERIAL_ZOOM_MAX);if(next!==aerialZoomGoal)audio.sceneCue(next<aerialZoomGoal?'zoomIn':'zoomOut',.4);aerialZoomGoal=next;};
const chaseLookAhead=new THREE.Vector3(), desiredLookAhead=new THREE.Vector3();

function announce(text) { if(sim){sim.notice=text;sim.noticeTime=4;} }
function firstPersonActive(){return started&&!sim?.player?.reaction?.train&&(firstPerson||Boolean(interaction?.reading))&&!aerialView&&!cityView&&!viewOverride&&!switchShot.active&&!fitting&&!atmTerminal?.active;}
function phoneCameraActive(){return phone?.open && phone.screen==='camera';}
// Trying clothes on in a shop. `tryOnLook` is the design the player's body is drawn with while a piece is being looked
// at (their own with that piece in it), or null. `fitting` is the camera's part in it, `{slot, turn, fresh}`: which part
// of them is being chosen, how far round them the camera has been turned, and whether it has only just come round.
let tryOnLook=null, fitting=null, streetLitter=null, streetScans=null, streetSites=null;
// For each part: how high on the body the camera looks (a share of their height), how far back it stands (the same), and
// how much it rises for each metre it stands back.
const FITTING={top:[.68,.8,.06],bottom:[.32,.95,.08],shoes:[.07,.5,.4],bag:[.6,.85,.06]};
const fittingEye=new THREE.Vector3(),hairFocus=new THREE.Vector3(),hairOrbit=new THREE.Vector3();
function nearbyATM(){
  const room=sim.room;
  if(room?.style!=='bank' || sim.player.mode!=='walk' || sim.seat || sim.ending)return null;
  const {a,b}=roomLocal(room,sim.player.x,sim.player.z);
  let nearest=null,reach=1.65;
  for(const thing of room.things){
    if(thing.shape!=='branchATM' && thing.shape!=='cashMachine')continue;
    const distance=Math.hypot(a-thing.a,b-thing.b);
    if(distance<reach){nearest=thing;reach=distance;}
  }
  return nearest;
}
/** What the player is standing at in a shop: the changing room, a piece on a rail or a table (its number), or neither. */
function shopSpot(){
  const room=sim.room;
  if(!room?.things || (room.core && Math.abs(sim.player.y-room.floor)>.5))return null;
  if(sim.shopping.charges(room.place)>0 && sim.shopping.atRegister(room.place))return null;
  return displayInReach(room,sim.player,yaw);
}
// The clothes a character was made with were never bought, so no shop's list has them. The first time one of them is
// changed for something else it is noted here, by slot, and a changing room offers it back as "What you came with".
const WARDROBE_KEY='nyc-after-hours-wardrobe-v1';
function firstClothes(){try{return JSON.parse(localStorage.getItem(WARDROBE_KEY))||{};}catch{return {};}}
function keepFirstClothes(look,item){
  if(!item.design||!['top','bottom','shoes','bag'].includes(item.slot))return;
  const kept=firstClothes();
  if(kept[item.slot]||ownedWearables(sim).some(other=>other.slot===item.slot&&wearing(look,other)))return;
  kept[item.slot]=Object.fromEntries(Object.keys(item.design).map(key=>[key,look[key]??null]));
  try{localStorage.setItem(WARDROBE_KEY,JSON.stringify(kept));}catch{/* a browser that keeps nothing: they keep what they have on */}
}
function wearPurchase(item){
  const look=sessionAppearance || loadPerson();
  keepFirstClothes(look,item);
  const next=fittedLook(look,item);
  if(onlineLobby?.joined){
    account.wear(next,item.slot==='hair'?'haircut':undefined).catch(error=>announce(error.message));return;
  }
  sessionAppearance=savePerson(next)?null:next; dressPlayer();
}
/** How far a camera can stand from the player in a room, on the side `view` (radians) looks from, before a wall or a tall fixture would cover it: `most` metres at best. */
function roomStandBack(room,view,height,most){
  const sin=Math.sin(view),cos=Math.cos(view),db=sin*room.nx+cos*room.nz,da=-(sin*room.tx+cos*room.tz)-(room.skew||0)*db;
  const pad=.16,b=Math.max(pad,room.b);
  roomSightline.origin.set(room.a,height,b);roomSightline.direction.set(da,0,db).normalize();
  roomBounds.min.set(-room.width/2+pad,0,pad);roomBounds.max.set(room.width/2-pad,3,room.depth-pad);
  const reach=()=>Math.hypot(roomHit.x-room.a,roomHit.z-b);
  let back=roomSightline.intersectBox(roomBounds,roomHit)?Math.min(most,reach()):0;
  for(const t of room.things){
    if(t.y+t.h<height-pad||t.y>height+pad)continue;
    roomBounds.min.set(t.a-t.w/2-pad,t.y-pad,t.b-t.d/2-pad);roomBounds.max.set(t.a+t.w/2+pad,t.y+t.h+pad,t.b+t.d/2+pad);
    if(roomBounds.containsPoint(roomSightline.origin))return 0;
    if(roomSightline.intersectBox(roomBounds,roomHit))back=Math.min(back,reach());
  }
  return back;
}
/** The camera while something is being tried on: in front of the player, on the part of them being chosen, inside the room. */
function updateFittingCamera(p,dt){
  if(fitting.slot==='hair'){updateHaircutCamera(p,dt);return;}
  const room=sim.room,tall=playerBody?.rig.height||PLAYER_LOOK.height||1.76,[at,away,rise]=FITTING[fitting.slot]||FITTING.top;
  const floor=roomGroup?.userData.floorY??p.y??0,height=tall*at+(p.y??floor)-floor,want=tall*away;
  const standBack=turn=>room?roomStandBack(room,p.angle+turn+Math.PI,height,want):want;
  if(fitting.fresh){
    // Straight in front of them if there is room to stand there; otherwise from whichever side has the most.
    let best=0,space=-1;
    for(const turn of [0,.7,-.7,1.4,-1.4,2.2,-2.2,Math.PI]){
      const back=standBack(turn);
      if(back>space+.05){space=back;best=turn;}
      if(back>=want-.02)break;
    }
    fitting.turn=best;
  }
  const view=p.angle+fitting.turn+Math.PI,back=Math.max(.3,standBack(fitting.turn)),sin=Math.sin(view),cos=Math.cos(view);
  fittingEye.set(p.x-sin*back,floor+height+back*rise,p.z-cos*back);
  if(fitting.fresh)camera.position.copy(fittingEye);else camera.position.lerp(fittingEye,1-Math.exp(-dt*8));
  fitting.fresh=false;
  camera.lookAt(p.x,floor+height,p.z);
  // Where it cannot stand as far back as it would like, it takes in the same picture with a wider lens.
  camera.near=.025;camera.fov=clamp(2*Math.atan(Math.tan(22*Math.PI/180)*want/back)*180/Math.PI,44,78);camera.updateProjectionMatrix();
  chaseHeight=null;chaseEyeOffset=null;snapChase=true;
}

function updateHaircutCamera(p,dt){
  const room=sim.room,tall=playerBody?.rig.height || PLAYER_LOOK.height;
  if(playerBody?.mesh.visible)playerBody.eyePosition(hairFocus);
  else hairFocus.set(p.x,p.y+tall-.12+seatEyeOffset(sim.seat,tall),p.z);
  // Orbit through the head centre, slightly below the eyes, with the shoulders in frame.
  hairFocus.x-=Math.sin(p.angle)*.065;hairFocus.z-=Math.cos(p.angle)*.065;
  hairFocus.y-=.085*tall/1.76;
  const want=tall*.71;
  function reach(turn){
    const a=p.angle+turn,tilt=fitting.tilt;
    hairOrbit.set(Math.sin(a)*Math.cos(tilt),Math.sin(tilt),Math.cos(a)*Math.cos(tilt));
    return Math.max(.025,roomRayDistance(room,hairFocus,hairOrbit,want+.055)-.055);
  }
  if(fitting.fresh){
    let best=0;
    for(const turn of [0,.45,-.45,.9,-.9,1.5,-1.5,2.3,-2.3,Math.PI]){
      const back=reach(turn);
      if(back>best+.015){fitting.turn=turn;best=back;}
      if(back>=want-.02)break;
    }
    fitting.angle=fitting.turn;fitting.fresh=false;
  }
  fitting.angle=THREE.MathUtils.damp(fitting.angle,fitting.turn,16,dt);
  const back=reach(fitting.angle);
  camera.position.copy(hairFocus).addScaledVector(hairOrbit,back);
  camera.lookAt(hairFocus);camera.near=.018;
  const rect=$('haircut-view').getBoundingClientRect(),w=rect.width||innerWidth,h=rect.height||innerHeight;
  const halfHeight=tall*Math.max(.235,.19*h/w);
  camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.min(1.45,halfHeight/back)*innerHeight/h));
  // Put the portrait in the middle of the area left open by the style list.
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth-w)/2-rect.left,(innerHeight-h)/2-rect.top,innerWidth,innerHeight);
  chaseHeight=null;chaseEyeOffset=null;snapChase=true;
}
function streetTargets(){
  if(onlineCity?.replica)return onlineCity.actors;
  return bikeTraffic ? sim.bystanders.concat(bikeTraffic.riders.filter(r=>!r.abandoned)) : sim.bystanders;
}
function alarmStreet(at,reach,chance,options={}){
  if(onlineCity?.replica)return 0;
  const bystanders=streetTargets().filter(actor=>actor!==at && !actor.crash);
  return crowd?.alarm(at.x,at.z,reach,chance,{y:at.y,time:sim.elapsed,bystanders,...options});
}
function meleeTarget(){
  const p=sim.player, person=crowd?.meleeTarget(p,streetTargets(),sim.elapsed);
  const officer=sim.police.meleeTarget(p.x,p.z,p.angle,p.y);
  if(!officer || (person && Math.hypot(person.x-p.x,person.z-p.z)<Math.hypot(officer.x-p.x,officer.z-p.z)))return person;
  return officer;
}
// Another player within reach and in front, as a punch or a kick looks for anyone on the street.
function rivalInReach(){
  if(!onlineLobby?.joined || pickup?.active)return null;
  const p=sim.player,fx=Math.sin(p.angle),fz=Math.cos(p.angle);
  let best=null,reach=1.85;
  for(const rival of onlineLobby.targets){
    const dx=rival.x-p.x,dz=rival.z-p.z,gap=Math.hypot(dx,dz);
    if(rival.seated || gap>reach || gap<.01 || Math.abs((rival.y??p.y)-p.y)>1.3 || (dx*fx+dz*fz)/gap<.2)continue;
    best=rival;reach=gap;
  }
  return best;
}
/** Whoever a blow thrown now would be meant for: the nearest of the people on the street, the police and the other players. */
function strikeTarget(){
  if(sim.room)return indoorTarget(sim);
  const p=sim.player,local=meleeTarget(),rival=rivalInReach();
  if(!rival || local && Math.hypot(local.x-p.x,local.z-p.z)<=Math.hypot(rival.x-p.x,rival.z-p.z))return local;
  return rival;
}
function resolveMelee(event) {
  const {action,x,y,z,angle,low}=event, kick=event.kind==='kick';
  if(event.propId!=null){
    sim.strikeProp(event);
    return;
  }
  if (event.vehicleId!=null) {
    if (sim.strikeVehicle(event,5)) audio.effect(event.roof?'roofStomp':'panelHit',event,.7,19);
    return;
  }
  const target=action?.point && action.touched!==false && !action.target?.guest ? action.target : null;
  if (target && !sim.player.reaction && !sim.ending) {
    const heavy=kick || action.heavy;
    if(target.onlinePeer){
      // Another player takes the blow in their own game (lobby.js).
      onlineLobby.hit(target.onlinePeer,'strike',Math.round(angle*100)/100,heavy?1:0,'');sim.assault(target.x,target.z,target);
      audio.effect(heavy?'heavyHit':'bodyHit',target,.62,17);return target;
    }
    if(target.sceneId && onlineCity?.replica){
      work.rememberHarm(target,'attack');
      onlineLobby.contact(['strike',target.sceneId,angle,0,'']);sim.assault(target.x,target.z,target);
      audio.effect(heavy?'heavyHit':'bodyHit',target,.62,17);return target;
    }
    if (sim.police.strike(x,z,angle,heavy?1.5:1,y,low,target,action.timing.reaction,action)) {
      audio.effect(heavy?'heavyHit':'bodyHit',target,.62,17);
      alarmStreet(event,8,.75,{kind:'fight'});
      return target;
    }
    if(sim.room){
      if(work.disputes.impact(target,action)){
        work.rememberHarm(target,'attack');
        audio.effect(heavy?'heavyHit':'bodyHit',target,.62,17);
        return target;
      }
      return;
    }
    const hit=crowd.strike(x,z,angle,{target,power:heavy?2:1,impact:sim.fitness.impact*(action.transfer??1),low,clip:event.clip,y,
      momentum:Math.max(0,action.momentum),bystanders:streetTargets(),time:sim.elapsed});
    if (hit) {
      audio.effect(heavy?'heavyHit':'bodyHit',hit,.62,17);
      blowLanded(hit);
      return target;
    }
  }
  if (!sim.room && !low && sim.strikeVehicle(event,kick?5:3)) audio.effect('panelHit',event,kick ? .7:.55,19);
}
let grabbedPerson=null, menuGrapple=false, shoulderSide=1;
let lockedPerson=null, queuedStrike=null, wheelSelection=null, wheelOpened=0, wheelChanged=false;
function streetControls(allowPhone=false){
  return Boolean(started && bootReady && sim && !paused && !traveling && !cityView && !aerialView && !mapOpen &&
    !subwayVisit && !sim.busPassenger && !sim.ferry?.ride && !sim.fishing?.active && !sim.workout.active && !pickup?.active && !viewOverride && !switchShot.active && !sim.ending && !atmTerminal?.active && (allowPhone || !phone?.open) && !interaction?.open);
}
function activeHeadlightCar() {
  if (streetControls() && sim.player.mode==='drive' && !sim.vehicle?.destroyed) return sim.vehicle;
  return null;
}
let flashingHeadlightCar = null;
function selectWheel(slot){
  wheelSelection=slot;
  $('wheel-fists').setAttribute('aria-pressed',String(slot===0));
  $('wheel-pistol').setAttribute('aria-pressed',String(sim.weaponSlots[slot]==='pistol'));
}
function selectLoadout(slot){
  if(streetControls())sim.equipSlot(slot);
}
// Whoever the player has turned to: a fight if blows have been thrown, if they have squared up, or if it is another player.
let lastStrikeAt=-Infinity, socialRows=[], socialReadyAt=0, spokeTo=null;
const isOfficer=person=>sim.police.officers.includes(person) || sim.police.fieldOfficers.includes(person);
function fightingFocus(person){
  return Boolean(person.venueDuel?.phase==='inside' || person.onlinePeer || sim.player.swing || sim.elapsed-lastStrikeAt<4 || crowd?.hostile(person) || isOfficer(person) && sim.police.stars>=2);
}
/** The prompts for whoever is focused, drawn in the corner of the screen (hud.js). */
function updateSocial(){
  const person=lockedPerson, p=sim.player;
  hud.stepExchange(sim,audio,streetControls() && !p.armed);
  input.socialActive=false;
  if(!person || person.onlinePeer || grabbedPerson || p.armed || p.mode!=='walk'){socialRows=hud.social(null);return;}
  const officer=isOfficer(person);
  socialRows=hud.social({officer,hostile:Boolean(person.venueDuel?.phase==='inside' || crowd?.hostile(person)),stars:sim.police.stars,pad:input.padAim,
    more:!officer && canTalkTo(person),...(officer?{title:'Officer'}:work.focusAbout(person))});
  input.socialActive=socialRows.length>0;
}
/** Say it: a greeting, a taunt, a word to calm them or one to rile them. */
function socialAct(kind,person){
  if(kind==='more'){
    if(!canTalkTo(person))return;
    hud.stopExchange();
    if(sim.room)work.talkWith(person);else work.street('',person);
    return;
  }
  if(sim.elapsed<socialReadyAt)return;
  socialReadyAt=sim.elapsed+.9;
  spokeTo=person;
  if(isOfficer(person)){
    const {result,line}=sim.police.social(person,kind);
    if(line)hud.exchange(sim,person,{name:'Officer',text:line},audio,PLAYER_LOOK);
    const notice={letsGo:'The officer lets it go.',refuses:'The officer is not having it.',stops:'You are being stopped.',escalates:'That made it worse.'}[result];
    if(notice)announce(notice);
    return;
  }
  const turn=work.quickTurn(person,kind);
  if(turn)hud.exchange(sim,person,turn,audio,PLAYER_LOOK);
}
function respondToPlayer(person,kind,ctx){
  const p=sim.player,collection=sim.shopping.collection;
  if(person.dead || person.gone || person.reaction || person.escape)return 'ignores';
  if(person.calling?.active)return 'busy';
  const threat=kind==='intimidate';
  if(threat)sim.reputation.harm('threat',sim.elapsed);
  if(collection?.actor===person && collection.stage!=='back'){
    if(threat)collection.basket.until=sim.elapsed+.65;
    return 'objects';
  }
  const walker=!sim.room && !person.visit && !person.sitting && crowd?.people.includes(person);
  if(walker){
    const action=crowd.hostile(person) && kind==='taunt'?'provoke':kind;
    const result=crowd.social(person,action,p);
    if(result!=='ignores')return result;
    if(!ctx.special)return result;
  }
  // Stationary guests and people at work keep their seat, station and
  // place in a job. Only a free actor can step away or reach for a phone.
  if(threat && ctx.room && !person.serviceOwner && !person.sitting && !person.carry &&
     (ctx.recent?.sharp || ctx.nerve<.23)){
    sim.offence('harassment',{x:p.x,y:p.y,z:p.z,localResponse:true,roomView:sim.doorway,
      witnessReport:true,reporter:person,message:'Staff reported a threat.'});
  }
  return threat || kind==='taunt'?'objects':'greets';
}
function meleeFocus(controls){
  const p=sim.player;
  if(!streetControls() || !input.focusing || p.armed || p.mode!=='walk' || p.reaction || p.move || wheelSelection!==null){
    lockedPerson=null;spokeTo=null;return;
  }
  const eligible=a=>a && !a.gone && !a.dead && !(a.hp<=0 || a.health<=0 || a.absentUntil>sim.elapsed || a.downUntil>sim.elapsed)
    && guestReady(a) && (!a.escape || a.venueDuel?.phase==='inside') && Math.abs((a.y??p.y)-p.y)<1.4 && Math.hypot(a.x-p.x,a.z-p.z)<7 &&
    (sim.room?roomHasSight(sim.doorway,p,a):sim._hasSight(p,a));
  const actors=sim.room?[...roomOccupants(sim.doorway),...sim.police.officers.filter(a=>a.room===sim.doorway)]:
    [...(crowd?.people||[]),...streetTargets(),...(sim.shopping.collection?[sim.shopping.collection.actor]:[]),...sim.police.officers,...sim.police.fieldOfficers,...(onlineLobby?.joined ? onlineLobby.targets.filter(rival=>!rival.seated) : [])];
  if(!actors.includes(lockedPerson) || !eligible(lockedPerson)){
    lockedPerson=null;
    // The next button may be a reply. Don't address a different person
    // just because the speaker walked out of earshot or behind a wall.
    if(spokeTo){
      if(actors.includes(spokeTo) && eligible(spokeTo))lockedPerson=spokeTo;
      else return;
    }
  }
  if(!lockedPerson){
    let best=Infinity;
    camera.getWorldDirection(cameraForward);
    const heading=Math.atan2(cameraForward.x,cameraForward.z);
    for(const a of actors){
      const dx=a.x-p.x,dz=a.z-p.z,d=Math.hypot(dx,dz);
      // Near enough to turn to and speak to (social-focus.js). A blow still needs arm's length.
      if(d>6 || !d)continue;
      const aggressor=a.venueDuel?.phase==='inside' && d<3.4;
      const cosine=(dx*Math.sin(heading)+dz*Math.cos(heading))/d,score=d+2*(1-cosine)-(aggressor?6:0);
      if((cosine>.25 || aggressor) && score<best && eligible(a)){lockedPerson=a;best=score;}
    }
  }
  if(lockedPerson){
    controls.aimYaw=Math.atan2(lockedPerson.x-p.x,lockedPerson.z-p.z);
    if(!sim.seat && !p.move && !p.swing)p.angle=controls.aimYaw;
    // Fists come up for a fight. Turned to somebody to speak to them, the hands stay down.
    if(fightingFocus(lockedPerson))p.guard=Math.max(p.guard||0,.15);
    yaw=controls.aimYaw;
  }
}
function weaponControls(){
  return Boolean(sim?.player.armed && sim.weaponReady && !sim.doorway?.take && wheelSelection===null && streetControls());
}
function focusedAim(){return input.aiming && !sim.seat;}
// The pistol is pointed only while it is being aimed, and for a moment around each shot. The rest of the time it is carried
// at the side, and whoever holds it faces the way they are going and walks, jogs and runs as they would without it.
const RAISED_AFTER_SHOT=.8;
function gunRaised(){return focusedAim() || fireRequested || sim.elapsed-(sim.player.firedAt??-Infinity)<RAISED_AFTER_SHOT;}
function updatePerspectiveButton(){
  $('perspective-value').textContent=firstPerson?'FIRST PERSON':'THIRD PERSON';
}
const closedAfterIncident = place => work.isClosed(place);
const shopOpen = place => !closedAfterIncident(place) && (pizzaShift?.state?.venue.id===place.id || isOpen(place.kind,gfx.hours,place));
const cafeQuestions=createCafeQuestions();
function atShopCounter(){
  return Boolean(sim.room)&&sim.room.staff.some(spot=>Math.hypot(spot.a-sim.room.a,spot.b-sim.room.b)<2.6);
}

function concertHere(){
  if(!sim.room?.finish?.recital || (!sim.seat && atShopCounter()))return null;
  return sim.doorway?.group?.userData?.recital?.program;
}

function openGarage(place, index=0) {
  const rows=shopRows(place.kind,sim.vehicle);
  for(const row of rows)row.disabled=row.price===null;
  interaction.openList(placeName(place),rows,(row,i)=>{
    if(sim.garage(place.kind,row.job,row.color??row.choice))saveProgress(placeName(place));
    openGarage(place,i);
  },{cash:sim.cash,index,available:()=>shopHere===place&&Boolean(sim.vehicle)});
}

function finishSubway(){
  if(!subwayVisit)return;
  subwayVisit.dispose();subwayVisit=null;sim.subway=null;
  storefronts?.visitStation(null);
  if(sim.doorway?.stationShop)sim.doorway=null;
  subwayStairs.openings.cabinAt(null);previewPortal=null;subwayView.root.visible=false;
  stairHere=null;chaseHeight=null;chaseEyeOffset=null;snapChase=false;
}

function startSubway(entrance){
  if(subwayVisit||!subway?.table.platforms[entrance.stop]||entrance.entry===false)return;
  if(aerialView)setView('street');
  subwayView ||= subway.preview(scene);
  subwayView.root.visible=true;
  sim.doorway=null;
  subwayVisit=subway.visit(entrance,transitNow(false),{
    $,interaction,sim,view:subwayView,heightAt:groundHeight,hubSite:subwayStairs.oculus,
    stairSurface:(x,z)=>subwayStairs.surfaceAt(x,z),
    resolveExit(station,stop){
      if(station===entrance.station && stop===entrance.stop && station.exits?.some(e=>e[0]===entrance.source.x && e[1]===entrance.source.z))return entrance;
      const exits=station.exits||station.entrances;
      const same=exits.filter(e=>e[3]===stop),choices=same.length?same:exits;
      const [x,z,kind,platform]=choices.reduce((a,b)=>Math.hypot(a[0]-station.x,a[1]-station.z)<Math.hypot(b[0]-station.x,b[1]-station.z)?a:b);
      return subwayStairs.portals.find(e=>e.station===station && e.source.x===x && e.source.z===z && e.kind===kind)
        || subwayStairs.resolve({x,z,kind,stop:platform,station},subway);
    },
    turnCamera:delta=>{yaw+=delta;},chime:()=>audio.trainDoors(),tapped:()=>audio.fareTap(),pay:(label='Transit fare')=>saveProgress(label),
    reply:(actor,line)=>{announce('“'+line+'”');audio.reply(actor,line);},
    exit:()=>{const name=subwayVisit.hall?'World Trade Center · Oculus':subwayVisit.journey.station.name;finishSubway();announce(name+' · Street exit');}
  });
  sim.subway=subwayVisit;
}

// Detect the open end of the actual street model in the player's direction
// of travel. Crossing sideways on the sidewalk never opens a station.
function enterSubwayOnFoot(controls){
  const p=sim.player;
  if(subwayVisit||!subway||p.mode!=='walk'||p.move||p.reaction||sim.room||sim.seat||sim.ending||interaction?.open)return;
  for(const e of subwayStairs.portals){
    const dx=p.x-e.x,dz=p.z-e.z;
    if(Math.abs(dx)>3||Math.abs(dz)>3||e.entry===false)continue;
    const s=Math.sin(e.angle),c=Math.cos(e.angle),along=dx*s+dz*c;
    if(controls.moveX*s+controls.moveZ*c<.15 || Math.abs(dx*c-dz*s)>(e.oculus?1.74:.54))continue;
    const stair=e.kind===0;
    if(along<(stair?-2.13:-.18)||along>(stair?2.15:.55))continue;
    const level=subwayStairs.surfaceAt(p.x,p.z)?.elevation??e.y;
    if(Math.abs(p.y-level)<.65){startSubway(e);break;}
  }
}

let usePress=null,containerTosses=null;
function looseContainers(){
  return containerTosses??=createContainerTosses(scene,ROOM_LAYER,
    (x,z,y)=>streetSurface(x,z,{mode:'walk',referenceHeight:y})?.elevation??groundHeight(x,z),
    (x,y,z)=>sim.isBlocked(x,z,.04,{ignoreWater:true,baseHeight:y,height:.05}),
    (at,full,material)=>{
      if(material){
        const glass=material==='glass';
        audio.effect(glass?'glassClink':'plate',at,glass?.42:.65,11,true);
        audio.effect('glassBreak',at,glass?.54:.26,glass?20:14,true);
        return;
      }
      audio.effect('paper',at,.22,6,true);
      if(full)audio.effect('water',at,.18,7,true);
    });
}
function canUseServing(){
  const p=sim?.player;
  return streetControls() && p.mode==='walk' && !p.armed && !p.move && !p.reaction && !p.swing &&
    !sim.seat?.leaving && !courierBag(sim.mission) && !document.hidden;
}
function updateUsePress(){
  if(!usePress)return;
  const {meal,touch}=usePress;
  const held=touch?input.touch.has('useItem'):input.keys.has(usePress.key);
  if(!held || !canUseServing() || sim.shopping.eating!==meal){usePress=null;return;}
  if(performance.now()-usePress.start>=400){
    sim.shopping.finishServing(meal);usePress=null;saveProgress();
  }
}

function action(name,event) {
  if(name==='hornRelease'){audio.releaseHorn();return;}
  if(!sim)return;
  if(account?.open)return;
  if(sim.workout.active && !paused && !traveling && !mapOpen && !interaction?.open){
    if(['interact','psInteract','fight','fire'].includes(name)){sim.workout.tap();return;}
    if(['pause','shop','vehicle'].includes(name)){sim.workout.stop();return;}
    if(name==='weaponOpen')return false;
    if(!['nextCamera','perspective','view','camera'].includes(name))return;
  }
  if(sim.fishing?.active && !paused && !mapOpen && !traveling && !cityView && !interaction?.open && !phone?.open){
    if(name==='interact'||name==='psInteract'){sim.fishing.press();return;}
    if(name==='shop'){sim.fishing.changeBait();return;}
    if(name==='vehicle'){sim.fishing.pack();return;}
    if(name==='weaponOpen')return false;
    if(!['pause','map','camera','cash','status','nextCamera','perspective','view'].includes(name))return;
  }
  if(pickup?.active){
    if(name==='status'){pickup.toggleControls();return;}
    if(name==='pause' || name==='vehicle'){pickup.leave();input.clear();snapChase=true;}
    if(name!=='nextCamera' && name!=='camera')return;
  }
  if(name==='interact' && streetControls() && !interaction?.open && sim.police.encounters?.intervene(yaw))return;
  // Turned to somebody (hold focus): the first two prompts and the longer menu.
  if(socialRows.length && lockedPerson && streetControls() && !interaction?.open){
    const row=name==='interact'?socialRows[0]:name==='taunt'?socialRows[1]:
      socialRows.find(r=>r.action===(name==='shop'?'more':name==='intimidate'?'intimidate':null));
    if(row){socialAct(row.action,lockedPerson);return;}
  }
  if(name==='taunt' || name==='intimidate' || spokeTo && input.focusing && !lockedPerson && (name==='interact' || name==='shop'))return;
  if(name==='interact' && !interaction?.open){
    const court=pickupCourt();
    if(court){openPickup(court);return;}
  }
  if($('lobby-dialog')?.open){if(name==='pause'){event?.preventDefault?.();$('lobby-dialog').close();}return;}
  if(atmTerminal?.active){
    if(name==='pause')atmTerminal.close();
    return;
  }
  if(name==='tossEmpty'){
    if(!canUseServing() || wheelSelection!==null)return;
    const key=sim.shopping.tossEmpty(sku=>ownership?.placed().get(sku)||0);if(!key)return;
    const p=sim.player,angle=p.angle;
    const origin=new THREE.Vector3(p.x-.16*Math.cos(angle),p.y+(sim.seat ? .76 : 1.1),p.z+.16*Math.sin(angle));
    if(playerBody?.mesh.visible){
      const hand=playerBody.bones[playerBody.rig.index.get('hand_l')];
      hand.localToWorld(origin.fromArray(gripOffsetFor(playerBody.rig,key)));
    }
    looseContainers().toss(key,origin,angle,sim.room);saveProgress();return;
  }
  if(name==='useItem'){
    usePress=null;
    if(!canUseServing())return;
    const serving=sim.shopping.usableServing((place,amount,tender)=>work.sale(place,amount,tender));
    if(serving?.start()){
      usePress={meal:sim.shopping.eating,touch:event?.pointerId!=null,key:event?.code,start:performance.now()};saveProgress();
    }
    return;
  }
  if(name==='weaponSlot'){
    if(!streetControls() || !sim.weaponSlots[event.slot])return;
    if(wheelSelection===null)selectLoadout(event.slot);
    else {wheelChanged=true;selectWheel(event.slot);}
    return;
  }
  if(name==='weaponOpen'){
    if(!streetControls() || !sim.weaponReady)return false;
    if(wheelSelection===null){
      selectWheel(sim.equippedSlot);wheelOpened=performance.now();wheelChanged=false;
      $('wheel-fists').querySelector('kbd').textContent=event?.fromPad?'←':'0';
      $('wheel-pistol').querySelector('kbd').textContent=event?.fromPad?'→':String(sim.weaponSlots.indexOf('pistol'));
      $('weapon-wheel').hidden=false;
    }
    return true;
  }
  if(name==='weaponClose' || name==='weaponCommit' || name==='weaponCancel'){
    if(wheelSelection!==null && name==='weaponCommit')selectLoadout(wheelSelection);
    if(wheelSelection!==null && name==='weaponClose')
      selectLoadout(!wheelChanged && performance.now()-wheelOpened<190 ? (sim.player.armed?0:sim.lastWeaponSlot) : wheelSelection);
    wheelSelection=null;$('weapon-wheel').hidden=true;return;
  }
  if(wheelSelection!==null){
    if(name==='wheelCycle'){wheelChanged=true;selectWheel((wheelSelection+1)%sim.weaponSlots.length);}
    else if(['pistol','wheelPistol','unarmed','wheelUnarmed'].includes(name)){wheelChanged=true;selectWheel(name==='pistol'||name==='wheelPistol'?sim.weaponSlots.indexOf('pistol'):0);}
    else if(name==='pause')action('weaponCancel');
    return;
  }
  if(name==='unarmed' || name==='pistol'){selectLoadout(name==='pistol'?sim.weaponSlots.indexOf('pistol'):0);return;}
  if(name==='psInteract'){
    if(subwayVisit || sim.busPassenger)name='interact';
    else if(sim.player.mode!=='walk')name='vehicle';
    else {
      const hint=interactionPrompt();
      name=hint?.key==='F'?'vehicle':!hint && (standHere || shopHere || sim.room)?'shop':'interact';
    }
  }
  if(name==='tripInteract'){
    if(tripAction(sim) || sim.canDropPaper())action('interact',event);
    return;
  }
  if(name==='vehicleMenu'){
    if(sim.player.mode==='drive' && streetControls())interaction.openList('Vehicle controls',[
      {name:'Cycle headlights',id:'lights'},{name:'Camera perspective',id:'nextCamera'}],row=>action(row.id));
    return;
  }
  if(name==='interactionMenu'){
    if(interaction?.open){interaction.close();return;}
    if(!streetControls(true))return;
    const entries=[['Map','map'],['Inventory','inventory'],['Nearby interactions','shop'],['Delivery job','job'],['Skateboard','skate'],['Camera perspective','nextCamera'],['City views','view']];
    if(sim.player.mode==='walk' && !phone?.open && !sim.room && !sim.seat){
      if(sim.player.armed)entries.push(['Switch aiming shoulder','shoulder']);
      else if(meleeTarget())entries.push(['Grab nearby pedestrian','grapple']);
    }
    if(sim.player.mode==='skate')entries.push(['Set skate session marker','skateMark']);
    if(sim.skateMarker && ['walk','skate'].includes(sim.player.mode))entries.push(['Retry skate line','skateRetry']);
    if(sim.player.mode==='drive')entries.splice(1,0,['Vehicle controls','vehicleMenu']);
    interaction.openList('Interaction menu',entries.map(([name,id])=>({name,id})),row=>action(row.id,{fromMenu:true}));
    return;
  }
  if(name==='nextCamera'){
    if(!started || paused || mapOpen || traveling)return;
    if(cityView || aerialView){setView('street');return;}
    if(cabinAim.raised){switchPerspective();return;}
    if(firstPerson || subwayVisit || sim.busPassenger){farCamera=false;switchPerspective();}
    else if(!farCamera)action('camera');
    else switchPerspective();
    return;
  }
  if(name==='lightOrReload')name=sim.player.armed?'reload':'light';
  if(name==='status'){
    if(started&&!paused&&!traveling&&bootReady&&!cityView&&!mapOpen&&!sim.ending){
      hud.showStatus(sim.cash,sim.health,phoneBank.checking/100);
      // The same press brings up, or puts away, the controls for what the player is doing.
      hud.toggleControls(input.lastDevice);
    }
    return;
  }
  if($('pause-dialog').open&&!$('sources-dialog').open&&(name==='heavy'||name==='interact')){showPauseTab(pauseTab+(name==='interact'?1:-1),true);return;}
  if(interaction?.open){
    if(name==='pause'||name==='shop'||name==='inventory'){interaction.close();return;}
    if(name==='map')interaction.close();
    else if(name!=='phone')return;
  }
  if(!mapOpen && !paused && !traveling && !switchShot.active && !sim.ending && !cityView){
    if(name==='interact' && (sim.ferry?.ride || sim.ferry?.near())){
      const before=sim.ferry.ride;
      sim.ferry.use();
      if(!before && sim.ferry.ride){yaw=sim.ferry.ride.ship.angle;pitch=.22;}
      return;
    }
    if(name==='shop' && sim.ferry?.ride){sim.ferry.useSeat();return;}
    if(name==='interact' && streetControls() && !lockedPerson && sim.fishing?.start(yaw))return;
  }
  if(sim.ferry?.ride && !['pause','map','cash','phone','inventory','camera','view','perspective'].includes(name))return;
  if(sim.busPassenger && name==='interact'){
    if(!mapOpen&&!paused&&!traveling)sim.busPassenger.interact();
    return;
  }
  if(sim.busPassenger && name==='shop'){
    if(mapOpen || paused || traveling)return;
    if(sim.busPassenger.useSeat())return;
    const driver=nearbyBusDriver();
    if(driver)work.street('',driver);
    return;
  }
  if(sim.busPassenger && !['pause','map','cash','phone','inventory'].includes(name))return;
  if(subwayVisit && !sim.room && (name==='interact'||name==='shop')){
    if(!mapOpen&&!paused&&!traveling&&!sim.ending){
      if(name==='shop')subwayVisit.walkOut();else subwayVisit.interact();
    }
    return;
  }
  if(subwayVisit && !['pause','map','cash','phone','inventory'].includes(name) && !(sim.room && ['shop','interact'].includes(name)))return;
  if(name==='map') { if(started&&!paused&&!traveling&&bootReady){phone?.setOpen(false);if(subwayVisit&&!mapOpen){gameMap.setPlayer(sim.player);gameMap.transit.setActive(true);}gameMap?.toggle();}return; }
  if(name==='pause'){
    if(!started)return;
    // Escape also dismisses native dialogs by default, including one just opened here.
    event?.preventDefault?.();
    if($('sources-dialog').open)$('sources-dialog').close();
    else if(mapOpen)gameMap.setOpen(false);
    else if(phone?.open)phone.setOpen(false);
    else togglePause();
    return;
  }
  if(name==='shop' && sim.player.mode==='passenger')name='driverSpeed';
  if(name==='shop'&&(!started||paused||traveling||!bootReady||cityView||mapOpen))return;
  if(name==='inventory'){
    if(started && bootReady && !paused && !traveling && !mapOpen && !cityView)openInventory({$,sim,interaction,sale:(place,amount,tender)=>work.sale(place,amount,tender),save:saveProgress});
    return;
  }
  if(name==='interact' && (sim.room?.place.kind==='pizza' || pizzaShift?.active)){
    if(!streetControls())return;
    if(!tripAction(sim) && pizzaShift.interact())return;
  }
  if((name==='shop'||name==='interact')&&sim.room?.finish?.hotel&&streetControls()&&(!sim.seat||sim.seat.bed)){
    if(hotelStays.interact(name==='shop'))return;
  }
  if((name==='shop'||name==='interact') && sim.room?.finish?.fitness && streetControls() &&
    !lockedPerson && gym.interact(name==='shop',name==='interact' && nearestSeat()))return;
  if(name==='shop'&&sim.room?.guestRoom)return;
  if(name==='shop' && streetControls() && phone?.outing?.kind==='home' && phone.joinOuting())return;
  if((name==='shop' || name==='interact' && sim.player.mode==='walk') && !sim.seat &&
    started && bootReady && !paused && !traveling && !cityView && !mapOpen && (propertyLife?.here || propertyLife?.active)){
    if(name==='interact' && propertyLife.active){
      const seat=nearestSeat();
      if(seat && sim.sit(seat))return;
    }
    if(propertyLife.interact(name==='interact'))return;
  }
  if((name==='shop'||name==='interact') && streetControls() && sim.shopping.outsideCheck()){
    if(sim.shopping.payOutside())saveProgress('Restaurant check');
    return;
  }
  if(name==='shop' && phone?.joinOuting())return;
  if(name==='shop'&&sim.room) {
    if(sim.room.place.kind==='library' && streetControls() && interaction.openLibrary(sim,Boolean(playerBody)&&!phoneHand?.amount))return;
    if(concertHere()?.request(sim,interaction))return;
    if(cafeQuestions.ask(sim,figures))return;
    if(openFoodCounter({$,sim,interaction,work,hours:gfx.hours,sale:(place,amount,tender)=>work.sale(place,amount,tender),save:saveProgress}))return;
    // Indoors, at the counter: what the place sells.
    const menu=menuFor(sim.room.place,sim.room);
    const boutique=menu.some(item=>item.sku);
    if(!menu.length)announce('Nothing is sold over the counter here.');
    else if(closedAfterIncident(sim.room.place))announce('This shop is temporarily closed.');
    else if(sim.doorway?.handoff||sim.player.armed)announce('The counter is closed while the clerk is on alert.');
    else if(!boutique&&!atShopCounter())announce('Go up to whoever is serving.');
    else {
      const shop=sim.room.place;
      const available=()=>sim.room?.place===shop && (boutique || atShopCounter()) && !closedAfterIncident(shop) && !sim.doorway?.handoff && !sim.player.armed;
      const order=item=>{
        if(available()&&sim.buy(item,{sale:(place,amount,tender)=>work.sale(place,amount,tender)}))saveProgress(placeName(shop));
      };
      if(boutique) {
        const getLook=()=>sessionAppearance || loadPerson();
        // What the list rests on is worn by the player's own body for as long as it rests there (null puts back their own).
        const tryOn=look=>{tryOnLook=look;dressPlayer();};
        const fit=(slot,turn=0,tilt=0)=>{
          if(!slot)fitting=null;
          else if(fitting?.slot===slot){fitting.turn+=slot==='hair'?turn:turn*1.4;fitting.tilt=clamp(fitting.tilt+tilt,-.30,.55);}
          else fitting={slot,turn:0,tilt:.035,fresh:true};
        };
        const putOn=wearPurchase;
        // At the changing room it is their own clothes; at a piece on a rail, that piece's section; anywhere else, the whole shop.
        const spot=shopSpot();
        if(spot?.changing)changeClothes({sim,interaction,available,getLook,wear:item=>{putOn(item);saveProgress(placeName(shop));},tryOn,fitting:fit,base:firstClothes});
        else browseShop({$,sim,interaction,title:sim.room.name,menu,available,order,getLook,grow:bodyShop,moves,start:spot?.sku||null,fixture:spot?.fixture,
          tryOn,fitting:fit,applyLook:putOn,sale:(place,price,tender)=>work.sale(place,price,tender),save:()=>saveProgress(placeName(shop))});
      } else {
        const rows=menu.map(item=>({item,name:item.name.toUpperCase(),note:'$'+item.price.toFixed(2)}));
        interaction.openList(sim.room.name,rows,({item})=>order(item),{...foodPreviewOptions($),cash:sim.cash,available});
      }
    }
    return;
  }
  if(name==='shop'&&standHere&&sim.player.mode==='walk'&&!sim.player.armed) {
    // At a stand on the sidewalk: what it sells.
    if(marketKind(standHere.kind)){market.open(standHere);return;}
    const place=standHere.place;
    interaction.openList(placeName(place),menuFor(place).map(item=>({item,name:item.name.toUpperCase(),note:'$'+item.price.toFixed(2)})),({item})=>{if(sim.buy(item,{street:true,place}))saveProgress();},{...foodPreviewOptions($),cash:sim.cash,available:()=>standHere?.place===place});
    return;
  }
  if(name==='shop') {
    if(shopHere&&sim.vehicle)openGarage(shopHere);
    else {
      const person=work.pedestrian();
      if(person){if(!person.post)warmStreetModel();work.street('',person);}
    }
    return;
  }
  if(name==='phone') { if(started&&!paused&&!traveling&&bootReady&&!cityView&&!mapOpen)phone?.toggle(event?.fromPad || event?.code || event?.detail===0 ? 'keys' : 'pointer');return; }
  if(name==='shoulder'){
    if(weaponControls() && (event?.fromMenu || focusedAim()))shoulderSide*=-1;
    return;
  }
  if(name==='grapple'){
    if(grabbedPerson || !streetControls())return;
    const p=sim.player,target=lockedPerson || meleeTarget();
    if(sim.ending || sim.room || sim.seat || p.mode!=='walk' || p.armed || p.move || p.swing || p.reaction || !p.grounded || p.water ||
       !target || !crowd?.people.includes(target) || target.reaction || target.gone || target.dead || target.sitting || target.visit ||
       target.state==='down' || Math.hypot(target.x-p.x,target.z-p.z)>.95 || !sim._hasSight(p,target) ||
       !sim.clearStrikePath({limb:'hand'},{x:target.x,y:(target.y??p.y)+1.25,z:target.z}))return;
    menuGrapple=Boolean(event?.fromMenu);grabbedPerson=target;target.grappled=true;target.strikeDue=null;target.once=false;
    p.cover=null;p.velocityX=p.velocityZ=p.speed=0;
    sim.assault(target.x,target.z,target);
    return;
  }
  if(name==='interact' && grabbedPerson && menuGrapple){
    grabbedPerson.grappled=false;grabbedPerson=null;return;
  }
  if(name==='reload'){if(weaponControls())sim.reload();return;}
  if(name==='fire' || (name==='fight' && sim.player.armed)){
    if(weaponControls() && !(sim.player.reloading>0) && !(sim.player.fireWait>0))fireRequested=true;
    return;
  }
  if(name==='fight' || name==='light' || name==='heavy' || name==='heavyMelee') lastStrikeAt=sim.elapsed;
  if(name==='fight' || name==='light' || name==='heavy' || name==='heavyMelee' || name==='cover') {
    if(sim.doorway?.take)return;
    if(!streetControls() || sim.seat || !allowsMelee(sim.room))return;
    const target=grabbedPerson || lockedPerson || strikeTarget();
    if(name==='cover' || name==='heavy' && (!target && !input.focusing || sim.player.armed || sim.player.cover)){
      if(sim.toggleCover() || name==='cover' || sim.player.armed)return;
    }
    if(!sim.player.armed){
      if(grabbedPerson){grabbedPerson.grappled=false;grabbedPerson=null;}
      const p=sim.player,style=(name==='heavy'||name==='heavyMelee')?'heavy':name==='light'?'light':'alternate';
      if(sim.fight(target,style))queuedStrike=null;
      else if(sim.meleeAction && !p.reaction){
        const recovery=p.move ? p.move.T-p.move.t : p.swing;
        // Buffer one press from the delivery of the first strike. Never
        // replay a flurry of clicks after the player regains control.
        const prior=sim.meleeAction;
        if(recovery>0 && recovery<=.39 && sim.elapsed-prior.started>=prior.timing.contact-.065)
          queuedStrike={style,expires:sim.elapsed+recovery+.075};
      }
    }
    return;
  }
  if(name==='draw') {
    if(!streetControls() || !sim.weaponReady)return;
    if(sim.draw()){
      if(!sim.player.armed)shoulderPitch=0;
      sim._say(!sim.player.armed?'Pistol away.':'Pistol equipped.',3);
    }
    return;
  }
  if(mapOpen)return;
  // Not from the title screen: there is no street to look at until the game has been entered.
  if(name==='view' || name==='time'){
    if(event?.code && (!started || !bootReady || paused || traveling || switchShot.active || phone?.open || sim.ending))return;
    if(name==='view'){
      if(started){event?.preventDefault?.();setView(cityView?'street':aerialView?'city':'aerial');}
      return;
    }
    if(gfx){const preset=gfx.nextPreset();updateTimeButton();announce('Time of day: '+preset.label.toLowerCase()+', '+gfx.clock+'.');}
    return;
  }
  if(!started||paused||traveling||!bootReady||cityView)return;
  if(name==='driverSpeed'){
    if(sim.player.mode==='passenger' && !sim.ending && !paused && !mapOpen && !traveling){
      if(sim.takeWheel()){yaw=sim.player.angle;lookIdle=2;return;}
      if(cityRides.whereTo){taxiTalk.show();return;}
      cityRides.toggleHurry();
    }
    return;
  }
  if(name==='stealth'){
    const p=sim.player;if(streetControls() && p.mode==='walk' && p.grounded && !p.move && !p.reaction && !p.water && !sim.seat)p.stealth=!p.stealth;
    return;
  }
  if(name==='skateMark' || name==='skateRetry'){
    if(streetControls() && sim.skateSession(name==='skateRetry')){input.skating=true;headAnchor=undefined;snapChase=true;}
    return;
  }
  if(name==='skate'){
    if(!mapOpen && sim.toggleSkateboard()){input.skating=sim.player.mode==='skate';headAnchor=undefined;}
    return;
  }
  if(name==='cash'){hud.showStatus(sim.cash,null,phoneBank.checking/100);return;}
  if(name==='interact' && sim.player.mode==='bike' && event?.code==='KeyE' && !tripAction(sim) && !sim.canDropPaper()){action('horn');return;}
  if(name==='interact' && !tripAction(sim) && sim.sites.interact(interaction.openList)){
    saveProgress('Parking');return;
  }
  if(name==='interact' && sim.player.mode==='drive' && event && !tripAction(sim) && !sim.canDropPaper()){action('horn',event);return;}
  if(['vehicle','interact','boardCab','takeCab'].includes(name)){
    const vehicleOnly=name!=='interact', resolving=name==='boardCab' || name==='takeCab';
    if(vehicleOnly && (sim.room || sim.seat))return;
    currentInteractPrompt=null;
    if(!vehicleOnly && sim.toggleEscape())return;
    if(!vehicleOnly && interactWithTrip(sim))return;
    if(!vehicleOnly && sim.dropPaper()){audio.effect('paper',sim.player,.4,9);return;}
    if(resolving && sim.player.mode!=='walk')return;
    if(sim.player.mode==='skate'){sim.toggleSkateboard();return;}
    if(sim.player.cabinWater){sim.interact();return;}
    if(sim.player.mode==='passenger'){
      if(sim.player.onlineRide)sim.interact();else cityRides.stopEarly();
      return;
    }

    const cab=cityRides?.nearbyCab();
    if(resolving && (!cab || cab!==event.car))return;
    if(cab && name==='vehicle' && (event?.code==='KeyF' || event?.fromPad)){
      input.startCabPress(cab,event);return;
    }
    if(name!=='takeCab' && cityRides?.canBoard()){cityRides.board();return;}
    if(!vehicleOnly){
      if(sim.seat){sim.stand();return;}
      if(sim.player.mode==='walk'&&!sim.room&&!stairHere&&stopHere){
        openBusDepartures(stopHere);return;
      }
      const atm=nearbyATM();
      if(atm){atmTerminal.open(sim.room,atm);return;}
      if(beginRegisterTake(sim,work))return;
      const seat=nearestSeat();
      if(seat&&sim.sit(seat))return;
      if(clubDance.toggle(sim))return;
      if(sim.room){
        if(sim.doorway?.door && Math.hypot(sim.room.a,sim.room.b)<1.6)sim.doorway.door.velocity=-2.8;
        else if(sim.room.place.kind==='pizza')announce(pizzaShift.guidance());
        else if(event?.code==='KeyE')action('shop');
        return;
      }
    }
    if(!resolving && (sim.player.mode==='transport'||sim.transport.nearby()||sim.player.mode==='bike'||sim.getNearbyBike())){
      if(sim.interact()){yaw=sim.player.angle;snapChase=true;headAnchor=undefined;}
      return;
    }
    // On foot at an open door, with no car to get into: go in.
    if(!vehicleOnly&&sim.player.mode==='walk'&&!sim.room&&doorHere&&!sim.getNearbyCar()&&goIn(doorHere))return;
    if(!vehicleOnly && event && sim.player.mode==='walk'){
      if(standHere || shopHere || crowd?.closest(sim.player.x,sim.player.z))action('shop');
      return;
    }
    if(cab && name!=='takeCab'){
      if(cityRides.boardStreetCab(cab))taxiTalk.show();
      return;
    }
    const changed=sim.interact(name==='takeCab'?cab:null);
    if(changed && name==='takeCab')cityRides.releaseBooking(cab);
    if(changed&&sim.player.mode==='drive'){
      // A walking camera can face the cab's nose. Start behind the newly
      // entered vehicle so its forward gear immediately reads as forward.
      yaw=sim.player.angle;pitch=.38;lookIdle=2;input.lookDelta=0;input.lookVertical=0;chaseLookAhead.set(0,0,0);
      if(!aerialView&&!firstPersonActive()){
        const distance=farCamera?14:9.3;
        camera.position.set(sim.player.x-Math.sin(yaw)*distance,sim.player.y+1.55+Math.sin(pitch)*distance,sim.player.z-Math.cos(yaw)*distance);
        camera.lookAt(sim.player.x,sim.player.y+1.1,sim.player.z);
      }
    }
  }
  if(name==='job')sim.startMission();
  if(name==='recover'){
    if(sim.transport.active){
      travel(transportDestination(sim.transport.active.home)).then(arrived=>{if(arrived)sim._restoreCondition();});
      return;
    }
    chaseHeight=null;chaseEyeOffset=null;headAnchor=undefined;sim.reset();yaw=sim.player.angle;aerialTracking=false;chaseLookAhead.set(0,0,0);announce('Recovered to a nearby street. Your next ride is waiting.');
  }
  if(name==='camera'){
    if(firstPersonActive())switchPerspective();
    farCamera=!farCamera;announce(farCamera?'Camera: wide chase':'Camera: close chase');
  }
  if(name==='lights'){
    const car = activeHeadlightCar();
    if (!car || event?.car && event.car !== car) return;
    const setting = headlightSetting(car);
    car.headlights = setting==='high' ? 'off' : setting==='off' ? 'normal' : 'high';
    announce({normal:'Headlights on',high:'High beams on',off:'Headlights off'}[car.headlights]);
    return;
  }
  if(name==='horn' && sim.player.mode==='bike')audio.bikeBell(sim.player,true);
  if(name==='horn' && sim.player.mode==='drive' && !sim.vehicle?.destroyed){
    const source=event?.code==='KeyE' ? 'keyboard' : event?.fromPad ? 'pad' : event?.pointerId!=null ? 'pointer'+event.pointerId : null;
    if(!source || input.pressHorn(source))audio.horn(sim.vehicle,source?'hold':'tap');
  }
}
function switchPerspective(){
  if(!started||traveling||!bootReady||mapOpen)return;
  firstPerson=!firstPersonActive();
  if(cityView||aerialView)setView('street');
  else{
    const p=sim.player;
    if(cabinAim.raised && p.vehicleId!=null){
      // Head turn is relative to the pitched and banked cabin. Chase
      // yaw is world space. Keep the optical axis across both views.
      const dir=camera.getWorldDirection(cameraForward);
      yaw=Math.atan2(dir.x,dir.z);
      if(firstPerson){
        const driver=carModels.get(p.vehicleId)?.userData.detail?.driver;
        if(driver)dir.applyQuaternion(driver.getWorldQuaternion(new THREE.Quaternion()).invert());
        headAnchor=p.vehicleId;
        headTurn=clamp(Math.atan2(dir.x,dir.z),-2.8,2.8);
        headPitch=-Math.asin(clamp(dir.y,-1,1));
      }else{
        cabinAim.pitch=clamp(-Math.asin(clamp(dir.y,-1,1)),-.72,.81);
        snapChase=true;
      }
      input.lookDelta=0;input.lookVertical=0;
      updatePerspectiveButton();
      return;
    }
    headAnchor=p.mode==='walk' && !sim.seat?null:undefined;
    if(firstPerson&&p.mode==='walk'){
      yaw=walkingControlYaw();
    }else if(!firstPerson && p.mode==='walk' && p.armed)shoulderPitch=clamp(headPitch,-1,.95);
    else if(p.mode==='drive')yaw=p.angle;
    headTurn=0;headPitch=shoulderActive?shoulderPitch:0;input.lookDelta=0;input.lookVertical=0;
    updatePerspectiveButton();
  }
}
function getOnlineAccount(){
  account ??= onlineAccount({apply:design=>{sessionAppearance=design;dressPlayer();}});
  return account;
}
function offlineAppearance(){
  sessionAppearance=null;dressPlayer();
}
let onlineLobby=null, onlineCity=null, sharedExtras=[], shotFigures=[];
// The people of a street another game runs who are standing in the roadway, as of its last update.
let roadFrame=null, roadWalkers=[];
// Arranging the furniture of a home the player holds. Loaded the first time it is asked for.
let homeDesigner=null;
async function arrangeHome(view) {
  interaction?.close();
  if(!homeDesigner){
    let made;
    try{made=(await import('./home-designer-view.js')).createDesignerView;}
    catch{announce('The designer could not load. Try again.');return;}
    homeDesigner ??= made({$,sim,keys:ownership,life:propertyLife,setView:view=>{viewOverride=view;},notice:announce,stage:{canvas,camera:()=>camera},
      onOpenChange:open=>{if(open)document.exitPointerLock?.();else{snapChase=true;canvas.focus?.();}}});
  }
  if(propertyLife.active===view)homeDesigner.start(view);
}
let meetupArrival=null;
function settleMeetup(){
  if(traveling || !switchShot.active || switchShot.stage==='land'){meetupArrival=null;return;}
  if(!onlineLobby?.joined || !onlineLobby.bodies.length)return;
  const spot=meetupSpot(sim,streetscape,onlineLobby.bodies,onlineLobby.playerId,meetupArrival.returning);
  if(!spot)return;
  Object.assign(sim.player,spot);
  sim.updateGrounding();
  switchShot.adjustArrival(sim.player);
  meetupArrival=null;
}
// The cab this player booked and is riding in. Their game drives it, so their game says where it is.
function bookedCab() {
  const p=sim.player, car=cityRides?.trip?.car;
  return p.mode==='passenger' && car?.ownRide && car.id===p.vehicleId ? car : null;
}
// The cab this player booked while it is on its way or waiting at the kerb for them. Other games have
// to know it is there before anyone is in it, or two cabs called to one corner pull up into each other.
function summonedCab() {
  const car=cityRides?.trip?.car;
  return car?.ownRide && !bookedCab() && sim.cars.includes(car) ? car : null;
}
// The car and seat a passenger is in, for the other players who draw them there.
function transferSeat(p){
  const from=p.seatTransfer;
  if(!from)return null;
  const away=1-THREE.MathUtils.smoothstep(sim.elapsed-from.at,0,.66);
  return away>0?{...from,away}:null;
}

function riderSeat() {
  const p=sim.player;
  if(p.mode!=='passenger' || p.vehicleId==null)return null;
  const seat=p.onlineRide?.seat || cityRides?.trip?.car?.passengerSeat || {side:-1,along:0};
  return [String(p.vehicleId),seat.side,seat.along];
}
// The first street view can keep the renderer busy for several frames. Fetch
// the lobby code together during sign-in, without starting a network session.
let lobbyModules=null;
function loadLobbyModules(){
  return Promise.all([import('./lobby.js'),import('./online-city.js'),import('./online-avatar.js'),import('./shared-scene.js')]);
}
function prepareLobby(){
  return lobbyModules??=loadLobbyModules().catch(()=>{
    lobbyModules=null;
    return null;
  });
}
async function openOnlineLobby(autoJoin = false, signedIn = false) {
  if (!onlineLobby) {
    const modules=await prepareLobby();
    if(!modules){announce('Multiplayer could not load · try Online lobby from the map');return;}
    if(onlineLobby)return;
    const [{createLobbyUI},{createOnlineCity},{capturePose},{packCar,packDoor}]=modules;
    onlineCity=createOnlineCity(sim,crowd,gfx,()=>sharedExtras,day=>{weekday=day;clockWas=gfx.hours;},()=>({bikes:bikeTraffic,rooms:storefronts?.rooms,fronts:storefronts,policeScene}),applyNpcShot);
    sim.streetObjects.onStrike=(hit,actor,vx,vz,vehicle)=>{
      if(onlineCity.replica && (actor===sim.player || actor===sim.vehicle))
        onlineLobby.contact(['prop',String(hit.body.id),vx,vz,[hit.nx,hit.nz,vehicle]]);
    };
    onlineLobby=createLobbyUI({scene,account:getOnlineAccount(),offline:offlineAppearance,layers:[ROOM_LAYER,SUBWAY_LAYER],announce,getShop:()=>bodyShop,
      onSlice:m=>pizzaShift?.receive(m),onJoined:()=>pizzaShift?.connected(),
      decor:{mine:()=>propertyLife?.decorToShare(),show:rows=>propertyLife?.showDecor(rows)},
      // Players hurting each other: the pistol in another player's hand, a round or a blow landing here, a shot heard, a kill of this player's.
      combat:{gun:createGun,struck:peerStruck,heard:peerFired,
        killed:(name,impactTarget)=>sim.offence('killing',{impactTarget,x:sim.player.x,y:sim.player.y,z:sim.player.z,message:'You killed '+name+'.'})},
      onOccupied:id=>cityRides?.yieldCab(id),
      onDestination:(key,place,from)=>taxiTalk?.receive(key,place,from),
      onPickup:message=>pickup?.receive(message),pickupShirt:id=>pickup?.shirtFor(id),city:onlineCity,sampleMotion:()=>({pose:capturePose(playerBody,sim.player),
        ride:sim.player.mode==='drive' && sim.vehicle?packCar(sim.vehicle):bookedCab()?packCar(bookedCab()):null,awake:!paused&&!mapOpen&&!document.hidden,heat:sim.heat,
        // Wasted and busted are named, so friends are told even if they were looking away.
        status:sim.ending?.kind==='wasted'?1:sim.ending?.kind==='busted'?2:0,seat:riderSeat(),door:packDoor(sim),
        // Whose doing it was, if another player's, and whether the pistol is in this player's hand.
        slayer:sim.slayer||0,armed:Boolean(sim.player.armed) && (sim.player.mode==='walk' || cabinAim.active && Boolean(playerGun?.visible)) && !sim.ending && !phone?.open,
        phone:phone?.open && !sim.ending ? phoneHand?.sharedPage : 0,
        bicycle:sim.player.mode==='bike' && !sim.ending?{bike:sim.bike,bank:bikeStance.bank,
          scale:(playerBody?.rig.height||PLAYER_LOOK.height||1.76)/1.76}:null,
        // The aircraft, boat or bike this player has the controls of, or rides along in.
        craft:onlineCity.transport?.report()||null,
        trip:cityRides?.report(),cab:summonedCab()?packCar(summonedCab()):null}),
      sample:()=>{
        if(!started || !sim)return null;
        const p=sim.player,car=sim.vehicle;
        const mode=p.mode==='drive' ? (car?.type==='taxi'?'taxi':car?.type==='police'?'police':'sedan')
          : ['bike','skate'].includes(p.mode)?p.mode:'walk';
        const space=traveling?'travel':subwayVisit?'subway/'+(subwayVisit.hall?'oculus':subwayVisit.journey.stop):sim.room?'room/'+sim.room.place.id:'street';
        return {x:p.x,y:p.y||0,z:p.z,angle:Math.atan2(Math.sin(p.angle),Math.cos(p.angle)),mode,space,
          visible:!traveling&&!cityView};
      },
      showOnMap:players=>gameMap.setOnlinePlayers(players),
      travel:point=>{togglePause(false);void travel(point);},
      route:(point,previous)=>{
        if(point)gameMap.setPin(point);
        else if(gameMap.pin?.x===previous.x && gameMap.pin.z===previous.z && gameMap.pin.name===previous.name)gameMap.clearPin();
      }});
    if(onlineCity.transport)onlineCity.transport.onHome=craft=>onlineLobby.craftHome(craft);
  }
  if (!$('lobby-dialog').open) await onlineLobby.open(autoJoin,signedIn);
}
$('lobby-open')?.addEventListener('click', () => openOnlineLobby());
function togglePause(force) {
  if(!started)return;
  paused=force??!paused;
  if(paused)interaction?.close();
  if(paused&&mapOpen)gameMap.setOpen(false);
  input.clear();
  if(paused && !$('pause-dialog').open && !$('sources-dialog').open) {
    refreshPauseMenu();
    showPauseTab(0);
    $('pause-dialog').showModal();
    drawPausePreview();
  }
  if(!paused&&$('pause-dialog').open){$('pause-dialog').close();closeCharacter();input.resumeLook();}
}

const PAUSE_TABS=['map','player','settings','controls','about'];
const CONTROL_SETS=['foot','vehicles','skate','combat','city','camera'];
const WEEKDAYS=['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'];
let pauseTab=0;
function showPauseTab(index,focus=false){
  pauseTab=(index+PAUSE_TABS.length)%PAUSE_TABS.length;
  PAUSE_TABS.forEach((name,i)=>{
    const tab=$('pause-tab-'+name),selected=i===pauseTab;
    tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;
    $('pause-'+name).hidden=!selected;
  });
  if(focus)$('pause-tab-'+PAUSE_TABS[pauseTab]).focus();
  $('pause-help').textContent=$('about-help').textContent='';
  if(!$('pause-dialog').open)return;
  if(PAUSE_TABS[pauseTab]==='map')drawPausePreview();
  if(PAUSE_TABS[pauseTab]==='player'){
    const online=!!onlineLobby?.joined;
    $('online-player-tools').hidden=!online;
    $('offline-player-tools').hidden=online;
    if(online)closeCharacter();
    else if(!characterOpen){characterOpen=true;characterFrame.setAttribute('src','./character.html?embed');}
  }
}
PAUSE_TABS.forEach((name,i)=>$('pause-tab-'+name).addEventListener('click',()=>showPauseTab(i)));
function showControls(name){
  for(const set of CONTROL_SETS){
    $('controls-'+set).hidden=set!==name;
    $('controls-tab-'+set).setAttribute('aria-pressed',String(set===name));
  }
}
for(const set of CONTROL_SETS)for(const event of ['click','focus'])$('controls-tab-'+set).addEventListener(event,()=>showControls(set));
for(const event of ['pointerover','focusin'])$('pause-dialog').addEventListener(event,({target})=>{
  const option=target?.closest?.('.pause-option');
  if(!option)return;
  $(PAUSE_TABS[pauseTab]==='about'?'about-help':'pause-help').textContent=option.dataset.help||'';
});
for(const mode of ['outfit','rebuild'])$('player-'+mode).onclick=async()=>{
  await account.enter(mode);onlineLobby?.controls();refreshPauseMenu();
};
const characterFrame=$('pause-character');
let characterOpen=false;
function closeCharacter(){
  if(!characterOpen)return;
  characterOpen=false;
  if(document.activeElement===characterFrame)canvas.focus();
  characterFrame.setAttribute('src','about:blank');
  dressPlayer();
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==characterFrame.contentWindow||event.data?.type!=='pause-key'||!$('pause-dialog').open)return;
  if(event.data.code==='Escape')togglePause(false);
  else showPauseTab(pauseTab+(event.data.code==='KeyE'?1:-1),true);
});
let previewSpan=1400;
function drawPausePreview(){if(!$('pause-map').hidden)gameMap?.drawPreview($('pause-map-canvas'),previewSpan);}
bindMapZoom($('open-map-button'),factor=>{
  previewSpan=clamp(previewSpan*factor,300,16000);drawPausePreview();
});
function pauseClock(){return (WEEKDAYS[weekday]||'')+' '+(gfx?.clock||'');}
function refreshPauseMenu(){
  $('pause-place').textContent=$('district-name').textContent;
  $('pause-clock').textContent=pauseClock();
  $('pause-cash').textContent=formatMoney(sim.infiniteMoney?Infinity:sim.cash);
  $('pause-checking').textContent=formatMoney(phoneBank.checking/100);
  $('pause-street').textContent=$('street-name').textContent;
  $('pause-coordinates').textContent=$('coordinates').textContent;
  const condition=Math.max(0,Math.round(sim.health)),stars=Math.min(5,Math.max(0,Math.ceil(sim.heat-1e-9)));
  $('pause-health').textContent=String(condition);
  $('pause-health-bar').style.width=condition+'%';
  $('pause-wanted').textContent='★'.repeat(stars)+'☆'.repeat(5-stars);
  $('pause-deliveries').textContent=String(sim.deliveries);
  $('pause-distance').textContent=(sim.distanceTravelled*.000621371).toFixed(1)+' MI';
  const performanceLine=$('street-performance');
  performanceLine.hidden=!recentFrameMs;
  if(recentFrameMs)performanceLine.textContent=Math.round(1000/recentFrameMs)+' FPS · '+Math.round(recentFrameMs)+' ms per frame';
  const car = sim.vehicle;
  $('pause-car').hidden = !car;
  if (car) {
    $('pause-car-name').textContent = performanceName(car);
    renderStats($('pause-car-stats'), vehicleHandling(car));
  }
  updatePerspectiveButton();
}
function pauseItems(){
  const panel=$('pause-'+PAUSE_TABS[pauseTab]);
  return [...(panel.querySelectorAll?.('.pause-option,.pause-map-view')||[])].filter(item=>!item.hidden&&item.offsetParent!==null);
}
function movePauseFocus(step){
  const items=pauseItems();
  if(!items.length)return;
  const at=items.indexOf(document.activeElement);
  items[at<0?(step>0?0:items.length-1):(at+step+items.length)%items.length].focus();
}
function pausePad(index){
  if(account?.open)return true;
  if($('lobby-dialog')?.open)return onlineLobby.pad(index);
  if($('sources-dialog').open){if(index===1)$('sources-dialog').close();return index!==9;}
  if(index===4||index===5)showPauseTab(pauseTab+(index===5?1:-1),true);
  else if(index===12||index===13)movePauseFocus(index===13?1:-1);
  else if(index===0){const item=document.activeElement;if(item&&$('pause-dialog').contains(item))item.click();}
  else if(index===1)togglePause(false);
  return index!==9;
}
$('pause-dialog').addEventListener('keydown',event=>{
  if($('sources-dialog').open)return;
  const item=document.activeElement,onTab=item?.getAttribute?.('role')==='tab';
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();movePauseFocus(event.key==='ArrowDown'?1:-1);}
  else if(onTab&&(event.key==='ArrowLeft'||event.key==='ArrowRight')){event.preventDefault();showPauseTab(pauseTab+(event.key==='ArrowRight'?1:-1),true);}
});

$('start-button').addEventListener('click',()=>{
  if(!sim||!bootReady)return;
  if(citySoundWanted)audio.setEnabled(true).then(showCitySound);
  warmStreetModel();
  started=true;paused=false;$('intro').hidden=true;setView('city');
  canvas.focus();
});
const startOnline=$('start-online');
startOnline.addEventListener('click', async () => {
  if(started || startOnline.hidden || startOnline.disabled)return;
  const access=getOnlineAccount().enter();
  void prepareLobby();
  if(!await access)return;
  // A saved character can sign in before the first road request returns.
  // Wait for the same city boot as solo play before moving or joining.
  startOnline.disabled=true;
  $('start-online-label').textContent='Joining…';
  await bootTask;
  if(!bootReady || started)return;
  $('start-button').click();
  if (await travel(RENDEZVOUS)) await openOnlineLobby(true,true);
});
$('startup-retry').addEventListener('click',()=>window.location.reload());
const citySoundButton=$('sound-button');
function showCitySound(){
  $('sound-value').textContent=audio.enabled?'ON':'OFF';
  citySoundButton.setAttribute('aria-pressed',String(audio.enabled));
}
citySoundButton.addEventListener('click',async()=>{
  citySoundWanted=!audio.enabled;
  try{localStorage.setItem(CITY_SOUND_KEY,citySoundWanted?'on':'off');}catch{}
  await audio.setEnabled(citySoundWanted);
  showCitySound();
});
const interfaceSoundButton=$('interface-sound-button');
function showInterfaceSound(){
  $('interface-sound-value').textContent=audio.interfaceEnabled?'ON':'OFF';
  interfaceSoundButton.setAttribute('aria-pressed',String(audio.interfaceEnabled));
}
showInterfaceSound();
interfaceSoundButton.addEventListener('click',()=>{
  audio.interfaceEnabled=!audio.interfaceEnabled;
  showInterfaceSound();
  if(audio.interfaceEnabled)audio.interfaceCue('confirm');
  try{localStorage.setItem(INTERFACE_SOUND_KEY,audio.interfaceEnabled?'on':'off');}catch{}
});
const controllerLayouts=['auto','ps5','classic'];
try{
  const saved=localStorage.getItem('nyc.controller-layout');
  if(controllerLayouts.includes(saved))input.controllerLayout=saved;
}catch{}
const layoutLabels=[...document.querySelectorAll('[data-ps5]')].map(node=>({node,classic:node.textContent}));
let lastHelpLayout;
function refreshControllerHelp(){
  const ps5=input.controllerLayout==='ps5' || input.controllerLayout==='auto' && input.ps5;
  const label=input.controllerLayout==='auto' && ps5?'AUTO · PS5':input.controllerLayout.toUpperCase();
  if(lastHelpLayout===label)return;
  lastHelpLayout=label;
  $('controller-layout-value').textContent=label;
  $('pad-help-heading').textContent=ps5?'PS5':'Controller';
  $('controller-sprint').hidden=ps5;
  for(const {node,classic} of layoutLabels)node.textContent=ps5?node.dataset.ps5:classic;
}
refreshControllerHelp();
$('controller-layout').addEventListener('click',()=>{
  input.clear();
  input.controllerLayout=controllerLayouts[(controllerLayouts.indexOf(input.controllerLayout)+1)%controllerLayouts.length];
  try{localStorage.setItem('nyc.controller-layout',input.controllerLayout);}catch{}
  refreshControllerHelp();
});
const paceButton=$('controller-sprint');
function showPaceButton(){$('sprint-value').textContent=input.tapSprint?'TAP':'HOLD';}
try{input.tapSprint=localStorage.getItem('nyc.controller-sprint')!=='hold';}catch{}
showPaceButton();
paceButton.addEventListener('click',()=>{
  input.clear();input.tapSprint=!input.tapSprint;showPaceButton();
  try{localStorage.setItem('nyc.controller-sprint',input.tapSprint?'tap':'hold');}catch{}
});
$('quality-button').addEventListener('click',()=>{
  const index=graphicsTiers.indexOf(graphicsQuality);
  graphicsQuality=graphicsTiers[(index+1)%graphicsTiers.length];
  qualityTimer=slowSeconds=0;
  applyQuality();saveDisplaySettings();
});
$('weather-button').addEventListener('click',()=>{
  if(!gfx)return;
  gfx.nextWeather();
  $('weather-value').textContent=gfx.weatherName.toUpperCase();
  saveDisplaySettings();
});
$('hours-button').addEventListener('click',()=>{
  actualHours=!actualHours;
  updateHoursButton();
  saveDisplaySettings();
});
$('never-wanted-button').addEventListener('click',()=>{
  neverWanted=!neverWanted;
  sim.police.setNeverWanted(neverWanted);
  updateNeverWantedButton();
  saveDisplaySettings();
});
$('infinite-money-button').addEventListener('click',()=>{
  infiniteMoney=!infiniteMoney;
  sim.infiniteMoney=infiniteMoney;
  updateInfiniteMoneyButton();
  refreshPauseMenu();
  saveDisplaySettings();
});
$('shadows-button').addEventListener('click',()=>{
  shadowsEnabled=!shadowsEnabled;
  updateShadowButton();
  if(renderer)setLocalShadows(!cityView);
  saveDisplaySettings();
});
$('time-button').addEventListener('click',()=>{action('time');$('pause-clock').textContent=pauseClock();});
function fromMenu(run){return event=>{if($('pause-dialog').open)togglePause(false);run(event);};}
$('view-button').addEventListener('click',()=>action('view'));
$('first-person-button').addEventListener('click',()=>{switchPerspective();});
$('open-map-button').addEventListener('click',fromMenu(()=>action('map')));
$('city-button').addEventListener('click',fromMenu(()=>{if(!started&&bootReady){$('start-button').click();return;}setView(cityView?'street':'city');}));
$('road-pilot-mode-button').addEventListener('click',()=>{
  if(!roadPilot)return;
  roadPilot.setMode(roadPilot.getStatus().mode==='reconstructed'?'aerial':'reconstructed');
  updateRoadPilotControls();
});
for(const [id,slot] of [['wheel-fists','wheelUnarmed'],['wheel-pistol','wheelPistol']]){
  $(id).addEventListener('pointerenter',()=>{if(wheelSelection!==null)action(slot);});
  $(id).addEventListener('click',()=>{if(wheelSelection!==null){action(slot);action('weaponClose');}});
}
let lastWeaponScroll=-Infinity;
canvas.addEventListener('wheel',event=>{
  if(event.ctrlKey || event.metaKey || event.altKey || !event.deltaY)return;
  if(wheelSelection===null && streetControls() && sim.player.mode==='walk' && !sim.seat){
    event.preventDefault();
    if(performance.now()-lastWeaponScroll>=130){selectLoadout((sim.equippedSlot+Math.sign(event.deltaY)+sim.weaponSlots.length)%sim.weaponSlots.length);lastWeaponScroll=performance.now();}
    return;
  }
  if(wheelSelection!==null){event.preventDefault();action('wheelCycle');return;}
},{passive:false});
bindMapZoom(canvas,factor=>{
  if(cityView){
    pickerFlight.cancel();
    const next=clamp(cityZoom*factor,.07,1.8);
    if(next!==cityZoom)audio.sceneCue(next<cityZoom?'zoomIn':'zoomOut',.4);
    cityZoom=next;
  }else zoomAerial(factor);
},undefined,()=>wheelSelection===null && !paused && (cityView || aerialView && started));
// Plus and minus do the same from the keyboard.
window.addEventListener('keydown',event=>{
  if(!aerialView||!started||paused||mapOpen||phone?.open||event.ctrlKey||event.metaKey||event.altKey||event.target?.closest?.('input,textarea,select'))return;
  if(event.key==='+'||event.key==='=')zoomAerial(.8);else if(event.key==='-'||event.key==='_')zoomAerial(1.25);
});
$('sources-button').addEventListener('click',()=>{input.clear();$('sources-dialog').showModal();});
$('pause-dialog').addEventListener('cancel',e=>{e.preventDefault();togglePause(false);});
$('resume-button').addEventListener('click',()=>togglePause(false));
if (window.location?.protocol === 'concrete:') {
  const quit = $('quit-game');
  quit.hidden = false;
  quit.addEventListener('click', () => window.close());
}
$('recover-button').addEventListener('click',()=>{togglePause(false);action('recover');});
$('inventory-button').addEventListener('click',fromMenu(()=>action('inventory')));
$('map-button').addEventListener('click',()=>action('map'));
$('touch-skate')?.addEventListener('click',()=>action('skate'));
$('ride-speed').addEventListener('click',()=>action('driverSpeed'));
$('touch-shop').addEventListener('click',()=>action(sim?.fishing?.active && sim.fishing.active.stage!=='ready'?'vehicle':'shop'));
const touchEnter=$('touch-enter');
let cabPointer=null, handledCabTouch=false;
touchEnter.addEventListener('pointerdown',event=>{
  if(event.isPrimary===false)return;
  handledCabTouch=false;
  if(!streetControls() || interactionPrompt()?.key!=='F')return;
  const cab=cityRides?.nearbyCab();
  if(!cab)return;
  handledCabTouch=true;cabPointer=event.pointerId;
  touchEnter.setPointerCapture(event.pointerId);
  input.startCabPress(cab,event,'touch');
});
touchEnter.addEventListener('pointerup',event=>{
  if(event.pointerId!==cabPointer)return;
  cabPointer=null;
  if(input.cabPress?.source==='touch')input.updateCabPress(false,0,event.timeStamp);
});
for(const type of ['lostpointercapture','pointercancel'])touchEnter.addEventListener(type,event=>{
  if(event.pointerId!==cabPointer)return;
  cabPointer=null;
  if(input.cabPress?.source==='touch')input.cabPress=null;
});
touchEnter.addEventListener('click',event=>{
  if(handledCabTouch && event.detail!==0){handledCabTouch=false;return;}
  const key=currentInteractPrompt?.key;
  action(key==='CLICK'?'fight':key==='F'?'vehicle':'interact');
});
const touchHorn=$('touch-horn');
touchHorn.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  touchHorn.setPointerCapture?.(event.pointerId);
  action('horn',event);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])
  touchHorn.addEventListener(type,event=>input.releaseHorn('pointer'+event.pointerId));
touchHorn.addEventListener('click',event=>{if(!event.detail)action('horn');});
const touchLights = $('touch-lights');
touchLights.addEventListener('pointerdown',event=>{
  if (event.button!==0) return;
  touchLights.setPointerCapture?.(event.pointerId);
  input.pressHeadlights('lights'+event.pointerId,event.timeStamp);
});
touchLights.addEventListener('pointerup',event=>input.releaseHeadlights('lights'+event.pointerId,event.timeStamp));
for (const type of ['pointercancel','lostpointercapture'])
  touchLights.addEventListener(type,event=>input.cancelHeadlights('lights'+event.pointerId));
touchLights.addEventListener('click',event=>{if (!event.detail) action('lights');});
$('touch-toss').addEventListener('click',()=>action('tossEmpty'));
$('touch-use').addEventListener('pointerdown',event=>{if(event.button===0)action('useItem',event);});
$('touch-use').addEventListener('click',event=>{if(event.detail===0)action('useItem');});
$('touch-equip').addEventListener('click',()=>action('draw'));
$('touch-aim').addEventListener('click',()=>{
  if(!weaponControls())return;
  input.aimToggled=!input.aimToggled;
});
$('touch-fire').addEventListener('click',()=>action('fire'));
$('touch-reload').addEventListener('click',()=>action('reload'));
// Leaving the tab does not pause the game or open its menu: the browser stops drawing a hidden page, and coming back
// finds everything as it was left.
window.addEventListener('resize',resize);

function applyQuality() {
  if(!renderer)return;
  // Quality sets shadow map sizes and the resolution the frame is drawn at.
  gfx.setQuality(graphicsQuality);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,gfx.pixelRatioLimit));
  setLocalShadows(!cityView);
  $('quality-value').textContent=graphicsQuality.toUpperCase();
  resize();
}
function setLocalShadows(enabled) {
  // Sun shadows are drawn at street scale only. Switching between city and
  // local views invalidates shader variants once, not every frame.
  gfx.setShadows(shadowsEnabled,Boolean(enabled));
}
function updateTimeButton() {
  $('time-value').textContent=gfx.clock;
  $('time-button').setAttribute('aria-label','Time of day, '+gfx.clock+'. Select to skip ahead.');
}
function updateShadowButton(){
  $('shadows-value').textContent=shadowsEnabled?'ON':'OFF';
  $('shadows-button').setAttribute('aria-pressed',String(shadowsEnabled));
}
// Shops and services never close unless the player asks for the hours each kind of place really keeps.
let actualHours=false;
let neverWanted=false;
let infiniteMoney=false;
function updateInfiniteMoneyButton(){
  $('infinite-money-value').textContent=infiniteMoney?'ON':'OFF';
  $('infinite-money-button').setAttribute('aria-pressed',String(infiniteMoney));
}
function updateNeverWantedButton(){
  $('never-wanted-value').textContent=neverWanted?'ON':'OFF';
  $('never-wanted-button').setAttribute('aria-pressed',String(neverWanted));
}
function updateHoursButton(){
  setOpeningHours(actualHours);
  $('hours-value').textContent=actualHours?'ACTUAL HOURS':'ALWAYS OPEN';
  $('hours-button').setAttribute('aria-pressed',String(actualHours));
}
function restoreDisplaySettings(){
  try{
    const saved=JSON.parse(localStorage.getItem(DISPLAY_KEY)||'null');
    if(saved?.version===1&&graphicsTiers.includes(saved.quality))graphicsQuality=saved.quality;
    if(saved?.version===1&&typeof saved.shadows==='boolean')shadowsEnabled=saved.shadows;
    if(saved?.version===1&&typeof saved.actualHours==='boolean')actualHours=saved.actualHours;
    neverWanted=saved?.version===1 && saved.neverWanted===true;
    infiniteMoney=saved?.version===1 && saved.infiniteMoney===true;
  }catch{}
  updateShadowButton();updateHoursButton();updateNeverWantedButton();updateInfiniteMoneyButton();
}
function saveDisplaySettings(){
  try{localStorage.setItem(DISPLAY_KEY,JSON.stringify({version:1,shadows:shadowsEnabled,actualHours,neverWanted,infiniteMoney,quality:graphicsQuality,weather:gfx && gfx.weather!=='clear'?gfx.weather:undefined}));}catch{}
}
function resize() {
  if(!renderer)return;
  const width=innerWidth;
  viewportHeight=innerHeight;
  renderer.setSize(width,viewportHeight,false);camera.aspect=width/viewportHeight;camera.updateProjectionMatrix();
}
function restoreProgress() {
  try {
    const record=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');
    if(record?.version===1){
      sim.reputation.restore(record.reputation);
      sim.fishing?.restore(record.fishing);
      work.restore(record.work);
      sim.fitness.restore(record.fitness);
      sim.creator.restore(record.creator);
      hotelStays.restore(record.hotels);
      pizzaShift?.restore(record.pizzaShift);
      ownership.restore(record.ownership);
      if(Array.isArray(record.weapons))for(const id of record.weapons)sim.acquireWeapon(id);
      sim.shopping.restore(record.shopping);
      if(record.purchases && typeof record.purchases==='object') sim.purchases=Object.fromEntries(Object.entries(record.purchases).filter(([sku,n])=>/^[a-z0-9-]+$/.test(sku) && Number.isSafeInteger(n) && n>0));
      sim.activePhone=ownedPhone(sim,record.activePhone);
      sim.favoriteGift=favoriteGift(sim,record.favoriteGift)?.sku;
      if(Number.isFinite(record.cash)&&record.cash>=0)sim.cash=Math.min(record.cash,1e8);
      phoneBank.restore(record.bank,sim.cash);
      if(Number.isInteger(record.deliveries)&&record.deliveries>=0)sim.deliveries=Math.min(record.deliveries,1e6);
      const cab=sim.ownedCab;
      if(cab&&record.cab){
        if(record.cab.mods&&typeof record.cab.mods==='object')cab.mods=Object.fromEntries(['engine','brakes','tyres'].map(part=>[part,Math.max(0,Math.min(3,Math.floor(Number(record.cab.mods[part])||0)))]));
        if(/^#[0-9a-f]{6}$/.test(record.cab.color||'')){cab.color=record.cab.color;cab.type='sedan';cab.resprays=1;cab.identity=cab.identity.plain;cab.shape=cab.identity.shape;}
      }
    }
  } catch { /* Storage can be unavailable in private browsing; play still works. */ }
}
function saveProgress(entryName) {
  const cab=sim.ownedCab;
  phoneBank.sync(sim.cash,gfx.clock,typeof entryName==='string'?entryName:undefined);
  if(started)phoneBank.sampleBalance(sim.cash,gfx.hours);
  const value=JSON.stringify({version:1,cash:sim.cash,reputation:sim.reputation.record(),fitness:sim.fitness.record(),creator:sim.creator.record(),fishing:sim.fishing?.log,ownership:ownership.record(),hotels:hotelStays.record(),weapons:sim.weaponSlots.slice(1),bank:phoneBank.record(),deliveries:sim.deliveries,shopping:sim.shopping.record(),purchases:sim.purchases,activePhone:sim.activePhone,favoriteGift:sim.favoriteGift,work:work.record,pizzaShift:pizzaShift?.record||null,cab:cab?{mods:cab.mods||null,color:cab.resprays?cab.color:null}:null});
  if(value===savedEarnings)return;
  savedEarnings=value;
  try{localStorage.setItem(SAVE_KEY,value);}catch{/* Earnings remain for the current session. */}
}

function createMissionMarker() {
  const group=new THREE.Group();
  const material=new THREE.MeshBasicMaterial({color:0xff794f,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(7.2,7.7,64),material);ring.rotation.x=-Math.PI/2;ring.position.y=.17;group.add(ring);
  const inner=new THREE.Mesh(new THREE.CircleGeometry(7.1,48),new THREE.MeshBasicMaterial({color:0xff794f,transparent:true,opacity:.055,depthWrite:false}));inner.rotation.x=-Math.PI/2;inner.position.y=.16;group.add(inner);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,19,6),new THREE.MeshBasicMaterial({color:0xff956b,transparent:true,opacity:.65}));pole.position.y=9.6;group.add(pole);
  markerDiamond=new THREE.Mesh(new THREE.OctahedronGeometry(.85),new THREE.MeshStandardMaterial({color:0xff885c,emissive:0xff6633,emissiveIntensity:.4,metalness:.2,roughness:.35}));markerDiamond.position.y=5;group.add(markerDiamond);
  group.visible=false;scene.add(group);return group;
}
// Cars parked at the kerb around the player. About seven spaces in ten are
// taken, always the same ones, so a street looks the same on every visit.
const PARKED_RANGE=150, PARKED_LIMIT=130, PARKED_SHARE=.72;
let parkedAt=null, parkedSource=null, garageSpaces=null, parkedCount=0, parkingInput=null, parkingRevision=-1, cycleParking=[];
function availableKerbParking() {
  let spaces=streetscape?.parking()||noStreetFurniture;
  if(buses && streetscape){
    const walks=streetscape.walks();
    if(walks!==kerbsFor){kerbsFor=walks;kerbIndex=indexKerbs(walks);}
    spaces=buses.availableParking(spaces,kerbIndex,(x,z)=>snapToKerb(kerbIndex,x,z,14));
  }
  if(!cycleRoutes)return spaces;
  if(spaces!==parkingInput || parkingRevision!==laneSurfaceRevision){
    parkingInput=spaces;parkingRevision=laneSurfaceRevision;
    const road=(x,z)=>streetscape?.surfaceAt(x,z)==='road';
    cycleParking=spaces.map(space=>bikeLaneParking(cycleRoutes,space,road)).filter(Boolean);
  }
  return cycleParking;
}
function refreshParkedCars() {
  const spaces=availableKerbParking(), p=sim.player;
  // Travel and recovery reseed the simulation's cars; notice and park again.
  if(parkedCount&&!sim.cars.some(car=>car._kerb))parkedAt=null;
  if(spaces===parkedSource&&garageSpaces===sim.sites.spaces&&parkedAt&&Math.hypot(p.x-parkedAt.x,p.z-parkedAt.z)<16&&Math.abs(p.y-parkedAt.y)<2.65)return;
  garageSpaces=sim.sites.spaces;
  parkedSource=spaces;parkedAt={x:p.x,z:p.z,y:p.y};
  const near=[];
  for(const space of spaces){
    if(space.fill>=PARKED_SHARE || sim.sites.driveway(space))continue;
    const d=Math.hypot(space.x-p.x,space.z-p.z);if(d<PARKED_RANGE)near.push([d,space]);
  }
  for(const space of garageSpaces)if(space.fill<PARKED_SHARE){
    const rise=Math.abs((space.y??p.y)-p.y);
    near.push([Math.hypot(space.x-p.x,space.z-p.z,rise*3),space]);
  }
  near.sort((a,b)=>a[0]-b[0]);
  parkedCount=sim.syncParkedCars(near.slice(0,PARKED_LIMIT).map(entry=>entry[1]));
}

/** Grow the player's body afresh if the saved design has changed. */
/** A punch or a kick has landed on somebody in the crowd: those near by get away from it, and it may be called in. */
function blowLanded(person) {
  work.rememberHarm(person,'attack');
  alarmStreet(person,8,.75,{kind:'fight'});
  if(person.dead)sim.offence('killing',{impactTarget:person,x:person.x,y:person.y,z:person.z,message:'A death was reported.'});
  else sim.assault(person.x,person.z,person);
}
function streetSightBlocked(x,y,z,apertureBuildings){
  return y<=groundHeight(x,z) || sim.isBlocked(x,z,.04,{ignoreWater:true,baseHeight:y,height:0,apertureBuildings});
}

const muzzleTip=new THREE.Vector3(0,.025,.185);
function fireFromView(){
  if(!weaponControls())return;
  const gun=playerBody?.mesh.visible?playerGun:null;
  const direction=camera.getWorldDirection(new THREE.Vector3());
  // The round leaves somewhere inside the reticle, not through its centre: anywhere in a cone as wide as gunSpread says.
  const spread=gunSpread(),turn=Math.random()*Math.PI*2,off=Math.tan(Math.sqrt(Math.random())*spread);
  const across=new THREE.Vector3().crossVectors(direction,camera.up).normalize(),over=new THREE.Vector3().crossVectors(across,direction);
  direction.addScaledVector(across,Math.cos(turn)*off).addScaledVector(over,Math.sin(turn)*off).normalize();
  const muzzle=gun?.visible?gun.localToWorld(muzzleTip.clone()):null;
  const seated=sim.player.mode!=='walk';
  if(!sim.fire({origin:camera.position.clone(),direction,muzzle,shoulder:seated?cabinAim.shoulder:null,blocked:seated&&cabinAim.blocked}))return;
  // The gun kicks: up, a little to one side, harder from the hip and harder again when fired fast.
  gunFeel.kickPitch+=.02+gunFeel.heat*.02+(focusedAim()?0:.009);
  gunFeel.kickYaw+=(Math.random()-.5)*(.012+gunFeel.heat*.016);
  gunFeel.heat=Math.min(1,gunFeel.heat+.34);
}
// How the pistol is behaving in the hand. `heat` (0 to 1) is how fast it has just been fired: it opens the reticle and
// lets shots stray, and cools in under a second. A kick waiting to arrive is in `kickPitch` and `kickYaw` (radians); a
// little over half of each kick comes back by itself (`settle`), and the rest is the shooter's to pull down.
const gunFeel={heat:0,kickPitch:0,kickYaw:0,settle:0};
// A hit on somebody turns the reticle for a moment; a kill turns it red.
const hitMark={until:0,kill:false,down:false,pending:null,confirmBy:0};
/** How far a shot may stray from where the pistol points, in radians: least when aimed and still, most from the hip at a run. */
function gunSpread(){
  const p=sim.player,aimed=focusedAim(),moving=Math.min(1,Math.hypot(p.velocityX||0,p.velocityZ||0)/6);
  return (aimed?.0025:.011)+gunFeel.heat*.03+moving*(aimed?.008:.022)+(p.grounded===false?.03:0);
}
/** Move the view by this frame's share of the kick, as if the mouse had been moved: so it works from the shoulder and from the eye alike. */
function updateGunFeel(dt){
  if(!weaponControls()){gunFeel.heat=gunFeel.kickPitch=gunFeel.kickYaw=gunFeel.settle=0;return;}
  gunFeel.heat=Math.max(0,gunFeel.heat-dt*1.6);
  const rise=1-Math.exp(-dt*55),up=gunFeel.kickPitch*rise,side=gunFeel.kickYaw*rise;
  gunFeel.kickPitch-=up;gunFeel.kickYaw-=side;gunFeel.settle+=up*.55;
  const back=gunFeel.settle*(1-Math.exp(-dt*5.5));gunFeel.settle-=back;
  input.lookVertical+=back-up;input.lookDelta+=side;
}

// A shop worker, walker and background figure have different owners. Apply the
// wound to the owner that will draw and advance that person on the next frame.
function applyNpcShot(figure, direction, zone, view, part) {
  const owner=figure.shotOwner || figure.contactActor || figure;
  // A follower can send another hit before it receives the dismount.
  const actor=crowd.people.find(person=>person.shotOwner===owner) || figure.contactActor || figure;
  const police=sim.police;
  if(actor.dead || actor.health<=0)return true;
  const officer=police.officers.find(o=>o===actor || o.fieldActor===actor);
  if(officer || police.fieldOfficers.includes(actor))return police.hitByShot(officer || actor,zone,part,direction);
  if(police.downOfficers.some(o=>o.fieldActor===actor))return true;
  const room=view ?? actor.visit?.view ?? [...(storefronts?.rooms || [])].find(v=>v.actors?.includes(actor));
  const occupant=room && (room.actors?.includes(actor) || actor.visit?.view===room);
  if(occupant){
    // A shot through an open door has no glass impact to alert the shop.
    room.gunfireAt=sim.elapsed;
    fleeShop(room,actor);
    const dead=crowd.hitByShot(actor,direction,zone,part);
    roomOccupantHit(room,actor);
    return dead;
  }
  if(crowd.people.includes(actor))return crowd.hitByShot(actor,direction,zone,part);
  // Somebody shot at the wheel stays in the seat (simulation.js): dead or badly hurt they slump there and the car
  // rolls on with nobody steering it, and hurt in an arm they drive for their life. A round puts nobody out on the street.
  if(figure.driverCar)return sim.shootDriver(figure.driverCar,zone,part)==='dead';
  let at=figure;
  if(actor.leaveBike || sim.bystanders.includes(actor)){
    if(actor.abandoned || actor.absentUntil>sim.elapsed)return false;
    actor.leaveBike?.();
    actor.absentUntil=sim.elapsed+60;
  }else return crowd.hitRole(figure,direction,zone,part);
  const person=crowd.fleeOntoStreet(at);
  person.shotOwner=owner;
  // Somebody shot on a bench goes over from the bench.
  person.fromSeat=Boolean(figure.sitting);
  return crowd.hitByShot(person,direction,zone,part);
}

/** Trace from the reticle to pick a 3D point, then from the muzzle to hit it. */
function shotFired(event) {
  const police=sim.police, anchor=new THREE.Vector3(event.x,event.y,event.z);
  const room=sim.room, view=room ? sim.doorway : null;
  const direction=event.sight?.direction ?? new THREE.Vector3(Math.sin(event.angle),0,Math.cos(event.angle));
  const muzzle=event.sight?.muzzle ?? anchor.clone().addScaledVector(direction,.35);
  const officers=onlineCity?.replica ? [] : police.officers.concat(police.fieldOfficers,police.downOfficers);
  const uniformed=new Set(officers);
  const people=[...(crowd?.people || []),...shotFigures].filter(figure=>{
    const actor=figure.contactActor || figure;
    return !figure.player && !uniformed.has(actor) && !actor.abandoned && !(actor.absentUntil>sim.elapsed);
  });
  // The other players can be shot as anyone can.
  if(onlineLobby?.joined && !pickup?.active)people.push(...onlineLobby.targets);
  const views=[...new Set([view,...(storefronts?.rooms || [])])].filter(v=>v && (v===view || !v.partitioned));
  const cars=sim.cars.filter(car=>Math.hypot(car.x-event.x,car.z-event.z)<GUN.range+8);
  const poses=new Map();
  function poseFor(actor){
    if(poses.has(actor))return poses.get(actor);
    if(actor.onlinePeer){
      // Another player is hit where their body is drawn. In a seat there is nowhere else to hit them.
      const drawn=shotPose((person,name)=>onlineLobby.joint(person.onlinePeer,name,new THREE.Vector3()),actor) || (actor.seated ? [] : null);
      poses.set(actor,drawn);
      return drawn;
    }
    const body=uniformed.has(actor) ? officerModels.get(actor.id)?.body : null;
    const pose=shotPose((person,name)=>{
      const point=new THREE.Vector3();
      if(body?.mesh.visible)return body.bones[body.rig.index.get(name)]?.getWorldPosition(point);
      return figures?.posedJoint(person.contactActor || person,name,point) ? point : null;
    },actor);
    poses.set(actor,pose);
    return pose;
  }
  const trace=(start,ray,range,step,sighting=false)=>{
    const panes=[], undrawn=[];
    let vehicleStop=Infinity;
    for(const car of cars){
      // The chase camera can see the trunk. Only ignore it for picking
      // the reticle point. The physical segments still test every panel.
      if(sighting && event.vehicle!=null && event.vehicle===car.id)continue;
      const dx=car.x-start.x, dz=car.z-start.z, dy=(car.y||0)+1-start.y;
      const along=clamp(dx*ray.x+dy*ray.y+dz*ray.z,0,range);
      if(Math.hypot(dx-along*ray.x,dy-along*ray.y,dz-along*ray.z)>4)continue;
      const mesh=carModels.get(car.id), model=mesh ? null : vehicleMeshes.forCar(car,true);
      const contact=vehicleShotContacts(car,mesh,model,start,ray,range);
      if(!contact){undrawn.push(car);continue;}
      vehicleStop=Math.min(vehicleStop,contact.distance);
      panes.push(...contact.panes);
    }
    const bodyAt=(x,y,z)=>undrawn.some(car=>Math.abs(car.x-x)<4 && Math.abs(car.z-z)<4 &&
      y>=(car.y||0)+.12 && (carTop(car,x,z)??-Infinity)>=y);
    const streetBlocked=(x,y,z,buildings)=>streetSightBlocked(x,y,z,buildings) || bodyAt(x,y,z);
    const trace=traceShopShot(start,ray,Math.min(range,vehicleStop),{views,people,officers,streetBlocked,step,poseFor,occupants:onlineCity?.replica ? ()=>[] : undefined});
    const metal=trace.distance===vehicleStop || !trace.actor && trace.solid &&
      bodyAt(start.x+ray.x*(trace.distance+.06),start.y+ray.y*(trace.distance+.06),start.z+ray.z*(trace.distance+.06));
    trace.panes.push(...panes.filter(pane=>pane.distance<=trace.distance));
    // Test the eight posed birds only in the unobstructed part of the
    // segment. The sight and muzzle queries are probes, never impacts.
    const bird=cityBirds?.cast?.(start,ray,trace.distance);
    if(bird)return {bird,distance:bird.distance,solid:true,
      panes:trace.panes.filter(p=>p.distance<=bird.distance)};
    return {...trace,metal,solid:trace.solid || metal};
  };
  const sight=event.sight?.origin ?? anchor;
  const convergence=trace(sight,direction,GUN.range+sight.distanceTo(anchor),undefined,true).distance;
  const clearance=muzzle.clone().sub(sight).dot(direction)+.3;
  const aim=sight.clone().addScaledVector(direction,Math.max(convergence,clearance));
  const exit=muzzle.clone().sub(anchor), barrelLength=exit.length();
  const barrel=trace(anchor,exit.normalize(),barrelLength,.08);
  let start=muzzle, ray=aim.sub(muzzle).normalize(), result;
  if(barrel.distance<barrelLength || barrel.solid){
    start=anchor;ray=exit;result=barrel;
  }else result=trace(start,ray,GUN.range);
  const breakPanes=(panes,from,along)=>{
    for(const pane of panes){
      if(pane.view)pane.view.gunfireAt=sim.elapsed;
      const changed=pane.car ? strikeVehicleGlass(pane.car,pane.panel,pane.offset) :
        storefronts?.breakGlass(pane.view,pane.id);
      if(!changed)continue;
      if(onlineCity?.replica){
        if(pane.car)onlineLobby.contact(['window',String(pane.car.id),pane.panel,pane.offset,'']);
        else onlineLobby.contact(['glass',String(pane.view.plan.place.id),0,0,pane.id]);
      }
      const point=from.clone().addScaledVector(along,pane.distance);
      carSmoke?.impact(point.x,point.y,point.z,along.x,along.y,along.z,'glass');
      if(!pane.car || pane.panel===PANEL.front)audio.effect('glassBreak',point,.6,36);
    }
  };
  if(result!==barrel)breakPanes(barrel.panes,anchor,exit);
  breakPanes(result.panes,start,ray);
  const impact=start.clone().addScaledVector(ray,result.distance);
  police.shots.push({at:sim.elapsed,hit:Boolean(result.actor || result.bird),x:start.x,y:start.y,z:start.z,tx:impact.x,ty:impact.y,tz:impact.z});
  police.shotsFired++;police.armed=true;gunWatch=20;
  if(onlineLobby?.joined){
    // Where another game runs the street the police are not drawn from here, and the flash is shown apart from theirs.
    if(onlineCity?.replica)peerShots.push(police.shots.at(-1));
    onlineLobby.fired([start.x,start.y,start.z,impact.x,impact.y,impact.z].map(value=>Math.round(value*100)/100));
  }
  const zone=result.zone;
  if(result.bird){
    if(cityBirds.strike(result.bird,ray)){
      hitMark.pending=null;hitMark.kill=false;hitMark.down=true;hitMark.until=sim.elapsed+.19;
    }
  }else if(result.actor){
    carSmoke?.impact(impact.x,impact.y,impact.z,ray.x,ray.y,ray.z,'body');
  }else if(result.distance<GUN.range-.01){
    carSmoke?.impact(impact.x,impact.y,impact.z,ray.x,ray.y,ray.z,result.metal?'metal':'wall');
  }
  if(result.bodyOnly){
    // The impact and gunshot still happen. Never reapply damage, reset
    // a fall, bill a second offence, or send a duplicate multiplayer hit.
    hitMark.pending=null;hitMark.kill=false;hitMark.down=false;hitMark.until=sim.elapsed+.12;
  }else if(result.actor?.onlinePeer){
    // Another player takes the round in their own game (lobby.js). The reticle says it landed.
    const rival=result.actor;
    onlineLobby.hit(rival.onlinePeer,'shot',Math.round(ray.x*1000)/1000,Math.round(ray.z*1000)/1000,zone);
    hitMark.pending=null;hitMark.kill=false;hitMark.down=false;hitMark.until=sim.elapsed+.12;
    sim.offence('assault',{impactTarget:rival,weapon:true,x:rival.x,y:rival.y,z:rival.z,message:'You shot '+(rival.name || 'somebody')+'.'});
  }else if(result.actor?.sceneId && onlineCity?.replica){
    onlineLobby.contact(['shot',result.actor.sceneId,ray.x,ray.z,zone]);
    sim.reputation.harm('shooting',sim.elapsed,{target:result.actor});
    work.rememberHarm(result.actor,'shot');
    hitMark.pending=result.actor;hitMark.confirmBy=sim.elapsed+1;
    hitMark.kill=false;hitMark.down=false;hitMark.until=sim.elapsed+.12;
  }else if(result.actor){
    const actor=result.actor, dead=applyNpcShot(actor,ray,zone,result.view,result.part);
    if(!result.officer && !dead)work.rememberHarm(actor,'shot');
    const owner=actor.shotOwner || actor.contactActor || actor;
    const patient=crowd.people.find(person=>person.shotOwner===owner) || actor.contactActor || actor;
    if(!result.officer)sim.offence(dead?'killing':'assault',{impactTarget:patient,roomView:result.view,weapon:true,x:actor.x,y:actor.y,z:actor.z,
      message:dead?'You shot somebody dead.':'You shot somebody.'});
    if(!dead)audio.cry(actor);
    // Hit, put out of the fight, or killed: the reticle says which.
    const downed=!dead && Boolean(actor.state==='down' || actor.reaction?.fall || actor.downUntil>sim.elapsed);
    hitMark.pending=null;hitMark.kill=dead;hitMark.down=downed;hitMark.until=sim.elapsed+(dead?.32:downed?.24:.12);
  }
  // A shot carries the length of the block: everybody in earshot starts, and most of them run. Drivers hear it too.
  // A round that passes close to somebody without hitting them puts them on the ground (crowd.js).
  const flat=Math.hypot(ray.x,ray.z);
  alarmStreet({...event,y:sim.player.y},80,.85,{kind:'shot',line:flat>.5 ? {x:ray.x/flat,z:ray.z/flat,reach:result.distance*flat,hit:result.actor} : null});
  if(!sim.room)sim.noteGunfire(event.x,event.z,sim.player.y);
  sim.offence('gunfire',{x:event.x,y:sim.player.y,z:event.z,message:'Gunfire was reported.'});
  if(event.vehicle!=null)taxiTalk?.passengerFired(event.vehicle);
}
// Shots fired by other players, for the flash at the muzzle, while another game runs the street.
const peerShots=[];
/** Another player's round or blow has landed on this one (lobby.js). What it costs is decided here, in the game of whoever was hit. */
function peerStruck({from,name,kind,x,z,zone}){
  if(!started || !sim || sim.ending || sim.health<=0 || traveling || pickup?.active || pizzaShift?.active)return;
  const p=sim.player;
  if(kind==='shot'){
    sim.struckBy(from,name);
    p.shotMark={part:zone==='head'?'head':zone==='legs'?'thigh_l':'chest',at:sim.elapsed};
    sim.hurt(zone==='head'?60:zone==='legs'?15:25,'player');
    audio.effect('bodyHit',p,.55,17);
    // A round in the leg of somebody already badly hurt takes the leg from under them.
    if(zone==='legs' && sim.health>0 && sim.health<35 && p.mode==='walk')sim.pushPlayer(x*1.4,z*1.4,{fall:true,lift:.3,rest:.6});
  }else{
    // A blow is slipped or blocked as one from anybody on the street is (crowd.js).
    const fx=Math.sin(x),fz=Math.cos(x),heavy=z===1;
    const slipped=p.move?.kind==='dodge' && p.move.t>=.04 && p.move.t<=.28;
    const blocked=p.meleeBlock && fx*Math.sin(p.angle)+fz*Math.cos(p.angle)<-.35;
    if(slipped || blocked || p.mode!=='walk')return;
    sim.struckBy(from,name);
    sim.hurt(heavy?18:12,'player');
    audio.effect(heavy?'heavyHit':'bodyHit',p,.62,17);
    sim.pushPlayer(fx*(heavy?4.2:3.2),fz*(heavy?4.2:3.2),{fall:sim.health<30,clip:'hitChest'});
  }
  if(sim.elapsed-(peerStruck.said||-Infinity)>8 || peerStruck.by!==from){
    peerStruck.said=sim.elapsed;peerStruck.by=from;
    announce(name+(kind==='shot'?' is shooting at you':' hit you'));
  }
}
/** Another player fired: the shot is heard, its flash is seen, and the street takes fright as it does at anyone's gun. */
function peerFired(from,[x,y,z,tx,ty,tz]){
  if(!started || !sim || traveling)return;
  if(cityRides?.trip)taxiTalk?.passengerFired(onlineLobby?.passengerVehicle(from));
  const shot={at:sim.elapsed,hit:false,x,y,z,tx,ty,tz};
  if(onlineCity?.replica)peerShots.push(shot);else sim.police.shots.push(shot);
  const gap=Math.hypot(x-sim.player.x,z-sim.player.z);
  audio.gunshot(Math.max(.1,1-gap/170));
  const dx=tx-x,dz=tz-z,flat=Math.hypot(dx,dz);
  alarmStreet({x,y,z},80,.85,{kind:'shot',line:flat>.5 ? {x:dx/flat,z:dz/flat,reach:flat,hit:null} : null});
  if(!sim.room)sim.noteGunfire(x,z,y);
}
const meleeMarkerPosition=new THREE.Vector3();
function updateWeaponHUD(){
  const marker=$('melee-lock');
  marker.hidden=true;
  if(lockedPerson){
    const target=lockedPerson;
    meleeMarkerPosition.set(target.x,(target.y??sim.player.y)+(target.look?.height||1.75)*.73,target.z).project(camera);
    const {x,y,z}=meleeMarkerPosition;
    if(Math.abs(x)<=1 && Math.abs(y)<=1 && Math.abs(z)<=1){
      marker.style.left=(50+50*x)+'%';marker.style.top=(50-50*y)+'%';marker.hidden=false;
    }
  }
  const aiming=focusedAim();
  const eyeView=firstPersonActive(), restrained=eyeView && sim.police?.arrest>.2;
  const controls=weaponControls() && !restrained, ready=controls;
  if(!ready)input.aimToggled=false;
  const p=sim.player, reloading=p.reloading>0, raised=gunRaised();
  $('aim-dot').hidden=!ready || reloading || (eyeView || cabinAim.active) && !raised || p.mode!=='walk' && (!cabinAim.shoulder || cabinAim.blocked);
  $('aim-dot').classList.toggle('focused',aiming);
  // The reticle is as wide as the cone a shot may leave in: it opens at a run and with each shot, and closes as the gun settles.
  $('aim-dot').style?.setProperty?.('--reticle-size',Math.round(Math.max(14,8+gunSpread()*1600))+'px');
  if(hitMark.pending){
    if(sim.elapsed>hitMark.confirmBy || !onlineCity?.replica)hitMark.pending=null;
    else if(hitMark.pending.dead){sim.reputation.harm('killing',sim.elapsed,{target:hitMark.pending});hitMark.kill=true;hitMark.until=sim.elapsed+.32;hitMark.pending=null;}
  }
  $('aim-dot').classList.toggle('hit',sim.elapsed<hitMark.until);
  $('aim-dot').classList.toggle('kill',sim.elapsed<hitMark.until&&hitMark.kill);
  $('aim-dot').classList.toggle('down',sim.elapsed<hitMark.until&&Boolean(hitMark.down)&&!hitMark.kill);
  const ammo=$('weapon-status');
  ammo.hidden=!controls;
  if(controls){
    const label=reloading?'Reloading…':cabinAim.blocked && raised?'Turn toward a window':p.duckAmount>.25?'Ducking':`${p.rounds ?? GUN.rounds} / ${GUN.rounds} rounds`;
    if(ammo.textContent!==label)ammo.textContent=label;
  }
}
function dressPlayer() {
  if(!bodyShop)return;
  const design=sim.fitness.build(withTeamShirt(tryOnLook || sessionAppearance || loadPerson(),pickup?.shirtFor()));
  // What the police can know the player by (police.js): the clothes, and the look above the collar.
  sim.appearance=()=>({outfit:[design.top,design.bottom,design.shoes,design.topColour,design.bottomColour].join('|'),
    face:[design.hair,design.hairColour,design.hat,design.glasses,design.beard].join('|')});
  const {hairColour,...shape}=design,key=JSON.stringify(shape);
  const dyeChanged=hairColour!==playerHairColour;
  playerHairColour=hairColour;
  phoneHand?.tone(design.tone);
  if(sim) Object.assign(sim.player,{height:design.height,walkStyle:design.walkStyle,age:design.age});
  Object.assign(PLAYER_LOOK,{height:design.height,kit:design.sex>.5?KIT.woman:0,
    top:parseInt((design.topColour||'#192431').slice(1),16),bottom:parseInt((design.bottomColour||'#1c1d22').slice(1),16),
    skin:parseInt((design.tone||'#b98563').slice(1),16),hair:parseInt((design.hairColour||'#14110f').slice(1),16)});
  if(key===playerDesign){
    if(dyeChanged)playerBody?.dyeHair(hairColour,design.browColour);
    return;
  }
  playerDesign=key;
  bodyShop(design,'player').then(built=>{
    if(key!==playerDesign)return;
    built.look.hair=playerHairColour;built.look.brows=design.browColour || playerHairColour;
    if(playerBody){
      playerBody.trainingKit?.dispose();
      scene.remove(playerBody.mesh);disposeRestraints(playerBody);playerBody.dispose();
      playerGun?.traverse(part=>{part.geometry?.dispose();part.material?.dispose();});
    }
    playerBody=createHumanMesh(built,built.look);playerBody.mesh.traverse(object=>{object.layers.enable(ROOM_LAYER);object.layers.enable(SUBWAY_LAYER);});scene.add(playerBody.mesh);
    setHandSource(built,playerBody.meshes);
    playerGun=createGun(playerBody);
    playerItems?.dispose(); playerItems=carriedItems(2);
    playerItems.group.traverse(object=>{object.layers.enable(ROOM_LAYER);object.layers.enable(SUBWAY_LAYER);}); playerBody.mesh.add(playerItems.group);
  }).catch(error=>{if(key===playerDesign)playerDesign='';console.warn('The player could not be drawn:',error);});
}
/** Put the player's body where the player is, in the pose for what they are doing. */
let traversalPose,pickupBlendPose,strokePose,ladderPose,treadmillPose;
function showPlayer(dt,p,floor,eyeView,riding) {
  const mesh=playerBody.mesh;
  const lensActive=phoneCameraActive();
  const driving=p.mode==='drive'||p.mode==='passenger', skating=p.mode==='skate';
  const striking=p.swing>0 || ['kick','lowKick','stomp'].includes(p.move?.kind);
  const arrest=sim.police?.arrest||0, ending=sim.ending?.kind;
  const sample=!p.reaction && !p.move && !ending && !p.armed && !p.swing && interaction?.browse?.sample;
  const inspect=sample || (playerBody.inspect?.prop===p.carry && !p.reaction && !p.armed && !p.move && !sim.shopping.payment?playerBody.inspect:null);
  if(inspect){
    inspect.weight=THREE.MathUtils.damp(playerBody.inspect?.weight||0,sample?1:0,9,dt);
    playerBody.inspect=sample || inspect.weight>.008?inspect:null;
  }else playerBody.inspect=null;
  const visibleOnFoot=!p.water && !sim.seat && !sim.shopping.payment && !phoneHand?.amount &&
    (striking || p.armed || sample || p.carry && sim.shopping.stockInHand?.prop===p.carry || !(pizzaShift?.carry || pizzaShift?.gesture || courierBag(sim.mission) || p.carry));
  const dining=sim.seat && (sim.room?.kind==='eat'||sim.room?.kind==='bar') && !phoneHand?.amount;
  ownBody=eyeView && p.mode==='walk' && Boolean(ending || arrest>.2 || visibleOnFoot || sim.seat?.bed || dining || interaction?.reading);
  // Keep the seated arms, legs and the wheel grip in the driver's
  // view. The same eye-camera mask already hides the head on foot.
  const seatedBody=eyeView && (driving || p.mode==='bike') && !ending && !phoneHand?.amount;
  playerBody.setFirstPerson(ownBody || seatedBody ? camera : null);
  mesh.visible=!atmTerminal?.active && Boolean(ownBody || seatedBody || ((p.mode==='walk'||skating||riding||driving)&&!eyeView));
  // What the simulation has just begun is begun here too: a swing, a kick, a vault, a hand to a car door.
  const take=sim.room && !sim.seat && sim.doorway?.take;
  if(p.swing>0 && (sim.meleeAction!==playerSeen.action || p.swing>playerSeen.swing+.1))animator.punch(Math.abs(p.speed)>1.2,p.swingClip);
  playerSeen.action=sim.meleeAction;
  playerSeen.swing=p.swing||0;
  const access=p.move?.access;
  const exiting=p.move?.kind==='bail';
  const reaching=access && (p.move.kind==='door' || access.exit);
  const move = exiting || p.move?.approach?.length || reaching ? null : p.move?.clip || p.move?.kind || null;
  const traversing=move==='climb'||move==='vault';
  if(move&&!traversing&&move!==playerSeen.move){
    const rate=move==='getOut'?moves.clip(move).seconds/p.move.T:1;
    animator.play(move,{rate,fadeIn:.08,fadeOut:.18});
  }
  playerSeen.move=move;
  const contact=p.touchdown && p.touchdown!==playerSeen.touchdown?p.touchdown:null;
  playerSeen.touchdown=p.touchdown;
  const impact=contact?.impact ?? (playerSeen.grounded===false&&p.grounded!==false?-playerSeen.vy:0);
  playerSeen.grounded=p.grounded!==false;if(p.grounded===false)playerSeen.vy=p.vy||0;
  const held=p.mode==='passenger'?'sit':riding||driving?'drive':ending==='wasted'||sim.health<=0?'death':ending==='busted'||arrest>.57?'cuffed':sim.police.surrendering?'handsUp':null;
  // The fall plays from the start of Wasted and can settle before recovery.
  const heldTime=ending==='wasted' && held==='death'
    ? moves.clip(held).seconds*sim.ending.t/(sim.ending.T*.9) : undefined;
  const seat=held?null:sim.seat;
  // The pistol: brought up while it is out, kicked by each shot, and a new magazine when the last round has gone.
  const armed=Boolean(p.armed)&&p.mode==='walk'&&!held&&!seat&&!take&&!phoneHand?.amount;
  if(armed&&(p.firedAt||0)!==playerSeen.fired)animator.play('shoot',{rate:1.6,upperOnly:true,fadeIn:.03,fadeOut:.12});
  if(armed&&(p.reloading||0)>playerSeen.reloading+.5)animator.play('reload',{rate:1.25,upperOnly:true,fadeIn:.1,fadeOut:.2});
  playerSeen.fired=p.firedAt||0;playerSeen.reloading=p.reloading||0;
  if(playerGun)playerGun.visible=armed && (!eyeView || ownBody && !striking);
  const onFoot = p.mode === 'walk' && p.grounded && (!p.move || access && (access.motion?.u??0)<.21) && !p.reaction && !p.water &&
    !held && !seat && !take && !striking && !p.slide;
  const striding=onFoot && !armed;
  const focusedStep=onFoot && !p.move && !p.cover && !p.stealth && !grabbedPerson && !pickup?.active &&
    Boolean(armed?gunRaised():lockedPerson);
  const flight=striding && homeFlight(sim.room);
  const outsideFlight=striding && !sim.room && !subwayVisit && sim.fireFlight();
  const climb=flight || outsideFlight ? climbStride(flight||outsideFlight,p):striding?subwayVisit?.climb():null;
  const pose = animator.update(dt, {
    climb,strike:striking?sim.meleeAction:null,walkStyle: p.walkStyle, speed: p.mode === 'walk' ? (access && !p.move.approach?.length?0:seat?.stepSpeed ?? p.speed) : 0,
    strideScale: playerBody.rig.stride, strideEffort: striding || focusedStep ? p : null, focused:focusedStep,
    grounded: riding || traversing || exiting || p.grounded, vy: p.vy, sliding: (p.slide || 0) > 0, impact,
    jump:p.mode==='walk' && !held && !p.move && !p.reaction && !p.water && !seat && !striking && !armed,
    clearance:p.grounded?0:p.airGap,landingAge:contact?.age,
    guard: (p.guard || 0) > 0, aim: armed && (!eyeView || !striking) && gunRaised(), held, heldTime, seat,
  });
  const exercise=sim.workout.active;
  // The phone can look back at this body even when the gameplay camera hides it.
  if(!mesh.visible && !exercise && !lensActive && !onlineLobby?.joined && !(eyeView && (p.reaction || traversing)))return;
  mesh.position.set(p.x,floor+(p.lift||0)+(riding?.25:0),p.z);mesh.rotation.set(0,p.angle,0);
  const payment=sim.shopping.payment;
  const carry=!interaction?.reading && !p.reaction && p.mode==='walk' && !held && !take && !armed && !p.move && !p.swing ? (payment?payment.tender || 'cash':sample?.prop || pizzaShift?.carry || courierBag(sim.mission) || p.carry) : null;
  if(grabbedPerson && !p.reaction)moves.sample('clinch',sim.elapsed,pose);
  else if((p.cover || p.stealth && p.speed<.12) && !p.move && !p.reaction && !(p.swing>0) && !gunRaised())moves.sample('crouch',sim.elapsed,pose);
  else if(exiting)moves.sample(p.move.passenger?'sit':'drive',sim.elapsed,pose);
  else if(p.reaction && (!ending || p.reaction.train))moves.sample(p.reaction.brace?'idle':p.reaction.clip,p.reaction.time,pose);
  else if(p.pickupPose && pickup?.active){
    const {clip,time,weight}=p.pickupPose;
    if(weight){
      pickupBlendPose??=moves.newPose();
      moves.sample(clip,time,pickupBlendPose);moves.blend(pose,pickupBlendPose,weight,pose);
    }else moves.sample(clip,time,pose);
  }
  else if(p.mode==='bike'){
    const weight=bikeStance.footDown;
    moves.sample(weight===1?'cycleStop':'cycle',bikePedal,pose);
    if(weight>0 && weight<1){
      bikeStopPose??=moves.newPose();
      moves.sample('cycleStop',bikePedal,bikeStopPose);
      moves.blend(pose,bikeStopPose,weight*weight*(3-2*weight),pose);
    }
    const ride=sim.bike.motion;
    placeCycle(mesh,p,(playerBody.rig.height||1.76)/1.76,bikeStance.bank,ride?.grade,ride?.lift);
  }
  else if(skating){
    const clip=p.board.grind||p.board.manual?'skateBalance':p.board.pushing?'skatePush':'skateRoll';
    moves.sample(clip,p.board.pushing?p.board.phase:sim.elapsed,pose);
    const shift=-.065*p.board.manual;
    mesh.position.x+=shift*Math.sin(p.angle);mesh.position.z+=shift*Math.cos(p.angle);
    skateStance=boardMesh.userData.footwork.update(p.board,p,dt);
    // Through a pop the upper body sinks, drives up, tucks and soaks up the landing.
    skatePose??=moves.newPose();
    for(const posture of ['crouch','reach','tuck','absorb']){
      if(skateStance[posture]<.01)continue;
      moves.sample('skate'+posture[0].toUpperCase()+posture.slice(1),0,skatePose);moves.blend(pose,skatePose,skateStance[posture],pose);
    }
    // The rider stays upright over a deck that tips for a pop, and leans further into a carve than
    // the trucks do. The hips open toward the way of travel to push.
    if(p.board.grind)mesh.quaternion.copy(boardMesh.quaternion);
    else mesh.quaternion.setFromEuler(skateEuler.set((p.board.switch?-p.board.pitch:p.board.pitch)+.25*p.board.pop,
      p.angle+p.board.spin+(p.board.switch?Math.PI:0),p.board.lean+skateStance.lean,'YXZ'));
    mesh.rotateY(skateStance.turn-Math.PI/2);
    mesh.position.y+=.095-.33*p.board.tuck+skateStance.hips;
  }
  else if(p.water && !p.grounded && !ending){
    const w=p.water;
    if(w.exit?.ladder && !w.exit.pull)moves.sample('ladder',w.exit.climbTime||0,pose);
    else if(w.exit)moves.sample('climb',w.exit.ladder ? .4+w.exit.pull*.9 : w.exit.t*1.3,pose);
    else{
      const time=w.phase??sim.elapsed, effort=w.effort??Math.min(1,Math.abs(p.speed));
      const pitch=w.tilt||0, moving=effort;
      const dive=THREE.MathUtils.smoothstep(w.depth||0,0,.58);
      const lean=.11+moving*(1.14+pitch*(pitch>0?1.58:1.37)+dive*.18);
      moves.sample('treadWater',time,pose);
      if(moving>.001){
        strokePose??=moves.newPose();
        moves.sample('swim',time,strokePose);
        moves.blend(pose,strokePose,moving,pose);
        if(dive){
          moves.sample('diveStroke',time,strokePose);
          moves.blend(pose,strokePose,moving*dive,pose);
        }
      }
      const back=.93*Math.sin(lean);
      mesh.rotateX(lean);
      mesh.position.y+=1.52*(1-Math.cos(lean))+.035*Math.sin(time*6.61);
      mesh.position.x-=Math.sin(p.angle)*back;
      mesh.position.z-=Math.cos(p.angle)*back;
    }
  }
  else if(driving)moves.sample(p.duckAmount>.01?'driveDuck':held,p.duckAmount||sim.elapsed,pose);
  else if(traversing){
    const phase=p.move.phase??p.move.t/p.move.T;
    // Keep the gait clock advancing behind the move so the last frame can
    // settle into the pose the player will actually use after the landing.
    traversalPose??=moves.newPose();
    moves.sample(move,phase*moves.clip(move).seconds,traversalPose);
    if(p.move.ladderWeight>0){
      ladderPose??=moves.newPose();
      moves.sample('ladder',p.move.ladderTime,ladderPose);
      moves.blend(traversalPose,ladderPose,p.move.ladderWeight,traversalPose);
    }
    const weight=THREE.MathUtils.smoothstep(phase,0,.10)*(1-THREE.MathUtils.smoothstep(phase,.83,1));
    moves.blend(pose,traversalPose,weight,pose);
  }
  else if(take?.hand && !ending) {
    pickupBlendPose??=moves.newPose();
    moves.sample('pickUp',take.clipTime,pickupBlendPose);
    moves.blend(pose,pickupBlendPose,take.reach,pose);
  }
  if(p.stealth && striding && p.speed>=.12){
    pose.pelvis[1]-=.085;
  }
  const stock=carry && (carry===sample?.prop || carry===sim.shopping.stockInHand?.prop);
  const release=!p.reaction && !held && !armed && !p.move && !carry && pizzaShift?.release;
  const boxed=carry==='pizzaBox'||release;
  const eating=mealMotion(carry),lift=eating?.lift||0;
  const bite=eating && !phoneHand?.amount && !ending && playerBody.rig.lips &&
    (carry.startsWith('plate-hand-') || carry==='fork' && seat && sim.shopping.eating.table && sim.shopping.eating.setting);
  const eatingPlate=eating && !eating.handheld && carry.startsWith('plate-');
  if(exercise?.blend && exercise.machine.shape==='treadmill'){
    const clip=exercise.drill.id;
    treadmillPose??=moves.newPose();
    moves.sample(clip,exercise.phase*2*moves.clip(clip).seconds,treadmillPose);
    moves.blend(pose,treadmillPose,exercise.blend,pose);
  }
  beforeBrace(p.reaction,playerFitted);
  beforeDrop(p.reaction,playerFitted);
  fitPose(moves,playerBody.rig,pose,playerFitted,seat,eating?.glass||bite||stock||boxed?null:carry,eatingPlate && !phoneHand?.amount?0:lift);
  const natural=!exercise?.blend && !p.stealth && !p.cover && !grabbedPerson && !(p.guard>0) && !pickup?.active && !animator.playing;
  if((striding || traversing || animator.jump) && natural){
    // Crossfade shoe corrections over the same frames as the traversal clip.
    const settle=traversing ? THREE.MathUtils.smoothstep(p.move.t/p.move.T,.83,1) : 1;
    streetStance(playerBody.rig,playerFitted,sim.elapsed,p.speed,Boolean(carry || phoneHand?.amount),settle);
    if(animator.jump)fitJump(playerBody.rig,playerFitted,animator.jump,Boolean(carry));
  }
  const walking=natural && striding && !animator.jump && !p.standing;
  if(climb && !flight)mesh.position.y+=climb.offset;
  const shuffling=focusedStep && !animator.jump && !p.standing && !animator.playing;
  footwork(playerBody.rig,playerFitted,walking || shuffling?p:null,animator.strideCycle,dt,climb,animator.shuffle);
  clubDance.apply(sim,playerBody.rig,playerFitted,dt,natural&&!held&&!carry&&!phoneHand?.amount&&!lockedPerson&&!interaction?.open);
  const listening=interaction?.speaker;
  const looking=walking && !p.move && !sim.ending && !fitting &&
    !phone?.open && !phoneHand?.amount && !sim.shopping.payment && !pizzaShift?.gesture &&
    !(lift>0) && (!interaction?.open || listening);
  let nearby;
  if(looking){
    const view=sim.room && sim.doorway;
    nearby=view?[...(view.actors||[]),...(view.visitors||[])]:
      (sim.nearbyPeople?.(p,3.5)||[]).filter(o=>!o.visit && !o.vehicleSeat);
  }
  const attention=attend(dt,looking?p:null,playerBody.rig,playerFitted,nearby,
    listening || lockedPerson,angleDifference(yaw,p.angle),Boolean(carry),eyeView);
  playerBody.setExpression(attention?.expression||0);
  if(pickup?.active && p.grounded && !ending){
    const sin=Math.sin(p.angle),cos=Math.cos(p.angle);
    fitPitchFeet(playerBody.rig,playerFitted,(x,z)=>sportsCourts.floorAt(pickup.courtId,p.x+x*cos+z*sin,p.z-x*sin+z*cos)-p.y);
  }
  if(sim.looseBoard?.pickup && boardMesh?.visible && !held && !p.reaction && !p.move)
    fitBoardRecovery(playerBody.rig,playerFitted,p,sim.looseBoard,boardMesh);
  if(p.pickupHands)fitBasketballHands(playerBody.rig,playerFitted,p.pickupHands);
  if(p.mode==='bike')fitCyclist(playerBody.rig,playerFitted,bikePedal*2*Math.PI/PEDAL_PERIOD,bikeStance.footDown,sim.bike.motion);
  if(p.reaction?.fall && (!ending || p.reaction.train))fitFallPose(playerBody.rig,playerFitted,p.reaction,p.angle);
  if(p.reaction?.brace && !ending)fitBrace(playerBody.rig,playerFitted,p.reaction,p.angle);
  if(!ending)fitCarExit(playerBody.rig,playerFitted,p,
    exiting && carModels.get(p.move.car)?.userData.detail?.driver?.userData.cabin,dt);
  const cup=coffeeVessel(carry)||(!eating && frozenGrip(carry));
  const drink=cup && playerBody.rig.lips && fitDrink(playerBody.rig,playerFitted,cup,{
    time:sim.elapsed,lift:Math.min(1,lift*1.12),tilt:THREE.MathUtils.smoothstep(lift,.89,1),
    table:eating?.glass,seated:Boolean(seat),motion:Math.min(1,p.speed/1.25),shelter:attention?.shelter
  });
  if(access && !ending && !p.move.approach?.length){
    const car=sim.cars.find(c=>c.id===p.move.car);
    fitDoorPose(moves,playerBody.rig,playerFitted,p.move,sim.elapsed,-3*(car?._steering||0),clamp((car?.y??floor)-floor,-.2,.2));
  }
  playerItems.begin();
  if(boxed){
    const box=carryPizzaBox(playerBody.rig,playerFitted,1,release,p);
    if(!release || release.show)playerItems.add('pizzaBox',box.position,0,box.rotation);
  }
  if(stock && sim.shopping.handover && !sample){
    mesh.updateMatrix();
    const pass=fitExchange(playerBody.rig,playerFitted,sim.shopping.handover.task,mesh.matrix,p.angle,false);
    if(pass.visible)playerItems.add(carry,pass.position,0,pass.rotation);
  }else if(stock){
    const item=fitPurchase(playerBody.rig,playerFitted,carry,sim.elapsed,Boolean(seat),playerBody.meshes,playerBody.inspect,sim.shopping.stockInHand?.side);
    if(sample)sample.focus=item.focus||item.position;
    playerItems.add(carry,item.position,0,item.rotation);
  }
  if(walking && subwayVisit && !phoneHand?.amount && !carry){
    const j=subwayVisit.journey;
    if(j.gift)fitSubwayTip(playerBody.rig,playerFitted,j,p,playerItems);
    else if(j.tap)fitFareTap(playerBody.rig,playerFitted,j,p,playerItems);
  }
  let jaw;
  if(bite){
    mesh.updateMatrix();
    jaw=fitPlayerBite(playerBody.rig,playerFitted,sim.shopping.eating,sim.elapsed,mesh.matrix,playerItems);
  }
  const mouth=eating?THREE.MathUtils.smoothstep(lift,.81,.984):0;
  const sipping=eating && sim.shopping.eating.drink;
  playerBody.setMouth(jaw?.open??(sipping?0:mouth),jaw?.chew,sipping?mouth:0);
  const reading=interaction?.reading;
  if(reading && (reading.held || seat?.reading && seat.weight>.98) && !ending && !carry && !phoneHand?.amount)
    fitPlayerReading(playerBody.rig,playerFitted,reading,seat?.reading,playerItems,dt);
  const usePhone=phoneHand?.amount && p.mode==='walk' && !take && !traversing && !p.reaction &&
    !ending && !seat?.bed && !carry && !striking && !p.move &&
    phoneHand.fit(playerBody,playerFitted,sim.elapsed,seat,phone?.screen==='camera');
  playerBody.setWound(sim.health<100?p.shotMark:null);
  if(sim.fishing?.active){
    mesh.updateMatrix();fishingGear?.fit(playerBody.rig,playerFitted,mesh.matrix);
  }
  if(exercise)showWorkout(playerBody,playerFitted,exercise,ROOM_LAYER);
  if(market?.stroke && !held && !usePhone && !carry && !p.reaction){
    mesh.updateMatrix();
    fitPetHand(playerBody.rig,playerFitted,mesh.matrix,standMesh.market.crown(market.pet.stand,strikeGoal),market.pet,sim.elapsed);
  }
  playerBody.pose(playerFitted,dt,!driving && !p.water && !sim.seat && !p.reaction?.fall);
  updateRestraints(playerBody,held==='cuffed' && (ending==='busted' || arrest>.92));
  fitStrikeContact(playerBody,sim.meleeAction);
  if(grabbedPerson){
    const sin=Math.sin(p.angle),cos=Math.cos(p.angle);
    const target=grabbedPerson;
    if(!figures?.contactJoint?.(target,'spine_03',receiverJoint))
      receiverJoint.set(target.x,target.y+(target.look.height||1.75)*.73,target.z);
    for(const side of ['l','r']){
      const across=side==='l'?.13:-.13;
      strikeGoal.copy(receiverJoint);strikeGoal.x+=across*cos-.14*sin;strikeGoal.z-=across*sin+.14*cos;
      reachWithHand(playerBody,side,jointOrigin,strikeGoal);
    }
  }
  if((shoulderActive || ownBody) && gunRaised() && playerGun?.visible && !p.reaction && !p.water && !(p.reloading>0)){
    const sinceShot=sim.elapsed-(p.firedAt??-Infinity),recoil=sinceShot<.5?Math.exp(-sinceShot/.07)*.15:0;
    const angle=(ownBody?clamp(headPitch,-1.25,1.25):shoulderPitch)-recoil;
    sightTarget.set(p.x+20*Math.sin(yaw),floor+1.45-20*Math.tan(angle),p.z+20*Math.cos(yaw));
    aimHeldGun(playerBody,playerGun,sightTarget,1.2);
  }
  if(skating && skateStance){
    turnSkaterGaze(playerBody,skateStance.gaze);
    plantSkateFeet(playerBody,skateStance);
    if(p.board.grab){
      boardMesh.localToWorld(skateTarget.set(p.board.grab*.10,.115+.31*p.board.tuck,.035));
      reachWithHand(playerBody,p.board.grab<0?'l':'r',gripOffset,skateTarget);
    }
  }
  const kitchenGesture=pizzaShift?.gesture;
  if(kitchenGesture && !boxed && !armed && !held && !p.move && !p.reaction){
    const spot=kitchenGesture.spot,t=kitchenGesture.progress,sweep=Math.sin(Math.PI*t);
    if(Math.hypot(p.x-spot.x,p.z-spot.z)<1.55){
      for(const side of (kitchenGesture.op==='stretch'?['r','l']:['r'])){
        const hand=playerBody.bones[playerBody.rig.index.get('hand_'+side)];
        hand.localToWorld(handStart.copy(gripOffset));
        const offset=kitchenGesture.op==='stretch'?(side==='r'?.09:-.09)*sweep:Math.sin(t*Math.PI*2)*.065;
        const goal=cashTarget.set(spot.x+offset,spot.y+.06+.05*(1-sweep),spot.z).lerp(handStart,1-sweep);
        reachWithHand(playerBody,side,gripOffset,goal);
      }
    }
  }
  if(kitchenGesture?.tool && !armed && !held){
    const hand=playerBody.bones[playerBody.rig.index.get('hand_r')];
    const point=hand.localToWorld(gripHere.copy(gripOffset));
    playerItems.add(kitchenGesture.tool,mesh.worldToLocal(point),0);
  }
  if(carry && !bite && !stock && !boxed){
    if(payment && (carry==='cash' || carry==='card')){
      const hand=playerBody.bones[playerBody.rig.index.get('hand_l')];
      hand.localToWorld(handStart.copy(cashPinch.fromArray(pinchOffset(playerBody.rig))));
      cashTarget.set(payment.x,payment.y??(floor+1.12),payment.z);
      cashTarget.lerp(handStart,1-(payment.y==null?.7:1)*paymentReach(payment));
      reachWithHand(playerBody,'l',cashPinch,cashTarget);
    }
    const hand=playerBody.bones[playerBody.rig.index.get('hand_l')];
    const point=hand.localToWorld(gripHere.fromArray(gripOffsetFor(playerBody.rig,carry)));
    if(payment?.follow)payment.follow(point,sim.elapsed);
    else if(drink)playerItems.add(carry,drink.position,0,drink.rotation);
    else playerItems.add(carry,mesh.worldToLocal(point),0);
    if(eatingPlate && !phoneHand?.amount)eatFromPlate(playerBody,point,eating);
    else if(carry==='fork' && eating?.loaded)playerItems.add('morsel',point,0,null,eating.color);
  }
  if(usePhone)phoneHand.showFitted(playerBody);
  else if(phoneHand?.amount && (mesh.visible || lensActive) && !take && !traversing && !p.reaction && !ending){
    const {bones,rig}=playerBody, head=bones[rig.index.get('Head')], palm=bones[rig.index.get('hand_r')];
    head.rotateX((phone?.screen==='camera' && phone.facing==='selfie' ? -.2 : .14)*phoneHand.amount);
    for(const [i,q] of fingerPose(rig,'phone','r'))bones[i].quaternion.fromArray(q);
    head.getWorldPosition(phoneTarget);mesh.worldToLocal(phoneTarget);
    phoneTarget.x-=.14;phoneTarget.y-=.21;phoneTarget.z+=.31;
    mesh.localToWorld(phoneTarget);
    palm.localToWorld(phonePalm.copy(gripOffset));
    phoneTarget.lerp(phonePalm,1-phoneHand.amount);
    reachWithHand(playerBody,'r',gripOffset,phoneTarget);
    phoneHand.inPalm(palm,rig.bones[rig.index.get('middle_01_r')].t,mesh);
  }
  if(traversing && p.move.support?.bus){
    const bus=streetBuses?.vehicle(p.move.support.id);
    if(bus){
      fitVehicleHands(playerBody,p,bus.model.root);
      fitVehicleFeet(playerBody,p,bus.frame);
    }
  }else if(traversing && !p.move.support){
    const t=p.move.phase??p.move.t/p.move.T,grip=p.move.grip;
    const w=Math.max(0,Math.min(1,t/.17,(.72-t)/.18));
    const {bones,rig}=playerBody;
    for(const side of (move==='climb'?['l','r']:['l'])){
      const hand=bones[rig.index.get('hand_'+side)],offset=side==='l'?.20:-.20;
      const rung=(side==='l'?p.move.leftRung:p.move.rightRung)??0;
      const release=Math.sin(Math.PI*(rung%1))*.062;
      const edge=cashTarget.set(grip.x+Math.cos(p.angle)*offset-Math.sin(p.angle)*release,grip.y+.025-rung*.285,grip.z-Math.sin(p.angle)*offset-Math.cos(p.angle)*release);
      edge.lerp(hand.localToWorld(handStart.copy(gripOffset)),1-w);
      reachWithHand(playerBody,side,gripOffset,edge);
      const hold=(p.move.ladderWeight||0)*(1-release/.062);
      if(hold>0)for(const [i,q] of fingerPose(rig,'support',side))bones[i].quaternion.slerp(handTurn.fromArray(q),hold);
    }
    if(p.move.ladderWeight>0)plantLadderFeet(playerBody,p);
  } else if(p.standing && p.grounded){
    const car=p.standing.bus?streetBuses?.vehicle(p.standing.id)?.frame:sim.cars.find(c=>c.id===p.standing.id);
    if(car)fitVehicleFeet(playerBody,p,car);
  }
  if(take?.hand && !ending) {
    for(const [i,q] of fingerPose(playerBody.rig,'pinch'))playerBody.bones[i].quaternion.slerp(handTurn.fromArray(q),take.reach);
    const hand=playerBody.bones[playerBody.rig.index.get('hand_l')];
    hand.localToWorld(handStart.copy(cashPinch.fromArray(pinchOffset(playerBody.rig))));
    cashTarget.set(take.hand.x,floor+take.hand.y,take.hand.z).lerp(handStart,1-take.reach);
    reachWithHand(playerBody,'l',cashPinch,cashTarget);
  }
}

/** WASTED or BUSTED: the picture drains and the word comes up while the world runs slow, and both go when the player is put back. */
function showEnding() {
  const ending=sim.ending,kind=ending?.kind||null;
  if(kind===endingShown)return;
  endingShown=kind;
  if(kind){audio.sceneCue(kind);interaction?.close();phone?.setOpen(false);}
  const panel=$('ending');
  if(!panel)return;
  document.body?.classList?.toggle('ending-wasted',kind==='wasted');
  document.body?.classList?.toggle('ending-busted',kind==='busted');
  document.body?.classList?.toggle('ending-train',kind==='wasted' && !!sim.player.reaction?.train);
  panel.hidden=!kind;
  if(kind){$('ending-word').textContent=kind==='wasted'?'WASTED':'BUSTED';$('ending-line').textContent=ending.line||'';panel.className='ending '+kind;}
}

function animatePerson(mesh,moving,time,speed=1) {
  const swing=moving?Math.sin(time*8*Math.max(.6,Math.min(speed,1.6)))*.4:0;
  const legs=mesh.userData.legs||[],arms=mesh.userData.arms||[];
  legs.forEach((leg,i)=>{if(leg?.rotation)leg.rotation.x=swing*(i%2?-1:1);});
  arms.forEach((arm,i)=>{if(arm?.rotation)arm.rotation.x=swing*(i%2?1:-1)*.7;});
}

// Turn a posed limb towards a checkout target in the joint's own frame.
const handStart=new THREE.Vector3(), gripHere=new THREE.Vector3(), gripGoal=new THREE.Vector3(), gripTurn=new THREE.Quaternion();
function aimLimb(joint, tip, offset, target){
  joint.worldToLocal(tip.localToWorld(gripHere.copy(offset)));
  joint.worldToLocal(gripGoal.copy(target));
  if(gripHere.lengthSq()>.00001 && gripGoal.lengthSq()>.00001)
    joint.quaternion.multiply(gripTurn.setFromUnitVectors(gripHere.normalize(),gripGoal.normalize()));
}
// Solve a two-link reach in the current bend plane. This preserves the elbow
// direction of the animation, including on a short arm and near full extension.
const shoulderAt=new THREE.Vector3(), elbowAt=new THREE.Vector3(), palmAt=new THREE.Vector3();
const reachAxis=new THREE.Vector3(), bendAxis=new THREE.Vector3(), elbowGoal=new THREE.Vector3(), jointOrigin=new THREE.Vector3();
function reachWithHand(body,side,offset,target){
  const {bones,rig}=body, shoulder=bones[rig.index.get('upperarm_'+side)];
  const elbow=bones[rig.index.get('lowerarm_'+side)], hand=bones[rig.index.get('hand_'+side)];
  reachJointChain(shoulder,elbow,hand,offset,target);
}
function reachJointChain(shoulder,elbow,hand,offset,target,bendHint=null,bendWeight=0){
  shoulder.getWorldPosition(shoulderAt);elbow.getWorldPosition(elbowAt);
  hand.localToWorld(palmAt.copy(offset));
  const upper=elbowAt.distanceTo(shoulderAt), lower=palmAt.distanceTo(elbowAt);
  reachAxis.subVectors(target,shoulderAt);
  const gap=reachAxis.length();
  if(gap<.0001) return;
  reachAxis.divideScalar(gap);
  bendAxis.subVectors(elbowAt,shoulderAt).normalize();
  if(bendHint)bendAxis.lerp(bendHint,bendWeight);
  bendAxis.addScaledVector(reachAxis,-bendAxis.dot(reachAxis));
  if(bendAxis.lengthSq()<1e-7){
    bendAxis.set(0,-1,0);
    if(Math.abs(reachAxis.y)>.95) bendAxis.set(1,0,0);
    bendAxis.addScaledVector(reachAxis,-bendAxis.dot(reachAxis));
  }
  const d=clamp(gap,Math.abs(upper-lower)+.0001,upper+lower-.0001);
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  elbowGoal.copy(shoulderAt).addScaledVector(reachAxis,along)
    .addScaledVector(bendAxis.normalize(),Math.sqrt(Math.max(0,upper*upper-along*along)));
  aimLimb(shoulder,elbow,jointOrigin,elbowGoal);
  aimLimb(elbow,hand,offset,target);
}
// Fit only the delivery and first part of recovery. Keep the authored wind-up,
// supporting foot and follow-through, including on swings that miss.
const strikeAim=new THREE.Vector3(), strikeGoal=new THREE.Vector3(), strikeMarker=new THREE.Vector3();
const strikeOffset=new THREE.Vector3(), receiverJoint=new THREE.Vector3(), strikeBend=new THREE.Vector3();
function fitStrikeContact(body,action) {
  figures?.trackContact?.(grabbedPerson || action?.target);
  if(!action || sim.player.reaction)return;
  const point=action.committed?action.point:action.aim;
  if(!point)return;
  const {profile,target,timing}=action;
  const age=action.age??sim.elapsed-action.started, impactFrame=action.committed && !action.presented;
  const handStrike=profile.limb==='hand';
  const weight=impactFrame ? 1 : THREE.MathUtils.smoothstep(age,timing.contact*(profile.limb==='foot' ? .45:.24),timing.contact)*
    (1-THREE.MathUtils.smoothstep(age,timing.contact+.025,timing.contact+(handStrike ? .176:.14)));
  if (!weight) return;
  const {side,limb}=profile, foot=limb==='foot', elbow=limb==='elbow';
  strikeAim.copy(point);
  if (!action.committed || impactFrame) {
    const joint=profile.joint;
    const officer=officerModels.get(target.id)?.body;
    const bone=officer?.bones[officer.rig.index.get(joint)];
    if (bone) {
      bone.getWorldPosition(receiverJoint).sub(officer.mesh.position);
      receiverJoint.x+=target.x;receiverJoint.y+=target.y||0;receiverJoint.z+=target.z;
    }
    if (bone || figures?.contactJoint?.(target,joint,receiverJoint)) {
      const dx=body.mesh.position.x-receiverJoint.x, dz=body.mesh.position.z-receiverJoint.z;
      const d=Math.hypot(dx,dz)||1, radius=(profile.joint==='neck_01' ? .13 : .18)*(target.look?.height||1.76)/1.76;
      strikeAim.set(receiverJoint.x+dx/d*radius,receiverJoint.y,receiverJoint.z+dz/d*radius);
    }
    if (impactFrame) Object.assign(point,{x:strikeAim.x,y:strikeAim.y,z:strikeAim.z});
  }
  const sides=action.clip==='palmPush'?['l','r']:[side];
  let error=Infinity;
  for (const hand of sides) {
    const joint=name=>body.bones[body.rig.index.get(name+'_'+hand)];
    const upper=joint(foot?'thigh':'upperarm'), lower=joint(foot?'calf':'lowerarm');
    const end=elbow?lower:joint(foot?'foot':'hand');
    strikeOffset.set(0,0,0);
    if (!elbow) strikeOffset.copy(joint(foot?'ball':'middle_01').position);
    const goal=strikeGoal.copy(strikeAim);
    if (sides.length===2) {
      const spread=hand==='l' ? .095 : -.095;
      goal.x+=spread*Math.cos(sim.player.angle);goal.z-=spread*Math.sin(sim.player.angle);
    }
    // Keep the knuckles on the approach side until contact. Otherwise
    // the recorded fist can pass through a close face and come back out.
    if(handStrike && !impactFrame){
      const remaining=timing.contact-age;
      const pull=remaining>0 ? Math.min(.32,remaining*(profile.straight?4.6:3)) :
        .11*THREE.MathUtils.smoothstep(-remaining,.025,.16);
      const angle=sim.player.angle;
      const arc=remaining>0 && !profile.straight ? (hand==='l'?1:-1)*pull*.44 : 0;
      goal.x+=Math.cos(angle)*arc-Math.sin(angle)*pull;
      goal.z-=Math.sin(angle)*arc+Math.cos(angle)*pull;
    }
    const actual=end.localToWorld(strikeMarker.copy(strikeOffset));
    actual.lerp(goal,weight);
    if (elbow) aimLimb(upper,lower,jointOrigin,actual);
    else if(foot)reachJointChain(upper,lower,end,strikeOffset,actual);
    else {
      // The elbow's natural bend becomes ambiguous at full extension.
      // Keep it below and on the same side of the fist through recovery.
      const outward=(hand==='l'?1:-1)*(profile.straight ? .32:1.2);
      strikeBend.set(outward*Math.cos(sim.player.angle),-1,-outward*Math.sin(sim.player.angle)).normalize();
      reachJointChain(upper,lower,end,strikeOffset,actual,strikeBend,.89*weight);
    }
    error=Math.min(error,end.localToWorld(strikeMarker.copy(strikeOffset)).distanceTo(goal));
  }
  if (impactFrame) {
    action.presented=true;
    action.touched=error<=.085 && sim.clearStrikePath(profile,strikeAim);
  }
}

// Cache contact points in their panel's coordinates so a rocking hood or door
// carries the planted palm with it. Raycast only when acquiring the handhold.
const climbRay=new THREE.Raycaster(), climbDown=new THREE.Vector3(0,-1,0);
const climbNormal=new THREE.Vector3(), climbForward=new THREE.Vector3(), climbAcross=new THREE.Vector3();
const climbBasis=new THREE.Matrix4(), climbTurn=new THREE.Quaternion(), handTurn=new THREE.Quaternion();
const wristTarget=new THREE.Vector3(), palmOffset=new THREE.Vector3(), shoulderShift=new THREE.Vector3();
const gripFrames=new WeakMap(), elbowAway=new THREE.Vector3();
function findCarGrip(mesh,move,side,width,angle){
  const sx=Math.sin(angle),sz=Math.cos(angle);
  if(move.bus){
    // The ridge is level and follows the transit model's actual yaw.
    // Store the grip in local space just as for a turning car panel.
    const offset=side==='l'?width:-width;
    const point=new THREE.Vector3(move.grip.x+sx*.064+sz*offset,move.grip.y+.009,move.grip.z+sz*.064-sx*offset);
    return {panel:mesh,point:mesh.worldToLocal(point),normal:new THREE.Vector3(0,1,0)};
  }
  const pieces=Object.values(mesh.userData.detail.pieces)
    .filter(panel=>panel.visible && panel.parent.visible);
  const start=move.grip, spread=(side==='l'?1:-1)*width;
  let best=null,score=Infinity;
  for(const fraction of [1,.70,.40]){
    for(const i of [2,1,3,0,4,-1,5,-2,6,-3,7,8,9,10,11]){
      const depth=i*.045,offset=fraction*spread;
      if(Math.abs(depth-.09)>=score)break;
      climbRay.ray.origin.set(start.x+sx*depth+sz*offset,start.y+2,start.z+sz*depth-sx*offset);
      climbRay.ray.direction.copy(climbDown);
      const hit=climbRay.intersectObjects(pieces,false)[0];
      if(!hit)continue;
      climbNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if(climbNormal.y<.36)continue;
      const cost=Math.abs(depth-.09)+.6*(1-fraction)+.9*Math.abs(hit.point.y-(move.kind==='climb'?Math.max(move.to.y,start.y):start.y))+.28*(1-climbNormal.y);
      if(cost>=score)continue;
      score=cost;
      best={panel:hit.object,point:hit.object.worldToLocal(hit.point),normal:hit.face.normal.clone()};
    }
    if(best)break;
  }
  return best;
}
function fitVehicleHands(body,p,mesh){
  const move=p.move, phase=move.phase??move.t/move.T, mantle=move.kind==='climb';
  const planting=THREE.MathUtils.smoothstep(phase,0,mantle?.191:.16);
  const weight=planting*(1-THREE.MathUtils.smoothstep(phase,mantle?.66:.39,mantle?.856:.54));
  if(!weight)return;
  mesh.updateWorldMatrix(true,true);
  let holds=gripFrames.get(move);
  if(!holds || holds.mesh!==mesh){
    const {rig,bones}=body;
    const thighs=['l','r'].map(side=>bones[rig.index.get('thigh_'+side)]);
    holds={mesh,hands:[],thighs,legTurns:thighs.map(()=>new THREE.Quaternion())};
    for(const side of mantle?['l','r']:['l']){
      const upper=bones[rig.index.get('upperarm_'+side)],lower=bones[rig.index.get('lowerarm_'+side)],hand=bones[rig.index.get('hand_'+side)];
      const grip=findCarGrip(mesh,move,side,rig.height*.115,p.angle);
      if(!grip)continue;
      const offset=new THREE.Vector3().fromArray(rig.bones[rig.index.get('middle_01_'+side)].t).multiplyScalar(.72);
      offset.x+=(side==='l'?1:-1)*.014;
      const start=hand.getWorldPosition(new THREE.Vector3()),begin=hand.getWorldQuaternion(new THREE.Quaternion());
      const support=fingerPose(rig,'support',side).map(([i,q])=>[bones[i],new THREE.Quaternion().fromArray(q)]);
      holds.hands.push({...grip,side,upper,lower,hand,offset,start,begin,support,wrist:new THREE.Vector3(),turn:new THREE.Quaternion()});
    }
    gripFrames.set(move,holds);
  }
  for(const h of holds.hands){
    climbNormal.copy(h.normal).transformDirection(h.panel.matrixWorld);
    climbForward.set(Math.sin(p.angle),0,Math.cos(p.angle));
    climbForward.addScaledVector(climbNormal,-climbForward.dot(climbNormal)).normalize();
    // The knuckles point up the panel while the palm faces into it.
    climbAcross.copy(climbNormal).multiplyScalar(h.side==='l'?-1:1);
    climbBasis.makeBasis(climbAcross,climbForward,reachAxis.crossVectors(climbAcross,climbForward));
    h.turn.setFromRotationMatrix(climbBasis);
    h.panel.localToWorld(h.wrist.copy(h.point)).sub(palmOffset.copy(h.offset).applyQuaternion(h.turn));
  }
  // Share load with the legs: keep the shoulders within arm's reach as
  // the hips rise and the lead foot takes over. Do not stretch the arms.
  if(mantle && holds.hands.length){
    // Hinge at the waist before shifting weight. A low hood takes a deeper
    // forward bend than a roof rail, while the legs keep their footholds.
    const pelvis=body.bones[body.rig.index.get('pelvis')],spine=body.bones[body.rig.index.get('spine_01')];
    const {thighs,legTurns}=holds;
    thighs.forEach((thigh,i)=>thigh.getWorldQuaternion(legTurns[i]));
    const hip=pelvis.getWorldPosition(palmOffset);
    const palm=holds.hands[0];
    palm.upper.getWorldPosition(shoulderAt);
    const drop=shoulderAt.y-palm.wrist.y;
    const sx=Math.sin(p.angle),sz=Math.cos(p.angle);
    const reach=(shoulderAt.x-hip.x)*sx+(shoulderAt.z-hip.z)*sz;
    const pitch=Math.atan2(reach,shoulderAt.y-hip.y);
    // The climb clip already inclines the spine. Target a total pitch
    // from the actual shoulder rather than adding another full bend.
    const load=THREE.MathUtils.smoothstep(drop,-.05,1.19);
    const lean=(.119+1.314*load-pitch)*weight;
    const neck=body.bones[body.rig.index.get('neck_01')];
    for(const [joint,angle] of [[pelvis,.74*lean],[spine,.26*lean],[neck,-.43*weight*load]]){
      joint.parent.getWorldQuaternion(climbTurn);
      reachAxis.set(sz,0,-sx).applyQuaternion(climbTurn.invert());
      joint.quaternion.premultiply(handTurn.setFromAxisAngle(reachAxis,angle));
    }
    thighs.forEach((thigh,i)=>{
      thigh.parent.getWorldQuaternion(climbTurn);
      thigh.quaternion.copy(climbTurn.invert().multiply(legTurns[i]));
    });
    shoulderShift.set(0,0,0);
    for(let pass=0;pass<3;pass++)for(const h of holds.hands){
      h.upper.getWorldPosition(shoulderAt).add(shoulderShift);
      reachAxis.subVectors(h.wrist,shoulderAt);
      const length=reachAxis.length(),span=h.lower.position.length()+h.hand.position.length()-.015;
      if(length>span)shoulderShift.addScaledVector(reachAxis,(length-span)/length);
    }
    body.mesh.position.addScaledVector(shoulderShift,weight);
  }
  for(const h of holds.hands){
    const sign=h.side==='l'?1:-1;
    const load=mantle && sign<0 ? planting*(1-THREE.MathUtils.smoothstep(phase,.59,.792)) : weight;
    h.hand.getWorldPosition(wristTarget);
    h.hand.getWorldQuaternion(handTurn);
    let pole=0;
    if(mantle){
      if(phase<.2)wristTarget.copy(h.start);
      else wristTarget.y+=.108*4*load*(1-load);
      handTurn.slerp(h.begin,1-THREE.MathUtils.smoothstep(phase,.775,.856));
      const sx=Math.sin(p.angle),sz=Math.cos(p.angle);
      elbowAway.set(sign*sz-.84*sx,-.23,-sign*sx-.84*sz).normalize();
      pole=.84*load;
      for(const [joint,q] of h.support)joint.quaternion.slerp(q,load);
    }
    wristTarget.lerp(h.wrist,load);
    handTurn.slerp(h.turn,load);
    reachJointChain(h.upper,h.lower,h.hand,jointOrigin,wristTarget,elbowAway,pole);
    h.hand.parent.getWorldQuaternion(climbTurn);
    h.hand.quaternion.copy(climbTurn.invert().multiply(handTurn));
  }
}
// Use the same curb or elevated deck as walking. Sample once at contact.
const attend=createPlayerAttention();
const footwork=createFootwork((x,z,player)=>sim.room || sim.subway ? player.y :
  streetSurface(x,z,{referenceHeight:player.y,transportId:player.transportId,mode:'walk'})?.elevation??player.y);

const forkHead=new THREE.Vector3(),forkTarget=new THREE.Vector3(),forkAxis=new THREE.Vector3();
const cashPinch=new THREE.Vector3(),forkTurn=new THREE.Quaternion(),forkUp=new THREE.Vector3(0,1,0);
const biteColors={steak:0x955536,rice:0xe8ddbb,eggs:0xe6bc52,sushi:0xe29265,pizza:0xce8f45,pasta:0xd9a554};
function mealMotion(item){
  const meal=sim.shopping.eating;
  if(!meal || meal.carry!==item)return null;
  const phase=Math.max(0,sim.elapsed-meal.start)%meal.duration/meal.duration;
  if(meal.drinkSpot && meal.table && sim.room && playerBody.rig.lips && coffeeVessel(item)){
    const spot=meal.drinkSpot,p=sim.player,[x,z]=roomPoint(sim.room,spot.a,spot.b);
    const dx=x-p.x,dz=z-p.z,cos=Math.cos(p.angle),sin=Math.sin(p.angle);
    const [da,db]=spot.face||[0,-1],[u,v]=roomPoint(sim.room,spot.a+db,spot.b-da);
    const glass={x:dx*cos-dz*sin,y:spot.y,z:dx*sin+dz*cos,phase,angle:Math.atan2(z-v,u-x)-p.angle};
    const travel=Math.min((phase-.183)/.325,(.83-phase)/.265);
    return {glass,lift:THREE.MathUtils.smoothstep(travel,0,1)};
  }
  const travel=phase<.55?clamp((phase-.12)/.43,0,1):clamp((1-phase)/.36,0,1);
  return {handheld:meal.handheld,lift:travel*travel*(3-2*travel),loaded:phase>=.12 && phase<.58,color:biteColors[meal.style]??0xbf905f};
}
function paymentReach(payment){
  return Math.sin(Math.PI*clamp((sim.elapsed-payment.start)/.72,0,1));
}
function eatFromPlate(body,plate,eating){
  const lift=eating.lift;
  const {mesh,bones,rig}=body;
  for(const [i,q] of fingerPose(rig,'pinch','r'))bones[i].quaternion.fromArray(q);
  const wrist=bones[rig.index.get('hand_r')],offset=cashPinch.fromArray(pinchOffset(rig,'r'));
  mesh.worldToLocal(bones[rig.index.get('Head')].getWorldPosition(forkHead));
  forkHead.z+=.102;forkHead.y+=.012;
  forkAxis.set(.66-.5*lift,-.46+.84*lift,.58-1.42*lift).normalize();
  forkTarget.copy(plate);forkTarget.y+=.047;
  forkTarget.lerp(forkHead,lift).addScaledVector(forkAxis,-.126);
  reachWithHand(body,'r',offset,mesh.localToWorld(forkTarget));
  mesh.worldToLocal(wrist.localToWorld(forkTarget.copy(offset)));
  playerItems.add('fork',forkTarget,0,forkTurn.setFromUnitVectors(forkUp,forkAxis));
  if(eating.loaded)playerItems.add('morsel',forkTarget,0,forkTurn,eating.color);
}

const skateTarget = new THREE.Vector3(), skateRotation = new THREE.Quaternion(), skateParent = new THREE.Quaternion();
const skateDeck = new THREE.Quaternion(), skateFoot = new THREE.Quaternion(), skateTurn = new THREE.Quaternion(), skateKnee = new THREE.Vector3(), skateAxis = new THREE.Vector3();
const skateX = new THREE.Vector3(1,0,0), skateY = new THREE.Vector3(0,1,0), skateZ = new THREE.Vector3(0,0,1);
let skateStance = null, skatePose = null;
const skateEuler = new THREE.Euler();
// During the mantle each foot rises on the approach side before swinging onto
// its landing spot. Both soles continue sampling the local roof as the gait resumes.
const vehicleFoot=new THREE.Vector3(), animatedFoot=new THREE.Vector3(), kneeOut=new THREE.Vector3(), toeAt=new THREE.Vector3();
function plantLadderFeet(body,p){
  const {rig,bones}=body,{grip,leftRung,rightRung,lastRung,ladderWeight}=p.move;
  const dx=Math.sin(p.angle),dz=Math.cos(p.angle);
  for(const side of ['l','r']){
    // The opposite hand moves with a foot. Below the last rung the leg
    // hangs loose until a bent knee can bring the toe onto the ladder.
    const index=rig.index.get('foot_'+side),ankle=bones[index];
    const sign=side==='l'?1:-1;
    const rung=(side==='l'?rightRung:leftRung)+Math.round(rig.height*.96/.285);
    const weight=ladderWeight*(1-THREE.MathUtils.smoothstep(rung-lastRung,.05,.75));
    if(weight<=0)continue;
    const swing=Math.sin(Math.PI*(rung%1));
    const back=.152+.113*swing;
    ankle.getWorldPosition(animatedFoot);
    vehicleFoot.set(grip.x+sign*.135*dz-back*dx,grip.y-rung*.285+rig.world[index].p[1]+.013,
      grip.z-sign*.135*dx-back*dz).lerp(animatedFoot,1-weight);
    kneeOut.set(.48*sign*dz+dx,.08,-.48*sign*dx+dz).normalize();
    reachJointChain(bones[rig.index.get('thigh_'+side)],bones[rig.index.get('calf_'+side)],
      ankle,jointOrigin,vehicleFoot,kneeOut,weight);
    body.mesh.getWorldQuaternion(skateRotation).multiply(skateParent.fromArray(rig.world[index].q));
    ankle.parent.getWorldQuaternion(skateParent);
    ankle.quaternion.slerp(skateParent.invert().multiply(skateRotation),weight*(1-.49*swing));
  }
}
function fitVehicleFeet(body,p,car){
  const {rig,bones}=body, move=p.move, sx=Math.sin(p.angle), sz=Math.cos(p.angle);
  for(const side of ['l','r']){
    const index=rig.index.get('foot_'+side), ankle=bones[index];
    const sole=rig.world[index].p[1]+.03, width=rig.height*(side==='l'?.075:-.075);
    ankle.getWorldPosition(animatedFoot);
    vehicleFoot.copy(animatedFoot);
    let bendWeight=0,flatWeight=0;
    if(move?.kind==='climb'){
      const phase=move.phase??move.t/move.T, lead=side==='r';
      // Open the knee toward the side while the shin is below the panel.
      // The recorded knee points forward into the door during this part.
      bendWeight=THREE.MathUtils.smoothstep(phase,.10,.25)*(1-THREE.MathUtils.smoothstep(phase,lead?.71:.815,lead?.842:.94));
      const outward=side==='l'?1:-1;
      const opening=THREE.MathUtils.smoothstep(phase,lead?.38:.53,lead?.70:.86);
      const drive=-.25+1.21*opening;
      kneeOut.set(outward*sz+drive*sx,.168*opening,-outward*sx+drive*sz).normalize();
      const lift=THREE.MathUtils.smoothstep(phase,lead?.142:.221,lead?.52:.689);
      const over=THREE.MathUtils.smoothstep(phase,lead?.525:.654,lead?.781:.919);
      flatWeight=THREE.MathUtils.smoothstep(phase,lead?.16:.30,lead?.46:.64)*(1-THREE.MathUtils.smoothstep(phase,.85,1));
      const blend=THREE.MathUtils.smoothstep(phase,.05,.21)*(1-THREE.MathUtils.smoothstep(phase,.86,1));
      const x=move.to.x+sz*width,z=move.to.z-sx*width;
      const top=carTop(car,x,z,.04)??move.to.y;
      const ridge=Math.max(0,move.grip.y-top)*(1-THREE.MathUtils.smoothstep(phase,lead?.672:.804,lead?.836:.953));
      const bx=move.grip.x-.38*sx+sz*width,bz=move.grip.z-.38*sz-sx*width;
      vehicleFoot.set(bx+(x-bx)*over,move.from.y+sole+(top+ridge-move.from.y)*lift+
        .045*Math.sin(Math.PI*over),bz+(z-bz)*over).lerp(animatedFoot,1-blend);
    }
    // Include the toe on an upslope, where sampling only the heel cuts the shoe into the hood.
    const beneath=()=>Math.max(carTop(car,vehicleFoot.x,vehicleFoot.z)??-Infinity,
      carTop(car,vehicleFoot.x+.14*sx,vehicleFoot.z+.14*sz)??-Infinity);
    let surface=beneath();
    if(move?.kind==='climb'){
      const phase=move.phase??move.t/move.T,release=side==='r'?.625:.755;
      const hip=bones[rig.index.get('thigh_'+side)].getWorldPosition(shoulderAt);
      // A fully straight leg has no stable bend plane. Ease into full
      // extension while the trailing foot leaves the pavement so the
      // knee starts folding well before this foot clears the rail.
      const liftOff=THREE.MathUtils.smoothstep(phase,.16,.33)*(1-THREE.MathUtils.smoothstep(phase,.56,.65));
      if(liftOff){
        const span=bones[rig.index.get('calf_'+side)].position.length()+ankle.position.length();
        const gap=vehicleFoot.distanceTo(hip),soft=span*.158;
        const excess=gap-(span-soft-.007);
        if(excess>0)vehicleFoot.lerp(hip,liftOff*(excess-soft*(1-Math.exp(-excess/soft)))/gap);
      }
      const tuck=1-THREE.MathUtils.smoothstep(phase,release-.125,release);
      vehicleFoot.y-=Math.max(0,vehicleFoot.y-hip.y+.207)*tuck;
      // Slide the shoe clear of a side panel while lifting it. Raising a
      // street-level foot directly onto the roof here produces a visible pop.
      if(phase<release+.12){
        for(let i=0;i<15 && surface+sole>vehicleFoot.y+.05;i++){
          vehicleFoot.x-=sx*.03;vehicleFoot.z-=sz*.03;surface=beneath();
        }
      }
    }
    if(move?.kind==='vault' && surface+sole>vehicleFoot.y+.05){
      const outward=move.t<move.T*.5?-1:1;
      for(let i=0;i<22 && surface+sole>vehicleFoot.y+.05;i++){
        vehicleFoot.x+=outward*sx*.03;vehicleFoot.z+=outward*sz*.03;surface=beneath();
      }
    }
    vehicleFoot.y=Math.max(vehicleFoot.y,surface+sole);
    const toe=bones[rig.index.get('ball_'+side)];
    toe.getWorldPosition(toeAt);
    const toeSurface=carTop(car,toeAt.x,toeAt.z);
    const toeLow=toeSurface!==null && toeAt.y<toeSurface+.03;
    if(!toeLow && !bendWeight && vehicleFoot.distanceToSquared(animatedFoot)<1e-7)continue;
    reachJointChain(bones[rig.index.get('thigh_'+side)],bones[rig.index.get('calf_'+side)],ankle,jointOrigin,vehicleFoot,kneeOut,bendWeight);
    // Place the sole flat when bearing weight; leave the swing orientation in the air.
    if(toeLow || vehicleFoot.y<=surface+sole+.035)flatWeight=1;
    if(flatWeight){
      body.mesh.getWorldQuaternion(skateRotation).multiply(skateParent.fromArray(rig.world[index].q));
      ankle.parent.getWorldQuaternion(skateParent);
      ankle.quaternion.slerp(skateParent.invert().multiply(skateRotation),flatWeight);
    }
  }
}
// Put each foot where the footwork has it, in the board's frame: on the deck, on the street
// beside it, or in the air over a turning deck. skate-footwork.js says where and why.
function plantSkateFeet(body,stance) {
  const {rig,bones}=body;
  boardMesh.getWorldQuaternion(skateDeck);
  for(const side of ['l','r']){
    const ankleIndex=rig.index.get('foot_'+side), ankle=bones[ankleIndex], foot=stance.feet[side];
    const rest=rig.world[ankleIndex].p, ball=rig.world[rig.index.get('ball_'+side)].p;
    // The sole's centre is behind the ball of the foot, and a foot up on its toes turns about the ball.
    const toBall=Math.hypot(ball[0]-rest[0],ball[2]-rest[2]), heading=foot.yaw-Math.PI/2, sin=Math.sin(heading), cos=Math.cos(heading);
    const back=toBall*(Math.cos(foot.pitch)-.38), rise=rest[1]+.03+toBall*Math.sin(Math.max(0,foot.pitch));
    boardMesh.localToWorld(skateTarget.set(foot.x-sin*back,foot.y+rise,foot.z-cos*back));
    skateFoot.setFromAxisAngle(skateZ,foot.roll).multiply(skateTurn.setFromAxisAngle(skateX,foot.tilt))
      .multiply(skateTurn.setFromAxisAngle(skateY,heading)).multiply(skateTurn.setFromAxisAngle(skateX,foot.pitch));
    skateRotation.copy(skateDeck).multiply(skateFoot).multiply(skateParent.fromArray(rig.world[ankleIndex].q));
    // Knees bend out over the toes.
    skateKnee.set(sin,0,cos).applyQuaternion(skateDeck);
    reachJointChain(bones[rig.index.get('thigh_'+side)],bones[rig.index.get('calf_'+side)],ankle,jointOrigin,skateTarget,skateKnee,.55);
    ankle.parent.getWorldQuaternion(skateParent);
    ankle.quaternion.copy(skateParent.invert().multiply(skateRotation));
  }
}
// Keep the eyes on the way ahead when the hips open to push, and look the other way riding switch.
function turnSkaterGaze(body,angle) {
  if(Math.abs(angle)<.002)return;
  body.mesh.getWorldQuaternion(skateDeck);skateKnee.set(0,1,0).applyQuaternion(skateDeck);
  for(const [name,share] of [['spine_01',.23],['spine_03',.18],['Head',.59]]){
    const bone=body.bones[body.rig.index.get(name)];
    if(!bone)continue;
    bone.parent.getWorldQuaternion(skateParent);
    bone.quaternion.premultiply(skateTurn.setFromAxisAngle(skateAxis.copy(skateKnee).applyQuaternion(skateParent.invert()),angle*share));
  }
}
const gripOffset=new THREE.Vector3(0,.075,0), simpleGrip=new THREE.Vector3(0,-.62,.008), cashTarget=new THREE.Vector3();

// Officers need live hand and spine joints so their aim can follow a moving target.
const barrelOrigin=new THREE.Vector3(), barrelTip=new THREE.Vector3(), sightTarget=new THREE.Vector3();
const butt=new THREE.Vector3(0,-.025,.005);
const supportShoulder=new THREE.Vector3(), supportElbow=new THREE.Vector3(), supportPalm=new THREE.Vector3(), handGoal=new THREE.Vector3();
const firingWrist=new THREE.Quaternion(), wristParent=new THREE.Quaternion();
const aimRotation=new THREE.Quaternion();
function aimHeldGun(body,gun,target,turnLimit){
  const {bones,rig}=body,spine=bones[rig.index.get('spine_02')];
  // Measure the barrel and desired direction in the joint's own space.
  spine.worldToLocal(gun.getWorldPosition(barrelOrigin));
  spine.worldToLocal(gun.localToWorld(barrelTip.set(0,0,1))).sub(barrelOrigin).normalize();
  spine.worldToLocal(target).sub(barrelOrigin).normalize();
  gripTurn.setFromUnitVectors(barrelTip,target);
  aimRotation.identity().rotateTowards(gripTurn,turnLimit);
  spine.quaternion.multiply(aimRotation);
  gun.localToWorld(target.copy(butt));
  // Keep the support hand on the grip as the upper body turns.
  bones[rig.index.get('upperarm_l')].getWorldPosition(supportShoulder);
  bones[rig.index.get('lowerarm_l')].getWorldPosition(supportElbow);
  bones[rig.index.get('hand_l')].localToWorld(supportPalm.copy(gripOffset));
  const reach=supportShoulder.distanceTo(supportElbow)+supportElbow.distanceTo(supportPalm)-.025;
  const gap=supportShoulder.distanceTo(target);
  if(gap>reach){
    const wrist=bones[rig.index.get('hand_r')];
    wrist.getWorldQuaternion(firingWrist);
    wrist.getWorldPosition(handGoal);
    handGoal.addScaledVector(supportShoulder.sub(target),1-reach/gap);
    reachWithHand(body,'r',jointOrigin,handGoal);
    wrist.quaternion.copy(wrist.parent.getWorldQuaternion(wristParent).invert()).multiply(firingWrist);
    gun.localToWorld(target.copy(butt));
  }
  reachWithHand(body,'l',gripOffset,target);
}
async function loadUniform(member,preview=false){
  if(uniformBuilds.has(member))return;
  uniformBuilds.set(member,'loading');
  let built;
  try{built=await bodyShop.member(member,'near');}
  catch{uniformBuilds.delete(member);return;}
  uniformBuilds.set(member,built);
  if(renderer.initTexture)gfx.queueStreetTextures(outfitMaps(built));
  if(preview)gfx.prepareStreetOutfit(createHumanMesh(built,built.look));
}
function assistDriver(body,officer){
  if(officer.grip){
    const {x,y,z,side,handle,support}=officer.grip;
    const hand=side>0?'l':'r';
    const bone=body.bones[body.rig.index.get('hand_'+hand)];
    bone.localToWorld(supportPalm.copy(gripOffset));
    if(handle)supportPalm.lerp(handGoal.set(x,y,z),handle);
    if(support && playerBody){
      const arm=playerBody.bones[playerBody.rig.index.get('lowerarm_'+hand)];
      arm.getWorldPosition(handGoal);
      supportPalm.lerp(handGoal,support);
    }
    reachWithHand(body,hand,gripOffset,supportPalm);
  }
  if(!officer.cuffing || !playerBody || sim.police.gripOfficer!==officer)return;
  const t=sim.police.arrest,wrists=THREE.MathUtils.smoothstep(t,.56,.78);
  for(const side of ['l','r']){
    // Catch the nearer elbow during the turn, then bring both hands
    // down to the wrists. Preserve the raised hands on surrender.
    const catchArm=!sim.police.surrendering && side===sim.police.gripSide;
    const weight=catchArm ? THREE.MathUtils.smoothstep(t,0,.17) : THREE.MathUtils.smoothstep(t,.52,.78);
    if(!weight)continue;
    const hand=body.bones[body.rig.index.get('hand_'+side)];
    hand.localToWorld(supportPalm.copy(gripOffset));
    if(catchArm && wrists<1){
      playerBody.bones[playerBody.rig.index.get('lowerarm_'+side)].getWorldPosition(handGoal);
      supportPalm.lerp(handGoal,weight);
    }
    playerBody.bones[playerBody.rig.index.get('hand_'+side)].getWorldPosition(handGoal);
    reachWithHand(body,side,gripOffset,supportPalm.lerp(handGoal,catchArm?wrists:weight));
  }
}
function drawOfficers(dt,p,extras){
  const officers=sim.police.officers.concat(sim.police.downOfficers);
  for(const [id,model] of officerModels){
    if(officers.some(officer=>officer.id===id)) continue;
    scene.remove(model.body.mesh); model.body.dispose();
    model.gun?.traverse(part=>{part.geometry?.dispose();part.material?.dispose();});
    officerModels.delete(id);
  }
  for(const officer of officers){
    const look=officer.look ??= patrolAppearance(officer.carId,officer.uniform,officer.unit), member=look.member, r=officer.reaction;
    let model=officerModels.get(officer.id), built=uniformBuilds.get(member);
    if(!model && !built && bodyShop)loadUniform(member);
    if(!model && built && built!=='loading'){
      const body=createHumanMesh(built,built.look);
      body.mesh.traverse(part=>part.layers.enable(ROOM_LAYER));scene.add(body.mesh);
      const long=officer.unit==='esu';
      model={body,long,gun:long?patrolCarbine(body):createGun(body),animator:createAnimator(moves),fitted:{q:[],pelvis:[0,0,0]}};
      officerModels.set(officer.id,model);
    }
    if(!model){
      extras.push({contactActor:officer,x:officer.x,y:officer.y||0,z:officer.z,heading:officer.angle,phase:officer.phase,
        stride:officer.stride,look,member,reaction:r,wound:officer.wound,wounds:officer.wounds,dead:officer.dead,room:officer.room,clip:r?.clip || (officer.exiting?.access.motion.slide>.5?'sit':officer.cuffing?'cuffing':officer.aiming?'aim':undefined),time:r?.time??elapsed});
      continue;
    }
    const {body,gun,animator,fitted}=model, {mesh,rig}=body;
    mesh.visible=Boolean(crowd?.mesh.visible);
    if(!mesh.visible) continue;
    placePatrol(mesh,officer);
    const pose=animator.update(dt,{walkStyle:castWalkStyle(member),speed:officer.speed,strideScale:rig.stride,grounded:!officer.airborne,vy:officer.vy,aim:officer.aiming,held:officer.cuffing?'cuffing':null});
    if(r) moves.sample(r.clip,r.time,pose);
    fitPose(moves,rig,pose,fitted);
    if(officer.exiting){
      const car=carModels.get(officer.carId);
      fitDoorPose(moves,rig,fitted,officer.exiting,sim.elapsed,0,clamp((car?.position.y??officer.y)-officer.y,-.2,.2));
      doorwayRoot(mesh,officer.exiting,car?.userData.detail);
    }else if(r?.fall)fitFallPose(rig,fitted,r,officer.angle);
    else if(r?.brace)fitBrace(rig,fitted,r,officer.angle);
    if(model.long){
      gun.visible=!officer.cuffing && !r && !officer.exiting && sim.police.roadside?.id!==officer.id;
      if(gun.visible){
        sightTarget.set(p.x,(p.y||0)+(p.mode==='drive'?.9:sim.seat?.85:1.1),p.z);
        fitPatrol(rig,fitted,gun,officer,sightTarget,sim.elapsed);
        // Sample the posed muzzle once. A flash should stay where it
        // happened if the character turns during the next few frames.
        if(sim.elapsed-officer.firedAt<.06){
          const shot=sim.police.shots.find(s=>s.by===officer.id && s.at===officer.firedAt);
          if(shot && !shot.placed){
            const muzzle=gun.localToWorld(sightTarget.set(0,0,.53));
            shot.x=muzzle.x;shot.y=muzzle.y;shot.z=muzzle.z;shot.placed=true;
          }
        }
      }
    }
    body.setWound(officer.wound);
    body.pose(fitted);
    if(!r && (officer.grip || officer.cuffing))assistDriver(body,officer);
    else if(!r && !model.long && !officer.aiming && officer.radio?.start && officer.radio.until>sim.elapsed){
      // The left hand crosses to the shoulder mic while making the call.
      const t=sim.elapsed-officer.radio.start;
      const weight=THREE.MathUtils.smoothstep(Math.min(t,officer.radio.until-sim.elapsed),0,.21);
      const shoulder=body.bones[rig.index.get('upperarm_r')];
      const hand=body.bones[rig.index.get('hand_l')];
      hand.localToWorld(supportPalm.copy(gripOffset));
      shoulder.getWorldPosition(handGoal);
      handGoal.x+=Math.sin(officer.angle)*.12;handGoal.z+=Math.cos(officer.angle)*.12;handGoal.y-=.035;
      reachWithHand(body,'l',gripOffset,supportPalm.lerp(handGoal,weight));
    }
    if(model.long)continue;
    if(!gun) continue;
    gun.visible=Boolean(officer.aiming && !officer.cuffing && !r);
    if(!gun.visible) continue;
    sightTarget.set(p.x,(p.y||0)+(sim.police.arrest>.6 ? .85 : 1.17),p.z);
    aimHeldGun(body,gun,sightTarget,.95);
  }
}
let nextShopDrive = 0;
function updateShoppingDrivers() {
  const stores=[];
  for (const view of storefronts.rooms) {
    if (view.closed || !view.menu?.length || !shopOpen(view.plan.place)) continue;
    const {x,z,nx,nz}=view.plan;
    stores.push({id:view.plan.place.id,x,z,nx,nz,y:view.floor});
  }
  crowd.updateShoppingDrivers(sim,availableKerbParking(),stores,driverAppearance);
}

let meetingActor=null, meetingInView=false;
function companionAtVenue(plan, player, dt) {
  meetingInView=false;
  // A finished conversation should not make a seated friend disappear
  // between the goodbye line and closing the menu.
  if(!plan && meetingActor?.plan.finished && meetingActor.meetingRoom && sim.doorway===meetingActor.meetingRoom &&
     !meetingActor.dead && !subwayVisit)plan=meetingActor.plan;
  if(plan?.kind==='home' && sim.room?.place.id!==plan.place.id)plan=null;
  if(meetingActor?.meetingRoom && (meetingActor.plan!==plan || sim.doorway!==meetingActor.meetingRoom || !sim.room ||
      plan?.walk || plan.kind!=='home' && !shopOpen(plan.place)))leaveMeetingSeat(meetingActor);
  const departing=meetingActor?.plan.walk && !onlineCity?.replica && !subwayVisit && !sim.room &&
    Math.hypot(meetingActor.x-player.x,meetingActor.z-player.z)<75 ? meetingActor : null;
  if(!crowd?.reserveMeetingGuest(plan?.person.id ?? null,plan?.walk ?? plan?.place,departing))return null;
  if(!plan){meetingActor=null;return null;}
  const {person,place,walk}=plan, position=walk ?? place;
  if(Math.hypot(player.x-position.x,player.z-position.z)>75 || subwayVisit ||
      (sim.room && (walk || sim.room.place.id!==place.id)) || (!walk && plan.kind!=='home' && !shopOpen(place)))return null;
  if(meetingActor?.plan!==plan){
    const saved=person.profile?.look;
    const look=saved?.height?saved:dress('casual',seeded(person.character.seed),null,.3,saved?.member ?? (person.id==='maya'?16:null));
    meetingActor={plan,look,x:place.x,z:place.z,socialContact:person,voiceKey:person.id.split('/').slice(1).join('/') || person.id};
  }
  const actor=meetingActor;
  if(crowd.roleHurt(actor))return actor;
  meetingInView=true;
  if(walk){
    const present=player.mode==='walk' && !player.armed && !player.water && !sim.busPassenger && !sim.ending &&
      !traveling && !interaction?.open && !phone.open && !document.hidden;
    const line=crowd.walkWithPlayer(walk,actor,player,dt,{present,cars:sim.cars,junctions:sim.junctions,time:sim.onlineClock??sim.elapsed});
    if(line){announce(person.name+' · '+line);audio.reply(actor,line);}
    return actor;
  }
  if(sim.room && sim.doorway){
    visitTogether(sim.doorway,actor,player,sim.seat,dt);
    return actor;
  }else{actor.x=place.x;actor.z=place.z;actor.y=groundHeight(actor.x,actor.z);}
  actor.heading=Math.atan2(player.x-actor.x,player.z-actor.z);
  return actor;
}

function syncScene(dt,controls,fieldApproach) {
  hotelStays?.update(dt);
  const p=sim.player, eyeView=firstPersonActive();
  $('hud').classList.toggle('in-cabin',eyeView && (p.mode==='drive'||p.mode==='passenger'));
  const cycling=p.mode==='bike', skating=p.mode==='skate';
  if(boardMesh){
    const loose=sim.looseBoard;
    boardMesh.visible=skating || Boolean(loose && !sim.room && !sim.subway && !cityView);
    if(loose && !skating){
      boardMesh.position.set(loose.x,loose.y,loose.z);
      boardMesh.rotation.set(loose.pitch,loose.angle,loose.roll);
      boardMesh.userData.deck.position.y=0;
      boardMesh.userData.deck.rotation.set(0,0,0);
    }else if(skating){
      const wheelLift=p.grounded ? .246*Math.abs(Math.sin(p.board.pop)) : 0;
      // The deck underside rides lower over a rail than the truck axles do.
      const railDrop=p.board.grind && p.board.spin ? .06 : 0;
      boardMesh.position.set(p.x,p.y+wheelLift-railDrop,p.z);
      boardMesh.userData.deck.position.y=.096+.31*p.board.tuck;
      const stance=p.board.spin+(p.board.switch?Math.PI:0);
      if(p.board.grind){
        // Tilt along the rail before turning the deck across it.
        boardMesh.rotation.set(p.board.pitch,p.angle,0);
        boardMesh.rotateY(stance);
      }else boardMesh.rotation.set((p.board.switch?-p.board.pitch:p.board.pitch)+p.board.pop,p.angle+stance,p.board.lean);
      boardMesh.userData.deck.rotation.set(0,p.board.shove,p.board.roll);
    }
  }
  const ride=sim.transport.active, type=ride?.home.type;
  const openRide=type==='scooter'||type==='motorcycle'||type==='kayak';
  phoneHand?.equip(sim.activePhone);
  phoneHand?.advance(dt,Boolean(phone?.open && !sim.ending),phone?.pressPhase==='pressing',firstPersonActive(),phone);
  transportScene.update(p,elapsed,started&&!cityView,eyeView);
  harborScene.update(p,started&&!cityView&&!subwayVisit&&!sim.room);
  if(sim.fishing?.active)fishingGear??=createFishingGear(scene);
  fishingGear?.update(!cityView&&!mapOpen?sim.fishing?.active:null,sim.elapsed,playerBody?.rig.height);
  if(cycling){
    bikePedal=(sim.bike.motion?.phase||0)*PEDAL_PERIOD/(2*Math.PI);
    cycleBalance(bikeStance,p.angle,p.speed,dt);
  }
  else if(bikeStance.balanceHeading!==null)Object.assign(bikeStance,{bank:0,footDown:1,balanceHeading:null});
  if(bikeDocks){
    const id=sim.bike?.id??null;
    if(id!==borrowedDock){
      if(cycling && bikeDocks.available.some(bike=>bike.id===id))audio.effect('dockRelease',p,.47,13);
      borrowedDock=id;bikeDocks.setPersonal(Boolean(sim.bike?.personal));bikeDocks.update(bikeRows,id);}
    bikeDocks.rental.visible=Boolean(sim.bike);
    if(sim.bike){
      const at=cycling?p:sim.bike;
      const scale=(playerBody?.rig.height||PLAYER_LOOK.height||1.76)/1.76;
      const ride=cycling && sim.bike.motion;
      bikeDocks.rental.scale.setScalar(scale);
      if(ride)bikeDocks.pedal(ride.travel/(.345*scale)+ride.lift,ride.phase,ride.frontTravel/(.345*scale)+ride.lift);
      placeCycle(bikeDocks.rental,at,scale,bikeStance.bank,ride?.grade,ride?.lift);
    }
  }
  if(!eyeView&&sim.room&&!sim.seat&&sim.doorway?.take?.heading!=null)p.angle=sim.doorway.take.heading;
  else if(sim.room&&p.armed&&!sim.seat&&!aerialView&&!cityView)p.angle=yaw;
  const occupiedRoom=sim.room&&sim.doorway;
  if(occupiedRoom?.stationShop)storefronts?.setActive(null);
  else if(occupiedRoom?.privateRoom)storefronts?.setActive(occupiedRoom.lobby??null,occupiedRoom);
  else storefronts?.setActive(occupiedRoom||null);
  roomGroup=occupiedRoom?.group||null;
  if(roomGroup)roomGroup.userData.floorY=occupiedRoom.floor;
  // Kerbside cars are drawn together, and so is traffic more than a few car
  // lengths off. The player's car, a patrol, a car left standing in the road
  // and whatever traffic is close by each have a model of their own, with
  // wheels that turn and steer.
  if (!onlineCity?.replica && started && !cityView && !paused && !mapOpen && storefronts && crowd && (sim.elapsed>=nextShopDrive || nextShopDrive-sim.elapsed>2)) {
    nextShopDrive=sim.elapsed+1;
    updateShoppingDrivers();
  }
  const activeCars=new Set(), batchedParked=[];distantCars.length=0;
  for(const car of sim.cars){
    const away=Math.hypot(car.x-p.x,car.z-p.z);
    // The batches lack articulated windows and emergency vehicle trim.
    if(away<CAR_SIGHT && (hasAlteredGlazing(car) || isServiceUnit(car.unit))){
      activeCars.add(car.id);continue;
    }
    if(car._kerb && away > (carModels.has(car.id) ? 14 : 10) && !(car.damage && away < MODEL_RANGE)){
      batchedParked.push(car);continue;
    }
    if(car.controlled||car.type==='police'||!car._edge||!distantTraffic||away<(carModels.has(car.id)?MODEL_KEPT:MODEL_RANGE))activeCars.add(car.id);
    else if(away<CAR_SIGHT)distantCars.push(car);
  }
  for(const [id,mesh] of carModels)if(!activeCars.has(id)){scene.remove(mesh);carModels.delete(id);}
  const extras=[], pedestrians=[];
  const sharedDrivers=onlineCity?.replica ? [] : null;
  if(bikeTraffic){
    bikeTraffic.update(p,dt,{networkBikes:onlineCity?.replica?.bikes,visible:started&&!cityView&&!aloft&&!traveling,
      player:p,cars:sim.cars,people:crowd?.people,roadGraph:sim._graph,junctions:sim.junctions,hours:gfx.hours,time:sim.elapsed,
      contactCar:(x,z,y)=>sim._nearCar(x,z,.30,null,y),
      surfaceAt:streetscape?.surfaceAt,onTrack:(x,z)=>cycleRoutes?.overlaps(x,z,0),
      rideable:(x,z,y,lane)=>lane.level===13 && streetscape?.surfaceAt(x,z)==='road',
      blocked:(x,z,y)=>sim.isBlocked(x,z,.35,{baseHeight:y})});
    extras.push(...bikeTraffic.figures);
    pedestrians.push(...bikeTraffic.riders.filter(r=>!r.abandoned));
  }
  function drawDriver(car,seat,profile,rotation){
    const replica=car.onlineMotorist;
    if(sharedDrivers && !replica && !car.ownRide && !car.chauffeured && !car.valetDriver)return true;
    if(crowd?.mesh.visible){
      const look=replica?.look || car.valetDriver?.look || driverAppearance(car), scale=look.height/1.76, ahead=.267*scale;
      // Shot where they sit: fallen forward over the wheel or back into the seat, within half a second of the round.
      const shot=car.slumped, slump=shot ? {amount:Math.min(1,(sim.elapsed-shot.at)/.55),forward:shot.forward,side:shot.side,dead:shot.dead,time:sim.elapsed} : null;
      const vehicleSeat=profile && {profile,x:seat.x,y:seat.y,z:seat.z,rotation:rotation.clone(),turn:shot?0:-3*(car._steering||0),duck:shot?0:car.duck||0,slump,handsUp:shot?0:car.handsUp||0};
      const figure=replica ? {...replica} : {shotOwner:look,driverCar:car,look,clip:'drive',carry:car.onPhone?'phone':null,sitting:true,
        wound:shot?.wound || car.driverWound,wounds:car.driverWounds,dead:shot?.dead};
      Object.assign(figure,{vehicleSeat,x:seat.x+Math.sin(car.angle)*ahead,y:seat.y-.54*scale,
        z:seat.z+Math.cos(car.angle)*ahead,heading:car.angle,time:elapsed,requiresFigure:true});
      (sharedDrivers || extras).push(figure);
    }
    // The cabin model still provides the seat transform in every view.
    return true;
  }
  parkedCars?.update(batchedParked,drawDriver,camera.position,true);
  distantTraffic?.update(distantCars,drawDriver,camera.position,true);
  // Bags are at the kerb from the evening before a collection day until the truck has been the next morning.
  if(gfx){if(clockWas!==null&&gfx.hours<clockWas-12)weekday=(weekday+1)%7;clockWas=gfx.hours;work?.advanceShopClock(weekday,gfx.hours);trashMesh?.show(weekday,gfx.hours);if(trashMesh&&cityView&&!viewOverride)trashMesh.mesh.visible=false;}
  if(started && !paused && !mapOpen && !cityView && !traveling)ownership?.tick();
  // Once the modelled figures are in, the player and whoever is serving are drawn as two of them.
  const modelled=Boolean(crowd?.modelled),pace=Math.abs(p.speed);
  // Indoors the player stands on the room's floor, which is laid level a little above the highest ground under it. Their
  // own height follows the ground outside, which on a sloping block is lower at one end of the shop: left to that, their
  // feet (and any shoes being tried on) sink into the floorboards. A jump or a fall still shows as one.
  const roomFloor=sim.room?roomGroup?.userData.floorY:undefined;
  const playerFloor=!sim.workout.active&&Number.isFinite(roomFloor)&&!sim.room?.stairs&&!sim.room?.core&&p.grounded!==false&&!p.reaction&&Math.abs((p.y??roomFloor)-roomFloor)<.75?roomFloor:p.y??roomGroup?.userData.floorY??0;
  if(storefronts)for(const view of storefronts.occupiedFloors){
    if(view.plan.grocerySlots)view.shopping=sim.shopping;
    view.group.userData.slideCooler?.(view,interaction?.browse,dt);
    if(view.group.visible){
      view.group.userData.turnFixtures?.(dt);
      view.group.userData.setHours?.(gfx.hours);
    }
    view.group.userData.syncGroceries?.(sim.shopping,sim.room?.place.id===view.plan.place.id || Math.hypot(p.x-view.plan.x,p.z-view.plan.z)<14);
    view.nearbyPeople=crowd?.nearbyPeople;
    view.player=p;
    if(onlineCity?.replica && view.door.pushed){
      onlineLobby.contact(['door',String(view.plan.place.id),view.door.angle,view.door.velocity,'']);
    }
    view.door.pushed=false;
    view.door.step(dt);view.group.userData.updateDoor();
    if(view.plan.core && view.closed)continue;
    if(view.group.visible)view.group.userData.swingKitchen?.(view,dt,sim.doorway===view?p:null);
    if(!mapOpen&&!paused&&!aerialView&&!cityView&&!viewOverride&&!traveling&&started){
      const gunfire=roomUnderFire(view,sim.elapsed);
      if(gunfire && sim.shopping.order?.view===view)sim.shopping.cancelOrder();
      else stepCounterOrder(sim,view,dt);
      if(!gunfire && view===sim.doorway && !interaction?.open && !phone?.open)promptTableService({$,sim,interaction,work,hours:gfx.hours,sale:(place,amount,tender)=>work.sale(place,amount,tender),save:saveProgress});
      if(gunfire || !interaction?.open)updateClerk(view,sim,yaw,eyeView?headPitch:0,dt,work,{
        outside:actor=>crowd.fleeOntoStreet(actor),palm:actor=>crowd.palm(actor),firstPerson:eyeView,
        playerHand:()=>{
          const hand=playerBody?.bones[playerBody.rig.index.get('hand_l')];
          const joint=hand || (avatar.visible && avatar.userData.arms?.[1]);
          if(!joint)return null;
          const point=joint.localToWorld(hand?gripHere.fromArray(pinchOffset(playerBody.rig)):gripHere.copy(simpleGrip));
          return {x:point.x,y:point.y-view.floor,z:point.z};
        }
      });
    }
    for (const actor of view.actors) {
      if (actor.gone) continue;
      if (actor.spot.treadmill && !actor.escape && !actor.reaction) {
        actor.time = sim.elapsed * actor.spot.cadence + actor.spot.offset;
        actor.clip = 'jog'; actor.stride = 1; actor.phase = actor.time * 7;
      }
      actor.suspendCarry=Boolean(actor===view.clerk && view.handoff);
      if(!actor.escape && !actor.reaction && actor!==view.collection?.actor)actor.y = view.floor + (actor.sitting ? 0 : actor.lift);
      if(behindPartition(view,actor))continue;
      extras.push(actor);pedestrians.push(actor);
    }
    if(view.spills?.length && dt && !paused && !mapOpen){
      for(const spill of view.spills)audio.serviceSpill(spill,sim.doorway===view && !!sim.room);
    }
    if(!view.privateRoom&&!view.stationShop&&dt&&started&&!cityView&&!aerialView&&shopOpen(view.plan.place))inviteCustomer(view,crowd.people,sim.elapsed,(shop,price)=>work.sale(shop,price,'customer'),()=>sim.seat);
  }
  playerStride+=pace*Math.min(.25,Math.max(0,elapsed-strideClock))*3.3;strideClock=elapsed;
  {
    // Coffee tables fill before lunch. Respect the kitchen's hours.
    const bystanders=sim.bystanders;
    bystanders.length=0;
    if(subwayVisit)bystanders.push(...subwayVisit.actors);
    if(gfx.hours>=8 && gfx.hours<23 && diners.length){
      const away=new Set([phone?.companion?.person.id]);
      for(const person of crowd?.people ?? [])if(person.socialContact)away.add(person.socialContact.id);
      const traffic=sim.cars.filter(car=>Math.abs(car.speed)>2.2);
      const leave=(guest,from)=>{
        const person=crowd?.fleeOntoStreet(guest);
        // The guest has already committed to the sidestep. Give them
        // half a second to clear the seat before choosing a second exit.
        if(person){person.fireOrigin=from;person.scare=2.3;}
      };
      for(const diner of diners)if((!diner.seat.venue || isOpen(diner.seat.venue,gfx.hours)) &&
        !(diner.absentUntil>sim.elapsed) && !away.has(streetKey(diner)) &&
        sim.seat?.propId!==diner.seat.propId && diningMesh.atTable(diner,sim.elapsed,dt,traffic,leave))bystanders.push(diner);
    }
    patioStops.update(dt,sim,gfx.hours,crowd,started && !onlineCity?.replica && !subwayVisit && !aerialView);
    for(const vendor of vendors)if(!(vendor.absentUntil>sim.elapsed) && selling(vendor.stand.kind,gfx.hours)){
      market?.prepare(vendor,p);
      bystanders.push(vendor);
    }
    extras.push(...bystanders);pedestrians.push(...bystanders);
  }
  if(modelled){
    if(p.mode==='walk'&&!eyeView&&!playerBody){
      const action=sim.meleeAction;
      const clip=action?.clip || (sim.doorway?.take?'pickUp':null);
      const time=action?.sample ?? sim.doorway?.take?.clipTime;
      extras.push({x:p.x,y:playerFloor,z:p.z,heading:p.angle,phase:playerStride,stride:Math.min(1,pace/1.2),
        sitting:Boolean(sim.seat),seat:sim.seat,clip,time,carry:pizzaShift?.carry,look:PLAYER_LOOK,player:true,subway:Boolean(subwayVisit)});
    }
    if(cycling&&!eyeView&&!playerBody)extras.push({x:p.x,y:playerFloor,z:p.z,heading:p.angle,cycling:true,clip:p.speed<.18?'cycleStop':'cycle',time:bikePedal,phase:bikePedal*2*Math.PI/PEDAL_PERIOD,look:PLAYER_LOOK,player:true});
    if(openRide&&!eyeView&&!playerBody){
      const offset=type==='motorcycle'?-.38:type==='kayak'?-.24:0;
      extras.push({x:p.x+Math.sin(p.angle)*offset,z:p.z+Math.cos(p.angle)*offset,
        y:p.y+(type==='kayak' ? -.20 : type==='motorcycle' ? .34 : .22),heading:p.angle,sitting:type!=='scooter',look:PLAYER_LOOK,player:true});
    }
  }
  if(!modelled&&sim.seat&&!eyeView&&!playerBody)extras.push({x:p.x,y:playerFloor,z:p.z,heading:p.angle,sitting:true,seat:sim.seat,look:PLAYER_LOOK,player:true});
  policeScene.drawSharedEquipment(onlineCity?.replica?.equipment, started && !cityView && !aloft && !traveling,onlineCity?.replica?.aid);
  policeScene.drawDetails(!onlineCity?.replica && started && !cityView && !aloft && !traveling, paused || mapOpen ? 0 : dt,
    {ground:groundHeight,physics:sim.streetObjects,blocked:(x,z)=>sim.isBlocked(x,z,.33),people:crowd?.people || [],player:p,waterLevel:WATER_LEVEL,
      bystanders:sim.bystanders,time:sim.elapsed,incident:sim.heat>0 ? sim.police.lastKnown : null},extras,pedestrians,sim.police);
  if(bodyShop && renderer.initTexture && (sim.heat || sim.police.calls.length)){
    for(const a of sim.police.fieldOfficers){
      if(a.look && !a.ride && Math.hypot(a.x-p.x,a.z-p.z)<77)loadUniform(a.look.member);
    }
  }
  avatar.visible=!atmTerminal?.active && (skating||(p.mode==='walk'||cycling||openRide)&&!modelled)&&!sim.seat&&!eyeView;avatar.position.set(p.x,playerFloor,p.z);avatar.rotation.y=p.angle;
  animatePerson(avatar,Math.abs(p.speed)>.1,elapsed,Math.abs(p.speed)/3);
  pizzaShift?.simpleCarry(avatar,avatar.visible && !playerBody && p.mode==='walk');
  const take=sim.room && !sim.seat && sim.doorway?.take;
  if(avatar.visible && avatar.userData.arms?.[1]){
    const arm=avatar.userData.arms[1];
    arm.rotation.y=0; arm.rotation.z=.07;
    if(take?.hand)aimLimb(arm,arm,simpleGrip,cashTarget.set(take.hand.x,playerFloor+take.hand.y,take.hand.z));
  }
  if(avatar.visible && !playerBody && sim.meleeAction) {
    const {profile,timing,started}=sim.meleeAction;
    const age=sim.elapsed-started;
    const reach=THREE.MathUtils.smoothstep(age,0,timing.contact)*
      (1-THREE.MathUtils.smoothstep(age,timing.contact,timing.seconds));
    const foot=profile.limb==='foot', side=profile.side==='l'?1:0;
    const limb=(foot?avatar.userData.legs:avatar.userData.arms)[side];
    limb.rotation.x-=reach*(profile.low ? .72 : 1.55);
  }
  if(skating && avatar.visible){avatar.quaternion.copy(boardMesh.quaternion);avatar.rotateY(-Math.PI/2);avatar.position.y+=.09;}
  if(playerBody&&animator){avatar.visible=false;showPlayer(dt,p,playerFloor,eyeView,cycling||openRide);}
  // Capture the player's posed contact before drawing the receiving officer
  // or pedestrian, including when a bystander becomes a simulated actor here.
  for (let i=0;i<sim.moveEvents.length;) {
    const event=sim.moveEvents[i];
    if(event.kind==='swing'){
      sim.moveEvents.splice(i,1);
      audio.effect('swing',sim.player,event.heavy ? .41:.3,11);
    }else if (event.kind==='punch' || event.kind==='kick') {
      sim.moveEvents.splice(i,1);
      const hit=resolveMelee(event);
      if (hit) {
        if(event.action)event.action.landed=true;
        const slot=extras.findIndex(extra=>(extra.contactActor || extra)===hit);
        if (slot>=0) extras.splice(slot,1);
      }
    } else i++;
  }
  if(!onlineCity?.replica)drawOfficers(dt,p,extras);
  else for(const model of officerModels.values())model.body.mesh.visible=false;
  if(cycling&&!modelled){
    avatar.position.x-=.28*Math.sin(p.angle);avatar.position.z-=.28*Math.cos(p.angle);avatar.position.y+=.1;
    avatar.userData.legs.forEach((leg,i)=>{leg.rotation.x=-.52+Math.sin(playerStride+i*Math.PI)*.3;});
    avatar.userData.arms.forEach(arm=>{arm.rotation.x=-.85;});
  }
  if(openRide&&!modelled){
    const seated=type!=='scooter', offset=seated?-.26:0;
    avatar.position.x+=offset*Math.sin(p.angle);avatar.position.z+=offset*Math.cos(p.angle);
    avatar.position.y+=type==='kayak'?-.55:type==='motorcycle'?-.08:.20;
    avatar.userData.legs.forEach(leg=>{leg.rotation.x=seated?-1.05:0;});
    avatar.userData.arms.forEach(arm=>{arm.rotation.x=-.84;});
  }
  if(phoneHand?.amount && !eyeView && !playerBody && (p.mode==='walk'||cycling||openRide)){
    const lift=phoneHand.amount, arm=avatar.visible && avatar.userData.arms?.[0];
    if(arm){
      arm.rotation.x-=1.5*lift;
      arm.localToWorld(phonePalm.set(0,-.60,.02));avatar.worldToLocal(phonePalm);
      phoneHand.hold(avatar,phonePalm.x,phonePalm.y+.05,phonePalm.z,false);
    } else {
      const height=(sim.seat?seatHeight(sim.seat)+.62:1.18)+.17*lift;
      phoneTarget.set(-.16,height,.24*lift).applyAxisAngle(THREE.Object3D.DEFAULT_UP,p.angle);
      phoneHand.hold(scene,p.x+phoneTarget.x,playerFloor+phoneTarget.y,p.z+phoneTarget.z);
      phoneHand.group.rotation.y+=p.angle;
    }
  }
  const cabin=cabinVisit(p);
  const drawingPlayer=playerBody && (playerBody.mesh.visible || phoneCameraActive() || onlineLobby?.joined);
  for(const car of sim.cars){
    if(!activeCars.has(car.id))continue;
    let mesh=carModels.get(car.id);
    const loaded=vehicleMeshes.forCar(car,car.controlled || Math.hypot(car.x-p.x,car.z-p.z)<14);
    // Keep the same body under load if a higher-detail model finishes streaming.
    const atDoor=p.move?.access && p.move.car===car.id;
    const supporting=p.move?.support?.id===car.id || p.standing?.id===car.id || atDoor || car.crewDoors;
    const model=supporting && mesh ? mesh.userData.model : loaded;
    if(!model){
      if(mesh){scene.remove(mesh);carModels.delete(car.id);}
      continue;
    }
    if(!mesh||mesh.name!==car.type||mesh.userData.unit!==(car.unit || 'patrol')||mesh.userData.model!==model||mesh.userData.tint!==car.color||mesh.userData.given!==(car.shape??null)||mesh.userData.plate!==plateFor(car).text||mesh.userData.rims!==(car.rims??null)){
      if(mesh)scene.remove(mesh);
      mesh=createCar({type:car.type,unit:car.unit,color:car.color,seed:car.id,shape:car.shape,model,plate:plateFor(car),rims:car.rims??null});
      setCarShell(car,mesh.userData.contactShell);
      mesh.addEventListener('removed',()=>setCarShell(car,null));
      carModels.set(car.id,mesh);scene.add(mesh);
    }
    mesh.visible=Math.hypot(car.x-p.x,car.z-p.z)<CAR_SIGHT;
    const previousDoors = mesh.userData.missingDoors ?? car.missingDoors ?? 0;
    for (const [i,bit] of [1,2].entries()) if ((car.missingDoors & bit) && !(previousDoors & bit)) {
      doorDebris?.detach(mesh.userData.detail.doors[i],car,i === 0 ? 1 : -1);
    }
    for (const [i,bit] of [32,64].entries()) if ((car.missingDoors & bit) && !(previousDoors & bit)) {
      const rear=mesh.userData.detail.rearDoors[i];
      if(rear)doorDebris?.detach(rear,car,i === 0 ? 1 : -1);
    }
    mesh.userData.missingDoors = car.missingDoors || 0;
    updateCarVisuals(mesh,car,dt,cabin && car.id===cabin.id ? {
      power:cabin.power,outside:!eyeView,rain:eyeView && cabin.roof?gfx.state.rain:0,
      clock:gfx.clock,night:gfx.state.sunElevation<0,street:$('street-name').textContent,
      roads:sim.city.roads,route:activeRoute,guidance:routeGuidance,
    } : null);
    if(playerBody?.mesh.visible && atDoor)doorwayRoot(playerBody.mesh,p.move,mesh.userData.detail);
    if(playerBody?.mesh.visible && p.move?.support?.id===car.id){
      fitVehicleHands(playerBody,p,mesh);
      fitVehicleFeet(playerBody,p,car);
    }
    if(phoneHand?.amount && !playerBody?.mesh.visible && car.id===p.vehicleId && !eyeView && mesh.userData.detail?.driver){
      const lift=phoneHand.amount;
      cabinSeatPoint(mesh.userData.detail.driver,car.passengerSeat,phonePalm.set(-.12,.56+.47*lift,.05+.23*lift));
      mesh.worldToLocal(phonePalm);phoneHand.hold(mesh,phonePalm.x,phonePalm.y,phonePalm.z);
    }
    // A car that has been hit smokes, the more the worse it is, and throws bits off when it is hit.
    if(car.destroyed && blastSeen.get(car)!==car.explodedAt && sim.elapsed-car.explodedAt < 1 && Math.hypot(car.x-p.x,car.z-p.z)<CAR_SIGHT) {
      blastSeen.set(car,car.explodedAt);
      carSmoke?.explosion(car.x,car.y||0,car.z);
      audio.explosion(Math.hypot(car.x-p.x,car.z-p.z));
    }
    carSmoke?.collect(car,mesh,sim.elapsed,smoking);
    const impact=car.lastImpact;
    if(impact && struckSeen.get(car)!==impact && sim.elapsed-car.struckAt<.25){
      struckSeen.set(car,impact);
      carSmoke?.burst(impact.x,(car.y||0)+.55,impact.z,impact.speed,impact);
    }
    const lightClock=sim.onlineClock ?? elapsed;
    const policeHeat=car.siren?(onlineCity?.replica?1:Math.max(1,sim.heat)):0;
    if(mesh.userData.update)mesh.userData.update(lightClock,car,policeHeat);
    const driver=mesh.userData.detail?.driver;
    const occupied = driver?.visible;
    if(driver)driver.visible=false;
    const ridingHere=p.mode==='passenger' && car.id===p.vehicleId;
    if(driver && drawingPlayer && (ridingHere || !car.onlineDriver && car.controlled)){
      const seat=ridingHere?(p.onlineRide?.seat||car.passengerSeat||{side:-1,along:0}):transferSeat(p);
      seatPlayer(playerBody,playerFitted,driver,seat,-3*(car._steering||0),p.duckAmount||0,Boolean(phoneHand?.amount));
      cabinAim.seated=true;
    }
    if((!car.onlineDriver || car.chauffeured) && !car.controlled && occupied && mesh.visible){
      driver.localToWorld(driverSeat.set(0,.56,0));
      drawDriver(car,driverSeat,driver.userData.cabin,driver.getWorldQuaternion(driverRotation));
      if((car.type==='police' || car._response && car.partner) && !car._lost && !car.slumped && !car._crewOut && !onlineCity?.replica &&
         crowd?.mesh.visible && Math.hypot(car.x-p.x,car.z-p.z)<45){
        const look=car.partner??=patrolAppearance(car.id,1,car.unit);
        if(bodyShop){
          loadUniform(car.driverAppearance?.member??patrolAppearance(car.id,0,car.unit).member);
          loadUniform(look.member);
        }
        cabinSeatPoint(driver,{side:-1,along:0},driverSeat.set(0,.56,0));
        const {x,y,z}=driverSeat;
        extras.push({look,x,y:y-.54,z,clip:'sit',sitting:true,heading:car.angle,time:elapsed,requiresFigure:true,
          vehicleSeat:{profile:driver.userData.cabin,x,y,z,rotation:driverRotation.clone()}});
      }
    }
    // Scene factories may expose lamp meshes for a lightweight police flash.
    if(car.type==='police')for(const [i,light] of (mesh.userData.lights||[]).entries()){
      light.visible=!car.destroyed;
      if(light.material)light.material.emissiveIntensity=policeHeat>.1?(Math.sin(lightClock*14+i*Math.PI)>0?3:.1):.15;
    }
  }
  const gig=sim.mission;
  if(['courier','driver'].includes(gig.kind) && (gig.phase==='active' || gig.phase==='complete' && sim.elapsed-gig.finishedAt<5)){
    const curb=gig.phase==='complete'?gig.dropoff:gig.target;
    if(Math.hypot(curb.x-p.x,curb.z-p.z)<125 || gig.kind==='driver' && gig.stage==='dropoff'){
      const staff=gig.kind==='courier' && gig.stage==='pickup';
      const look=staff?(gig.staffLook??=dress('casual',seeded(gig.number*53))):(gig.look??=dress('casual',seeded(gig.number*97)));
      let x=curb.x,z=curb.z,y=groundHeight(x,z),sitting=false,vehicleSeat=null,heading=Math.atan2(p.x-x,p.z-z);
      const cabin=gig.kind==='driver' && gig.phase==='active' && carModels.get(gig.vehicleId)?.userData.detail?.driver;
      if(cabin && gig.stage!=='pickup'){
        const t=gig.stage==='boarding'?gig.transfer:gig.stage==='alighting'?1-gig.transfer:1;
        cabinSeatPoint(cabin,{side:-1,along:0},driverSeat.set(0,.56,0));
        x+=(driverSeat.x-x)*t;z+=(driverSeat.z-z)*t;y+=(driverSeat.y-.54*(look.height/1.76)-y)*t;
        sitting=t>.9;heading=p.angle;
        if(sitting && cabin.userData.cabin){
          vehicleSeat={profile:cabin.userData.cabin,x,y:driverSeat.y,z,rotation:cabin.getWorldQuaternion(new THREE.Quaternion()),turn:0};
          x+=Math.sin(heading)*.29*look.height/1.76;z+=Math.cos(heading)*.29*look.height/1.76;
        }
      }
      extras.push({shotOwner:look,x,y,z,heading,look,sitting,vehicleSeat,clip:sitting?'sit':null,requiresFigure:Boolean(cabin && sitting),
        carry:gig.kind==='courier' && (gig.stage==='pickup'||gig.phase==='complete')?'takeout':null,
        stride:cabin && !sitting && gig.stage!=='pickup'?.65:0,phase:elapsed*5});
    }
  }
  const busDrivers=[];
  streetBuses?.drawActors(busDrivers,extras,started&&!cityView&&!aloft&&!traveling&&!subwayVisit);
  for(let i=0;i<extras.length;i++)extras[i]=crowd.injuredFigure(extras[i],dt);
  if(onlineCity && !onlineCity.replica){
    sharedExtras=extras.filter(actor=>actor.look!==PLAYER_LOOK);
    // Close-up responding officers use individual rigs on the publisher.
    for(const officer of [...sim.police.officers,...sim.police.downOfficers]){
      if(officer.look && !sharedExtras.some(a=>a.contactActor===officer))sharedExtras.push({...officer,contactActor:officer,heading:officer.angle,clip:officer.reaction?.clip || (officer.aiming?'aim':undefined)});
    }
  }
  sportsCourts?.updateLife(p,dt,started&&!cityView&&!aloft&&!traveling&&!subwayVisit,pickup?.courtId,fieldApproach,crowd.roleHurt,pickup?.state,pickup?.watching());
  const localActors=busDrivers.concat(transportScene.guests,harborScene.actors,pickup?.actors||[],sportsCourts?.actors||[]);
  if(!subwayVisit)for(const {plan,valet} of sim.sites.active.values())if(valet){
    const attendant=valet.actor;
    if(!attendant.look){
      const look=dress('office',seeded(plan.seed),null,.28);
      look.kit=KIT.cap;
      dressStaff(look,plan,'valet');
      attendant.look=look;
    }
    if(!attendant.inCar)localActors.push(attendant);
  }
  const pickups=pizzaShift?.customers()||[];
  for(const guest of pickups){
    guest.look??=driverAppearance({id:'pizza-'+guest.name});
    localActors.push(guest);
  }
  if(occupiedRoom?.plan.style==='showroom'){
    const r=occupiedRoom.plan,[x,z]=roomPoint(r,-3.25,9.62);
    occupiedRoom.advisor ||= {x,z,y:occupiedRoom.floor,heading:Math.atan2(r.nx,r.nz),
      look:dress('office',seeded(occupiedRoom.source.seed)),clip:'idle',requiresFigure:true};
    localActors.push(occupiedRoom.advisor);
  }
  const companion=companionAtVenue(phone?.companion,p,dt);
  if(companion)localActors.push(companion);
  const cityActors=(onlineCity?.replica?onlineCity.actors:extras).concat(localActors.map(actor=>crowd.injuredFigure(actor,dt)));
  if(onlineCity?.replica && subwayVisit)cityActors.push(...subwayVisit.actors);
  if(sharedDrivers)cityActors.push(...sharedDrivers);
  shotFigures=cityActors;
  if(!traces){
    traces=streetTraces(scene,ROOM_LAYER,woundContact);
    gfx.queueStreetEffects(policeScene.flash,traces.prepare);
  }
  traces.update(sim,!traveling && !cityView && !aloft && !subwayVisit,crowd?.people,cityActors,
    onlineCity?.replica?null:sim.police.officers,onlineCity?.replica?null:sim.police.downOfficers);
  const bodies=onlineCity?.replica?onlineCity.actors:pedestrians;
  if(companion)pickups.push(companion);
  crowd?.setExtras(cityActors,pickups.length?bodies.concat(pickups):bodies);
  if(sim.mission.phase==='active'&&sim.mission.target){
    marker.visible=true;marker.position.set(sim.mission.target.x,groundHeight(sim.mission.target.x,sim.mission.target.z),sim.mission.target.z);markerDiamond.rotation.y=elapsed*.7;markerDiamond.position.y=5+Math.sin(elapsed*2)*.3;
  }else marker.visible=false;
}

function updateFirstPerson(look,vertical,dt,onPitch){
  const p=sim.player, ending=sim.ending, driving=p.mode==='drive'||p.mode==='passenger';
  const ride=sim.transport.active, anchor=ride??(driving?p.vehicleId:p.mode==='bike'?sim.bike:p.mode==='skate'?p.board:sim.seat??sim.workout.active??null);
  const door=p.move?.access,pass=door?.motion;
  const entering=driving && doorLook?.car===p.vehicleId;
  if(headAnchor!==anchor){
    // Carry the walking eye height into the seat blend, including on a high stool.
    seatedEyeStart=sim.seat && headAnchor===null ? camera.position.y-sim.seat.fromY : null;
    if(pass || entering)headTurn=clamp(angleDifference(yaw,p.angle),-2.8,2.8);
    else if(sim.workout.active){headTurn=0;headPitch=.072;}
    else if(sim.seat?.bed || sim.seat?.subway || sim.seat?.bus){headTurn=0;headPitch=0;}
    else if(sim.seat||headAnchor?.seatKind){headTurn=clamp(angleDifference(yaw,p.angle),-1.95,1.95);}
    else{yaw=p.angle;headTurn=0;headPitch=p.mode==='bike'?.17:0;}
    headAnchor=anchor;
  }
  if(pass && !ending){
    // Turn with the step. Accumulate deltas so looking around is still
    // live while the driver ducks and pivots under the roof.
    if(doorLook?.door!==door){
      const heading=p.angle-pass.yaw+(door.exit?door.angle:0);
      doorLook={door,car:p.move.car,previous:door.exit?1:0,arc:angleDifference(heading,yaw)*(door.exit?-1:1)};
    }
    yaw+=doorLook.arc*(pass.gaze-doorLook.previous);
    doorLook.previous=pass.gaze;
  }else doorLook=null;
  if(paused||traveling||ending){look=0;vertical=0;}
  if(ending || sim.seat)lookBackProgress=0;
  else if(!paused && !traveling){
    const step=dt/LOOK_BACK_SECONDS;
    lookBackProgress=clamp(lookBackProgress+(input.lookingBack?step:-step),0,1);
  }
  const lookBackTurn=Math.PI*THREE.MathUtils.smoothstep(lookBackProgress,0,1);
  headPitch=clamp(headPitch+vertical,driving?-.9:-1.4,driving?1.05:p.mode==='walk' && !sim.seat?Math.PI/2:1.4);
  const posedEnding=ending && ownBody && playerBody?.mesh.visible;
  if(posedEnding){
    playerBody.eyePosition(eyeGoal);
    eyeGoal.y=Math.max(eyeGoal.y,(p.y??0)+.11);
    const follow=camera.position.distanceToSquared(eyeGoal)>4 ? 1 : 1-Math.exp(-22*dt);
    camera.position.lerp(eyeGoal,follow);
    camera.quaternion.slerp(playerBody.eyeOrientation(eyeRotation),follow);
  }else if(driving){
    headTurn=clamp(headTurn+look,-2.8,2.8);
    yaw=p.angle+headTurn;
    placeDriverCamera(camera,carModels.get(p.vehicleId),headTurn+lookBackTurn,headPitch,p.mode==='passenger' ? (p.onlineRide?.seat || cityRides?.trip?.car.passengerSeat) : transferSeat(p),p.duckAmount,playerBody?.rig.height,cabinAim.amount);
  }else if(ride){
    const [height,forward]=ride.spec.eye;
    headTurn=clamp(headTurn+look,-2.2,2.2);yaw=p.angle+headTurn;
    camera.position.set(p.x+Math.sin(p.angle)*forward,p.y+height,p.z+Math.cos(p.angle)*forward);
    camera.rotation.set(-headPitch-ride.pitch,Math.PI+yaw+lookBackTurn,-ride.roll*.5,'YXZ');
  }else{
    if(p.mode==='bike'||p.mode==='skate'||sim.seat||sim.workout.active){headTurn=clamp(headTurn+look,-1.95,1.95);yaw=p.angle+headTurn;}
    else if(!interaction?.reading?.held){yaw+=look;if(!p.inPickup && !p.reaction && !p.move && !(p.swing>0 && sim.meleeAction?.target) && !ending)p.angle=yaw;}
    const floor=(p.y??roomGroup?.userData.floorY??0)+(subwayVisit?.stairs()?.offset??sim.fireFlight()?.offset??0);
    const height=playerBody?.rig.height??PLAYER_LOOK.height;
    let eyeHeight=height-.12+seatEyeOffset(sim.seat,height);
    if(sim.seat && seatedEyeStart!==null)eyeHeight+=(seatedEyeStart-(height-.12))*(1-sim.seat.weight);
    camera.position.set(p.x,(floor??0)+eyeHeight,p.z);
    if(p.mode==='bike' && playerBody?.mesh.visible){
      playerBody.eyePosition(eyeGoal);
      camera.position.set(eyeGoal.x+.05*Math.sin(yaw),eyeGoal.y,eyeGoal.z+.05*Math.cos(yaw));
    }
    if(p.mode==='walk' && playerBody && (ownBody || phoneCameraActive())){
      // Look input is consumed after posing. Turn the drawn body on this frame
      // before reading its fitted eye sockets, including on a fast mouse turn.
      if(!pass)playerBody.mesh.rotation.y=p.angle;
    }
    if(ownBody && playerBody?.mesh.visible && p.mode==='walk'){
      const mesh=playerBody.mesh;
      playerBody.eyePosition(eyeGoal);
      // Lean over the collar as the gaze lowers toward the hands and feet.
      const lean=interaction?.reading?.held || sim.workout.active ? 0 : (sim.seat?.018:.08)*height*Math.sin(Math.max(0,headPitch))*(1-(playerBody.inspect?.weight||0));
      eyeGoal.x+=lean*Math.sin(yaw);eyeGoal.z+=lean*Math.cos(yaw);
      const dx=eyeGoal.x-p.x, dz=eyeGoal.z-p.z, reach=Math.hypot(dx,dz);
      if(reach>.24 && !sim.workout.active && !sim.seat?.bed && (sim.room || subwayVisit || sim.isBlocked(eyeGoal.x,eyeGoal.z,.2))){
        // At a wall keep the leaning body and its eye together inside the
        // player's collision footprint. showPlayer sets the root anew each frame.
        const excess=(reach-.24)/reach;
        // A seated guest leans within a reserved place. Keep their
        // hand anchored to the table even when the view stops sooner.
        if(!sim.seat){mesh.position.x-=dx*excess; mesh.position.z-=dz*excess;}
        eyeGoal.x-=dx*excess; eyeGoal.z-=dz*excess;
      }
      camera.position.copy(eyeGoal);
    }
    // A dribbler leans well forward of their standing root. Keep the basketball
    // camera at the fitted eyes through a crouch, gather and jump.
    if(onPitch && !(p.inPickup && !pickup.soccer)){
      const previous=pitchEye,level=(floor??0)+eyeHeight;
      // Lead the smoothed eye by a fraction of a stride so it stays near the head at sprint speed.
      const follow={x:p.x+clamp(p.velocityX*.036,-.24,.24),y:p.y,z:p.z+clamp(p.velocityZ*.036,-.24,.24)};
      pitchEye=updateChaseHeight(pitchEye,follow,dt,'soccer-eye',true);
      pitchEyeTarget.set(clamp(camera.position.x-p.x,-.12,.12),clamp((camera.position.y-level)*.4,-.065,.055),
        clamp(camera.position.z-p.z,-.12,.12));
      pitchEyeMotion.lerp(pitchEyeTarget,pitchEye!==previous?1:1-Math.exp(-dt*10));
      camera.position.set(pitchEye.x+pitchEyeMotion.x,pitchEye.height+eyeHeight+pitchEyeMotion.y,pitchEye.z+pitchEyeMotion.z);
    }
    if(p.mode==='skate'){
      camera.position.y-=(p.board.pushing ? .04 : 0)+.075*p.board.landing;
    }
    let fall=0;
    if(p.reaction?.fall || p.move?.grip){
      const head=playerBody?.bones[playerBody.rig.index.get('Head')];
      if(head && !ownBody){
        head.getWorldPosition(handStart);
        camera.position.y=Math.max((floor??0)+.16,handStart.y+.06);
      }
      const r=p.reaction;
      if(r?.fall) fall=Math.sin(r.angle)*(1-Math.min(1,r.recover/1.5));
    }
    let sightPitch=headPitch;
    const set=sim.workout.active;
    if(set){
      const tilt=set.machine.shape==='reformer' ? -.288 : set.machine.shape==='weightBench' ? -.854 :
        ['push','climber'].includes(set.drill.id) ? 1.06 : set.drill.id==='pull' ? -.48 : .19;
      sightPitch=clamp(headPitch+set.blend*tilt,-1.48,1.4);
    }
    if(sim.seat?.bed)sightPitch=clamp(headPitch-.47*sim.seat.bed.lean,-1.48,1.4);
    if(p.mode==='walk' && !sim.seat && !p.reaction && !phoneHand?.amount){
      const move=p.move;
      if(move && ['kick','lowKick','stomp'].includes(move.kind)){
        const progress=move.t/move.T, dip=move.kind==='stomp'?1.22:move.kind==='lowKick'?.94:.40;
        const weight=Math.sin(Math.PI*Math.min(1,progress))**2;
        sightPitch+=Math.max(0,dip-headPitch)*weight;
      }
    }
    if(pass)sightPitch+=.27*pass.weight*(1-pass.seat)+.16*Math.sin(pass.weight*Math.PI);
    camera.rotation.set(-sightPitch+fall*.3,Math.PI+yaw+lookBackTurn,p.mode==='skate' ? -.24*p.board.lean : p.mode==='bike'?-.21*bikeStance.bank:0,'YXZ');
  }
  if(pass && !ending){
    const side=door.passenger?{side:door.seatSide,along:door.seatAlong??0}:null;
    throughDoorCamera(camera,carModels.get(p.move.car),pass,angleDifference(yaw,p.angle-pass.yaw)+lookBackTurn,
      headPitch,playerBody?.rig.height,side);
  }
  if(ending && !posedEnding){
    const bow=THREE.MathUtils.smoothstep(ending.t/ending.T,0,.55);
    camera.position.y-=bow*.12;
    camera.rotateX(-bow*.24);
    if(ending.kind==='wasted')camera.rotateZ(bow*.16);
  }
  if(lookBackProgress>0 && p.mode==='walk')walkingLookBackYaw=yaw;
  const aimZoom=!ending && !(sim.police?.arrest>.2) && focusedAim();
  eyeFocus=ending?0:THREE.MathUtils.damp(eyeFocus,Number(aimZoom),15,dt);
  const cabinWeight=driving?1:pass?.seat||0;
  camera.near=sim.seat?.035:THREE.MathUtils.lerp(.07,.046,cabinWeight);
  camera.fov=THREE.MathUtils.lerp(70+6*cabinWeight,54,eyeFocus);
  const reading=interaction?.reading;
  if(reading?.held && reading.work && playerBody){
    const w=reading.work;
    eyeGoal.set(w.x,w.y+.024,w.z-.014).applyMatrix4(playerBody.mesh.matrixWorld);
    const span=Math.max(.348,.481/camera.aspect);
    camera.lookAt(eyeGoal);
    camera.fov=clamp(2*Math.atan2(span/2,camera.position.distanceTo(eyeGoal))*180/Math.PI,32,88);
    camera.near=.025;
  }else if(reading && sim.seat?.reading){
    // Keep the normal orbit intact when the reader puts the book away.
    camera.lookAt(p.x+.566*Math.sin(p.angle),sim.seat.y+sim.seat.reading.h+.047,p.z+.566*Math.cos(p.angle));
    camera.fov=clamp(38/Math.min(1,camera.aspect),38,75);
  }
  // A look at the sample leaves room for the controls on the right.
  // Preserve the player's yaw and ease back to it after putting it down.
  const sample=interaction?.browse?.sample;
  if(reading || ending || !sim.room || !playerBody || p.armed || p.reaction)sampleWeight=0;
  else if(sample?.focus || sampleWeight){
    eyeRotation.copy(camera.quaternion);
    if(sample?.focus){
      eyeGoal.copy(sample.focus).applyMatrix4(playerBody.mesh.matrixWorld);
      camera.lookAt(eyeGoal);
      sampleFov=sample.item.form==='frame'?79:70;
      const width=Math.tan(THREE.MathUtils.degToRad(sampleFov*.5))*camera.aspect;
      camera.rotateY(-Math.atan(Math.min(.3,247/innerWidth)*width));
      sampleLook.copy(camera.quaternion);
    }
    sampleWeight=THREE.MathUtils.damp(sampleWeight,sample?.focus?1:0,10,dt);
    if(sampleWeight<.002)sampleWeight=0;
    camera.quaternion.copy(eyeRotation).slerp(sampleLook,sampleWeight);
    camera.fov=THREE.MathUtils.lerp(camera.fov,sampleFov,sampleWeight);
  }
  camera.updateProjectionMatrix();
  chaseHeight=null;chaseEyeOffset=null;snapChase=true;
}

function updateShoulderLook(controls,dt){
  if(paused)return;
  // Turned to somebody to speak to them, the view goes over the shoulder as it does to aim: the player's own body
  // is to one side and whoever they are speaking to is in the clear.
  const social=Boolean(lockedPerson) && socialRows.length>0 && !firstPersonActive();
  const active=!firstPersonActive() && sim.player.mode==='walk' && (weaponControls() || social);
  if(!active){shoulderActive=false;return;}
  const aim=focusedAim() || social, sensitivity=aim ? .65 : 1;
  shoulderFocus=shoulderActive?THREE.MathUtils.damp(shoulderFocus,Number(aim),15,dt):Number(aim);
  shoulderActive=true;
  yaw+=input.lookDelta*sensitivity;
  shoulderPitch=clamp(shoulderPitch+input.lookVertical*sensitivity,-1,.95);
  input.lookDelta=0;input.lookVertical=0;
  // Carried, the pistol leaves its holder free to turn and to run; pointed, they face where it points and walk.
  if(gunRaised()){controls.aimYaw=yaw;sim.player.angle=yaw;}
}

const shoulderPivot=new THREE.Vector3(), shoulderBoom=new THREE.Vector3(), blendOrigin=new THREE.Vector3();
function clearShoulderCamera(p){
  shoulderPivot.set(p.x,p.y+(playerBody?.rig.height??PLAYER_LOOK.height)*.86,p.z);
  shoulderBoom.subVectors(camera.position,shoulderPivot);
  const reach=shoulderBoom.length();
  if(reach>0){
    shoulderBoom.divideScalar(reach);
    const clear=sim.room ? roomRayDistance(sim.room,shoulderPivot,shoulderBoom,reach) :
      shotObstruction(shoulderPivot,shoulderBoom,reach,streetSightBlocked);
    if(clear<reach)camera.position.copy(shoulderPivot).addScaledVector(shoulderBoom,Math.max(0,clear-.22));
  }
  const floor=sim.room?.floor ?? groundHeight(camera.position.x,camera.position.z);
  camera.position.y=Math.max(camera.position.y,floor+.12);
}
function blendShoulderCamera(p,dt){
  if(!shoulderBlend)return;
  shoulderBlend.time+=paused?0:dt;
  const {time,offset,rotation,fov}=shoulderBlend;
  const weight=THREE.MathUtils.smoothstep(time,0,.28);
  if(weight===1){shoulderBlend=null;return;}
  camera.position.lerp(blendOrigin.set(p.x,p.y,p.z).add(offset),1-weight);
  camera.quaternion.slerp(rotation,1-weight);
  camera.fov=THREE.MathUtils.lerp(fov,camera.fov,weight);
  clearShoulderCamera(p);
  camera.updateProjectionMatrix();
}
function updateShoulderCamera(p){
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const distance=THREE.MathUtils.lerp(4.1,2.45,shoulderFocus);
  const side=shoulderSide*THREE.MathUtils.lerp(.78,.67,shoulderFocus);
  const back=distance*Math.cos(shoulderPitch);
  const height=(playerBody?.rig.height??PLAYER_LOOK.height)*.86;
  camera.position.set(p.x-sin*back-cos*side,p.y+height+Math.sin(shoulderPitch)*distance+.14,p.z-cos*back+sin*side);
  clearShoulderCamera(p);
  camera.rotation.set(-shoulderPitch,Math.PI+yaw,0,'YXZ');
  camera.near=.06;camera.fov=THREE.MathUtils.lerp(59,49,shoulderFocus);camera.updateProjectionMatrix();
  chaseHeight=null;chaseEyeOffset=null;snapChase=true;
}

function playerCentreHeight(){
  const tall=playerBody?.rig.height || PLAYER_LOOK.height,standing=tall*.54;
  return sim.seat?THREE.MathUtils.lerp(standing,seatHeight(sim.seat)+.34*tall/1.76,sim.seat.weight):standing;
}

const followInRoom=createRoomCamera(),shopLens=createShopLens();
function updateCamera(dt,roomTilt) {
  if(camera.view?.enabled)camera.clearViewOffset();
  const previousLookBackYaw=walkingLookBackYaw;
  walkingLookBackYaw=null;
  const p=sim.player,driving=p.mode==='drive'||p.mode==='passenger';
  const streetViewActive=started && !aerialView && !cityView && !mapOpen && !traveling && !viewOverride && !switchShot.active &&
    !fitting && !sim.ending && !phone?.open;
  const partner=streetViewActive && interaction?.speaker;
  if (!partner) conversationCamera?.release(p,streetViewActive && !interaction?.open && (!sim.room || !!sim.seat) &&
    p.mode==='walk' && !subwayVisit && !sim.busPassenger && !p.move);
  const indoorView=started&&sim.room&&!aerialView&&!cityView;
  const turf=started && p.mode==='walk' && !sim.room && !sim.seat && !subwayVisit && !p.move && !p.reaction && !sim.ending
    && (pickup?.active || sportsCourts?.soccerSurfaceAt(p.x,p.z));
  const onPitch=Boolean(turf && (turf===true || p.y-turf.elevation<3));
  if(!onPitch || !firstPersonActive())pitchEye=null;
  const streetOnFoot=started && p.mode==='walk' && !cityView && !aerialView && !firstPerson && !fitting &&
    !viewOverride && !switchShot.active && !indoorView && !subwayVisit && !traveling && !sim.ending;
  if(!streetOnFoot){shoulderCamera=false;shoulderBlend=null;}
  else if(shoulderCamera!==shoulderActive){
    shoulderCamera=shoulderActive;
    // Carry the previous view with the player while the camera moves to its new position.
    shoulderBlend={time:0,offset:camera.position.clone().sub(blendOrigin.set(p.x,p.y,p.z)),rotation:camera.quaternion.clone(),fov:camera.fov};
  }
  if(!firstPersonActive()){eyeFocus=0;lookBackProgress=0;sampleWeight=0;}
  // Indoors the room is drawn, and the street with it: it is there to be seen through the doorway and the windows.
  camera.layers.set(0);
  if(indoorView)camera.layers.enable(ROOM_LAYER);
  if(subwayVisit && !aerialView && !cityView){
    if(subwayVisit.enclosed)camera.layers.set(SUBWAY_LAYER);
    else camera.layers.enable(SUBWAY_LAYER);
  }
  // Keep the surveyed shell clear of the shop floor and its openings.
  if(indoorView&&roomGroup){
    const room=sim.room;
    shared.uNycShopDepth.value=room.stairs?.end||room.depth||0;
    // Values over 3 describe how far the facing story extends above
    // and below an open stair. The street uses the same private-room cut.
    const lighting=sim.doorway?.premises?3+(room.stairs?.rise??0):sim.doorway?.privateRoom?2:1;
    shared.uNycRoom.value.set(room.x,roomGroup.userData.floorY,room.z,lighting);
    shared.uNycRoomSide.value.set(room.nx,room.nz,room.width/2,room.skew||0);
    shared.uNycRoomEdges.value.set(room.tx,room.tz,
      sim.doorway?.privateRoom?(room.stairs?.end??room.depth):room.returns?.find(edge=>edge.side===-1)?.length||0,
      sim.doorway?.privateRoom?room.ceiling:room.returns?.find(edge=>edge.side===1)?.length||0);
  }else shared.uNycRoom.value.w=0;
  if(atmTerminal?.active){
    input.lookDelta=0;input.lookVertical=0;
    atmTerminal.frame(camera,innerWidth,innerHeight);
    return;
  }
  if(viewOverride){
    // A fixed camera for photographs and visual checks. Play continues.
    const v=viewOverride;chaseHeight=null;chaseEyeOffset=null;input.lookDelta=0;input.lookVertical=0;
    // Upright, whatever the last travel shot left behind.
    camera.up.set(0,1,0);
    camera.position.set(...v.position);camera.near=v.near??.3;camera.far=v.far??9000;camera.fov=v.fov??55;
    // With a panel over one side of the screen, `shift` frames the view in what is left: a fraction
    // of the width, positive to move the picture left. `rise` does the same for a panel over the
    // bottom: a fraction of the height, positive to move the picture up.
    if(v.shift || v.rise)camera.setViewOffset(innerWidth,innerHeight,(v.shift||0)*innerWidth,(v.rise||0)*innerHeight,innerWidth,innerHeight);
    else if(camera.view?.enabled)camera.clearViewOffset();
    camera.lookAt(...v.target);camera.updateProjectionMatrix();return;
  }
  if(camera.view?.enabled)camera.clearViewOffset();
  // Between two places the shot has the camera: straight up, across, and down behind the player.
  if(dt>0 && !paused)audio.cameraStep(switchShot.stage,switchShot.level);
  const shotPose=switchShot.update(dt,arrivalSettled(),climbReady());
  if(shotPose){
    chaseHeight=null;chaseEyeOffset=null;input.lookDelta=0;input.lookVertical=0;
    camera.up.set(...shotPose.up);camera.position.set(...shotPose.position);camera.near=shotPose.near;camera.far=shotPose.far;camera.fov=shotPose.fov;
    camera.lookAt(...shotPose.target);camera.updateProjectionMatrix();return;
  }
  // The shot has ended: the game's cameras all stand upright.
  camera.up.set(0,1,0);
  if(!started){
    // Before play begins the camera drifts over the Upper Bay, facing Lower
    // Manhattan: the first thing shown is the skyline, not a map.
    chaseHeight=null;chaseEyeOffset=null;input.lookDelta=0;input.lookVertical=0;
    const a=INTRO.bearing+INTRO.sweep*Math.sin(introTime*.045),sin=Math.sin(a),cos=Math.cos(a);
    camera.position.set(INTRO.x+sin*INTRO.radius,INTRO.height,INTRO.z+cos*INTRO.radius);
    camera.near=5;camera.far=60000;camera.fov=36;
    // Aim left of the towers so they stand clear of the title.
    camera.lookAt(INTRO.x-cos*INTRO.aside,INTRO.aim,INTRO.z+sin*INTRO.aside);camera.updateProjectionMatrix();return;
  }
  if(cityView){
    chaseHeight=null;chaseEyeOffset=null;
    input.lookVertical=0;cityOrbit+=input.lookDelta;input.lookDelta=0;
    const b=city.bounds,span=Math.max(b.maxX-b.minX,b.maxZ-b.minZ);
    // On its way to a chosen place the map is where the flight puts it, frame by frame.
    const flying=pickerFlight.update(dt);
    if(flying){cityFocus={x:flying.x,z:flying.z};cityZoom=flying.width/span;}
    const cx=cityFocus?.x??(b.minX+b.maxX)/2,cz=cityFocus?.z??(b.minZ+b.maxZ)/2;
    desiredCamera.set(cx+Math.sin(cityOrbit-.3)*span*.65*cityZoom,span*.86*cityZoom,cz+Math.cos(cityOrbit-.3)*span*.65*cityZoom);
    if(flying)camera.position.copy(desiredCamera);else camera.position.lerp(desiredCamera,1-Math.exp(-dt*5));camera.near=10;camera.far=150000;camera.fov=52;camera.lookAt(cx,terrainHeight(cx,cz),cz);camera.updateProjectionMatrix();return;
  }
  camera.near=.15;camera.far=6500;
  if(aerialView){
    chaseHeight=null;chaseEyeOffset=null;
    input.lookDelta=0;input.lookVertical=0;
    cameraTarget.set(p.x,p.y||0,p.z);
    // Move the eye and its target together. Smoothing only the eye while
    // aiming at the player makes the whole city appear to tilt during travel.
    // Entering this view or teleporting starts a fresh local tracking target.
    if(!aerialTracking||aerialTarget.distanceToSquared(cameraTarget)>200*200){
      aerialTarget.copy(cameraTarget);aerialTracking=true;
    }else aerialTarget.lerp(cameraTarget,1-Math.exp(-dt*4));
    aerialZoom+=(aerialZoomGoal-aerialZoom)*(1-Math.exp(-dt*9));
    camera.position.copy(aerialTarget).addScaledVector(aerialOffset,aerialZoom);
    // At this altitude a street-level near plane wastes depth precision and
    // makes closely spaced ground surfaces flicker.
    camera.near=5;camera.lookAt(aerialTarget);camera.fov=52;camera.updateProjectionMatrix();return;
  }
  const look=input.lookDelta,vertical=input.lookVertical;input.lookDelta=0;input.lookVertical=0;
  // Leaving the shop, or its list, ends a fitting however it was left.
  if(fitting&&(!sim.room||!interaction?.open)){fitting=null;if(tryOnLook){tryOnLook=null;dressPlayer();}}
  if(fitting){updateFittingCamera(p,dt);return;}
  if(partner){
    const tall=playerBody?.rig.height || PLAYER_LOOK.height;
    conversationEye.set(p.x,p.y+tall-.12+seatEyeOffset(sim.seat,tall),p.z);
    if(firstPerson && playerBody?.mesh.visible)playerBody.eyePosition(conversationEye);
    conversationCamera ??= createConversationCamera(camera);
    conversationCamera.update({person:partner,player:p,playerEye:conversationEye,firstPerson,facePosition:conversationFace,
      clearance:conversationClearance,panel:$('interaction').getBoundingClientRect(),width:innerWidth,height:innerHeight,dt});
    return;
  }
  if(p.reaction?.train && subwayVisit?.journey.impact){
    const {eye,focus,fov}=subwayVisit.impactView(p);
    camera.position.set(eye.x,eye.y,eye.z);
    camera.lookAt(focus.x,focus.y,focus.z);
    camera.near=.035;camera.fov=fov;camera.updateProjectionMatrix();return;
  }
  if(firstPerson||interaction?.reading){
    const sensitivity=focusedAim() ? .65 : 1;
    updateFirstPerson(look*sensitivity,vertical*sensitivity,dt,onPitch);return;
  }
  if(shoulderActive&&!indoorView){updateShoulderCamera(p);blendShoulderCamera(p,dt);return;}
  if(driving && cabinAim.raised){
    yaw+=look*.69;
    cabinAim.pitch=clamp(cabinAim.pitch+vertical*.69,-.72,.81);
    lookIdle=0;
  }else{
    yaw+=look;pitch=clamp(pitch+vertical,subwayVisit?.hall?-.83:.035,.85);
    lookIdle=look||vertical?0:lookIdle+dt;
  }
  if(sim.fishing?.active){
    yaw=p.angle;fishingCamera(camera,sim.fishing.active,pitch,look,dt);
    chaseHeight=null;chaseEyeOffset=null;return;
  }
  if(sim.ferry?.ride){
    const ride=sim.ferry.ride,local=ride.local,view=yaw+(input.lookingBack?Math.PI:0);
    const back=farCamera?22:sim.seat?3.45:4.68,relative=view-ride.ship.angle;
    const along=local.z-back*Math.cos(relative),across=local.x-back*Math.sin(relative);
    const base=p.y+1.33+seatEyeOffset(sim.seat,playerBody?.rig.height??PLAYER_LOOK.height);
    const cabin=THREE.MathUtils.smoothstep(along,.8,2.5)*(1-THREE.MathUtils.smoothstep(Math.abs(across),2.42,3.5));
    const clear=ride.ship.y+3.97+1.96*cabin;
    const rise=base+.56+back*Math.sin(pitch);
    const lift=THREE.MathUtils.smoothstep(along,-11,-8.8);
    const y=THREE.MathUtils.lerp(rise,Math.max(clear,rise),lift);
    camera.position.set(p.x-Math.sin(view)*back,y,p.z-Math.cos(view)*back);
    camera.lookAt(p.x+Math.sin(view)*.53,base,p.z+Math.cos(view)*.53);
    camera.near=.045;camera.fov=farCamera?64:56;camera.updateProjectionMatrix();
    chaseHeight=null;chaseEyeOffset=null;return;
  }
  if(sim.busPassenger){
    const seat=sim.busPassenger,angle=yaw-seat.bus.frame.angle;
    const dx=-Math.sin(angle),dz=-Math.cos(angle);
    const side=dx>0?1.10:-1.10,end=dz>0?5.57:-5.57;
    const back=Math.max(.05,Math.min(1.85,dx?(side-seat.x)/dx:Infinity,dz?(end-seat.z)/dz:Infinity));
    const sin=Math.sin(yaw),cos=Math.cos(yaw),weight=sim.seat?.weight||0;
    const eye=p.y+1.43+seatEyeOffset(sim.seat,playerBody?.rig.height??PLAYER_LOOK.height);
    camera.position.set(p.x-sin*back,eye+.19*back,p.z-cos*back);
    if(weight>0){
      const view=seat.seatedCamera(angle,eye,pitch);
      camera.position.lerp(view,weight);
    }
    camera.lookAt(p.x+sin*.30,eye,p.z+cos*.30);
    camera.near=.035;camera.fov=60;camera.updateProjectionMatrix();return;
  }
  if(subwayVisit && !sim.room){
    const floor=p.y+seatEyeOffset(sim.seat,playerBody?.rig.height??PLAYER_LOOK.height);
    if(subwayVisit.guiding && !subwayVisit.journey.aboard && p.speed>.2){
      const assist=clamp((lookIdle-1.1)/.65,0,1);
      yaw+=angleDifference(p.angle,yaw)*(1-Math.exp(-dt*4.5*assist));
    }
    const {eye,cabinEye,back,dip}=subwayVisit.follow(yaw,pitch,floor);
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const last=subwayVisit.cameraBack??back;
    const boom=subwayVisit.cameraBack=cabinEye?0:Math.min(back,THREE.MathUtils.damp(last,back,11,dt));
    if(cabinEye)camera.position.set(cabinEye.x,cabinEye.y,cabinEye.z);
    else camera.position.set(p.x-sin*boom,eye+Math.sin(pitch)*boom,p.z-cos*boom);
    // A wall can leave less room than the depth of the player's head.
    // Rise above the shoulders in the open hall and drop back smoothly.
    if(subwayVisit.hall && boom<1.84){
      const t=clamp((1.84-boom)/1.18,0,1),lift=.71*t*t*(3-2*t);
      camera.position.y+=lift;
      camera.lookAt(p.x+sin*.28,eye+lift-.28*Math.sin(pitch),p.z+cos*.28);
    }else if(!cabinEye && boom<.37){
      // The passage ceiling is lower. Move the lens up to the eyes.
      playerBody?.setFirstPerson(camera);
      if(avatar)avatar.visible=false;
      camera.position.set(p.x,eye+.24,p.z);
      camera.lookAt(p.x+sin*.28,eye+.24-.28*Math.sin(pitch),p.z+cos*.28);
    }else camera.lookAt(p.x+sin*.28,eye-dip,p.z+cos*.28);
    camera.near=.035;camera.fov=57;camera.updateProjectionMatrix();
    chaseHeight=null;chaseEyeOffset=null;return;
  }
  if(indoorView){
    const working=pizzaShift?.state?.venue.id===sim.room.place.id && !sim.seat && !p.armed;
    const lean=sim.seat?.bed?.lean||0;
    const duel=work?.disputes?.current;
    const opponent=lockedPerson && fightingFocus(lockedPerson)?lockedPerson:duel?.phase==='inside'?duel.actor:null;
    const listener=sim.seat?seatedListener(sim.seat,lockedPerson||hud.dialogue?.person):
      !p.armed && opponent && !opponent.sitting && Math.hypot(opponent.x-p.x,opponent.z-p.z)<3.1?opponent:null;
    followInRoom(camera,sim.room,p,yaw,playerCentreHeight()-.287*lean,roomTilt,dt,sim.seat,working,sim.workout.active,listener);
    chaseHeight=null;chaseEyeOffset=null;snapChase=false;return;
  }
  // A manual orbit owns the view for 1.1 seconds. Ease assistance back in so
  // releasing the mouse does not abruptly pull the camera behind the car.
  const chaseAssist=clamp((lookIdle-1.1)/.65,0,1), speed=Math.abs(p.speed);
  const ride=sim.transport.active;
  const chaseCar = driving ? sim.cars.find(car => car.id === p.vehicleId) : null;
  if((driving||p.mode==='bike'||p.mode==='skate'||ride)&&(speed>.25||ride?.spec.kind==='rotor')){
    const headingRate=7+4*clamp(speed/22,0,1);
    // Let the nose rotate in frame during a drift while the chase boom
    // follows part of the actual travel direction. Never swing around in reverse.
    const drift = chaseCar && p.speed > 3 ? clamp(chaseCar.slipAngle || 0, -.7, .7) * .40 : 0;
    yaw+=angleDifference(p.angle + drift,yaw)*(1-Math.exp(-dt*headingRate*chaseAssist));
  }
  const previousHeight=chaseHeight;
  chaseHeight=updateChaseHeight(chaseHeight,p,dt,onPitch?'soccer-chase':ride?ride.home.id:driving?'car:'+p.vehicleId:'walk',onPitch);
  const fromSeat=chaseHeight.fromSeat||0,low=chaseHeight.lower||0;
  if(driving){
    const car=chaseCar;
    desiredLookAhead.set(Math.sin(p.angle),0,Math.cos(p.angle));
    const vx=car?.velocityX,vz=car?.velocityZ,velocity=Math.hypot(vx,vz);
    // Preview the actual forward path during a slide, but keep reverse views
    // behind the vehicle's nose rather than flipping toward reverse velocity.
    if(p.speed>0&&Number.isFinite(velocity)&&velocity>.5&&vx*desiredLookAhead.x+vz*desiredLookAhead.z>0){
      const grip = 1 - THREE.MathUtils.smoothstep(Math.abs(car.slipAngle || 0), .06, .22);
      const path = Math.atan2(vx, vz) + clamp((car.yawRate || 0) * .12, -.12, .12) * grip;
      desiredLookAhead.set(Math.sin(path),0,Math.cos(path));
    }
    desiredLookAhead.multiplyScalar(clamp((p.speed-1)*.13,0,3)*chaseAssist);
    chaseLookAhead.lerp(desiredLookAhead,1-Math.exp(-dt*6));
    // Clip the smoothed target too: its path can cross a facade while the
    // car rounds a corner, even when the chase eye itself remains clear.
    const previewLength=chaseLookAhead.length();
    for(let d=.25;d<previewLength+.25;d+=.25){
      const probe=Math.min(d,previewLength);
      if(previewLength&&sim.isBlocked(p.x+chaseLookAhead.x*probe/previewLength,p.z+chaseLookAhead.z*probe/previewLength,.15,
          {ignoreWater:true,baseHeight:chaseHeight.height+1,height:.2,carCamera:true})){
        chaseLookAhead.multiplyScalar(Math.max(0,probe-.25)/previewLength);break;
      }
    }
  }else if(fromSeat)chaseLookAhead.multiplyScalar(Math.exp(-dt*6));
  else chaseLookAhead.set(0,0,0);
  const doorwayDistance=doorwayFraming(p,sim.doorway?.plan,yaw);
  // Taking out a board keeps the street camera and its obstruction probes.
  // Speed opens up the view gently as the skater starts pushing.
  const skating=p.mode==='skate';
  const walking=(p.mode==='walk'||skating) && !onPitch && !ride, cycling=p.mode==='bike';
  const vehicleReach=farCamera?14:9.3;
  if(driving){
    const angle=yaw+(input.lookingBack ? Math.PI:0);
    chaseEyeOffset=chaseVehicle(camera.position,chaseHeight,chaseCar,sim,streetDetail,terrainHeight,
      angle,THREE.MathUtils.lerp(pitch,.135,cabinAim.amount),
      THREE.MathUtils.lerp(vehicleReach,5.6,cabinAim.amount),dt,snapChase);
    snapChase=false;
    cameraTarget.set(p.x,chaseHeight.height+1.1,p.z).add(chaseLookAhead);
    cabinAim.target(cameraTarget,camera.position,angle);
    camera.lookAt(cameraTarget);
    const fov=THREE.MathUtils.lerp(60+Math.min(9,speed*.24),51,cabinAim.amount);
    camera.fov=THREE.MathUtils.damp(camera.fov,fov,cabinAim.raised?12:4,dt);
    camera.updateProjectionMatrix();
    blendShoulderCamera(p,dt);
    return;
  }
  const pace=skating?Math.min(1.45,speed*.095):0;
  const walkReach=THREE.MathUtils.lerp(farCamera?10:4.4+pace,vehicleReach,fromSeat);
  const reach=walking ? walkReach : farCamera?10:cycling?4.05+.085*speed:6.5;
  const distance=ride?ride.spec.view*(farCamera?1.48:1):Math.min(reach,Math.max(.03,doorwayDistance-.15)*1.4);
  const aimHeight=ride?Math.max(.8,ride.spec.eye[0]*.75):cycling?1.1:walking?
    THREE.MathUtils.lerp(1.45,playerCentreHeight(),THREE.MathUtils.smoothstep(doorwayDistance,.8,1.8)):
    1.45+seatEyeOffset(sim.seat,playerBody?.rig.height??PLAYER_LOOK.height);
  // Test the boom at its elevation. Knee-high objects on the sidewalk
  // should block feet without being treated as walls by the camera.
  const onFoot=(1-fromSeat)*(1-.58*low);
  const streetPitch=pitch-(walking?.235*onFoot:cycling?.18:0);
  const cameraContact=(x,z,d)=>sim.isBlocked(x,z,.2,{ignoreWater:true,onRoof:walking && !sim.room,
    baseHeight:onPitch?chaseHeight.height+aimHeight+Math.sin(pitch)*d-.12:ride?p.y+aimHeight+Math.sin(pitch)*d:
      walking||cycling?chaseHeight.height+aimHeight+.44+Math.sin(streetPitch)*d:undefined,
    height:onPitch||walking||cycling?.24:undefined});
  let safeDistance=distance;
  // Pull the chase camera forward before its sightline crosses a facade.
  // Checking the same collision geometry keeps narrow SoHo streets readable.
  // Keep steering on the forward view while the chase camera moves around the walker.
  // Restore that view on release so the return trip cannot reverse the next input sample.
  if(p.mode==='walk'){
    if(input.lookingBack)walkingLookBackYaw=(previousLookBackYaw ?? walkingControlYaw())+look;
    else if(previousLookBackYaw!==null){yaw=previousLookBackYaw+look;snapChase=true;}
  }
  const orbitYaw=(walkingLookBackYaw ?? yaw)+(input.lookingBack ? Math.PI : 0);
  const sightStep=onPitch?.4:ride?Math.max(.6,distance/40):.6;
  const anchor=onPitch || p.move?.access?chaseHeight:p, backX=Math.sin(orbitYaw),backZ=Math.cos(orbitYaw);
  const obstructed=d=>cameraContact(anchor.x-backX*d,anchor.z-backZ*d,d);
  for(let d=onPitch?Math.min(sightStep,distance):1;d<=distance;d=onPitch?Math.min(distance,d+sightStep):d+sightStep){
    if(!obstructed(d)){if(d===distance)break;continue;}
    if(onPitch){
      let clear=Math.max(0,d-sightStep),blocked=d;
      for(let probe=0;probe<4;probe++){
        const mid=(clear+blocked)*.5;
        if(obstructed(mid))blocked=mid;else clear=mid;
      }
      safeDistance=Math.max(.45,clear-.06);
    }else safeDistance=Math.max(.9,d-sightStep-.1);
    break;
  }
  if(onPitch){
    const oldBoom=chaseHeight.boom??safeDistance;
    chaseHeight.boom=snapChase?safeDistance:Math.min(safeDistance,THREE.MathUtils.damp(oldBoom,safeDistance,13,dt));
    safeDistance=chaseHeight.boom;
  }
  // Frame the street at eye level, with room above the shoulders for signs
  // and the skyline. Return to the torso for a short boom or a tight doorway.
  const streetFrame=walking&&!sim.seat&&!p.water&&!p.move?.waterExit?onFoot*THREE.MathUtils.smoothstep(safeDistance,1.3,3.8):0;
  const rideFrame=cycling?THREE.MathUtils.smoothstep(safeDistance,1.3,3.8):0;
  const boomPitch=pitch-.235*streetFrame-.18*rideFrame;
  const walkingEye=THREE.MathUtils.lerp(aimHeight+.10,1.55,fromSeat);
  const eyeOffset=(ride?aimHeight+.5:walking||cycling?walkingEye:Math.min(1.55,aimHeight+.015*doorwayDistance))+Math.sin(boomPitch)*safeDistance;
  if(chaseHeight!==previousHeight||chaseEyeOffset===null)chaseEyeOffset=eyeOffset;
  else chaseEyeOffset=THREE.MathUtils.damp(chaseEyeOffset,eyeOffset,safeDistance<3?22:8,dt);
  // Eye and aim share the same smoothed elevation. Filtering only the eye
  // while looking at raw terrain height makes every bump pitch the camera.
  let height=chaseHeight.height+chaseEyeOffset;
  desiredCamera.set(anchor.x-backX*safeDistance,height,anchor.z-backZ*safeDistance);
  // Give the player a view of both faces during a stroke. Ease along
  // the normal camera boom and keep its obstruction probes active.
  const visit=walking && market?.pet;
  const portrait=visit?.start!=null && !input.lookingBack?
    THREE.MathUtils.smoothstep(sim.elapsed-visit.start,0,.83)*
    (1-THREE.MathUtils.smoothstep(sim.elapsed-visit.start,3.36,4.1)):0;
  if(portrait){
    const eye=marketPoint(visit.stand,2.927,1.917);
    height=THREE.MathUtils.lerp(height,chaseHeight.height+1.435,portrait);
    desiredCamera.x=THREE.MathUtils.lerp(desiredCamera.x,eye.x,portrait);
    desiredCamera.z=THREE.MathUtils.lerp(desiredCamera.z,eye.z,portrait);
    desiredCamera.y=height;
  }
  if(snapChase || onPitch){camera.position.copy(desiredCamera);snapChase=false;}
  else camera.position.lerp(desiredCamera,1-Math.exp(-dt*(safeDistance<3?22:8)));
  camera.position.y=height;
  if(!ride&&doorwayDistance<2.5){
    const dx=camera.position.x-p.x,dz=camera.position.z-p.z,reach=Math.hypot(dx,dz);
    if(reach>safeDistance){camera.position.x=p.x+dx*safeDistance/reach;camera.position.z=p.z+dz*safeDistance/reach;}
  }
  // A smoothed camera can cut across a corner even when its destination is safe.
  // Clamp inward immediately, then ease back out once the sightline clears.
  const dx=camera.position.x-p.x,dz=camera.position.z-p.z,actualDistance=Math.hypot(dx,dz);
  const eyeStep=ride?Math.max(.4,actualDistance/48):.4;
  for(let d=.6;!onPitch && d<=actualDistance;d+=eyeStep){
    if(cameraContact(p.x+dx*d/actualDistance,p.z+dz*d/actualDistance,d)){
      const ratio=Math.max(.15,d-eyeStep-.1)/actualDistance;
      camera.position.x=p.x+dx*ratio;camera.position.z=p.z+dz*ratio;break;
    }
  }
  const cameraBed=p.water||p.cabinWater||p.move?.waterExit?waterColumn(camera.position.x,camera.position.z)?.bed:null;
  camera.position.y=Math.max(camera.position.y,(cameraBed??terrainHeight(camera.position.x,camera.position.z))+.35);
  const focusHeight=THREE.MathUtils.lerp(aimHeight-.347*low,1.1,fromSeat);
  cameraTarget.set(anchor.x,chaseHeight.height+focusHeight+.635*streetFrame+.35*rideFrame,anchor.z);
  if(portrait){
    const mid=marketPoint(visit.stand,.908,.57);
    cameraTarget.x=THREE.MathUtils.lerp(cameraTarget.x,mid.x,portrait);
    cameraTarget.y=THREE.MathUtils.lerp(cameraTarget.y,chaseHeight.height+1.066,portrait);
    cameraTarget.z=THREE.MathUtils.lerp(cameraTarget.z,mid.z,portrait);
  }
  if(walking && doorwayDistance<1.9){
    const lead=1.45*(1-THREE.MathUtils.smoothstep(safeDistance,.22,1.35));
    cameraTarget.x+=backX*lead;cameraTarget.z+=backZ*lead;
    camera.near=THREE.MathUtils.lerp(.025,.15,THREE.MathUtils.smoothstep(safeDistance,.42,1.35));
  }
  if(walking && !sim.seat && !onPitch && !p.move && !p.water && doorwayDistance>=1.9 && fromSeat<.03){
    const lead=streetShoulder(camera.position,p,backX,backZ,cameraContact,chaseHeight);
    if(lead){
      cameraTarget.x+=backX*lead;cameraTarget.z+=backZ*lead;
      cameraTarget.y+=.31;
      camera.position.y=Math.max(camera.position.y,chaseHeight.height+1.51);
      if(lead>1)camera.near=Math.hypot(camera.position.x-p.x,camera.position.z-p.z)+.28;
    }
  }
  if(streetFrame>0 || rideFrame>0){
    const height=camera.position.y;
    clearTraffic(camera.position,cameraTarget,chaseHeight,sim.cars,carTop,dt,p.move?.access?p.move.car:null);
    camera.position.y=THREE.MathUtils.lerp(camera.position.y,height,fromSeat);
  }
  if(fromSeat)cameraTarget.add(chaseLookAhead);
  camera.lookAt(cameraTarget);
  const targetFov=57+3*fromSeat;
  camera.fov=THREE.MathUtils.damp(camera.fov,targetFov,4,dt);camera.updateProjectionMatrix();
  blendShoulderCamera(p,dt);
}

// The same contextual actions drive the controller and the touch button.
function interactionPrompt() {
  const p=sim.player, trip=tripAction(sim);
  const interact=touch=>({touch}), vehicle=touch=>({key:'F',touch});
  const incident=sim.police.encounters?.prompt(yaw);
  if(incident)return interact(incident.touch);
  const parking=sim.sites.visit();
  if(parking?.valet)return interact(parking.valet==='offer'?'VALET':'CLAIM');
  if(parking?.select!=null || parking?.call!=null)return interact('LIFT');
  if(parking?.car)return interact('PAY');
  const route=sim.escapePrompt();
  if(route)return interact(sim.escapeGuide?'STOP':route==='Climb down'?'DOWN':'UP');
  const harbor=sim.ferry?.prompt();
  if(harbor)return interact(harbor.touch);
  if(sim.fishing?.active)return interact(rodButton(sim.fishing.active));
  if(sim.fishing?.site(yaw))return interact('FISH');
  if(sim.shopping.outsideCheck())return interact('PAY');
  if(trip)return interact(sim.room?'COLLECT':'CONFIRM');
  const kitchen=pizzaShift?.prompt();
  if(kitchen)return interact(kitchen.touch);
  if(sim.canDropPaper())return interact('DELIVER');
  if(p.mode==='skate')return interact('EXIT');
  if(p.mode==='passenger')return vehicle(p.onlineRide || cityRides?.choosing?'EXIT':'STOP');
  if(cityRides?.canBoard())return vehicle('BOARD');
  if(sim.seat)return interact(sim.seat.bed?'GET UP':'STAND');
  if(sim.room?.finish?.hotel&&hotelStays?.touch)return interact(hotelStays.touch);
  if(propertyLife?.touch && p.mode==='walk')return interact(propertyLife.touch);
  if(pickupCourt())return interact('PLAY');
  if(p.mode==='walk'&&!sim.room&&!stairHere&&stopHere)return interact('BUS');
  if(sim.doorway?.take)return null;
  if(nearbyATM())return interact('ATM');
  if(registerAction(sim))return interact('TAKE');
  if(sim.workout.active)return interact('REP');
  if(nearestSeat())return interact('SIT');
  if(sim.room?.finish?.fitness && gym.touch())return interact('TRAIN');
  if(clubDance.available(sim))return interact(clubDance.playing?'STOP':'DANCE');
  if(sim.room)return sim.doorway?.door && Math.hypot(sim.room.a,sim.room.b)<1.6?interact('OPEN'):null;
  if(sim.transport.active || p.mode==='bike' || p.mode==='drive')return vehicle('EXIT');
  if(p.mode!=='walk')return null;
  const craft=sim.transport.nearby();
  if(craft)return vehicle(craft.pilot?'RIDE':'BOARD');
  const car=sim.getNearbyCar();
  if(sim.getNearbyBike(car))return vehicle('RIDE');
  if(car)return vehicle(car.onlineDriver?'RIDE':'ENTER');
  if(canOpenDoor(doorHere))return interact('OPEN');
  if(crowd?.closest(p.x,p.z)||p.armed)return {touch:p.armed?'FIRE':'ATTACK',key:'CLICK'};
  return null;
}

let currentInteractPrompt=null;
function updateTouchAction(refresh){
  const p=sim.player;
  const enabled=matchMedia('(pointer:coarse)').matches&&started&&bootReady&&!paused&&!traveling&&!cityView&&!mapOpen&&!switchShot.active&&!viewOverride
    && !phone?.open&&!interaction?.open&&!sim.busPassenger&&!subwayVisit&&!sim.ending&&!p.reaction&&!p.move;
  if(!enabled)currentInteractPrompt=null;
  else if(refresh)currentInteractPrompt=interactionPrompt();
  const transitAction=subwayVisit?.seatAction() || sim.subway&&({gate:'FARE',services:'TRAINS',leave:'EXIT'}[sim.subway.journey.action]);
  hud.text('touch-enter',(sim.busPassenger?(sim.busPassenger.reader?'PAY FARE':'REQUEST STOP'):null)||transitAction||currentInteractPrompt?.touch||(p.mode==='walk'?'ENTER':'EXIT'));
}

let lastEntry=null, entryTitleUntil=0;
function updateEntryTitle(){
  const p=sim.player;
  const room=p.mode==='walk'?sim.room:null;
  const carId=(p.mode==='drive'||p.mode==='passenger')?p.vehicleId:null;
  const entry=room??carId;
  if(entry!==lastEntry){
    lastEntry=entry;
    entryTitleUntil=sim.elapsed+4;
  }
  const title=$('entry-title'), left=entryTitleUntil-sim.elapsed;
  const show=entry!=null&&left>0&&started&&!cityView&&!paused&&!mapOpen&&!traveling&&!switchShot.active&&!sim.ending&&!phone?.open&&!interaction?.open;
  const name=show?(room?room.name:vehicleName(sim.cars.find(car=>car.id===carId)?.identity)):'';
  title.hidden=!name;
  if(!name)return;
  hud.text('entry-title',name);
  title.classList.toggle('leaving',left<.55);
}

// Changing the render scale resets the WebGL drawing buffer. Decide the
// tier from the previous frame's duration before drawing the next one.
function sampleFrameTime(elapsedSeconds){
  if(started && !paused && !mapOpen && !cityView && !traveling && !switchShot.active && !document.hidden && elapsedSeconds>0){
    sampledSeconds+=elapsedSeconds;sampledFrames++;
    if(sampledSeconds>=1){recentFrameMs=1000*sampledSeconds/sampledFrames;sampledSeconds=sampledFrames=0;}
    if(graphicsQuality!==graphicsTiers[0]){
      // One long load or a return from a background tab must not decide the tier.
      const sample=Math.min(.1,elapsedSeconds);
      qualityTimer+=sample;
      if(qualityTimer>0 && elapsedSeconds>1/24)slowSeconds+=sample;
      if(qualityTimer>=5){
        if(slowSeconds>qualityTimer*.64){
          graphicsQuality=graphicsTiers[graphicsTiers.indexOf(graphicsQuality)-1];
          applyQuality();saveDisplaySettings();
          announce('Switched to '+graphicsQuality+' graphics for smoother streets.');
        }
        qualityTimer=slowSeconds=0;
      }
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  // A death or an arrest is watched at a third of the speed.
  const elapsedSeconds=Math.max(0,(now-(lastFrame||now))/1000);
  const frameSeconds=Math.min(.25,elapsedSeconds);
  const dt=frameSeconds*(sim?.ending ? .36 : 1);lastFrame=now;
  sampleFrameTime(elapsedSeconds);
  frameCalm.note(elapsedSeconds);
  onlineLobby?.frame(now,frameSeconds,camera,viewportHeight);
  homeDesigner?.frame(frameSeconds);
  if(meetupArrival)settleMeetup();
  updateUsePress();
  if(openingVeiled)showOpening(now);
  if(sim)sim.paintedCrossings=streetscape?.paintedCrossings(sim.junctions);
  let controls={forward:0,turn:0,brake:false,run:false,moveX:0,moveZ:0};
  let fieldApproach=null,tickPickup=false,roomTilt=0;
  if(started){
    // Keep polling controller button edges while paused so Start can resume.
    // An action inside sample() may change paused during this same frame.
    controls=input.sample(walkingControlYaw(),dt,sim.player.mode==='walk'&&!paused&&!mapOpen,sim.player.mode==='skate'&&!paused&&!mapOpen&&!cityView&&!traveling&&!interaction?.open,pickup?.active?(pickup.soccer?'soccer':'pickup'):sim.transport.active?.spec.kind || (sim.player.water?'swim':null));
    // At the cash machine and while arranging a home, the stick moves a pointer and the player stands still.
    if(atmTerminal?.active || homeDesigner?.open)controls={forward:0,turn:0,brake:false,run:false,moveX:0,moveZ:0};
    refreshControllerHelp();
    sim.player.duckAmount=sim.player.mode==='drive'
      ? THREE.MathUtils.damp(sim.player.duckAmount||0,Number(Boolean(controls.duck)),15,dt) : 0;
    if(grabbedPerson){
      const p=sim.player,target=grabbedPerson;
      if(!(menuGrapple || input.padGrapple || input.keys.has('KeyJ')) || !streetControls() || wheelSelection!==null || p.armed || p.mode!=='walk' || p.reaction || p.move ||
         sim.room || sim.seat || target.reaction || target.dead || target.gone || target.state==='down' || Math.hypot(target.x-p.x,target.z-p.z)>1.05){
        target.grappled=false;grabbedPerson=null;
      }else{
        p.angle=Math.atan2(target.x-p.x,target.z-p.z);target.heading=p.angle+Math.PI;
        const approach=Math.min(.8,Math.max(0,Math.hypot(target.x-p.x,target.z-p.z)-.56)*4);
        controls={moveX:Math.sin(p.angle)*approach,moveZ:Math.cos(p.angle)*approach,grappling:true};p.guard=.2;
      }
    }
    if(wheelSelection!==null){
      if(!streetControls() || !sim.weaponReady)action('weaponCancel');
      input.lookDelta=input.lookVertical=0;
      if(sim.player.mode!=='drive')controls={};
    }
    if(grabbedPerson){lockedPerson=grabbedPerson;controls.aimYaw=yaw=sim.player.angle;}else meleeFocus(controls);
    updateSocial();
    if(queuedStrike){
      const p=sim.player;
      if(!streetControls() || p.armed || p.mode!=='walk' || p.reaction || !allowsMelee(sim.room) || sim.seat || wheelSelection!==null || sim.elapsed>queuedStrike.expires)queuedStrike=null;
      else if(!p.move && !(p.swing>.08)){
        sim.fight(lockedPerson || strikeTarget(),queuedStrike.style);
        queuedStrike=null;
      }
    }
    if(sim.room&&!paused)roomTilt=input.lookVertical;
    updateGunFeel(dt);updateShoulderLook(controls,dt);
    // Nobody steers a player they cannot see: they stand where they were put until the shot comes down.
    if(switchShot.active)controls={forward:0,turn:0,brake:false,run:false,moveX:0,moveZ:0};
    if(switchShot.active!==switchShotLive){switchShotLive=switchShot.active;for(const id of ['hud','mission-panel','wanted','touch-controls'])$(id).classList.toggle('switch-shot',switchShotLive);}
    if(!paused&&!traveling&&!cityView&&!mapOpen&&bootReady){
      if((subwayVisit || sim.busPassenger) && interaction?.open)controls={};
      if(subwayVisit?.hall || sim.doorway?.stationShop){
        sim.doorway=storefronts?.visitStation(subwayVisit?.hall?subwayStairs.oculus.plan:null,gfx.hours,Boolean(sim.room))??null;
      }else if(!subwayVisit && !sim.busPassenger && !pickup?.active)selectDoorway();
      const p=sim.player,previous={x:p.x,y:p.y,z:p.z};
      if(!streetBuses && transitNetwork && busStops?.stops.length && sim.elapsed>=busRetryAt){
        busRetryAt=sim.elapsed+30;
        loadBusTimes().then(times=>streetBusService(transitNetwork,times)).catch(()=>{});
      }
      // Online weather is local to this display. Keep prediction on the
      // shared dry surface until the server supplies a common road state.
      sim.roadWetness=sim.onlineReplica?0:gfx.wetness;
      if(sim.onlineClock!=null && !sim.busPassenger && !subwayVisit)transitAhead=sim.onlineTransit||0;
      const busTime=transitNow();
      const nearbyBus=!subwayVisit && streetBuses?.update(busTime,dt,p,onlineCity?.replica?null:crowd);
      sim.setRoadBuses(!subwayVisit?streetBuses?.roadBuses:undefined);
      curbTime=nearbyBus && sim.onlineClock==null?busTime+dt:null;
      curbRevision=gfx.clockRevision;
      if(!sim.busPassenger && !pickup?.active)enterSubwayOnFoot(controls);
      const wasPassenger=Boolean(sim.busPassenger);
      if(sim.fishing?.active?.held && !input.keys.has('KeyE') && !input.padButtons?.[input.ps5?3:15])sim.fishing.release();
      if(sim.looseBoard)sim.looseBoard.busy=Boolean(phone?.open || phoneHand?.amount || pickup?.active || interaction?.open || pizzaShift?.carry || switchShot.active || cityView);
      market?.guide(controls,dt,subwayVisit || sim.busPassenger || phone?.open || pickup?.active || switchShot.active || interaction?.open || input.focusing);
      sim.step(pickup?.active?{}:controls,dt);
      work?.disputes.step();
      sim.police.encounters?.step(dt,yaw,!subwayVisit && !sim.busPassenger && !pickup?.active && !cityView &&
        !sim.room && !switchShot.active && !sim.fishing?.active && !sim.ferry?.ride);
      if(sim.room?.cameraTurn){yaw+=sim.room.cameraTurn;sim.room.cameraTurn=0;}
      if(!pickup?.active && !switchShot.active && !sim.room && !sim.seat && !sim.busPassenger && !sim.ending)fieldApproach=previous;
      pizzaShift?.tick(dt);
      if(pickup?.active){if(sim.ending)pickup.leave();else tickPickup=true;}
      if(!wasPassenger && !subwayVisit && !pickup?.active)streetBuses?.streetStep(previous,!interaction?.open && !switchShot.active);
      cityRides?.update();taxiTalk?.tick();elapsed+=dt;
    }
    atmTerminal?.check();
    showEnding();
  }else{elapsed+=dt;introTime+=dt;}
  if(landscapeDirty){
    landscapeDirty=false;landscapeRevision++;
    world.setTerrainSampler(terrainHeight,landscapeRevision,groundHeight);
    streetDetail?.setTerrainSampler(groundHeight,landscapeRevision);
    streetscape?.setTerrainSampler(terrainHeight,landscapeRevision);
    sim.updateGrounding();
  }
  if(subwayVisit){
    if(subwayVisit.hall)$('subway-status').hidden=Boolean(sim.room);
    if(!sim.room)subwayVisit.draw(figures);
    subwayStairs.openings.cabinAt(subwayVisit.cabin);
  }
  if(sim.busPassenger){
    const ride=sim.busPassenger,bus=ride.bus,{pattern}=bus.service;
    $('subway-status').hidden=false;
    setTransitText('subway-location',pattern.line.name+'  '+pattern.head);
    setTransitText('subway-service',bus.docked?'At '+bus.stops[bus.index].name:'Next stop · '+bus.next.name);
    const prompt=ride.reader?'E · Pay $'+bus.fare.toFixed(2)+' fare · Walk down the aisle to skip':
      bus.canExit && !sim.seat?'Walk through an open door to exit':bus.requested?'Stop requested':
      bus.index===bus.stops.length-1?'Last stop':'E · Request next stop';
    const secondary=ride.seatAction();
    const action=secondary==='SIT'?'Sit down':secondary==='STAND'?(bus.canExit?'Stand up to exit':'Stand up'):
      nearbyBusDriver()?'Talk to driver':null;
    setTransitText('subway-action',prompt+(action?' · G · '+action:''));
  }
  const crossing=!subwayVisit && !sim.busPassenger && !sim.ending && !traveling && !mapOpen && !cityView && sim.ferry?.prompt();
  if(crossing){
    $('subway-status').hidden=false;harborPanel=true;
    setTransitText('subway-location',crossing.location);
    setTransitText('subway-service',crossing.service);
    setTransitText('subway-action',crossing.action);
  }else if(harborPanel){
    if(!subwayVisit && !sim.busPassenger)$('subway-status').hidden=true;
    harborPanel=false;
  }
  const flash = input.headlightFlash;
  if (flash!==flashingHeadlightCar) {
    if (flashingHeadlightCar) flashingHeadlightCar.highBeamFlash = false;
    if (flash) flash.highBeamFlash = true;
    flashingHeadlightCar = flash;
  }
  sportsCourts?.update(sim.player, started && !cityView && !aloft, landscapeRevision + laneSurfaceRevision);
  if(tickPickup)pickup.tick(dt,controls,input.keys,now,firstPersonActive());
  cabinAim.seated=false;
  syncScene(paused||traveling||cityView||mapOpen?0:dt,controls,fieldApproach);
  cabinAim.step(sim.player,cabinAim.seated && !phoneHand?.amount && weaponControls(),gunRaised(),dt);
  if(!mapOpen){updateCamera(dt,roomTilt);conversationCamera?.resume(sim.player,dt);}
  cabinAim.fit(playerBody,playerFitted,playerGun,camera,sim.player,sim.elapsed);
  updateWeaponHUD();
  // Auxiliary views can look back through the car or out of a mirror.
  const enclosed=camera.layers.isEnabled(ROOM_LAYER) && sim.doorway?.group && !seesStreet(sim.doorway,camera);
  const streetCamera=phoneCameraActive()||cityView||aerialView?null:
    sim.room?(mapOpen?null:shopLens(sim.doorway,camera)):camera;
  if(streetCamera===camera)camera.updateMatrixWorld();
  if(pickup?.active)pickup.projectMeter(paused || mapOpen || traveling ? null : streetCamera,sim.player,firstPersonActive());
  const hiddenByBlock=streetCamera && !sim.room && !sim.subway && !viewOverride && !mapOpen
    ? streetView(streetCamera.position,footprints,terrainHeight,landscapeRevision,gfx.state?.keyDirection) : null;
  // A room with no view of the street hides these groups for the
  // entire render. Keep their layouts and physics current, then rebuild
  // the draw lists with the new lens as soon as an opening is visible.
  if(!enclosed){
    parkedCars?.submit(streetCamera,hiddenByBlock,gfx.state?.keyDirection);
    distantTraffic?.submit(streetCamera,hiddenByBlock,gfx.state?.keyDirection);
  }
  if(playerBody?.clearChaseView){
    const walker=sim.player;
    const confined=walker.mode==='walk' && !viewOverride && !firstPersonActive() && !cityView && !aerialView &&
      !sim.seat && !sim.ending && (sim.room || sim.doorway);
    playerBody.clearChaseView(camera,confined?Math.hypot(camera.position.x-walker.x,camera.position.z-walker.z):Infinity);
  }
  if(fireRequested){
    // A trigger tap from the lap survives just the lift, never a pause,
    // seat change, loss of the model, duck or turn behind the back.
    if(!weaponControls() || sim.player.mode!=='walk' && (!cabinAim.shoulder || cabinAim.blocked))fireRequested=false;
    else if(sim.player.mode==='walk' || cabinAim.amount>.94){fireRequested=false;fireFromView();}
  }
  if(firstPersonActive() && phoneHand?.amount && !sim.ending)phoneHand.cameraGrip(camera,scene,$('phone').getBoundingClientRect(),innerWidth,innerHeight,renderer);
  const workingHands=pizzaShift?.firstPersonHands(firstPersonActive() && !sim.ending && !sim.player.armed && !phone?.open,camera);
  // When the actual seated body is in view its hands already carry
  // the active item. The camera hand is for hidden-body views only.
  const handItem=!workingHands && !ownBody && firstPersonActive() && sim.player.mode==='walk' && !sim.player.armed && !sim.ending && !sim.player.swing && !sim.player.move && (sim.shopping.payment?sim.shopping.payment.tender || 'cash':pizzaShift?.carry || courierBag(sim.mission) || sim.player.carry);
  if(handItem && !foodHand)foodHand=createFoodHand(camera,scene,HANDHELD_LAYER);
  const eating=mealMotion(handItem);
  const utensil=phoneHand?.amount && eating && handItem.startsWith('plate-') ? null : eating;
  foodHand?.(handItem,PLAYER_LOOK.skin,eating?.lift||0,utensil,sim.shopping.payment?paymentReach(sim.shopping.payment):0);
  navigation?.updatePin();
  // prepareAt owns the destination's collision data until arrival. Reselecting
  // around the old player while terrain is still loading would discard it.
  // Continue rendering and downloads; resume selection after arrival/rollback.
  // How high the view is above the ground under it, and whether that is too high to see a street's furniture (aloft.js).
  const streetHidden=Boolean(subwayVisit?.enclosed && !viewOverride && !aerialView && !cityView && !traveling);
  // Keep loading roads, buildings, terrain and stair openings. Resume the
  // street businesses before arrival, then fill the kerb just before dwell.
  const tunnelTime=streetHidden && !onlineCity && subwayVisit.inTunnel ? subwayVisit.journey.remaining : 0;
  const playerAltitude=(sim.player.y||0)-groundHeight(sim.player.x,sim.player.z);
  viewHeight=Math.max(0,camera.position.y-groundHeight(camera.position.x,camera.position.z),playerAltitude);
  aloft=started&&!cityView&&!switchShot.active&&aboveTheStreet(viewHeight,aloft);
  world.facadeDepth?.setPlatforms?.(sim.streetObjects.platforms);
  if(!traveling)world.update(sim.player,camera,{overview:cityView||!started,altitude:started&&!cityView?viewHeight:0,collisionAltitude:Math.max(0,playerAltitude-35),view:started?buildingView():null});
  world.tankModels.look(streetCamera);
  // Under the shot the ground is painted for the place and the height in the picture; otherwise for the street the player is on.
  const shotOver=switchShot.active?switchShot.over:null;
  // Over the picker's map a place that has been chosen is photographed at the zoom the map's own height wants,
  // as soon as it is chosen: the whole-city photograph is thirty metres a pixel, and a place fills the screen at five.
  const pickedOver=!shotOver&&cityView&&started&&cityPicked&&viewHeight<PICKER_SHARP?cityPicked:null;
  ground.update(shotOver||pickedOver||sim.player,{overview:(cityView&&!pickedOver)||!started,zoom:shotOver?arrivalZoom(shotOver):pickedOver?atlasZoomFor(viewHeight):undefined});
  // Once the shot is over, what was fetched for it is let go.
  if(arrivalHeld&&!switchShot.active&&!traveling&&!(cityView&&warming)){arrivalHeld=false;arrivalZooms=[];world.releaseScenery();ground.release();}
  // While the shot hangs high over a place being built, the street builders work in long pieces: a stall is not seen from there.
  // Over the picker's map, for a place chosen there, in middling ones.
  streetscape?.setUrgent(traveling||shotIsHigh()?2:cityView&&warming?1:0);
  world.setLocalOrthophoto(ground.localOrthophoto);
  landscape?.setLocalOrthophoto(ground.localOrthophoto);
  landscape?.update(sim.player,{overview:cityView||!started});
  skateParks?.update(sim.player,started && !cityView && !aloft,landscapeRevision+laneSurfaceRevision);
  centralPark?.update(sim.player,{overview:cityView||!started,eye:camera.position});
  (statue||=createStatueOfLiberty({scene,heightAt:terrainHeight})).update(camera.position);
  streetDetail?.setLocalOrthophoto(ground.localOrthophoto);
  streetDetail?.update(sim.player,{overview:cityView||!started||aloft,urgent:traveling||shotIsHigh()});
  // During the flight prepareAt owns the destination cells. Selecting
  // the departing block again here would cancel the new curb survey.
  if(!traveling)streetscape?.update(sim.player,{overview:cityView||!started||aloft});
  if(started&&!traveling&&!cityView&&!aloft&&streetscape)sim.fitRoads(streetscape.surfaceAt,laneSurfaceRevision);
  bikeLanes?.update(sim.player,started&&!cityView&&!aloft,landscapeRevision+laneSurfaceRevision);
  roadPilot?.setLocalOrthophoto(ground.localOrthophoto);
  if(started&&!cityView&&roadPilotIndex&&!roadPilot&&!roadPilotLoading&&Date.now()>=roadPilotRetryAt&&nearRoadPilot(sim.player,600))ensureRoadPilot().catch(()=>{});
  updateRoadPilotControls();
  // The opening shot and street play are lit with shadows; the map view is not.
  setLocalShadows(!cityView);
  // Light and shadows follow what the camera is looking at.
  const overview=cityView||!started;
  const lit=viewOverride?{x:viewOverride.target[0],y:viewOverride.target[1],z:viewOverride.target[2]}:!started?{x:INTRO.x,y:0,z:INTRO.z}
    :aerialView&&!overview?aerialTarget:{x:sim.player.x,y:sim.player.y||0,z:sim.player.z};
  const cameraWater=!cityView&&!subwayVisit&&!sim.room && (sim.player.water||sim.player.cabinWater||sim.player.move?.waterExit||viewOverride) ? waterColumn(camera.position.x,camera.position.z) : null;
  const immersed=cameraWater && camera.position.y<cameraWater.level;
  const nearSwimmer=(sim.player.water?.tidal || sim.player.cabinWater?.tidal) && !sim.player.grounded && !cityView &&
    Math.hypot(camera.position.x-sim.player.x,camera.position.z-sim.player.z)<22;
  water.waterfront.underwater(camera.position,Boolean(immersed&&cameraWater.tidal || nearSwimmer));
  water.effects.update(paused||mapOpen||traveling?0:dt,renderer.domElement?.height,camera.position,immersed);
  water.waterfront.update(lit,terrainHeight,landscapeRevision,cityView&&!viewOverride);
  gfx.dimming=hotelStays?.fade||0;
  gfx.update(dt,{underwater:Boolean(immersed),focus:lit,footprints,heightAt:terrainHeight,overview:(cityView&&!viewOverride)||aloft,paused:paused||mapOpen||hotelStays?.holdClock,sharedClock:sim?.onlineClock!=null,height:viewHeight});
  // The streets under an aircraft are not driven on: they are fetched again when the view comes down.
  if(bootReady&&!traveling&&!aloft)refreshRoads();
  if(bootReady&&started&&!traveling&&!cityView&&tunnelTime<=2)refreshParkedCars();
  camera.getWorldDirection(trafficAhead);
  if(!paused&&!mapOpen)cafeQuestions.advance(sim,figures,work,audio,interaction?.speaker);
  audio.update(sim,elapsed,started&&!paused&&!traveling&&!cityView&&!mapOpen&&!switchShot.active,{
    reading:interaction?.reading,tableMate:figures?.tableMate,seatedTime:figures?.seatedTime,harbor:harborScene?.nearest,
    rain:gfx.state.rain,wet:gfx.wetness,wiperPhase:carModels.get(cabinVisit(sim.player)?.id)?.userData.detail.wipers?.phase,
    altitude:playerAltitude,hours:gfx.hours,daylight:gfx.state.sunElevation>-2,throttle:controls.forward||0,braking:Boolean(controls.brake||controls.handbrake),pedaling:controls.forward>.05 && !controls.brake && !controls.handbrake,
    yaw:Math.atan2(trafficAhead.x,trafficAhead.z),pitch:Math.asin(clamp(trafficAhead.y,-1,1)),people:crowd?.people,stepCount:playerBody && animator ? Math.floor(animator.strideCycle * 2) : undefined,shore:audibleShore,footing:audibleFooting,boardSurface:audibleBoardSurface,
  });
  gym?.draw(started&&!paused&&!traveling&&!cityView&&!mapOpen&&!viewOverride&&!sim.ending);
  hudTime+=dt;const updateHUD=hudTime>.075;
  if(updateHUD){
    const fishingView=started&&!paused&&!traveling&&!cityView&&!mapOpen&&!aerialView&&!viewOverride&&!switchShot.active&&
      !interaction?.open&&!phone?.open&&!sim.ending&&!subwayVisit&&!pickup?.active&&!lockedPerson;
    showFishing($,sim.fishing,fishingView && sim.fishing?.site(yaw),fishingView,
      matchMedia('(pointer:coarse)').matches,input.lastDevice==='pad' && (input.ps5?'△':'→'));
    const canUse=canUseServing(), serving=canUse?sim.shopping.usableServing():null;
    $('touch-use').hidden=!serving && !(canUse && sim.shopping.eating);
    const empty=canUse && wheelSelection===null?sim.shopping.heldEmpty():null;
    $('touch-toss').hidden=!empty;
    $('use-item-hint').hidden=!serving && !empty;
    if(serving){
      const verb=serving.drink?'Sip':'Bite';
      hud.text('touch-use',verb.toUpperCase());
      const key=matchMedia('(pointer:coarse)').matches?verb.toUpperCase():'X';
      hud.text('use-item-hint',serving.name+' · Tap '+key+' to '+verb.toLowerCase()+' · Hold to finish');
    }
    if(empty){
      const control=matchMedia('(pointer:coarse)').matches?'TOSS':'Y';
      hud.text('use-item-hint',empty.name+' · '+control+' to throw');
    }
    // Retain nearby streets if the optional citywide route download fails.
    if(!routePlanner&&gameMap.roads!==sim.city.roads)gameMap.setRoads(sim.city.roads);
    sim.threats=crowd?.threats||[];
    const rideControls=paused || traveling || mapOpen || interaction?.open ? null : cityRides;
    hud.city=sim.city;
    hud.update(sim,focusedAim(),rideControls,pizzaShift?.hud(),matchMedia('(pointer:coarse)').matches?'touch':input.lastDevice);
    if(started && !paused && sim.room && !sim.player.armed && !interaction?.open && !hud.dialogue && !sim.ending && !mapOpen && !traveling && !phone?.open){
      const staff=work.disputes.hear();
      if(staff)hud.exchange(sim,staff.person,staff.turn,audio,PLAYER_LOOK);
    }
    if(fishingView && sim.room && sim.seat && !sim.player.armed && !hud.dialogue && !sim.heat){
      const hello=work.welcomeAtTable();
      if(hello)hud.exchange(sim,hello.person,hello.turn,audio,PLAYER_LOOK);
    }
    const artist=sim.creator;
    if(artist.followers>=10 && artist.clock>=artist.nextScan && artist.clock>=artist.nextGreeting &&
       fishingView && !sim.room && sim.player.mode==='walk' && !sim.player.armed && !sim.player.reaction &&
       !sim.heat && !sim.seat && !sim.fishing?.active && !hud.dialogue && !onlineCity?.replica){
      artist.nextScan=artist.clock+1.28;
      const hello=crowd?.passingGreeting?.(sim.player,p=>work.fanGreeting(p));
      if(hello)hud.exchange(sim,hello.person,hello.turn,audio,PLAYER_LOOK);
    }
    updateJobDirections();updateDirections();saveProgress();updateLocation();updateTimeButton();hudTime=0;
  }
  const surfaceSwimmer=sim.player.water?.tidal && sim.player.y+1.65>=WATER_LEVEL ? sim.player : null;
  const vessel=sim.transport?.active||(!surfaceSwimmer && !sim.player.cabinWater?harborScene?.wake():null);
  water.update(lit,{overview:cityView&&!viewOverride,swimmer:surfaceSwimmer,
    cabin:sim.player.cabinWater?.entered && sim.player.cabinWater.tidal ? sim.player : null,
    vessel:vessel?.spec.kind==='boat'?vessel:null});
  // Lamps and headlights are gathered before the frame that they light.
  const streetVisible=(!overview||Boolean(viewOverride))&&!aloft&&!streetHidden;
  const signSpill=world.timesSquare.update(lit,groundHeight,sim.streetObjects,streetVisible,gfx.state.lightsOn,gfx.elapsed);
  streetGlow??=distantLights(scene,(x,z)=>landscape?.baseHeight?.(x,z)??0);
  const overhead=started && (switchShot.active || aerialView || cityView);
  const closeLights=streetGlow.update(routePlanner?.streetGrid,camera,lit,overhead?viewHeight:0,
    gfx.state.lightsOn,renderer.domElement?.height||viewportHeight);
  streetLife.update(lit,{lights:gfx.state.lightsOn*closeLights,cars:sim.cars,overview:!streetVisible,
    rooms:storefronts?.rooms,player:sim.player,sites:sim.sites,
    spots:signSpill.length ? policeScene.spots.concat(signSpill) : policeScene.spots});
  if(!enclosed)streetLife.submit(streetCamera,gfx.state.keyDirection);
  const birdsOut=started&&!cityView&&!aloft&&!traveling&&!switchShot.active&&!sim.room&&!subwayVisit&&!immersed&&gfx.state.sunElevation>-2;
  cityBirds.update(paused||mapOpen?0:dt,{focus:sim.player,forward:trafficAhead,visible:birdsOut,
    reports:onlineCity?.replica?peerShots:sim.police.shots,
    walks:birdsOut?streetscape?.walks()||noStreetFurniture:noStreetFurniture});
  doorDebris?.update(paused||traveling?0:dt);
  // Photographed things set out by the shop fronts: boards, planters, crates, bags at the kerb.
  (streetScans||=createStreetScans({scene,physics:sim.streetObjects})).update(fronts,sim.player,kerbIndex,pavingHeight,started&&!cityView&&!aloft&&!subwayVisit&&!shotIsHigh(),cycleRoutes);
  if(!enclosed)streetScans.submit(streetCamera,gfx.state.keyDirection,hiddenByBlock);
  // What lies in the gutters, and is blown along them by passing cars.
  containerTosses?.update(paused||traveling||cityView||mapOpen?0:dt,sim.room);
  (streetLitter||=createStreetLitter({scene})).update(paused||traveling?0:dt,sim.player,kerbIndex,roadHeight,sim.cars,started&&!cityView&&!aloft&&!sim.room&&!subwayVisit&&!shotIsHigh());
  // One crossing in four has a manhole breathing steam, a little way out from its middle: always the same ones.
  if(carSmoke&&started&&!paused&&!traveling&&!cityView&&!aloft&&!sim.room&&!subwayVisit)for(const junction of sim.junctions){
    const away=Math.hypot(junction.x-sim.player.x,junction.z-sim.player.z);
    if(away>130)continue;
    let mark=0;for(const character of junction.id)mark=(mark*31+character.charCodeAt(0))>>>0;
    if(mark%4)continue;
    const x=junction.x+((mark>>3)%5-2)*.9,z=junction.z+((mark>>6)%5-2)*.9;
    carSmoke.steam(x,groundHeight(x,z)+.06,z,dt,'steam:'+junction.id);
  }
  carSmoke?.update(paused||traveling?0:dt,smoking,renderer.domElement?.height||720,sim?.player,camera.position);smoking.length=0;
  // Signals show what the simulation's traffic is obeying, on the same clock.
  signs.group.visible=!streetHidden&&(!cityView||Boolean(viewOverride));
  if(signs.group.visible)signs.update(sim.junctions,lit,sim.onlineClock??sim.elapsed,streetscape?.walks(),sim.paintedCrossings);
  // How much traffic, and whose cabs, follows the hour and the neighbourhood.
  // It joins the streets where the camera is not looking.
  lifeTimer-=dt;
  if(lifeTimer<=0){lifeTimer=2;sim.setTraffic(cityLife.traffic(sim.player.x,sim.player.z,gfx.hours));}
  sim.setLookout(trafficAhead.x,trafficAhead.z);
  // People on the sidewalks: as many as the place and the hour call for.
  crowd.mesh.visible=started&&(!cityView||Boolean(viewOverride))&&!aloft;
  if(crowd.mesh.visible){
    const ahead=camera.getWorldDirection(crowdAhead),flat=Math.hypot(ahead.x,ahead.z)||1;
    // People out of the picture are not drawn. The phone's camera looks its own way, so while it is up they all are.
    const roomView=sim.room && (enclosed || streetCamera) && !phoneCameraActive() &&
      !sim.doorway?.privateRoom && !sim.doorway?.liftCab;
    figures?.indoorView(roomView?sim.doorway:null,enclosed?null:streetCamera);
    if(phoneCameraActive())figures?.look(null);
    else{
      camera.updateMatrixWorld();
      figures?.look(camera,sim.player.armed ? GUN.range+5 : 0,hiddenByBlock,renderer.domElement?.height);
    }
    crowd.update(paused||mapOpen||traveling?0:dt,{replica:Boolean(onlineCity?.replica),walks:streetscape?.walks()||noStreetFurniture,focus:lit,forward:[ahead.x/flat,ahead.z/flat],hours:gfx.hours,rain:gfx.state.rain,weekday,time:sim.elapsed,junctions:sim.junctions,cars:sim.cars,player:sim.player,playerContacts:!sim.busPassenger,officers:sim.police.officers.concat(sim.police.downOfficers),enclosedSubway:subwayVisit?.enclosed && !aerialView && !cityView,localStreets:streetHidden&&!onlineCity});
    diningMesh?.placeShadows();
    for(const bump of crowd.bumps)audio.bump(bump.person,bump.pace,sim.elapsed,sim.room && sim.doorway);
    if(crowd.disarmed)sim.loseGrip();
    for(const car of crowd.boarded)sim.reseatDriver(car);
    if(crowd.damage && !pickup?.active){
      sim.hurt(crowd.damage);
      if(crowd.counterblow){
        const {vx,vz,clip,heavy}=crowd.counterblow;
        sim.pushPlayer(vx,vz,{fall:sim.health<30,brace:true,clip});
        sim.moveEvents.push({kind:'counterblow',heavy});
      }
    }
    // Running somebody down is a crime if anybody sees it, and so is most of what the player's moves end in.
    for(const hit of crowd.struck){
      audio.vehicleContact('person',hit.car,hit.person,hit.speed);
      if(hit.speed>3.5)carSmoke?.burst(hit.x,(hit.person?.y||0)+.8,hit.z,hit.speed*.5);
      if(!hit.player)continue;
      sim.brush(hit.speed>3.5?.82:.95);
      if(hit.speed>3.5 && !hit.dead)work.rememberHarm(hit.person,'collision');
      if(hit.speed>3.5){alarmStreet(hit.person,14,.9,{kind:'crash'});sim.offence(hit.dead?'killing':'runDown',{impactTarget:hit.person,collision:true,x:hit.x,y:hit.person.y,z:hit.z,message:hit.dead?'You ran somebody over. Somebody saw.':'You ran somebody down.'});}
    }
    if(sim.moveEvents?.length)for(const event of sim.moveEvents.splice(0)){
      if(event.waterEffect){
        water.effects.emit(event);
        audio.waterCue(event);
        continue;
      }
      if(event.kind==='counterblow'){
        audio.effect(event.heavy?'heavyHit':'bodyHit',sim.player,event.heavy?.53:.4,14);
        continue;
      }
      if(event.kind==='responseExit'){
        crowd?.fleeOntoStreet(event.actor);
        continue;
      }
      if(event.kind==='bystanderHit'){
        const person=crowd.fleeOntoStreet(event.actor);
        Object.assign(person,{state:'down',x:event.x,z:event.z,vx:event.vx,vz:event.vz,liftOff:event.lift,
          down:4.5});
      }
      else if(event.kind==='propImpact' && sim.elapsed-event.at<.4){
        const material={bag:'bagHit',basket:'basketHit',rail:'railHit',lamp:'poleHit',sapling:'timberHit',chair:'timberHit','cafe-table':'tinHit',sandwichboard:'timberHit','patio-planter':'timberHit'}[event.prop];
        if(material){
          const level=event.prop==='basket' ? .34+event.speed*.055 : .23+event.speed*.047;
          audio.effect(material,event,Math.min(.95,level),40,true);
        }
      }
      else if(event.kind==='vault' || event.kind==='climb'){
        audio.effect('cloth',sim.player,.27,8);
        audio.effect('vault',sim.player,.49,12);
      }
      else if(event.kind==='spareChange')audio.effect('coins',event,.48,10);
      else if(event.kind==='driverHorn'){
        const dx=event.x-sim.player.x,dz=event.z-sim.player.z;
        const hornDistance=Math.hypot(dx,(event.y||0)-(sim.player.y||0),dz);
        if(hornDistance<=60 && sim.elapsed-event.at<1)audio.horn(event.car || event,event.gesture);
      }
      else if(event.kind==='driverConfronts'){
        const actor=crowd.fleeOntoStreet({...event,look:driverAppearance(event.car)});
        Object.assign(actor,{state:'fight',mad:5,hp:3,attack:.8});
        // When they have had their say, they go back to their car and drive on.
        if(event.returns)actor.returnsTo=event.car;
      }
      else if(event.kind==='shot')shotFired(event);
      else if(event.kind==='shopGlass'){
        const {view,id,x,y,z,ray}=event;
        if(storefronts?.breakGlass(view,id)){
          carSmoke?.impact(x,y,z,ray.x,ray.y,ray.z,'glass');
          audio.effect('glassBreak',event,.6,36);
        }
      }
      else if(event.kind==='glass'){
        const { car, side } = event;
        const detail = carModels.get(car.id)?.userData.detail;
        const center = doorGlassCenter(detail,side,new THREE.Vector3());
        const dx = side*Math.cos(car.angle), dz = -side*Math.sin(car.angle);
        carSmoke?.impact(center?.x ?? event.x-.6*dx, center?.y ?? (car.y||0)+1.25, center?.z ?? event.z-.6*dz, -dx, 0, -dz, 'glass');
        sim.offence('glass',{x:event.x,z:event.z,message:'Glass all over the seat. Somebody saw that.'});
      }
      else if(event.kind==='escapeFire'){
        const driver=crowd.throwOut(event.x,event.z,event.heading,gfx.hours,driverAppearance(event.car));
        Object.assign(driver,{state:'flee',mad:5,fireOrigin:{x:event.car.x,z:event.car.z}});
        alarmStreet(event,10,.7,{kind:'fire'});
      }
      else if(event.kind==='thrown'){
        // Somebody shot at the wheel comes out of the car as they were in it: dead, or hurt and going nowhere fast.
        const shot=sim.clearSlumped(event.car);
        const thrown=crowd.throwOut(event.x,event.z,event.heading,gfx.hours,driverAppearance(event.car));
        if(shot)crowd.bearWound(thrown,shot.wound,shot.trauma);
        else{
          alarmStreet(event,10,.8,{kind:'fight'});
          // About one driver in four is up again in a moment and coming for whoever took the car.
          if(sim.angryDriver(event.car))Object.assign(thrown,{avenges:true,down:2.4});
        }
        sim.offence('carjack',{x:event.x,z:event.z,message:shot?.dead?'You took a car with a body in it.':'You took a car with somebody in it.'});
      }
      else if(event.kind==='driverBails'){
        // Out of the door and away from whoever has the gun, leaving them the car.
        crowd.fleeOntoStreet({...event,look:driverAppearance(event.car)});
      }
      else if(event.kind==='driverCrawlsOut'){
        // Hurt at the wheel and alive: they have got the door open and themselves out of it, and the wound goes with them.
        const hurt=crowd.fleeOntoStreet({...event,look:driverAppearance(event.car)});
        hurt.shotOwner=hurt.look;
        crowd.hitByShot(hurt,{x:Math.cos(event.heading),z:-Math.sin(event.heading)},'torso',event.part,event.wound);
      }
    }
    // A gun in the open. Each call is one more glance at it for the street (street-threat.js). Held down, those who
    // make it out give it room: they walk off, look on or carry on with an eye on it. Up and aimed it is seen from
    // further off, and they back off, run or put their hands up in their own time, and somebody may call it in.
    const raisedInCar=cabinAim.raised && cabinAim.shoulder && !cabinAim.blocked && cabinAim.amount>.75;
    const armed=Boolean(sim.player.armed && (sim.player.mode==='walk'||raisedInCar) && !sim.room && !sim.seat);
    gunWatch=Math.max(0,gunWatch-dt);
    sim.police.armed=armed||gunWatch>0;
    if(armed&&!paused&&!mapOpen&&!traveling&&(gunSeen-=dt)<=0){
      gunSeen=.4;
      const raised=focusedAim(),angle=raisedInCar?yaw:sim.player.angle;
      const noticed=alarmStreet(sim.player,raised?36:20,.65,{kind:'gun',raised,angle,sight:person=>sim._hasSight(person,sim.player)});
      if(noticed&&raised&&sim.elapsed-brandished>8){brandished=sim.elapsed;sim.offence('brandish',{message:'Threatening someone with a pistol was reported.'});}
      // Up and on somebody at the wheel: they see it through the glass, and each does something about it (simulation.js).
      if(raised){
        const p=sim.player, fx=Math.sin(angle), fz=Math.cos(angle);
        for(const car of sim.cars){
          if(car.id===p.vehicleId)continue;
          const dx=car.x-p.x, dz=car.z-p.z, d=Math.hypot(dx,dz);
          if(d>16 || d<.5 || car.controlled || car.parked || !car._edge || Math.abs((car.y??p.y)-p.y)>2.5)continue;
          if((dx*fx+dz*fz)/d<(d<5 ? .8 : .955) || !sim._hasSight(p,car))continue;
          sim.threatenDriver(car);
        }
      }
      // Only carried, it threatens nobody, but walk about with it for long enough and somebody phones that in too.
      else if(noticed&&!raised&&sim.elapsed-carriedOpenly>25){
        carriedOpenly=sim.elapsed;
        if(Math.random()<.35)sim.offence('brandish',{severity:.6,message:'Somebody reported a man carrying a pistol.'});
      }
    }
    // Traffic gives way to another player who is in the roadway, as it does to anyone crossing. A player
    // standing on the pavement is not about to be run over, and a bus that waits for one never leaves.
    const inRoad=onlineLobby?.walkers.filter(peer=>streetscape?.surfaceAt(peer.x,peer.z)==='road') || [];
    if(onlineCity?.replica){
      // Another game runs this street and sends its people four times a second, wherever they stand. The cab
      // this game drives gives way to those in the roadway, not to everyone waiting at the kerb.
      if(roadFrame!==onlineCity.replica){
        roadFrame=onlineCity.replica;
        roadWalkers=onlineCity.actors.filter(actor=>actor.pedestrian && streetscape?.surfaceAt(actor.x,actor.z)==='road');
      }
      sim.setWalkers(inRoad.length?roadWalkers.concat(inRoad):roadWalkers,onlineCity.actors);
    }else{
      const crossing=bikeTraffic?.riders.length?crowd.crossing.concat(bikeTraffic.riders.filter(r=>!r.abandoned)):crowd.crossing;
      sim.setWalkers(inRoad.length?crossing.concat(inRoad):crossing,crowd.people);
    }
    // Whoever runs the street, other players are solid, take seats and can be bumped.
    sim.onlineBodies=onlineLobby?.joined?onlineLobby.bodies:null;
    sim.onlineSeats=car=>onlineLobby?.seatsTaken(String(car.id)) || [];
    sim.onPeerBump=(peer,vx,vz,fall)=>onlineLobby?.bump(peer,vx,vz,fall);
    sim.peerName=id=>onlineLobby?.nameOf(id) || '';
    while(peerShots.length && sim.elapsed-peerShots[0].at>.3)peerShots.shift();
  }
  policeScene.update(onlineCity?.replica?{sim,helicopter:onlineCity.air,shots:peerShots}:sim.police,elapsed,started&&!cityView);
  standMesh?.market.step(lit,sim.elapsed,gfx.state.sunElevation<.09,market);
  // Shop fronts take the names of the places the registers put behind them.
  // Whose front is whose is worked out again when the places, the buildings
  // or the streets around change, or the player has gone thirty metres.
  placeTimer-=dt;
  // From the air no shop front, shed or stand can be made out, and at an aircraft's speed they would be worked out afresh several times a second.
  if(placeSource&&placeTimer<=0&&!aloft&&tunnelTime<=5){
    placeTimer=.4;placeSource.request(lit.x,lit.z,700);
    markDoors();
    const walks=streetscape?.walks()||noStreetFurniture;
    // Storefronts search 250 m, with 28 m for the nearest wall. Leave
    // room for deep lots, then ignore changes on far-away blocks.
    if(frontsFor && frontsFor.footprints!==footprints && footprints.unchanged(frontsFor.footprints,frontsFor.x,frontsFor.z,360))
      frontsFor.footprints=footprints;
    const marketHours=Number(selling('canal',gfx.hours))+Number(selling('pugbooth',gfx.hours));
    const shelters=props?.shelters,stops=busStops?.stops;
    if(!frontsFor||frontsFor.shelterCount!==shelters?.length||frontsFor.stops!==stops||frontsFor.marketHours!==marketHours||frontsFor.subway!==subway||frontsFor.places!==placeSource.version||frontsFor.footprints!==footprints||frontsFor.walks!==walks||Math.hypot(lit.x-frontsFor.x,lit.z-frontsFor.z)>30){
      frontsFor={marketHours,shelterCount:shelters?.length,stops,subway,places:placeSource.version,footprints,walks,x:lit.x,z:lit.z};
      const isStreet=(x,z)=>Boolean(streetscape?.surfaceAt(x,z));
      const {used:homes,walls:houses}=propertyLife?.houses(footprints,lit)??{walls:[]};
      fronts=solveFrontages(placeSource.near(lit.x,lit.z,250),footprints,isStreet,{homes});
      fronts.push(...mercerShops(fronts,footprints,isStreet,lit).filter(f=>!homes?.has(f.building)));
      fronts.push(...neighborhoodShops(fronts,footprints,isStreet,lit,homes));
      fitCornerWindows(fronts,footprints,isStreet,lit);
      installCoreStores(fronts,coreNearby.near(lit.x,lit.z,250),footprints);
      sim.streetObjects.replace('showrooms',showroomWalls(fronts,groundHeight));
      signs?.decorations?.update(footprints,lit);
      streetscape?.fitEntrances?.(fronts,lit,footprints);
      world?.facadeDepth?.setShopFronts(houses.length?fronts.concat(houses):fronts);
      // Sheds stand along the street walls of the buildings permitted one.
      if(sheds&&shedMesh)shedMesh.update(planSheds(sheds.near(lit.x,lit.z,220),footprints,isStreet,fronts),lit);
      if(collection&&trashMesh){
        if(walks!==kerbsFor){kerbsFor=walks;kerbIndex=indexKerbs(walks);}
        trashMesh.setHeaps(planTrash(footprints.near(lit.x,lit.z,150),footprints,isStreet,{fronts,lanes:cycleRoutes,kerb:(x,z)=>snapToKerb(kerbIndex,x,z,12),useAt:(x,z)=>lots()?.at(x,z)?.use??0,daysAt:(x,z)=>collection.daysAt(x,z)}));
      }
      if(standMesh){
        if(walks!==kerbsFor){kerbsFor=walks;kerbIndex=indexKerbs(walks);}
        const checks={
          fronts,shelters,stops,lanes:cycleRoutes,clear:(x,z,r)=>{
            if(footprints.at(x,z) || footprints.at(x-r,z) || footprints.at(x+r,z) ||
               footprints.at(x,z-r) || footprints.at(x,z+r) || streetscape?.surfaceAt(x,z)==='road')return false;
            const prop=sim.streetObjects.contact(x,z,r,pavingHeight(x,z),null,sim.elapsed,1.5);
            return !prop || prop.body?.kind==='stand';
          },
        };
        const stands=planStands(placeSource.near(lit.x,lit.z,220),(x,z)=>snapToKerb(kerbIndex,x,z,16),checks);
        stands.push(...planMarkets(lit,marketPitches(subway?.stations),kerbIndex,stands,checks,gfx.hours,standMesh.stands));
        const drawn=standMesh.update(stands);
        const lastVendors=new Map(vendors.map(v=>[v.stand.place.id,v]));
        vendors=stands.slice(0,drawn).map(stand=>{
          const v=lastVendors.get(stand.place.id);
          if(v && v.stand===stand)return v;
          const spot=vendorOf(stand),random=seeded((Math.round(stand.x*13+stand.z*29)>>>0)||1);
          const tones=demographics.tracts?demographics.tonesAt(stand.x,stand.z,.3):null;
          const look=dress('casual',random,tones,.3,stand.kind==='pugbooth'?4:null);
          look.kit &= KIT.longHair|KIT.shortSleeves|KIT.woman;
          if(stand.kind==='halalcart'){
            look.height=clamp(look.height,1.57,1.69);
            look.kit|=KIT.cap|KIT.shortSleeves;
            dressStaff(look,stand.place,'grill');
          }else if(stand.kind==='pugbooth')dressStaff(look,stand.place,'host');
          const y=marketKind(stand.kind)?pavingHeight(stand.x,stand.z):pavingHeight(spot.x,spot.z);
          const seat=stand.kind==='pugbooth'?{...spot,y,seatKind:'chair',seatHeight:.446}:null;
          return {...spot,y:y+(stand.kind==='halalcart'?.247:0),phase:0,stride:0,look,
            absentUntil:v?.absentUntil,downUntil:v?.downUntil,seat,sitting:!!seat,fruit:stand.kind==='fruitstand',stand};
        });
      }
      if(bikeShare&&bikeDocks){
        if(walks!==kerbsFor){kerbsFor=walks;kerbIndex=indexKerbs(walks);}
        const obstacles=sim.streetObjects.groups;
        bikeRows=planBikeDocks(bikeShare.near(lit.x,lit.z,200),(x,z)=>snapToKerb(kerbIndex,x,z,14),
          [...(obstacles.get('tree')||[]),...(obstacles.get('lamp')||[])],fronts);
        bikeDocks.update(bikeRows,borrowedDock);
      }
      if(dining&&diningMesh){
        const rows=planDining(dining.near(lit.x,lit.z,200),footprints,(x,z)=>Boolean(streetscape?.surfaceAt(x,z)),{fronts});
        diningMesh.update(rows);
        // Who is at the tables: the same people at the same chairs each time, with the faces of the neighbourhood. About half the chairs are taken.
        const lastDiners=new Map(diners.map(d=>[d.id,d]));
        diners=[];patioSeats=diningMesh.seats;
        for(const seat of patioSeats){
          const {baseX:x,baseZ:z}=seat,id='patio/'+x+','+z,previous=lastDiners.get(id);
          if(previous){previous.seat=seat;previous.carry=seat.drink;diners.push(previous);continue;}
          const random=seeded((Math.round(x*31+z*17)>>>0)||1);
          if(random()>.55)continue;
          const look=dress('casual',random,demographics.tracts?demographics.tonesAt(seat.x,seat.z,.5):null);
          look.kit &= KIT.longHair|KIT.shortSleeves|KIT.woman;
          diners.push({id,x:seat.x,y:pavingHeight(seat.x,seat.z),seat,z:seat.z,heading:seat.heading,sitting:true,look,carry:seat.drink});
        }
        patioStops.refresh(patioSeats,diners);
      }
      // A sign also says what the place is in a language a quarter or more of its neighbours speak at home.
      if(demographics.tracts)for(const front of fronts){const [language,share]=demographics.languagesAt(front.x,front.z).find(([name])=>name!=='english')||[];front.language=share>=.25?language:null;}
      // A delivery can be sent to any place with a name over its door: the drop is on the sidewalk in front.
      placeDestinations=fronts.filter(front=>front.place.name).map(front=>({name:front.place.name,x:front.x+front.nx*3.2,z:front.z+front.nz*3.2}));
      sim.setActiveCity({missionPoints:[...roadDestinations,...placeDestinations]});city=sim.city;
    }
    if(started && !cityView && !traveling){
      if(walks!==kerbsFor){kerbsFor=walks;kerbIndex=indexKerbs(walks);}
      policeScene.plan({focus:lit,fronts,entrances:subwayStairs?.entrances,walks,kerbs:kerbIndex,park:centralPark?.manifest,parkRegions:landscape?.index?.regions,
        roads:sim.city.roads,cars:sim.cars,junctions:sim.junctions,time:sim.elapsed,ground:groundHeight,
        incident:sim.heat>0 ? sim.police.lastKnown : null,
        boardings:BOARDINGS,isWater:(x,z)=>water?.isNavigable(x,z),
        blocked:(x,z)=>sim.isBlocked(x,z,.40),lotAt:(x,z)=>lots()?.at(x,z)});
    }
    let facing=null;
    // On foot that is any front within a few steps; in a car, an auto shop it has stopped outside.
    const driving=sim.player.mode==='drive',onFoot=sim.player.mode==='walk',reach=driving?14:7;
    if(started&&!subwayVisit&&!sim.room&&!cityView&&!mapOpen&&(driving||onFoot))for(const front of fronts){
      if(driving&&!offersAt(front.place.kind))continue;
      const dx=sim.player.x-front.x,dz=sim.player.z-front.z,out=dx*front.nx+dz*front.nz;
      if(out>-1&&out<reach&&Math.abs(dx*front.tx+dz*front.tz)<front.width/2+(driving?5:1)&&(!facing||out<facing.out))facing={front,out};
    }
    // The head of a subway stair within a few steps.
    stairHere=null;
    if(started&&!subwayVisit&&!cityView&&!mapOpen&&onFoot&&!sim.room&&subwayStairs)for(const entrance of subwayStairs.portals){
      const d=Math.hypot(entrance.x-sim.player.x,entrance.z-sim.player.z);
      if(d>=4.5)continue;
      const level=subwayStairs.surfaceAt(sim.player.x,sim.player.z)?.elevation ?? groundHeight(entrance.x,entrance.z);
      if(Math.abs((sim.player.y??level)-level)<2.3 && (!stairHere || d<Math.hypot(stairHere.x-sim.player.x,stairHere.z-sim.player.z)))stairHere=entrance;
    }
    // A bus stop within a couple of steps.
    stopHere=null;
    if(started&&!subwayVisit&&!cityView&&!mapOpen&&onFoot&&!sim.room&&!stairHere&&busStops)for(const stop of busStops.stops){if(Math.hypot(stop.x-sim.player.x,stop.z-sim.player.z)<3){stopHere=stop;break;}}
    // A stand that someone is minding, within a couple of steps of its counter.
    // A stair has its own walk-in trigger and a bus uses E. Keeping G
    // independent leaves vendors beside those entrances reachable.
    standHere=started&&!subwayVisit&&!cityView&&!mapOpen&&onFoot&&!sim.room&&!sim.seat?
      vendorAt(vendors,sim.player,sim.elapsed,gfx.hours):null;
    if(stairHere||stopHere||standHere)facing=null;
    let hint='';
    if(stopHere)hint=stopHere.stop.name+' · '+stopHere.stop.lines.slice(0,5).join(' ');
    if(stopHere && streetBuses){
      for(const bus of streetBuses.vehicles){
        if(bus.canBoard && bus.stops[bus.index].index===stopHere.stop.networkIndex){
          hint=bus.service.pattern.line.name+' toward '+bus.service.pattern.head+(bus.allDoors?' · Board at either door':' · Walk through the front door');break;
        }
      }
    }
    if(stairHere)hint=stairHere.oculus?'WORLD TRADE CENTER · OCULUS  /  WALK IN':stairHere.station.name.toUpperCase()+' · '+stairHere.station.routes+(stairHere.entry===false?' · EXIT ONLY':'');
    if(standHere)hint=marketKind(standHere.kind)?market.hint(standHere):'G · '+placeName(standHere.place);
    if(started && !subwayVisit && !sim.room && !facing && !stairHere && !stopHere && !standHere && !cityView && !mapOpen){
      hint=policeScene.identify(sim.player,sim.police.officers)||'';
    }
    shopHere=null;doorHere=null;
    if(sim.room){
      const phase=sim.doorway?.handoff?.phase;
      if(sim.room.venue && !sim.seat && !sim.player.armed && !phase){
        const {level,titles}=sim.room.venue;
        const next=level?'Downstairs':'Upstairs';
        hint=titles[level]+' · '+next+' to '+titles[1-level].toLowerCase();
      }
      if(clubDance.available(sim) && !nearestSeat())hint=clubDance.playing?'E · Stop dancing':'E · Dance';
      if(sim.doorway?.take)hint='Taking the cash';
      else if(sim.doorway?.closed)hint='Temporarily closed';
      else if(phase==='giving')hint='The clerk reaches across the counter';
      else if(phase==='startled')hint='The clerk raises their hands';
      else if(phase==='opening')hint='The clerk is opening the drawer';
      else if(phase==='offered')hint='The clerk is holding out the cash';
      else if(!phase && !sim.player.armed && sim.shopping.order)hint=sim.shopping.order.hint??sim.shopping.order.phase;
      else if(!phase && !sim.player.armed && sim.room.grocerySlots && sim.shopping.basket)hint='Unpaid $'+sim.shopping.total(sim.room.place).toFixed(2);
      else if(!phase && !sim.player.armed && sim.shopping.basket && sim.room.register){
        const place=sim.room.place,due=sim.shopping.charges(place);
        if(due>0)hint=(sim.shopping.atRegister(place)?'G · Pay $':'At the register · $')+due.toFixed(2);
      }
    }
    if(!hint && started && !subwayVisit && onFoot && !sim.room && !cityView && !mapOpen){
      if(sim.seat && !sim.seat.bus && !sim.seat.leaving)hint='E · Stand';
      else if(!sim.seat && !nearbyATM() && nearestSeat())hint='E · Sit';
    }
    if(facing && driving){
      const about=describePlace(facing.front.place,gfx.hours,closedAfterIncident);
      if(about.status==='OPEN'&&Math.abs(sim.player.speed)<1)shopHere=facing.front.place;
      hint=[about.name,about.kind===about.name?'':about.kind,about.grade,about.status].filter(Boolean).join(' · ');
    }
    if(facing && onFoot && facing.out<3.5 && !campusFront(facing.front) && roomKind(facing.front.place) && shopOpen(facing.front.place))doorHere=facing.front;
    meetingHere=Boolean(phone?.canJoinOuting());
    if(!meetingHere && sim.doorway?.companion?.backToSeat && !hint)hint=sim.doorway.companion.socialContact.name+' is finding a seat';
    const buzz=meetingHere && phone.outing.kind==='home' && !phone.outing.admitted;
    if(meetingHere)hint=buzz?'G · Buzz in '+phone.outing.person.name:phone.outing.walk || phone.outing.admitted?'G · Talk to '+phone.outing.person.name:'G · Meet '+phone.outing.person.name+' at '+phone.outing.place.name;
    const court=pickupCourt();
    if(court)hint='E · '+PICKUP_NAMES[court.court.sport];
    propertyLife?.update(fronts,started&&!paused&&!mapOpen&&!cityView&&!traveling&&!subwayVisit);
    if(!meetingHere && propertyLife?.hint)hint=propertyLife.hint;
    if(sim.player.cabinWater)hint='F · Escape the car';
    if(sim.room?.finish?.hotel&&hotelStays?.hint)hint=hotelStays.hint;
    const music=!meetingHere && concertHere()?.hint(sim);
    musicHere=Boolean(music);
    if(music)hint=music;
    if(sim.room && !meetingHere && !music)hint=cafeQuestions.prompt(sim,figures)||hint;
    if(!meetingHere && sim.room?.place.kind==='library' && !sim.doorway?.closed){
      const book=interaction.bookInReach(sim);
      hint=book?'G · Read '+book.title:'G · Browse books'+(sim.seat?'   E · Stand':'');
    }
    const kitchen=pizzaShift?.prompt();
    if(kitchen && !tripAction(sim))hint='E · '+kitchen.label+(kitchen.op==='clock'?'   G · Order food':'');
    const site=sim.sites.visit();
    if(site && !tripAction(sim) && (!site.school || !nearestSeat()))hint=site.hint;
    const escape=sim.escapePrompt();
    if(escape){
      const ladder=!sim.escapeGuide && sim.climbPrompt()==='Roof ladder';
      hint=sim.escapeGuide?'E · '+escape:ladder?'Walk toward the roof ladder    E · '+escape:
        escape==='Follow stairs up'?'Walk up the steps    E · Auto-climb':'E · '+escape;
    }
    else if(!hint && onFoot && started && !mapOpen && !cityView){
      const grab=sim.climbPrompt();
      if(grab)hint=grab==='Grab ladder'?'Walk toward the ladder    Space · Grab early':'Space · '+grab;
    }
    const incident=sim.police.encounters?.prompt(yaw);
    if(sim.room?.finish?.fitness && !meetingHere && !nearestSeat())hint=gym.hint(hint);
    if(incident)hint='E · '+incident.label;
    hud.text('place-hint',hint);
    $('place-hint').hidden=!hint;
  }
  const gymAction=sim.room?.finish?.fitness && (sim.workout.active?'STOP':atShopCounter()?'DESK':'LOG');
  const busAction=gymAction || (sim.fishing?.active && (sim.fishing.active.stage==='ready'?'BAIT':'PACK')) || sim.ferry?.seatAction() || sim.busPassenger?.seatAction() || (nearbyBusDriver()?'TALK':null);
  $('touch-shop').hidden=!(busAction || propertyLife?.touch || meetingHere || sim.room || standHere || shopHere) || Boolean(interaction?.open);
  hud.text('touch-shop',busAction || (sim.room?.place.kind==='library'&&!meetingHere?'READ':musicHere?'MUSIC':sim.room?.finish?.hotel?hotelStays.touch||'HOTEL':meetingHere?(phone?.outing?.kind==='home'&&!phone.outing.admitted?'BUZZ':phone?.outing?.walk||phone?.outing?.admitted?'TALK':'MEET'):propertyLife?.touch || 'SHOP'));
  gfx.indoors=camera.layers.isEnabled(ROOM_LAYER);
  gfx.subwayInterior=Boolean(subwayVisit?.enclosed);
  shared.uNycRailBand.value.set(0,0,0,0);
  if(gfx.subwayInterior && !sim.room)subwayVisit.railBand(shared.uNycRailBand.value);
  gfx.indoorDepth=subwayVisit?.belowStreet?1:gfx.indoors?clamp(sim.room.b/1.8,0,1):0;
  if(gfx.indoors && !firstPersonActive() && !viewOverride && !fitting && !phoneCameraActive())
    roomGroup?.userData.clearDoorSightline?.(camera.position,sim.player);
  // Subway stairs stand where the MTA lists them, running along the kerb beside them.
  if(subway&&subwayStairs&&!aloft){
    const walks=streetscape?.walks()||noStreetFurniture;
    if(walks!==kerbsFor){kerbsFor=walks;kerbIndex=indexKerbs(walks);}
    subwayStairs.group.visible=!cityView||Boolean(viewOverride);
    subwayStairs.update(subway,lit,walks,landscapeRevision);
    if(!subwayVisit){
      const onFoot=started&&!cityView&&sim.player.mode==='walk';
      // The walk from the corner gives the driver time to link the platform,
      // passage, signs and rolling stock before we draw any of them.
      const hall=onFoot && subwayStairs.prepareHub?.(sim.player,subway.table);
      if(hall){
        gfx.prepareLayer(hall);
        for(const member of hall.userData.cast)figures?.ask(member,40);
      }
      if(!subwayView && onFoot && subwayStairs.portals.some(e=>Math.hypot(e.x-sim.player.x,e.z-sim.player.z)<24)){
        subwayView=subway.preview(scene);
        subwayView.root.visible=false;
        gfx.prepareLayer(subwayView.root);
      }
      const near=started && !cityView && subwayStairs.approach(sim.player,onFoot,previewPortal);
      if(near && subway.table.platforms[near.stop]){
        subwayView ||= subway.preview(scene);subwayView.root.visible=true;
        if(previewPortal!==near){subwayView.preview(near,subway.table.platforms[near.stop],groundHeight);previewPortal=near;}
      }else if(subwayView){subwayView.root.visible=false;previewPortal=null;}
    }
  }
  if(buses&&busStops&&!aloft){
    const walks=streetscape?.walks()||noStreetFurniture;
    if(walks!==kerbsFor){kerbsFor=walks;kerbIndex=indexKerbs(walks);}
    busStops.group.visible=!cityView||Boolean(viewOverride);if(shedMesh)shedMesh.mesh.visible=busStops.group.visible;if(diningMesh)diningMesh.mesh.visible=busStops.group.visible;if(standMesh)standMesh.mesh.visible=busStops.group.visible;if(bikeDocks)bikeDocks.group.visible=busStops.group.visible;
    busStops.update(buses,lit,kerbIndex);
  }
  if(enclosed)bikeTraffic?.clearDraw();
  else{
    bikeTraffic?.submit(streetCamera,gfx.state?.keyDirection,hiddenByBlock);
    bikeDocks?.submit(streetCamera,gfx.state?.keyDirection,hiddenByBlock);
  }
  if(work && work.now()>=work.nextReopening)work.updateClosures();
  // Keep the last furnished street ready. Do not stream a new block of
  // shops around a private hallway while its walls fill the frame.
  (streetSites||=createStreetSites(scene,sim,pavingHeight)).update(fronts,lit,
    Boolean(viewOverride)||started&&!cityView&&!aerialView&&!subwayVisit&&!aloft,landscapeRevision+laneSurfaceRevision,gfx.hours,onlineLobby?.targets);
  if(tunnelTime<=4 && (!enclosed || !sim.doorway.privateRoom)){
    storefronts?.update(streetSites.shops,lit,gfx.hours,Boolean(viewOverride)||started&&!cityView&&!aerialView,
      landscapeRevision+laneSurfaceRevision,work?.closureRevision,sim.player.mode==='walk'?sim.player:null);
  }
  interaction?.update(paused||cityView||mapOpen||traveling?0:dt);
  phone?.update(elapsed);
  // Resolve damage after crowd contacts, even between map and prompt refreshes.
  hud.updateHealth(sim);
  updateTouchAction(updateHUD);
  updateEntryTitle();
  // A red-light camera's flash: the frame blows out for a tenth of a second.
  const flashed=sim.cameraFlash&&sim.elapsed-sim.cameraFlash.at<.11;
  if(flashed!==cameraFlashing){cameraFlashing=flashed;$('world').style.filter=flashed?'brightness(2.2)':'';}
  props.group.visible=crowd.mesh.visible&&!streetHidden;
  if(props.group.visible&&!aloft)props.update(streetscape?.walks()||noStreetFurniture,lit,signs.poles,bikeRows,cycleRoutes,sim.sites);
  setVehicleLamps(gfx.state.lightsOn);
  openShowroom(storefronts?.landmark,shared,subwayStairs?.openings);
  const furnishedRooms=storefronts?.rooms;
  const privateView=hotelStays?.active||propertyLife?.active;
  if(privateView&&!privateView.liftCab)world.roomCutaways.update([...(furnishedRooms||[]),privateView]);
  else if(furnishedRooms)world.roomCutaways.update(furnishedRooms);
  else world.roomCutaways.update(sim.room&&roomGroup?[{plan:sim.room,floor:roomGroup.userData.floorY}]:[]);
  // Above the street nothing of its furniture is drawn; each is shown again by its own update when the view comes down.
  if(aloft)for(const thing of [crowd?.mesh,signs?.group,props?.group,subwayStairs?.group,busStops?.group,shedMesh?.mesh,diningMesh?.mesh,standMesh?.mesh,bikeDocks?.group,trashMesh?.mesh])if(thing)thing.visible=false;
  if(figures)figures.group.visible=crowd.mesh.visible;
  streetLife.updateContacts(lit,{enabled:streetVisible&&!shotIsHigh(),roomOnly:enclosed?sim.doorway:null,
    cars:sim.cars,pendingModels:parkedCars?.pendingModels,buses:subwayVisit?undefined:streetBuses?.roadBuses,
    people:crowd.mesh.visible?crowd.people:[],rooms:storefronts?.rooms,posedJoint:figures?.posedJoint,
    cycles:bikeTraffic?.bicycles,docked:bikeDocks?.available,rental:sim.bike,hydrants:props.hydrants,baskets:props.bases,
    patio:diningMesh?.mesh.visible?diningMesh.contacts:[],
    debris:streetLitter?.mesh.visible?streetLitter.pieces:[],
    player:subwayVisit?null:sim.player,body:playerBody});
  if(enclosed){
    renderEnclosedShop(gfx,sim.doorway,storefronts?.rooms||[],[
      world.group,landscape?.group,ground?.group,streetscape?.group,streetDetail?.group,
      parkedCars?.group,distantTraffic?.group,streetLife?.group,bikeDocks?.group,
      streetScans?.group,props?.group,subwayStairs?.group,signs?.group,water?.waterfront?.group,
      shedMesh?.mesh,diningMesh?.mesh,standMesh?.mesh,trashMesh?.mesh,streetLitter?.mesh,busStops?.group,
      ...carModels.values(),
    ]);
  }else{
    const unseen=shotIsHigh()?hideStreetScale():null;
    try{
      gfx.render();
      market?.shutter();
      if(sim.player.vehicleId && firstPersonActive() && !phoneCameraActive()){
        carModels.get(sim.player.vehicleId)?.userData.detail.wipers?.render(renderer,camera,gfx.post);
      }
    }finally{if(unseen)for(const thing of unseen)thing.visible=true;}
  }
  if(phoneCameraActive()){
    phoneLens?.preview({renderer,scene,view:camera,canvas:$('phone-lens'),player:sim.player,eye:playerBody?.eyePosition(lensEye),facing:phone.facing,body:playerBody?.mesh??avatar,hide:phoneHand?.group});
  }
}

function setView(mode){
  if(subwayVisit)return;
  interaction?.close();
  if(mode!=='aerial'||!aerialView)aerialTracking=false;
  chaseLookAhead.set(0,0,0);
  if(mode==='city'&&!cityView){cityFocus=null;cityPicked=null;cityZoom=1;}
  pickerFlight.cancel();
  cityView=mode==='city';aerialView=mode==='aerial';input.clear();
  if(cityView)phone?.setOpen(false);
  headAnchor=undefined;input.lookDelta=0;input.lookVertical=0;
  updatePerspectiveButton();
  $('view-value').textContent=cityView?'FIVE BOROUGHS':aerialView?'AERIAL':'STREET';
  $('city-button').textContent=cityView?'RETURN TO STREET':'ALL FIVE BOROUGHS';
  $('city-navigation').hidden=!cityView;
  navigation?.setVisible(cityView);
  if(started)for(const id of ['hud','mission-panel','wanted'])$(id).hidden=cityView;
  $('touch-controls').hidden=cityView||!started||!matchMedia('(pointer:coarse)').matches;
  updateStreaming(world.getStatus());
}
// Chain logos, where they have been fetched to this machine (scripts/build-logos.mjs); they are not part of the game.
// Each is given the plain ground it reads on: its own, if it has no clear parts; white, or near-black for a pale logo.
async function loadLogos(){
  const logos=new Map(),response=await fetch('./logos/index.json').catch(()=>null);
  if(!response?.ok)return logos;
  const index=await response.json(),scratch=document.createElement('canvas'),context=scratch.getContext('2d',{willReadFrequently:true});
  await Promise.all(Object.entries(index.logos||{}).map(([key,entry])=>new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>{
      try{
        const w=scratch.width=64,h=scratch.height=Math.max(1,Math.round(64*image.height/image.width));
        context.clearRect(0,0,w,h);context.drawImage(image,0,0,w,h);
        const pixels=context.getImageData(0,0,w,h).data;let light=0,solid=0,clear=0;
        for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]<40){clear++;continue;}solid++;light+=(pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114)/255;}
        const hex=i=>'#'+[0,1,2].map(k=>pixels[i+k].toString(16).padStart(2,'0')).join('');
        logos.set(key,{image,width:image.width,height:image.height,background:clear<pixels.length/4*.02?hex(0):light/Math.max(1,solid)>.72?'#17191b':'#ffffff'});
      }catch{}
      resolve();
    };
    image.onerror=resolve;image.src='./logos/'+entry.file;
  })));
  return logos;
}
function insideShopBuilding(front,x,z){
  const building=footprints.at(x,z);
  return Boolean(building&&(!front.building||front.building===building||front.building.id!=null&&front.building.id===building.id));
}
async function nearestPizzeria(){
  if(pizzaShift.active)return {...pizzaShift.state.venue.door,name:pizzaShift.state.venue.name};
  if(sim.room?.place.kind==='pizza' && pizzaShift.workplace())return {name:sim.room.name,x:sim.room.x,z:sim.room.z};
  const p=sim.player,byDistance=(a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z);
  function canWorkHere(f){
    if(!shopOpen(f.place))return false;
    const plan=roomFor(f);
    return plan?.kitchen && pizzaVenue(plan,floorFor(plan));
  }
  const front=fronts.filter(f=>f.place.kind==='pizza').sort(byDistance).find(canWorkHere);
  if(front)return {name:placeName(front.place),x:front.x,z:front.z};
  const local=(placeSource?.near(p.x,p.z,900)||[]).filter(q=>q.kind==='pizza').sort(byDistance);
  const nearby=solveFrontages(local,footprints,(x,z)=>Boolean(streetscape?.surfaceAt(x,z))).sort(byDistance)
    .find(canWorkHere);
  if(nearby)return {name:placeName(nearby.place),x:nearby.x,z:nearby.z};
  const beyond=local.find(q=>Math.hypot(q.x-p.x,q.z-p.z)>250);
  if(beyond)return {name:placeName(beyond),x:beyond.x,z:beyond.z};
  if(!cityPizzerias.length)await loadPlaceNames();
  return cityPizzerias.reduce((best,q)=>!best || byDistance(q,best)<0?q:best,null);
}
function campusFront(front){
  return front?.place.kind==='school' && (streetSites?.isCampus(front)||sim?.sites.forFront(front));
}
function roomFor(front){
  if(campusFront(front))return null;
  return planRoom(front,(x,z)=>insideShopBuilding(front,x,z),fronts);
}
function floorFor(room){
  // Keep the furnishings above the sidewalk and the ground under the room.
  let floor=groundHeight(room.x+room.nx*1.5,room.z+room.nz*1.5);
  if(room.core)return Math.max(floor,groundHeight(room.x,room.z))+.056;
  for(const along of [-.5,0,.5])for(const deep of [0,.5,1]){const h=groundHeight(...roomPoint(room,room.width*along,room.depth*deep));if(Number.isFinite(h)&&h>floor&&h<floor+1.2)floor=h;}
  return floor+.06;
}
// Show walk-in doors and subway stairs on the radar. The street map also uses
// known doors so choosing a place can route to its entrance.
function markDoors(){
  if(!gameMap||!placeSource)return;
  const stairs=subwayStairs?.portals;
  if(!doorsFor||doorsFor.fronts!==fronts||doorsFor.stairs!==stairs||doorsFor.wide!==mapOpen||doorsFor.sites!==sim.sites.spaces){
    doorsFor={fronts,stairs,wide:mapOpen,sites:sim.sites.spaces};
    const at=frontsFor||sim.player;
    const beyond=mapOpen?solveFrontages(placeSource.near(at.x,at.z,700).filter(place=>Math.hypot(place.x-at.x,place.z-at.z)>250),footprints,(x,z)=>Boolean(streetscape?.surfaceAt(x,z))):[];
    const pins=[];
    for(const front of [...fronts,...beyond]){
      const site=sim.sites.forFront(front);
      if(site)pins.push({x:site.x,z:site.z,place:front.place});
      else if(hasRoom(front,(x,z)=>insideShopBuilding(front,x,z)))pins.push(front);
    }
    doors=doorBlips(pins,stairs);
  }
  if(doorsFor.closures!==work.closureRevision){
    doorsFor.closures=work.closureRevision;
    doors=doors.map(door=>({...door,closed:closedAfterIncident(door)}));
  }
  gameMap.setDoors(doors,gfx.hours);
}
// Door contact is sampled every movement frame, independent of the slower sign/HUD lookup.
function selectDoorway(){
  if(sim.room||!storefronts)return;
  const p=sim.player;
  if(p.standing || p.move?.high || sim.streetObjects.platforms.floor(p.x,p.z,p.y)){
    sim.doorway=null;return;
  }
  let nearest=null, best=5;
  if(sim.player.mode==='walk')for(const view of storefronts.rooms){
    const distance=Math.hypot(sim.player.x-view.plan.x,sim.player.z-view.plan.z);
    if(distance<best&&(shopOpen(view.plan.place)||storefronts.closingDoor===view)){best=distance;nearest=view;}
  }
  if(doorHere&&Math.hypot(sim.player.x-doorHere.x,sim.player.z-doorHere.z)<Math.min(best,2)&&shopOpen(doorHere.place))nearest=storefronts.prepare(doorHere);
  sim.doorway=nearest;
}
function canOpenDoor(front){
  if(!front||sim.player.mode!=='walk'||sim.room||!shopOpen(front.place))return false;
  const p=sim.player;
  if(p.standing || p.move?.high || sim.streetObjects.platforms.floor(p.x,p.z,p.y))return false;
  const at=roomLocal(front,sim.player.x,sim.player.z);
  return Math.abs(at.a)<=1.1&&at.b<=0&&at.b>=-1.65;
}
function goIn(front){
  if(!canOpenDoor(front))return false;
  const view=storefronts.prepare(front);
  if(!view)return false;
  sim.doorway=view;view.door.velocity=2.8;
  return true;
}
function nearestSeat(){
  if(sim.player.mode!=='walk'||sim.seat||sim.player.move||sim.player.grounded===false)return null;
  const p=sim.player;
  let best=1.45, choice=null;
  const consider=(seat,clear)=>{
    const distance=Math.hypot(seat.x-p.x,seat.z-p.z);
    if(distance>=best)return;
    const y=seat.y??groundHeight(seat.x,seat.z);
    if(Math.abs(y-p.y)>1.2)return;
    const path=seatApproach(p,seat,clear);
    if(path){best=distance;choice={...seat,y,path};}
  };
  if(sim.room){
    for(const spot of sim.room.seats||[]){
      if(sim.doorway?.occupied.has(spot))continue;
      const [x,z]=roomPoint(sim.room,spot.a,spot.b);
      const [fx,fz]=roomPoint(sim.room,spot.a+spot.da,spot.b+spot.db);
      if(Math.hypot(x-p.x,z-p.z)>=best)continue;
      consider({...spot,x,z,y:sim.doorway?.floor??p.y,seatHeight:seatHeight(spot),heading:Math.atan2(fx-x,fz-z)},(from,to)=>{
        const a=roomLocal(sim.room,from.x,from.z), b=roomLocal(sim.room,to.x,to.z);
        if(Math.abs(b.a)>sim.room.width/2-.1||b.b<.1||b.b>sim.room.depth-.1)return false;
        return !sim.room.things.some(t=>t.solid&&t!==spot.fixture&&(t.a!==spot.a||t.b!==spot.b)&&crossesFixture(a,b,t,.08));
      });
    }
  }else {
    const inside=sim.sites.at(p.x,p.z,p.y);
    if(inside?.site.nearSeats){
      for(const seat of inside.site.nearSeats(inside.a,inside.b,p.y)){
        if(Math.abs(seat.x-p.x)>best||Math.abs(seat.z-p.z)>best)continue;
        consider(seat,(from,to)=>inside.site.clearSeatPath(seat,from,to));
      }
      return choice;
    }
    for(const seat of props?.seats||[])consider(seat);
    const offerStreetSeat=(seat,patio)=>{
      if(Math.abs(seat.x-p.x)>best||Math.abs(seat.z-p.z)>best)return;
      if(seat.moving || seat.tipped || patio && patioStops.occupied(seat))return;
      if(sim.bystanders.some(d=>d.sitting && d.seat===seat && !(d.absentUntil>sim.elapsed)))return;
      if(!seat.table || seat.table.tipped)return consider(seat);
      const sin=Math.sin(seat.heading), cos=Math.cos(seat.heading);
      const local=pt=>({a:(pt.x-seat.x)*cos-(pt.z-seat.z)*sin,b:(pt.x-seat.x)*sin+(pt.z-seat.z)*cos});
      const table={...local(seat.table),w:.62,d:.62};
      consider(seat,(from,to)=>!crossesFixture(local(from),local(to),table,.06));
    };
    for(const seat of patioSeats)offerStreetSeat(seat,true);
    for(const seat of streetScans?.seats||[])offerStreetSeat(seat,false);
  }
  return choice;
}
// Corners and businesses, found in the game's own data. The street index is made from the route planner's roads the
// first time something is searched for, and the list of place names is fetched then too.
let streetIndex=null, placeIndex=null, placeIndexReady=null;
// Search, map layers and recovery share one citywide list of places.
function loadPlaceNames(){
  const read=file=>fetch('./'+file,{signal:AbortSignal.timeout(30000)}).then(response=>response.ok?response.json():null);
  placeIndexReady||=Promise.all([read('place-names.json'),read('landmarks.json').catch(()=>null),loadCourts().catch(()=>[]),marketFile('residential-lots.json').catch(()=>null)]).then(async ([raw,named,courts,lots])=>{
    if(!raw)throw new Error('The citywide places could not load.');
    const data={...raw,kinds:[...raw.kinds],places:[...raw.places]};
    if(lots){
      const kind=data.kinds.push('Residential property')-1;
      for(const [bbl,area,address,,,,,,x,z] of lots.lots)data.places.push([address+' · '+area,x,z,kind,Number(bbl[0])]);
    }
    // The city's individual landmarks are searched and mapped by name with everything else.
    if(named){const kind=data.kinds.length;data.kinds.push('Landmark');for(const [name,x,z] of named.landmarks)data.places.push([name,x,z,kind,0]);}
    addCourtPlaces(data, courts);
    addCorePlaces(data);
    addSkatePlaces(data);
    const directory=await buildCityDirectory(data);
    cityPizzerias=directory.pizzerias;
    placeIndex=directory.index;
    gameMap?.setPlaces(directory.layer);
  }).catch(()=>{placeIndexReady=null;});
  return placeIndexReady;
}
async function findLocally(query,{limit=6}={}){
  const presets=matchPresets(query,cityPresets());
  const stops=matchPresets(query,[...marketStops,...garageStops]);
  if(sim)stops.sort((a,b)=>Math.hypot(a.x-sim.player.x,a.z-sim.player.z)-Math.hypot(b.x-sim.player.x,b.z-sim.player.z));
  const planner=await plannerReady;
  if(planner&&!streetIndex)streetIndex=createStreetIndex(planner.roads);
  await loadPlaceNames();
  const found=searchLocal(query,{streets:streetIndex,places:placeIndex,near:sim?{x:sim.player.x,z:sim.player.z}:null,limit});
  // Several branches of one name are told apart by the street each is on.
  for(const place of found)if(place.kind==='place'&&planner){const road=planner.snap({x:place.x,z:place.z},{maxSnapDistance:300});if(road)place.detail=title(road.name);}
  return [...presets,...stops.slice(0,limit),...found];
}
function focusCityDestination(place){
  // The map flies there from wherever it is: back far enough to show both places, across, and in on the new one.
  const b=city.bounds,span=Math.max(b.maxX-b.minX,b.maxZ-b.minZ);
  pickerFlight.start({x:cityFocus?.x??(b.minX+b.maxX)/2,z:cityFocus?.z??(b.minZ+b.maxZ)/2,width:span*cityZoom},{x:place.x,z:place.z,width:span*.18});
  cityPicked={x:place.x,z:place.z};
  warmArrival(place);
}
// A place chosen on the picker's map is probably where the player will ask to be put down. What that arrival needs (the
// buildings and ground of the descent, the streets under it) is fetched while the place is being looked at, so that Spawn
// has little left to wait for. A newer choice takes over from an older one; leaving the map lets it all go.
let warming=0;
function warmArrival(place){
  const turn=++warming;
  // Not for a place the map only passes on its way to another: the choice has to stand a moment first.
  setTimeout(async()=>{
    if(turn!==warming||traveling||!cityView||!bootReady)return;
    try{
      const roads=await roadStream.loadAround(place,1000),target=place.exact?place:nearestStreet(roads,place,600);
      if(!target||turn!==warming||traveling||!cityView)return;
      world.releaseScenery();ground.release();
      streetscape?.prepareAt(target,0);
      prepareDescent(target,null);
    }catch{
      // Nothing is lost: the arrival fetches for itself whatever this did not.
    }
  },700);
}
function updateLocation(){
  const geo=worldToGeographic(sim.player.x,sim.player.z);
  $('coordinates').textContent=Math.abs(geo.lat).toFixed(4)+'° N / '+Math.abs(geo.lon).toFixed(4)+'° W';
  const nearest=roadIndex.places.reduce((best,place)=>Math.hypot(place.x-sim.player.x,place.z-sim.player.z)<Math.hypot(best.x-sim.player.x,best.z-sim.player.z)?place:best,roadIndex.places[0]);
  $('district-name').textContent=nearest.borough.toUpperCase();
}
function updateStreaming(status){
  $('stream-status').textContent=status.error?'SOME CITY DETAIL UNAVAILABLE · RETRYING':'LOADING NYC · '+status.visibleChunks+' AREAS VISIBLE';
  $('stream-status').hidden=!started||(!status.error&&!status.loading);
}
function updateLandscapeStatus(status){
  $('landscape-status').textContent=status.error
    ?'Some landscape detail is unavailable and will retry. '+status.error
    :!status.baseReady?'Loading measured ground…'
      :'Citywide terrain ready. '+status.activeRegions.length+' detailed park areas loaded; '+status.canopies.toLocaleString()+' nearby measured crowns visible.';
  const review=reconstructionReview?.summary;
  $('reconstruction-status').textContent=review
    ?review.accepted+' image masks passed source checks; '+review.rejected+' rejected. Accepted water masks affect appearance only.'
    :'Loading the imagery review…';
}
function applyBuildings(next){
  if(sim){sim.setActiveCity({buildings:next});city=sim.city;}
  footprints=sim?sim.footprints:indexFootprints(next);
  buildings=next;
}
async function refreshRoads(){
  const key=Math.floor(sim.player.x/400)+','+Math.floor(sim.player.z/400);
  if(key===roadCell||roadBusy)return;
  roadCell=key;roadBusy=true;const epoch=roadEpoch;
  try{
    const roads=await roadStream.loadAround(sim.player);
    if(epoch!==roadEpoch)return;
    sim.setActiveCity({roads,missionPoints:destinationsFor(roads,sim.player)});city=sim.city;
  }catch(error){roadCell='';announce(error.message);}finally{roadBusy=false;}
}
function nearRoadPilot(point, margin=0){
  const b=roadPilotIndex?.bounds;
  return Boolean(b&&point&&point.x>=b.minX-margin&&point.x<=b.maxX+margin&&point.z>=b.minZ-margin&&point.z<=b.maxZ+margin);
}
function updateRoadPilotControls(){
  const active=Boolean(roadPilot&&started&&!cityView&&!mapOpen&&nearRoadPilot(sim.player,30));
  $('road-pilot-controls').hidden=!active;
  if(!active)return;
  const reconstructed=roadPilot.getStatus().mode==='reconstructed';
  $('road-pilot-mode').textContent=reconstructed?'RECONSTRUCTED PAVEMENT':'SOURCE AERIAL';
  $('road-pilot-mode-button').textContent=reconstructed?'SHOW AERIAL':'SHOW RECONSTRUCTION';
  $('road-pilot-mode-button').setAttribute('aria-pressed',String(reconstructed));
}
async function ensureRoadPilot(){
  if(roadPilot)return roadPilot;
  if(roadPilotLoading)return roadPilotLoading;
  if(!roadPilotIndex||!landscape?.getStatus().baseReady)throw new Error('Measured terrain is still loading. Try the road pilot again shortly.');
  roadPilotLoading=(async()=>{
    let candidate=null;const releaseBackground=[];
    try{
    const json=async url=>{const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error('The road pilot could not load. Choose Spawn here to retry.');return response.json();};
      const [data,terrain,appearance]=await Promise.all([roadPilotIndex.manifestUrl,roadPilotIndex.terrainUrl,roadPilotIndex.appearanceUrl].map(json));
      const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
      if(data.id!==roadPilotIndex.id||!same(data.origin,landscapeManifest.origin)||!same(appearance.origin,data.origin)
        ||!same(terrain.bounds,roadPilotIndex.bounds)||!same(terrain.bounds,data.terrain?.bounds)||terrain.sourceId!==data.terrain?.sourceId
        ||!terrain.alreadyBlended||!Array.isArray(data.terrain.requiredRegions))throw new Error('Road pilot assets do not describe the same measured location. Reload to retry.');
      // Build and validate before replacing older ground. A partial request
      // must never erase the playable baseline or leave half a road loaded.
      candidate=new RoadPilot({scene,data,appearance,orthophoto:ground.orthophoto,stairOpenings:subwayStairs.openings});
      if(!candidate.getStatus().surfaces)throw new Error('The road pilot contains no validated road surfaces.');
      candidate.setVisible(false);
      for(const id of data.terrain.requiredRegions)releaseBackground.push(await landscape.retainTerrainRegion(id));
      landscape.addTerrainOverlay(roadPilotIndex.id,terrain);
      roadPilot=candidate;roadPilot.setMode('reconstructed');roadPilot.setVisible(true);roadPilotError=null;
      streetDetail?.setGroundReplacementBounds(terrain.bounds);
      streetscape?.setGroundReplacementBounds(terrain.bounds);
      landscapeDirty=true;
      const status=roadPilot.getStatus();
      $('road-pilot-status').textContent=status.surfaces+' surveyed surfaces; '+status.reconstructedSurfaces+' with source-sampled pavement. The comparison changes appearance only; driving geometry stays identical.';
      return roadPilot;
    }catch(error){
      if(candidate&&candidate!==roadPilot)candidate.dispose();
      if(!roadPilot)for(const release of releaseBackground)release();
      roadPilotError=error.message;roadPilotRetryAt=Date.now()+15000;
      $('road-pilot-status').textContent=error.message;throw error;
    }finally{roadPilotLoading=null;}
  })();
  return roadPilotLoading;
}
async function travel(place,recovery=null){
  pickup?.leave();
  if(!place||traveling||!bootReady)return false;
  const runUp=skateArrival(place);
  if(runUp)place={...place,...runUp};
  interaction?.close();
  ownership?.capture();traveling=true;roadEpoch++;input.clear();
  // Leave by the sky. From indoors, or from a map, there is no street on screen to rise from: hold the picture instead.
  camera.getWorldDirection(cameraForward);pickerFlight.cancel();
  const leaving=!subwayVisit&&started&&!cityView&&!aerialView&&!mapOpen&&!sim.room?{x:sim.player.x,y:sim.player.y||0,z:sim.player.z,angle:sim.player.angle}:null;
  // Over the picker's map the held picture eases toward the place while it loads; a known destination sets how high the climb goes.
  switchShot.depart(leaving,
    {position:camera.position.toArray(),target:camera.position.clone().addScaledVector(cameraForward,30).toArray(),up:[0,1,0],fov:camera.fov,near:camera.near,far:camera.far,creep:cityView&&!mapOpen?camera.position.y*.06:0},
    !recovery&&Number.isFinite(place.x)&&Number.isFinite(place.z)?place:null);
  navigation?.setTraveling(true);
  $('travel-note').textContent='Loading surveyed buildings and streets…';
  if(mapOpen)gameMap.setStatus('Loading measured ground and buildings at the pin…');
  const previous={roads:sim.city.roads,buildings:sim.city.buildings,missionPoints:sim.city.missionPoints};
  try{
    if(recovery){
      phone?.setOpen(false);
      await loadPlaceNames();
      place=placeIndex?.nearestRecovery(recovery.facility,place);
      if(!place)throw new Error(`The ${recovery.facility} location is unavailable.`);
    }
    const roads=await roadStream.loadAround(place,1000);
    let target=place.exact?place:nearestStreet(roads,place,600);
    if(!target)throw new Error('Choose a point closer to a street. Water and unmapped areas cannot be arrival points.');
    if(place.exact&&!landscape?.getStatus().baseReady)throw new Error('Measured ground is unavailable. Wait for the terrain to load before spawning at this pin.');
    // Street surfaces are worth a short wait, but never hold up an arrival.
    await Promise.all([world.prepareAt(target,300),landscape?.prepareAt(target),streetscape?.prepareAt(target),place.roadPilot?ensureRoadPilot():nearRoadPilot(target)?ensureRoadPilot().catch(()=>null):null,prepareDescent(target,leaving)]);
    if(place.exact&&!landscape?.getStatus().baseWaterReady)throw new Error('Mapped water data is unavailable. Try again when it has loaded before spawning at this pin.');
    if(place.busExit){
      const edge=kerbIndex&&snapToKerb(kerbIndex,place.x,place.z,14);
      const x=edge?edge.x-edge.nx*.9:place.x,z=edge?edge.z-edge.nz*.9:place.z;
      const safe=sim._findSafePoint(x,z,.38);
      if(Math.hypot(safe.x-place.x,safe.z-place.z)<20)target={...place,x:safe.x,z:safe.z};
    }
    // Data readiness is a prerequisite for changing the player position.
    placeDestinations=[];
    const sidewalks=place.exact || place.boarding || place.busExit || place.roadPilot || runUp
      ? null : streetscape?.arrivals(target,place);
    let arrival;
    if(!place.boarding && !place.busExit && !place.roadPilot && !runUp && !recovery &&
      (place.mapPin || place.kind==='place' || String(place.id||'').startsWith('nycpad:'))){
      const door=marketDoor(place,standMesh?.stands)??coreArrivalDoor(place)??fronts.find(f=>Math.hypot(f.place.x-place.x,f.place.z-place.z)<.8);
      arrival={pin:place,streets:streetscape,door,search:place.name!=='Map pin'};
    }
    sim.setActiveCity({roads,buildings,missionPoints:destinationsFor(roads,target)},
      {spawn:{...target,sidewalks,arrival,name:place.name,exact:Boolean(place.exact)},traffic:cityLife.traffic(target.x,target.z,gfx.hours)});
    if(sim.mission.phase==='active' && !place.busExit){sim.mission.phase='failed';announce('Travel canceled the active delivery. Your earnings are saved.');}
    streetBuses?.reset();curbTime=null;
    if(subwayVisit){finishSubway();sim.updateGrounding();}
    city=sim.city;yaw=sim.player.angle;roadCell='';chaseHeight=null;chaseEyeOffset=null;
    camera.position.set(sim.player.x-Math.sin(yaw)*12,(sim.player.y||0)+9,sim.player.z-Math.cos(yaw)*12);
    if(!started)$('start-button').click();
    setView('street');$('travel-note').textContent='';
    switchShot.arrive({x:sim.player.x,y:sim.player.y||0,z:sim.player.z,angle:sim.player.angle});
    meetupArrival=place===RENDEZVOUS?{returning:Boolean(onlineLobby?.joined)}:null;
    // A new borough can upload several batches of meshes after the fly-in.
    // Discard samples from the previous block and let those uploads settle.
    qualityTimer=-2.5;slowSeconds=0;
    clearDirections();gameMap?.setStatus(sim.city.spawn.nearby?'Spawned on clear ground near the selected location.':'Spawned at the selected location.');
    if(place.boarding){
      const stop=BOARDINGS.find(s=>s.id===place.boarding);
      if(stop){sim.transport.recall(stop.id);sim._say(stop.place,8);}
    }
    if(recovery){
      const release=recovery.facility==='hospital'?'Discharged from':'Released from';
      sim._say(`${recovery.message} ${release} ${title(place.name)}.`,7);
    }
    return true;
  }catch(error){
    // The stream can publish additional colliders while a destination loads.
    // Restore navigation data without replacing that newer collision snapshot.
    switchShot.cancel();
    sim.setActiveCity({...previous,buildings});$('travel-note').textContent=error.message;announce(error.message);
    if(recovery){
      sim.reset();
      sim._say(`${recovery.message} The ${recovery.facility} was unavailable. Recovered locally.`,7);
    }
    if(mapOpen)gameMap.setStatus(error.message);return false;
  }
  finally{traveling=false;navigation?.setTraveling(false);}
}

let jobStop=null, jobRouteEpoch=0;
function updateJobDirections(){
  const m=sim.mission;
  const target=pizzaShift?.route() || (m.phase==='active' && (m.kind==='courier' || m.kind==='driver')?m.target:null);
  if(jobStop===target)return;
  if(target){
    requestDirections(target);
    jobRouteEpoch=routeEpoch;
  }else if(routeEpoch===jobRouteEpoch)clearDirections();
  jobStop=target;
}

function clearDirections(){
  routeEpoch++;activeRoute=null;routeDestination=null;routeGuidance=null;gameMap?.setRoute(null);
}
async function requestDirections(pin){
  clearDirections();
  if(!pin)return false;
  const epoch=routeEpoch;gameMap.setStatus('Finding a route along mapped streets…');
  try{
    const planner=await plannerReady;
    if(epoch!==routeEpoch)return false;
    if(!planner)throw new Error('Street directions could not load. Reload to try again; pin spawning is still available.');
    const route=planner.plan(sim.player,pin);
    if(!route.ok)throw new Error(route.message);
    activeRoute=route;routeDestination={...pin};routeGuidance=null;rerouteAt=elapsed+2;
    gameMap.setRoute(route);updateDirections();
    gameMap.setStatus(route.end.snapDistance>20?'Directions end at the nearest mapped street to the pin.':'Route ready. Close the map to follow the highlighted streets.');
    return true;
  }catch(error){
    if(epoch===routeEpoch){activeRoute=null;routeDestination=null;routeGuidance=null;gameMap.setRoute(null);gameMap.setStatus(error.message);}return false;
  }
}
function updateDirections(){
  if(!activeRoute||!routePlanner)return;
  routeGuidance=routePlanner.progress(activeRoute,sim.player,{previousDistance:routeGuidance?.passedDistance||0});
  // Replan only while playing, with a cooldown. A moved or cleared pin cancels
  // pending work so an older route cannot replace the current destination.
  if(routeGuidance?.offRoute&&!mapOpen&&!paused&&!traveling&&!cityView&&elapsed>=rerouteAt){
    rerouteAt=elapsed+2;
    const next=routePlanner.plan(sim.player,routeDestination);
    if(next.ok){activeRoute=next;gameMap.setRoute(next);routeGuidance=routePlanner.progress(next,sim.player);}
  }
  gameMap.setGuidance(routeGuidance);
}

// The loading bar, from 0 to 1. Each stage of startup sets a mark, and the wait for the map's own tiles moves it by the
// share of them that have arrived. What is shown eases toward the mark and meanwhile creeps on toward `ceiling`, where the
// stage is expected to end, so that the bar climbs instead of jumping. It is full only when the city is on screen (showOpening).
const startup={shown:0,goal:0,ceiling:0,last:0};
function startupPhase(complete,message,ceiling=complete){
  startup.goal=Math.max(startup.goal,complete);startup.ceiling=Math.max(startup.goal,ceiling);
  $('startup-stage').textContent=message;
  // Until frames are running there is nothing to ease it with but the stylesheet.
  if(!startup.last){startup.shown=startup.goal;$('startup-progress').value=startup.shown;}
}
/** Move the bar on for this frame. `now` is the frame's time in milliseconds. */
function climbStartup(now){
  const dt=Math.min(.25,startup.last?(now-startup.last)/1000:0);startup.last=now;
  if(bootReady){
    const tiles=world.getStatus(),photos=ground.getStatus(),here=tiles.cachedChunks+photos.loaded,due=tiles.loading+photos.loading;
    startup.goal=Math.max(startup.goal,.6+.37*here/Math.max(1,here+due));
  }
  startup.goal=Math.max(startup.goal,Math.min(startup.ceiling,startup.goal+dt*.015));
  startup.shown+=(startup.goal-startup.shown)*(1-Math.exp(-dt*5));
  $('startup-progress').value=startup.shown;
}

async function boot() {
  // Canvas lettering is baked once when a block streams in.
  document.fonts?.load?.('700 56px "Canal TC"','勿街')?.catch(()=>{});

  const [seed,index,streets,land]=await Promise.all(['city.json','city-index.json','road-index.json','boroughs.json'].map(loadData));
  // What stands where, for dressing buildings decoded on the page itself; the background decoders fetch their own.
  await lotsReady();
  cityIndex=index;roadIndex=streets;boroughs=land.boroughs;
  roadStream=createRoadStream(roadIndex,{onRetry(){
    if(!bootReady)$('startup-stage').textContent='Retrying street data…';
  }});
  city={...seed,bounds:roadIndex.bounds,buildings:[],roads:[],boroughs,missionPoints:[],sampleSurface:streetSurface,waterColumn,ladderAt:(x,z)=>water?.waterfront.ladderAt(x,z),
    skateCurb:(x,y,z,angle)=>grindCurb(kerbIndex,streetscape,groundHeight,x,y,z,angle),landscapeContact:(x,z,radius)=>landscape?.contactAt(x,z,radius)};
  startupPhase(.1,'Preparing the city renderer…',.3);
  // The frame is antialiased in its own multisampled target, not the canvas.
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  veilOpening();
  scene=new THREE.Scene();
  // The scene itself never moves. Left to itself it would have every matrix beneath it worked out again each frame,
  // including those of the batches and tiles that never move either.
  scene.matrixAutoUpdate=false;
  camera=new THREE.PerspectiveCamera(52,innerWidth/innerHeight,10,150000);
  // Sky, sun, haze and the screen-space finish share one time of day.
  gfx=createGraphics({renderer,scene,camera,quality:graphicsQuality});
  try{
    const saved=JSON.parse(localStorage.getItem(DISPLAY_KEY)||'null');
    if(saved?.version===1 && gfx.setWeather(saved.weather))$('weather-value').textContent=gfx.weatherName.toUpperCase();
  }catch{}
  sim=new Simulation(city,{bank:phoneBank,bankClock:()=>gfx.clock,onVehicleContact:(kind,car,other,speed)=>audio.vehicleContact(kind,car,other,speed),
    onPedestrianBump:(person,pace)=>audio.bump(person,pace,sim.elapsed,sim.room && sim.doorway),onTripPaid:saveProgress,
    onEndingLoss:(kind,carried)=>{
      atmTerminal?.close();
      const fee=sim.infiniteMoney?0:phoneBank.recordEndingLoss(kind,carried,gfx.clock);
      saveProgress();
      return fee;
    },
    onRecovery:recovery=>travel({x:sim.player.x,z:sim.player.z},recovery)});
  sim.police.setNeverWanted(neverWanted);
  sim.infiniteMoney=infiniteMoney;
  sim.player.age=loadPerson().age;
  subwayStairs=createSubwayEntrances({scene,physics:sim.streetObjects,heightAt:groundHeight,
    kerbAt:(x,z)=>kerbIndex&&snapToKerb(kerbIndex,x,z,12)});
  const stairOpenings=subwayStairs.openings;
  // Rivers, harbor and sea, bounded by the borough shorelines.
  water=createWater({scene,boroughs,bounds:roadIndex.bounds,panorama:gfx.skyPanorama,stairOpenings});
  loadData('landscape/piers.json').then(data=>water.waterfront.setPiers(data.piers)).catch(error=>console.warn('Pier survey unavailable',error));
  Promise.all([loadData('landscape/coastal-depths.json'),fetch('./landscape/coastal-depths.bin').then(async response=>{
    if(!response.ok)throw new Error('Missing harbor depths');
    return new Int16Array(await response.arrayBuffer());
  })]).then(([grid,values])=>{
    if(values.length!==grid.cols*grid.rows)throw new Error('Incomplete harbor depths');
    water.waterfront.setGrid({...grid,values});
  }).catch(error=>console.warn('Coastal depth survey unavailable',error));
  // The country around the city, as a silhouette. Optional: without it the city stands in open sea.
  loadData('context-land.json').then(manifest=>{
    const image=new Image();
    image.onload=()=>water.setContext(image,manifest);
    image.src=manifest.url;
  }).catch(()=>{});
  const rearView=createRearView();
  gfx.passes.push((renderer,scene,camera)=>{
    const cabin=cabinVisit(sim.player),id=cabin?.id;
    const mesh=cabin?.roof && firstPersonActive() && !mapOpen && !phoneCameraActive() && carModels.get(id);
    rearView.render(renderer,camera,mesh?.visible ? {
      mesh,car:sim.cars.find(c=>c.id===id),cars:sim.cars,people:crowd?.people,buses:streetBuses?.roadBuses,
      modelFor:car=>carModels.get(car.id)?.userData.model||vehicleMeshes.forCar(car),
      roads:sim.city.roads,wallCount:graphicsQuality==='lite'?0:gfx.reflections?.count,
      fog:gfx.fog.color,quality:graphicsQuality,time:gfx.elapsed,
    }:null);
  });
  gfx.passes.push((renderer,scene,camera)=>water.renderMirror(renderer,scene,camera,{enabled:(graphicsQuality==='balanced'||graphicsQuality==='high')&&!gfx.indoors&&(Boolean(viewOverride)||!cityView),scale:graphicsQuality==='high'?.75:.5}));
  sim.moves=true;
  sim.carDetail=car=>carModels.get(car.id)?.userData.detail;
  // The crowd answers for itself when a car hits it, and a death or an arrest is watched before what follows.
  sim.nearbyPeople=(actor,reach)=>crowd?.nearbyPeople(actor,reach);
  sim.peopleReact=true;sim.endingSeconds=2;
  sim.transport=new TransportFleet(sim,{isLand:(x,z)=>water.isLand(x,z)&&!landscape?.waterAt(x,z),isNavigable:water.isNavigable,waterLevel:WATER_LEVEL});
  transportScene=createTransportScene(scene,sim.transport);
  sim.ferry=createHarborService(sim,{
    waterLevel:WATER_LEVEL,
    heightAt:(x,z,stop)=>streetSurface(stop.board.x,stop.board.z,{mode:'walk'})?.elevation,
    turnCamera:angle=>{yaw+=angle;},
    wait:seconds=>{
      const time=advanceHours(gfx.hours,seconds);
      weekday=(weekday+Math.floor(time/24))%7;gfx.setHours(time);clockWas=gfx.hours;
    }
  });
  harborScene=createHarborScene(scene,sim.ferry);
  sim.fishing=new PierFishing(sim,{
    waterAt:(x,z)=>water.isTidal(x,z)?{level:WATER_LEVEL,bed:water.waterfront.bed(x,z)}:null,
    nearWater:water.isTidal,hour:()=>gfx.hours,
  });
  cityBirds=createCityBirds({scene,heightAt:groundHeight,openWater:water.isNavigable,onTakeoff:at=>audio.wingbeats(at),onCall:(family,at)=>audio.effect(family,at,family==='gull'?.48:.4,family==='gull'?105:31,true)});
  streetLife=createStreetLife({scene,renderer,physics:sim.streetObjects,getLamps:()=>streetscape?.lamps()||noStreetFurniture,getTrees:()=>streetscape?.trees()||noStreetFurniture,
    kerbHeight:(x,z)=>streetscape?.surfaceAt(x,z)==='sidewalk' && !footprints.at(x,z)?pavingHeight(x,z):null});
  parkedCars=createParkedCars({capacity:PARKED_LIMIT+8,library:vehicleMeshes});scene.add(parkedCars.group);
  distantTraffic=createDistantTraffic({library:vehicleMeshes});scene.add(distantTraffic.group);
  let phoneControlBeforeMenu;
  interaction=createInteraction({$,checking:()=>phoneBank.checking/100,onOpenChange:open=>{
    const handset=$('phone');
    if(open){
      input.releaseLook();
      phoneControlBeforeMenu=handset.contains(document.activeElement)?document.activeElement:null;
    }else if(phone?.open){
      if(handset.contains(document.activeElement))return;
      if(phoneControlBeforeMenu && !phoneControlBeforeMenu.disabled && !phoneControlBeforeMenu.closest('[hidden]'))phoneControlBeforeMenu.focus();
      else phone.focus();
    }else {canvas.focus();input.resumeLook();}
  }});
  pizzaShift=createPizzaShift({sim,scene,layer:ROOM_LAYER,fronts:()=>fronts,ground:groundHeight,
    joinStreet:guest=>!onlineCity?.replica && crowd?.joinSidewalk(guest),
    blocked:(x,z)=>sim.isBlocked(x,z,.35),nameOf:placeName,network:()=>onlineLobby,announce,
    sound:cue=>audio.interfaceCue(cue),paid:amount=>{sim.cash+=amount;},save:saveProgress,
    clockInIssue:()=>{
      if(!shopOpen(sim.room.place))return 'Come back when the pizzeria is open.';
      if(work.record.shift)return 'Clock out of your current shift in Work first.';
      if(work.record.booked && work.record.booked!=='pizza')return 'Release your booked shift in Work first.';
      if(sim.mission.phase==='active')return 'Finish your current job before clocking in.';
      return '';
    }});
  work=new Work({sim,pizzaShift,pizzaSite:nearestPizzeria,speak:(person,line,phones,signal)=>cafeQuestions.reply(audio,person,line,phones,signal),
    openTalk:(...args)=>{warmStreetModel();return interaction.openTalk(...args);},streetName:()=>$('street-name').textContent,
    canTalk:canTalkTo,tableTopic:cafeQuestions.tableTopic,
    talkPlace:(person,request='')=>talkDestination(person,request,{
      courts:sportsCourts?.courts,subway,places:placeSource,open:shopOpen,nameOf:placeName
    }),phone:()=>phone,meet:(title,message,rows,available,kitchen,slip,onClose,speaker)=>{
    interaction.openList(title,rows,row=>row.choose(),{message,available,kitchen,slip,onClose,speaker});
  },fronts:()=>fronts,hours:()=>gfx.hours,save:saveProgress,passengerTrip:()=>cityRides?.trip,
    guide:site=>{gameMap.setOpen(true);gameMap.showCity();gameMap.setPin(site);},
    pedestrian:()=>{
      const p=sim.player;
      if(p.mode!=='walk' || sim.room || p.armed)return null;
      const people=crowd?.people.slice()||[];
      for(const guest of sim.bystanders)if(seatedStreetGuest(guest))people.push(guest);
      const posted=!sim.heat && !subwayVisit && policeScene.postedNear(p,4);
      if(posted)people.push(posted);
      conversationCamera ??= createConversationCamera(camera);
      return conversationCamera.speaker(p,people,canTalkTo,conversationFace);
    },
    counter:()=>registerAction(sim)?sim.room.place:null});
  work.outsideWeather=()=>({rain:gfx.wetness});
  work.exchangeEnded=(person,turn)=>hud.exchange(sim,person,{...turn,player:null},audio,PLAYER_LOOK);
  work.guestReady=guestReady;
  work.socialReaction=respondToPlayer;
  gym=createGym({$,sim,interaction,save:saveProgress,atDesk:atShopCounter,notice:announce,
    sale:(place,amount,tender)=>work.sale(place,amount,tender),closed:closedAfterIncident,growth:dressPlayer,
    button:()=>matchMedia('(pointer:coarse)').matches?'REP':input.lastDevice==='pad'?(input.ps5?'△':'→'):'E'});
  sim.sites.minutes=()=>work.record.tradingDay*1440+work.record.businessMinute;
  ownership=new Ownership(sim,{day:()=>work.record.tradingDay,save:saveProgress});
  propertyLife=createPropertyLife({sim,keys:ownership,scene,ground:groundHeight,vehicles:vehicleMeshes,prepareLayer:mesh=>gfx.prepareLayer(mesh),menu:()=>interaction,notice:announce,arrange:arrangeHome,
    dealerFront:item=>solveFrontages([{...item,kind:'dealer'}],footprints,(x,z)=>Boolean(streetscape?.surfaceAt(x,z)))[0],
    transition:()=>{yaw=sim.player.angle;headAnchor=undefined;snapChase=true;input.clear();},ready:()=>bootReady&&!traveling&&!paused,
    directions:marketDirections,travel,phone:()=>phone});
  hotelStays=createHotelStays({sim,scene,menu:()=>interaction,save:saveProgress,notice:announce,
    closed:closedAfterIncident,sale:(place,price,tender)=>work.sale(place,price,tender),
    now:()=>work.record.tradingDay*1440+work.record.businessMinute,
    clock:()=>gfx.hours,shared:()=>Boolean(onlineLobby?.joined),
    advance:minutes=>{
      // An online city shares its clock with other players.
      if(onlineLobby?.joined)return;
      const time=gfx.hours+minutes/60;
      weekday=(weekday+Math.floor(time/24))%7;gfx.setHours(time);clockWas=gfx.hours;
      work.advanceShopClock(weekday,gfx.hours);
    },
    transition:(kind,plan)=>{
      input.clear();
      // Rest leaves the camera where the player chose to look.
      if(kind==='wake'){gfx.fadeIn(.96);return;}
      const ride=kind==='up'||kind==='down';
      if(ride||plan.level!==1)audio.sceneCue(ride?(kind==='up'?'liftUp':'liftDown'):'liftBell',.54);
      gfx.fadeIn(.233);
      yaw=sim.player.angle;headAnchor=undefined;snapChase=true;
      chaseHeight=null;chaseEyeOffset=null;
    },
  });
  restoreProgress();yaw=sim.player.angle;
  loadPropertyMarket().catch(()=>{});
  signs=createStreetSigns({scene,physics:sim.streetObjects,heightAt:groundHeight,raised:(x,z)=>{const offset=streetscape?.offsetAt(x,z);return offset ? offset>.1 : null;}});
  crowd=createCrowd({scene,boroughs,castOnly:true,heightAt:(x,z,y)=>streetSurface(x,z,{mode:'walk',referenceHeight:y})?.elevation ?? groundHeight(x,z),blocked:(x,z,y,radius,stepFrom)=>sim.isBlocked(x,z,radius,{baseHeight:y,stepFrom}),sees:(a,b)=>sim._hasSight(a,b),isRoad:(x,z)=>streetscape?.surfaceAt(x,z)==='road',
    life:{crowding:(x,z,hours)=>cityLife.crowding(x,z,hours),wardrobe:(x,z,hours)=>cityLife.wardrobe(x,z,hours),
      // Offices, shops and sights fill a street with people from all over the city; at home, and at night, it is the neighbours.
      // How dressed a street is: the shopping streets and the streets of bars most, then where the visitors are.
      style:(x,z)=>{const c=characterAt(x,z);return clamp(Math.max(c.shopping||0,(c.evenings||0)*.8,(c.visited||0)*.5),0,1);},
      tones:(x,z,hours)=>{if(!demographics.tracts)return null;const c=characterAt(x,z),day=hours>7&&hours<20?1:.35;return demographics.tonesAt(x,z,Math.min(.85,Math.max(c.business,c.visited,c.shopping*.7)*day));}}});
  crowd.mesh.traverse(object=>{object.layers.enable(ROOM_LAYER);object.layers.enable(SUBWAY_LAYER);});
  // Whoever reports a crime on the street is one of the people on it, seen doing it and able to be stopped (police.js).
  sim.callIn=(at,reach,victim)=>crowd.callIn(at.x,at.z,reach,{y:at.y,exclude:victim});
  sim.police.encounters=new StreetEncounters(sim,crowd,{
    speak:(actor,line)=>{announce('“'+line+'”');audio.reply(actor,line);},
    neighborhood:()=>onlineCity?.replica && onlineLobby?.joined?
      {actors:onlineCity.actors,id:onlineLobby.playerId,send:event=>onlineLobby.contact(event)}:null,
  });
  // The city's own lists: sidewalk counts, and the signals that favour people
  // on foot. Without them the model answers alone and nothing is lost but detail.
  const signalHints=(x,z)=>({...cityLife.hintsAt(x,z),core:manhattanCore(x,z)});
  sim.setActiveCity({signalHints});
  skateParks=createSkateParks({scene,heightAt:groundHeight,physics:sim.streetObjects});
  loadCourts().catch(error => console.warn('Court data unavailable', error));
  props=createStreetProps({scene,physics:sim.streetObjects,heightAt:pavingHeight,
    pavement:(x,z)=>streetscape?.surfaceAt(x,z),occupied:(x,z)=>footprints.at(x,z) ||
      fronts.some(f=>Math.hypot(x-f.x,z-f.z)<1.9)});
  for(const name of ['hydrants','basins']){
    afterCityUp.then(()=>fetch('./'+name+'.bin')).then(response=>response.ok?response.arrayBuffer():null)
      .then(buffer=>props.setInventory(name,buffer)).catch(()=>{});
  }
  storefronts=createStorefronts({scene,roomFor,floorFor,physics:sim.streetObjects,
    groundAt:(x,z)=>roadPilot?.sampleSurface(x,z,{kind:'ground'})?.elevation??groundHeight(x,z),
    clearApproach:(x,z)=>!footprints.at(x,z) && streetscape?.surfaceAt(x,z)!=='road',
    isClosed:closedAfterIncident,policeUsing:view=>sim.police.searchRoom===view || sim.police.officers.some(officer=>officer.room===view) ||
      sim.police.calls.some(call=>call.view===view) || sim.shopping.basket?.roomView===view,
    populate:view=>{
      populateShop(view,(x,z)=>demographics.tracts?demographics.tonesAt(x,z,.35):null);
      // Start fitting the nearby cast with the furnishings. Let the
      // ordinary visible queue take priority and discard stale requests.
      if(figures && Math.hypot(view.plan.x-sim.player.x,view.plan.z-sim.player.z)<23)
        for(const a of view.actors)if(a.look)figures.prepare(a.member??figureOf(a.look));
    }});
  if(!storefronts.fictionalSigns)loadLogos().then(logos=>{if(logos.size)storefronts.setLogos(logos);}).catch(()=>{});
  // The registers' places, and the shops they do not list (OpenStreetMap), read as one.
  const registerPlaces=createPlaceSource({load:url=>loadData(url.replace(/^\.\//,''))}),otherShops=createPlaceSource({load:url=>loadData(url.replace(/^\.\//,'')),prefix:'o'});
  placeSource=joinPlaceSources(registerPlaces,otherShops,coreNearby);
  marketFile('dealerships.json').then(directory=>registerPlaces.setDealerships(directory)).catch(()=>{});
  loadData('places-index.json').then(index=>registerPlaces.setIndex(index)).catch(()=>{});
  loadData('shops-index.json').then(index=>otherShops.setIndex(index)).catch(()=>{});
  loadData('demographics.json').then(data=>{demographics=createDemographics(data);}).catch(()=>{});
  busStops=createBusStops({scene,heightAt:groundHeight,kerb:(x,z)=>kerbIndex&&snapToKerb(kerbIndex,x,z,14)});
  shedMesh=createShedMesh({scene,heightAt:groundHeight,physics:sim.streetObjects});
  trashMesh=createTrashMesh({scene,physics:sim.streetObjects,heightAt:pavingHeight,
    occupants:()=>[sim.player,...crowd.people,...(bikeTraffic?.riders||[]),...(sim.onlineBodies||[])]});
  fetch('./collection.bin').then(response=>response.ok?response.arrayBuffer():null).then(buffer=>{collection=createCollection(buffer);frontsFor=null;}).catch(()=>{});
  diningMesh=createDiningMesh({scene,heightAt:pavingHeight,physics:sim.streetObjects});standMesh=createStandMesh({scene,heightAt:pavingHeight,physics:sim.streetObjects});
  loadData('dining.json').then(data=>{dining=createDining(data);frontsFor=null;}).catch(()=>{});
  boardMesh=createSkateboard();scene.add(boardMesh);
  bikeDocks=createBikeDocks({scene,heightAt:pavingHeight});
  sim.dockedBikes=bikeDocks.available;
  loadData('bikes.json').then(data=>{bikeShare=createBikeShare(data);frontsFor=null;}).catch(()=>{});
  loadData('sheds.json').then(data=>{sheds=createSheds(data);frontsFor=null;}).catch(()=>{});
  afterCityUp.then(()=>{
    loadTransitNetwork().catch(()=>loadData('bus-stops.json').then(data=>{if(!transitNetwork)buses=createBuses(data);}).catch(()=>{}));
    loadData('transit.json').then(data=>{subway=createSubway(data);gameMap.setSubwayStations(subway.stations);}).catch(()=>{});
  });
  sim.setFleet(fleet);
  // Every car in the street is one the game draws (vehicle-generator.js). The scanned exteriors in assets/vehicles are
  // lumpier than those and carry the shadows of their photographs on their glass; the catalog page still shows them.
  Promise.all(['fleet.json','vehicle-catalog.json','working-vehicles.json','vehicle-performance.json'].map(file=>(file==='vehicle-catalog.json'?marketFile(file):loadData(file)).catch(()=>null)))
    .then(([base,catalog,working,performance])=>{fleet=createFleet(base,catalog,null,designFor,working,performance);sim.setFleet(fleet);});
  // People are grown here (body.js): the street's cast and the player, once the skeleton and its movements have loaded.
  // Bodies are grown on another thread; where there is none, the blocked-out figures stay.
  afterCityUp.then(()=>Promise.all([loadData('motion.json'),fetch('./motion.bin').then(response=>{if(!response.ok)throw new Error('motion');return response.arrayBuffer();})])).then(([meta,buffer])=>{
    moves=writeMovements(createMotion(meta,new Int16Array(buffer)));
    animator=createAnimator(moves);bodyShop=createHumanShop(meta,{moves});dressPlayer();
    // This costume also includes swaying hair and a rigid cap. All
    // uniforms share the same fabric shaders regardless of their print.
    if(gfx.accelerated && renderer.compile && bodyShop.threaded())
      loadUniform(OFFICERS[1],true).catch(error=>console.warn('Wardrobe preview unavailable',error));
    if(typeof Worker!=='undefined' || typeof OffscreenCanvas!=='undefined'){
      const canHearTable=actor=>audio.enabled && (actor.tableGlass?.patio?audio.world?.patio?.actors:sim.room);
      figures=createFigures({motion:moves,grow:bodyShop,scene,capacity:400,layers:[ROOM_LAYER,SUBWAY_LAYER],castOnly:true,
        listenerEye:()=>playerBody?.mesh.visible ? playerBody.eyePosition(listenerEye):undefined,
        dropCup:release=>looseContainers().dropCup(release),
        handsetSound:(actor,check,time)=>{
          if(canHearTable(actor))audio.world?.rooms.handset(actor,check,time);
        },
        tableSound:(actor,vessel,sip,draft,time)=>{
          if(canHearTable(actor))audio.world?.rooms.diner(actor,vessel,sip,draft,time);
        },
        speechPose:actor=>audio.mouthPose(actor),speechPartner:actor=>audio.conversationPartner(actor)});crowd.setFigures(figures);
    }
    // The character page saves a design in this browser; coming back from it, the player is drawn afresh.
    addEventListener('storage',dressPlayer);addEventListener('focus',dressPlayer);
  }).catch(error=>console.warn('People could not be loaded:',error));
  phoneHand=createPhoneHand(ROOM_LAYER,HANDHELD_LAYER,$('phone'));
  phoneHand.tone('#'+PLAYER_LOOK.skin.toString(16).padStart(6,'0'));
  cityRides=new CityRides(sim,{planner:()=>plannerReady,parking:availableKerbParking,paid:()=>saveProgress('Ride fare')});
  phoneLens=createPhoneLens();
  market=marketTrade({sim,interaction,standing:()=>standHere,save:saveProgress,wear:wearPurchase,
    say:(stand,line)=>{
      const vendor=vendors.find(v=>v.stand.place.id===stand.place.id);
      if(vendor)hud.exchange(sim,vendor,line,audio,PLAYER_LOOK);
    },
    photo:(stand,no)=>{
      const image=pugPostcard({renderer,scene,view:camera,body:playerBody?.mesh??avatar,
        stand,y:pavingHeight(stand.x,stand.z),no});
      return image && phone?()=>phone.storePhoto(image):null;
    },
  });
  atmTerminal=createATM({$,balances:()=>({
    cash:Math.round(sim.cash*100),availableCash:availableCents(sim,'cash'),checking:phoneBank.checking,availableChecking:availableCents(sim,'card'),
  }),available:machine=>!paused && !traveling && !cityView && !mapOpen && !aerialView && !viewOverride &&
    !switchShot.active && !interaction?.open && nearbyATM()===machine,
    transfer:(direction,amount)=>{
      const error=phoneBank.transfer(sim,direction,amount,gfx.clock);
      if(!error)saveProgress();
      return error;
    },
    onChange:open=>{
      input.clear();
      document.body?.classList.toggle('atm-active',open);
      if(open){phone?.setOpen(false);atmTerminal.frame(camera,innerWidth,innerHeight);}
      else {canvas.focus();input.resumeLook();}
    },
  });
  phone=createPhone({$,marketplace:{
      catalog:()=>propertyCatalog,load:loadPropertyMarket,keys:ownership,position:()=>sim.player,day:()=>work.record.tradingDay,
      directions:marketDirections,visit:propertyLife.visit,portrait:(car,canvas)=>carPortrait(renderer,vehicleMeshes,car,canvas),
      endLease:home=>{const error=ownership.endLease(home.id);if(!error && propertyLife.active?.home?.id===home.id)propertyLife.exit();return error;},
    },streetMemory:key=>work.record.conversations.find(entry=>entry.key===key),canUse:()=>!atmTerminal.active && !sim.ending && !traveling,rides:cityRides,showTap:firstPersonActive,onTap:(x,y,instant)=>phoneHand.tap(x,y,instant),onSound:cue=>audio.interfaceCue(cue),roads:()=>sim.city.roads,destinations:()=>roadIndex.places.filter(place=>Math.hypot(place.x-sim.player.x,place.z-sim.player.z)>50),searchCity:findLocally,
    worldMap:()=>gameMap,loadMapPlaces:loadPlaceNames,
    searchMapPlaces:async query=>{
      await loadPlaceNames();
      return placeIndex?.search(query,{near:sim.player,limit:40,listings:true}) || [];
    },
    previewScene:place=>{
      const front=fronts.find(f=>f.place.x===place.x && f.place.z===place.z && f.place.name===place.name);
      return {renderer,scene,front,room:front && roomFor(front),height:front ? groundHeight(front.x,front.z) : 0};
    },
    onCapture:facing=>phoneLens.snapshot($('phone-lens'),facing),
    onPaymentPreference:method=>{phoneBank.preferredPayment=method;saveProgress();},
    onTrade:(symbol,side,shares,price)=>{const error=phoneBank.trade(sim,symbol,side,shares,price,gfx.clock);if(!error)saveProgress();return error;},
    isClosed:closedAfterIncident,places:()=>placeSource.near(sim.player.x,sim.player.z,700),
    homePlaces:()=>propertyLife?.homesForVisits()||[],
    meetingPlaces:person=>fronts.filter(f=>!person?.id.startsWith('shop/'+Math.round(f.x*100)+'/'+Math.round(f.z*100)+'/'))
      .map(front=>({...front.place,x:front.x+front.nx*1.8+front.tx,z:front.z+front.nz*1.8+front.tz})),
    meet:(title,line,rows,available,kitchen,slip,done)=>{
      const guest=meetingActor;
      work.meet(title,line,rows,available,kitchen,slip,()=>{
        if(guest)delete guest.dialogueMood;
        if(guest)delete guest.talkingTo;
        done?.();
      },guest);
      if(guest && interaction.speaker===guest)guest.talkingTo=sim.player;
    },cornerWalk:point=>crowd.cornerWalk(point),notice:announce,
    readyToMeet:plan=>meetingInView && meetingActor?.plan===plan && Math.abs(sim.player.y-meetingActor.y)<=2 &&
      (!sim.room || !meetingActor.backToSeat && Math.hypot(sim.player.x-meetingActor.x,sim.player.z-meetingActor.z)<3.8) &&
      (plan.kind!=='home' || sim.doorway && roomHasSight(sim.doorway,sim.player,meetingActor)) &&
      (plan.kind!=='coffee' || plan.walk || Boolean(sim.room)),
    chat:plan=>{if(meetingActor?.plan===plan)work.talkWith(meetingActor);},
    speak:(plan,line,signal)=>{if(meetingActor?.plan===plan)audio.reply(meetingActor,line,undefined,signal);},
    state:()=>({
      x:sim.player.x,y:sim.player.y,z:sim.player.z,playerAge:sim.player.age,roomId:sim.room?.place?.id,
      socialMinute:work.record.tradingDay*1440+work.record.businessMinute,
      socialAvailable:started && bootReady && !paused && !mapOpen && !cityView && !traveling && !interaction?.open && !sim.ending && !document.hidden,
      onFoot:sim.player.mode==='walk' && !sim.player.armed && !sim.player.water && !sim.ending && !subwayVisit && !sim.busPassenger && !traveling,
      mapPin:gameMap?.pin,hours:gfx.hours,clock:gfx.clock,cash:sim.cash,purchaseLimit:purchaseLimit(sim),availableChecking:sim.infiniteMoney?Infinity:availableCents(sim,'card'),
      jobActive:sim.mission.phase==='active',street:$('street-name').textContent,bank:phoneBank.record(),
    }),
    onMechanic:()=>{if(sim.callMechanic())saveProgress('Roadside assistance');},mechanicQuote:()=>sim.mechanicQuote(),onCab:()=>{if(sim.summonCab())saveProgress('Cab delivery');},
    onDirections:place=>{const name=place.name||describePlace(place,gfx.hours).name;requestDirections({x:place.x,z:place.z}).then(found=>announce(found?'Directions to '+name+'. Follow the highlighted streets.':'No way to '+name+' along mapped streets.'));},
    onFishing:()=>phone.openList('Fishing spots & log',[
      ...FISHING_SPOTS.map(place=>({place,name:place.name,note:'Travel · '+place.borough})),
      ...sim.fishing.journal(),
    ],row=>{if(row.place){phone.setOpen(false);travel(row.place);}},{app:'maps',keepOpen:true}),
    onTransport:()=>phone.openList('Travel to a boarding point',[
      ...LANDINGS.map(stop=>({place:ferryDestination(stop),name:'Harbor Line · '+stop.name,note:'Passenger ferry · Liberty Island, Ellis Island, The Battery'})),
      ...BOARDINGS.map(stop=>({place:transportDestination(stop),name:TRANSPORT[stop.type].name,note:stop.place+' · '+stop.borough})),
    ],row=>travel(row.place),{app:'maps'}),
    onWork:()=>work.board(),onDrive:()=>work.driving('driver','rides'),onMap:()=>action('map'),
    onOpenChange:open=>{$('mission-panel').classList.toggle('behind-phone',open);if(open)input.releaseLook();else if(interaction?.open)interaction.focus();else {canvas.focus();input.resumeLook();}}});
  taxiTalk=createTaxiTalk({
    rides:cityRides,interaction,formatDistance,pin:()=>gameMap?.pin,places:()=>roadIndex.places,
    ready:()=>started && !paused && !traveling && !mapOpen && !cityView && !phone?.open && !account?.open,
    map:()=>action('map'),search:()=>phone.openRidePicker(),
    suggest:(key,place)=>onlineLobby?.suggestDestination(key,place),
    speak:(driver,line)=>{
      const car=sim.cars.find(c=>c.id===sim.player.vehicleId);
      if(!car)return;
      const actor=car.talkingDriver??={};
      Object.assign(actor,{x:car.x,y:car.y,z:car.z,member:driver.member,look:driverAppearance(car)});
      audio.reply(actor,line);
    }
  });
  window.addEventListener('pagehide',()=>{phone.saveWalk();saveProgress();});
  loadData('street-life.json').then(data=>{cityLife=createCityLife(data);props.setData(data);sim.setActiveCity({signalHints});}).catch(()=>{});
  world=createCityStream(cityIndex,{scene,onCollisionChange:applyBuildings,onStatus:updateStreaming,heightAt:terrainHeight,store:createTileStore()});
  ground=createCityGround({scene,renderer,stairOpenings,onStatus:status=>{if(status.failures)$('imagery-status').textContent='Some aerial tiles are unavailable. NYC imagery will retry as you explore; surveyed geometry loads separately.';}});
  world.setOrthophoto(ground.orthophoto);
  const landscapeReady=loadData('landscape-index.json').then(async index=>{
    landscapeManifest=index;
    landscape=new Landscape({scene,index,physics:sim.streetObjects,stairOpenings,orthophoto:ground.orthophoto,onChange:()=>{landscapeDirty=true;},onStatus:updateLandscapeStatus});
    await landscape.loadBase();
    centralPark=createCentralPark({scene,landscape,physics:sim.streetObjects,streetDetail:()=>streetDetail});
    // Measured terrain and the water sheet now cover everything the flat
    // photograph did; it stays loaded as the terrain's and the roofs' texture.
    ground.group.visible=!landscape.getStatus().baseReady;
    sim.updateGrounding();world.setTerrainSampler(terrainHeight,++landscapeRevision,groundHeight);
    navigation?.refreshPresets();
    loadData('reconstruction-review.json').then(report=>{
      reconstructionReview=report;landscape?.setReconstructionReview(report);if(landscape)updateLandscapeStatus(landscape.getStatus());
    }).catch(()=>{$('reconstruction-status').textContent='Image review unavailable. Measured source geometry remains active.';});
  }).catch(()=>{
    centralPark?.dispose();centralPark=null;
    landscape?.dispose();landscape=null;landscapeManifest=null;landscapeDirty=true;ground.group.visible=true;
    $('landscape-status').textContent='Measured terrain is unavailable. The aerial map remains playable.';
  });
  // Do not await optional detail. Even a stalled download must leave city
  // startup and travel independent of this neighborhood enrichment layer.
  // Asphalt, sidewalks, kerbs and paint. Surveyed outlines ship for a few
  // neighbourhoods; elsewhere they stream from NYC Open Data around the player.
  const startStreetscape=index=>{
    streetscape=createStreetscape({scene,index,physics:sim.streetObjects,stairOpenings,heightAt:terrainHeight,onChange:()=>{laneSurfaceRevision++;sim?.updateGrounding();},
      roadsFor:bounds=>roadStream.loadAround({x:(bounds.minX+bounds.maxX)/2,z:(bounds.minZ+bounds.maxZ)/2},320)});
    if(roadPilot)streetscape.setGroundReplacementBounds(roadPilotIndex.bounds);
  };
  loadData('street-detail-index.json').then(surfaces=>{
    streetManifest=surfaces;startStreetscape(surfaces);
    navigation?.refreshPresets();
    // The mapped street module now supplies bridge decks only.
    streetDetail=createStreetDetail(surfaces,{scene,orthophoto:ground.orthophoto,heightAt:groundHeight,drape:false,staged:true,roadsFor:focus=>roadStream.loadAround(focus,1100),waterAt:(x,z)=>landscape?.waterAt(x,z),onChange:()=>{laneSurfaceRevision++;sim?.regroundTraffic();},onStatus:status=>{
      $('street-detail-status').textContent=status.covered&&status.failures>0
        ?'Some mapped street surfaces are unavailable here. Aerial imagery remains available; street surfaces will retry.' :'';
    }});
    if(roadPilot)streetDetail.setGroundReplacementBounds(roadPilotIndex.bounds);
    $('street-detail-status').textContent='';
  }).catch(()=>{
    if(!streetscape)startStreetscape(null);
    $('street-detail-status').textContent='Mapped street data is unavailable. Aerial imagery and city travel remain available.';
  });
  loadData('road-pilot-index.json').then(index=>{
    if(index.version!==1||!index.id||!index.bounds||!index.spawn)throw new Error('Invalid road pilot index.');
    roadPilotIndex=index;navigation?.refreshPresets();
  }).catch(()=>{$('road-pilot-status').textContent='Road pilot unavailable. Reload to try again.';});
  loadData('road-reconstruction-review.json').then(report=>{
    roadReconstructionReview=report;
    $('road-reconstruction-status').textContent=report.summary.accepted+' of '+report.summary.candidates+
      ' road and parking masks passed source checks. Rejected masks create no game geometry.';
  }).catch(()=>{$('road-reconstruction-status').textContent='Road image review unavailable. Surveyed surfaces remain active.';});
  avatar=createPerson(0xd7774e,{courier:true});avatar.traverse(object=>{object.layers.enable(ROOM_LAYER);object.layers.enable(SUBWAY_LAYER);});scene.add(avatar);marker=createMissionMarker();policeScene=createPoliceScene(scene,(x,z)=>groundHeight(x,z));carSmoke=createCarSmoke(scene);doorDebris=createDoorDebris(scene);
  hud=new HUD(city);applyQuality();
  sim.onCashReceived=(cents,balance)=>{
    hud.showCashGain(cents,balance,phoneBank.checking/100);
    audio.interfaceCue('cash');
  };
  gameMap=new GameMap({city,loadTransit:loadTransitNetwork,getPresets:cityPresets,searchLocal:findLocally,onPlacesWanted:loadPlaceNames,onPin:requestDirections,onCue:cue=>audio.interfaceCue(cue),onZoom:inward=>audio.mapZoomCue(inward),
    onSpawn:pin=>travel({...pin,exact:true,mapPin:true}),
    onOpenChange:open=>{if(open)interaction?.close();mapOpen=open;input.clear();input.lookDelta=0;input.lookVertical=0;if(!open){canvas.focus();input.resumeLook();}markDoors();}});
  hud.attachMap(gameMap);
  afterCityUp.then(()=>loadData('bike-lanes.json')).then(async data=>{
    const lanes=await indexBikeLanes(data);
    gameMap.bikeLanes=lanes;gameMap.dirty=true;
    const laneHeight=(x,z,level)=>{
      if(level<13)return null;
      if(level===13 && !water?.isNavigable(x,z) && !landscape?.waterAt(x,z))return groundHeight(x,z);
      const decks=streetDetail?.surfacesAt(x,z,'walk') || [];
      const rank=clamp(Math.round((level-13)/4)-1,0,Math.max(0,decks.length-1));
      return decks[rank]?.elevation ?? null;
    };
    cycleRoutes=lanes;parkedAt=null;frontsFor=null;
    bikeLanes=createLaneMarkings(scene,lanes,laneHeight);
    sim.bikeTraffic=bikeTraffic=createBikeTraffic({scene,index:lanes,heightAt:laneHeight,onBell:(r,cutOff)=>{
      audio.bikeBell(r);
      if(cutOff)audio.world?.say(r,['Bike lane!','Heads up!','Hey, look first!','On your left!'][r.id%4]);
    },
      onCrash:(r,car)=>{
        audio.vehicleContact('cyclist',car,r,Math.abs(car.speed));
        alarmStreet(r,14,.9,{kind:'crash'});
        if(car.controlled)sim.offence('runDown',{impactTarget:r,x:r.x,y:r.y,z:r.z,message:'You knocked a cyclist down.'});
      },
      onDisplaced:r=>{
        const person=crowd.fleeOntoStreet(r);
        if(r.reaction)person.reaction=r.reaction;
        alarmStreet(r,8,.7,{kind:'crash'});
      },
      appearance:(id,x,z)=>dress(id%4===0?'athletic':'casual',seeded((id*7547+891)>>>0),
        demographics?.tracts?demographics.tonesAt(x,z,.4):null)});
  }).catch(()=>{});
  // The compact citywide graph is optional: a failed route download must not
  // prevent entering the game or using a measured, validated spawn point.
  plannerReady=afterCityUp.then(()=>loadData('navigation-roads.json')).then(data=>{
    routePlanner=createRoutePlanner(data);gameMap.setRoads(routePlanner.roads);return routePlanner;
  }).catch(()=>null);
  const b=city.bounds;camera.position.set((b.minX+b.maxX)/2-14000,44000,(b.minZ+b.maxZ)/2+32000);
  navigation=createCityNavigation({canvas,camera,input,bounds:city.bounds,heightAt:terrainHeight,onTravel:travel,onMapPickStart:()=>pickerFlight.cancel(),onMapPick:cue=>audio.interfaceCue(cue),onDestinationSelected:focusCityDestination,getPresets:cityPresets,getDefaultPlaces:defaultCityPresets,searchLocal:findLocally});
  window.nycGame={get pizzaShift(){return pizzaShift;},get designer(){return homeDesigner;},arrange:view=>arrangeHome(view),get rides(){return cityRides;},get lobby(){return onlineLobby;},get propertyLife(){return propertyLife;},get propertyMarket(){return propertyCatalog;},get ownership(){return ownership;},get pickup(){return pickup;},graphics:gfx,get playerBody(){return playerBody;},enter:front=>goIn(front),get streetscape(){return streetscape;},get streetLife(){return streetLife;},get policeDetails(){return policeScene.details.actors;},get parkedCars(){return parkedCars;},get distantTraffic(){return distantTraffic;},get world(){return world;},get simulation(){return sim;},get signs(){return signs;},get crowd(){return crowd;},get props(){return props;},get places(){return placeSource;},get storefronts(){return storefronts;},get fronts(){return fronts;},get phone(){return phone;},get fleet(){return fleet;},get subway(){return subway;},get subwayJourney(){return subwayVisit?.journey||null;},get streetBuses(){return streetBuses;},get buses(){return buses;},get sheds(){return sheds;},get dining(){return dining;},get standMesh(){return standMesh;},get aloft(){return aloft;},get viewHeight(){return viewHeight;},get trash(){return trashMesh;},get weekday(){return weekday;},set weekday(day){weekday=((day%7)+7)%7;},get map(){return gameMap;},findLocally,get bikeTraffic(){return bikeTraffic;},get bikeShare(){return bikeShare;},get bikeDocks(){return bikeDocks;},get diningMesh(){return diningMesh;},get shedMesh(){return shedMesh;},get busStops(){return busStops;},get demographics(){return demographics;},get subwayStairs(){return subwayStairs;},get cityLife(){return cityLife;},heightAt:(x,z)=>terrainHeight(x,z),travel:place=>travel(place),get streetDetail(){return streetDetail;},get landscape(){return landscape;},get centralPark(){return centralPark;},get statue(){return statue;},setView:view=>{viewOverride=view&&Array.isArray(view.position)&&Array.isArray(view.target)?view:null;},getState:()=>({time:gfx.clock,switching:switchShot.active,player:{...sim.player},heat:sim.heat,health:sim.health,mission:{...sim.mission},cash:sim.cash,deliveries:sim.deliveries,cars:sim.cars.length,parkedCars:sim.cars.filter(car=>car._kerb).length,buildings:buildings.length,totalBuildings:cityIndex.stats.buildingFeatures,stream:world.getStatus(),ground:ground.getStatus(),streetDetail:streetDetail?.getStatus()||null,streetscape:streetscape?.getStatus()||null,landscape:landscape?.getStatus()||null,reconstruction:reconstructionReview?{model:reconstructionReview.model,summary:reconstructionReview.summary}:null,roadReconstruction:roadReconstructionReview?{model:roadReconstructionReview.model,summary:roadReconstructionReview.summary}:null,roadPilot:roadPilot?roadPilot.getStatus():{ready:false,loading:Boolean(roadPilotLoading),error:roadPilotError},navigation:navigation.getState(),map:gameMap.getState(),routeGuidance,cityView,aerialView,firstPersonView:firstPersonActive(),traveling,bootReady,shadows:{enabled:shadowsEnabled,active:renderer.shadowMap.enabled},drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,started,paused})};
  startupPhase(.35,'Loading streets and buildings…',.58);
  startOnline.hidden=false;
  requestAnimationFrame(frame);
  const [roads]=await Promise.all([roadStream.loadAround(seed.spawn),world.prepareAt(seed.spawn,300),landscapeReady]);
  // Altitude only relaxes streaming restrictions. On a loaded street,
  // wall checks at every wheel and foot do not need another terrain sample.
  function isReadyAt(x,z,radius,y){
    if(world.isReadyAt(x,z,radius))return true;
    return Number.isFinite(y) && world.isReadyAt(x,z,radius,y-terrainHeight(x,z));
  }
  sim.setActiveCity({roads,buildings,isReadyAt,missionPoints:destinationsFor(roads,seed.spawn)},
    {spawn:seed.spawn,traffic:cityLife.traffic(seed.spawn.x,seed.spawn.z,gfx.hours)});city=sim.city;yaw=sim.player.angle;
  bootReady=true;cityUp();
  // The streets are in, but the map of the city is still arriving: the bar goes on, and the button comes with the picture (showOpening).
  startupPhase(.6,'Loading the city map…',.97);
  $('start-button').disabled=false;
}
restoreDisplaySettings();
const bootTask=boot().catch(error=>{
  startOnline.hidden=true;
  console.error(error);$('startup-loading').hidden=true;$('load-error').hidden=false;
  $('load-error').textContent=error.message.includes('WebGL')?'This game needs WebGL 2. Try a current desktop browser with hardware acceleration enabled.':error.message;
  $('startup-retry').hidden=false;
});
