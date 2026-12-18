import * as THREE from './vendor/three.module.min.js';
import {inviteFriends} from './lobby-invite.js';
import {lobbyRoster} from './lobby-roster.js';
import {createFeed} from './online-feed.js';
import { pieModel } from './slice-rush.js';
import { pizzaModels } from './slice-props.js';
import { remoteCharacter } from './online-avatar.js';
import {validCabPoint,validCabRow} from './cab-share.js';
import {validPhone} from './phone-pages.js';
import { SCENE_INTERVAL, validDoor, validSeat } from './shared-scene.js';
import { remoteDoors } from './online-doors.js';
import { buildCar, createCarMaterial, wheelGeometry, WHEEL } from './vehicle-model.js';
import {bicycleRow,remoteBicycle} from './online-bicycle.js';
import { createSkateboard } from './skateboard.js';
import { PROTOCOL, TICK_MS, MAX_NEARBY, MAX_ROSTER, COLOURS, MODES, SIGNALS, RENDEZVOUS, SPRINT, SPRINT_REWARD } from './lobby-protocol.js';

const vehicleTemplates = new Map();
function model(mode, colour) {
  if (mode < 1 || mode > 3) {
    const figure = new THREE.Group();
    if(mode===4) {
      figure.userData.bicycle=remoteBicycle(figure);
    } else if(mode===5) {
      const board=createSkateboard();board.visible=true;figure.add(board);
    }
    return figure;
  }
  const key = mode+':'+colour;
  if (!vehicleTemplates.has(key)) {
    const tint=mode===2?0xe9b62c:mode===3?0xcad5d8:COLOURS[colour];
    const body=buildCar({type:MODES[mode],paint:tint});
    const car=new THREE.Group();
    car.add(new THREE.Mesh(body.body,createCarMaterial()),new THREE.Mesh(body.lamps,new THREE.MeshBasicMaterial({vertexColors:true})));
    const {tyre,rim}=wheelGeometry(), rubber=new THREE.MeshStandardMaterial({color:0x282a2b});
    const alloy=new THREE.MeshStandardMaterial({color:0xb5b7b9});
    for (const x of [-WHEEL.x,WHEEL.x]) for(const z of [WHEEL.rear,WHEEL.front]){
      const wheel=new THREE.Mesh(tyre,rubber);wheel.add(new THREE.Mesh(rim,alloy));wheel.position.set(x,WHEEL.radius,z);car.add(wheel);
    }
    vehicleTemplates.set(key,car);
  }
  return vehicleTemplates.get(key).clone();
}
// A small screen-sized tag, tinted like the same friend on the street map.
// Build its texture only when their name or condition changes.
function label(text,colour,alert=false){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d'),font='bold 34px sans-serif';
  ctx.font=font;
  canvas.width=Math.min(620,Math.ceil(ctx.measureText(text).width)+90);
  canvas.height=76;
  ctx.font=font;
  ctx.beginPath();ctx.roundRect(2,2,canvas.width-4,72,21);
  ctx.fillStyle=alert?'rgba(113,30,24,.95)':'rgba(15,23,26,.9)';
  ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='rgba(255,244,222,.35)';ctx.stroke();
  ctx.beginPath();ctx.arc(31,38,10,0,2*Math.PI);ctx.fillStyle=colour;ctx.fill();
  ctx.fillStyle='#fff4df';ctx.textBaseline='middle';ctx.fillText(text,56,39,canvas.width-78);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const tag=new THREE.Sprite(new THREE.SpriteMaterial({map,sizeAttenuation:false,depthWrite:false,toneMapped:false}));
  tag.position.y=2.2;
  tag.userData.aspect=canvas.width/canvas.height;
  return tag;
}
function placeTag(tag,size,distance,seat){
  tag.visible=distance<52;
  if(!tag.visible)return;
  tag.material.opacity=Math.min(1,(52-distance)/16);
  tag.scale.set(size*tag.userData.aspect,size,1);
  tag.position.y=2.2;
  if(seat){
    // Put the other occupants just above the driver's label.
    const row=seat[2]>-.4?1:seat[1]<0?2:3;
    tag.position.y+=row*size*distance*1.08;
  }
}
function createPeer(row,scene,layers,getShop,makeGun){
  const [id,name,x,y,z,angle,mode,tint]=row;
  const group=new THREE.Group(), figure=model(mode,tint), tag=label(name,hex(tint));
  group.name='Online player '+id;group.add(figure,tag);
  group.traverse(object=>layers.forEach(layer=>object.layers.enable(layer)));
  group.position.set(x,y,z);figure.rotation.y=angle;scene.add(group);
  const colour=hex(tint);
  // The same shape as a pedestrian, so the local player collides with it as with anyone on the street.
  const body={onlinePeer:id,name,x,y,z,heading:angle,speed:0,look:{height:1.72},shove:[0,0]};
  return {group,figure,tag,colour,character:remoteCharacter(group,layers,getShop,makeGun),mode,tint,name,x,y,z,angle,signal:-1,moving:false,body,condition:0,layers};
}
const CONDITIONS=['','WASTED','BUSTED'];
// Wasted and busted are said on the name tag, for as long as they last.
function showCondition(peer,condition){
  if(peer.condition===condition)return;
  peer.condition=condition;
  peer.group.remove(peer.tag);peer.tag.material.map.dispose();peer.tag.material.dispose();
  peer.tag=label(condition?peer.name+' · '+CONDITIONS[condition]:peer.name,peer.colour,condition>0);
  peer.layers.forEach(layer=>peer.tag.layers.enable(layer));
  peer.group.add(peer.tag);
}
// The pilot of an aircraft, a boat or a bike sends where it is; whoever rides along sends its name alone.
const validBerth = craft => Array.isArray(craft) && (craft.length===1 || craft.length===11) && typeof craft[0]==='string';
// Craft whose rider sits in the open and is drawn. Everyone else is inside.
const OPEN_CRAFT = ['scooter','motorcycle','kayak'];
function removePeer(peer){
  peer.character.dispose();
  peer.group.removeFromParent();
  peer.tag.material.map.dispose();peer.tag.material.dispose();
  // Car geometry and materials belong to the bounded shared template cache.
  if(peer.mode>=1 && peer.mode<=3)return;
  if(peer.mode===4){peer.figure.userData.bicycle.dispose();return;}
  const disposable=new Set();
  const board=peer.mode===5?peer.figure.getObjectByName('Skateboard'):null;
  peer.figure.traverse(object=>{
    if(object.geometry)disposable.add(object.geometry);
    // createPerson shares its body material with other pedestrians.
    if(object.isInstancedMesh)disposable.add(object);
    if(object.isMesh && board?.getObjectById(object.id)){
      for(const material of [].concat(object.material))disposable.add(material);
    }
  });
  for(const item of disposable)item.dispose();
}
const hex = tint => '#'+COLOURS[tint].toString(16).padStart(6,'0');
const validPlace = row => Array.isArray(row) && row.length===5 && Number.isSafeInteger(row[0]) &&
  typeof row[1]==='string' && row[1].length<=32 && Number.isFinite(row[2]) && Number.isFinite(row[3]) &&
  Number.isInteger(row[4]) && row[4]>=0 && row[4]<COLOURS.length;
const validPeer = row => Array.isArray(row) && row.length===9 && Number.isSafeInteger(row[0]) &&
  typeof row[1]==='string' && row[1].length<=32 && row.slice(2,6).every(Number.isFinite) &&
  Number.isInteger(row[6]) && MODES[row[6]] && Number.isInteger(row[7]) && COLOURS[row[7]] &&
  Number.isInteger(row[8]) && row[8]>=-1 && row[8]<SIGNALS.length;

export function createLobbyUI({scene,layers,sample,travel,route,showOnMap,announce,getShop,city,sampleMotion,account,offline,onPickup,pickupShirt,onSlice,onJoined,decor,combat,onDestination,onOccupied}){
  const el=id=>document.getElementById('lobby-'+id);
  const peers=new Map(),dialog=el('dialog');
  const doors=remoteDoors();
  // Players beyond the nearby rows, or in another space: enough to place them on the map.
  const elsewhere=new Map();
  const everyone=()=>new Map([...[...elsewhere].filter(([key])=>!peers.has(key)),...peers]);
  inviteFriends(dialog,el('copy'),el('link'));
  const startSprint=el('race').textContent;
  const roster=lobbyRoster(el('near'),el('count'));
  let signalTimer=null;
  function resetSignal(){
    clearTimeout(signalTimer);signalTimer=null;
    el('signal').textContent='Send';
  }
  const designs=new Map(), motion=new Map(), walkers=[], kitchenHands=new Map(), pies=pizzaModels();
  // Bodies the local player cannot walk through, and each player's last known wasted or busted state.
  const bodies=[], conditions=new Map();
  // Everyone who can be shot or struck: each player whose body is drawn, on foot, on a bike or in a seat.
  const targets=[];
  const riding=key=>motion.get(key)?.seat || motion.get(key)?.craft || null;
  // What other players are doing goes in the feed above the radar. What happens to this player's own
  // connection stays in the middle of the screen.
  const feed=createFeed(document.getElementById('online-feed'),announce);
  const NEWS={joined:name=>name+' joined',left:name=>name+' left',wasted:name=>name+' was wasted',busted:name=>name+' was busted',
    killed:(name,victim)=>typeof victim==='string' && victim.length<=32 ? name+' killed '+victim : null,
    craft:(name,craft)=>name+' took the '+(city.transport?.craft(craft)?.spec.name.toLowerCase() || 'controls'),
    with:(name,driver)=>typeof driver==='string' && driver.length<=32 ? name+' is riding with '+driver : null,
    court:(name,sport)=>['basketball','soccer'].includes(sport) ? name+' started pickup '+sport : null,
    sprint:(name,ms)=>Number.isFinite(ms) ? name+' finished the Broadway sprint in '+(ms/1000).toFixed(1)+' s' : null};
  if(city.transport)city.transport.countAboard=craft=>[...motion.values()].filter(state=>state.craft?.length===1 && state.craft[0]===craft).length;
  let doorSentAt=-Infinity, decorSent='', slainSent=false;
  let id=0, host=0, seconds=0, transit=0, serverTimeAt=0, publishedAt=-Infinity;
  let socket=null, joined=false, me='',capacity=0,online=0,lastSent=-Infinity,gate=null,best='',space=null;
  let assignedTint=0, connecting=false, pickup=false, slices=false;
  // A dropped session rejoins on its own. The waits grow so that a lobby
  // restarting on its host is met a few seconds later, not hammered.
  const RETRY_MS=[1000,2000,4000,8000,15000,15000,15000,15000], SILENCE_MS=8000, SETTLED_MS=15000;
  let attempt=0, retryTimer=null, heardAt=0, welcomedAt=0;
  function controls(){
    dialog.dataset.connected=String(joined);
    el('join').disabled=!!socket || connecting;
    el('join').hidden=joined;
    el('leave').hidden=!socket && !retryTimer;
    el('logout').hidden=!account.profile;
    el('wallet').textContent=account.profile ? 'Online cash $'+account.profile.balance.toLocaleString('en-US') : '';
    el('actions').hidden=!joined;el('badge').textContent=joined?online+' ONLINE':'OFFLINE';
  }
  function clearPeers(){
    doors.clear();
    for(const p of peers.values())removePeer(p);
    peers.clear();walkers.length=0;bodies.length=0;targets.length=0;roster.clear();showOnMap([]);
  }
  function reset(message){
    if(gate!==null)route(null,SPRINT[gate]);
    decorSent='';slainSent=false;serverTimeAt=0;city.disconnect();designs.clear();motion.clear();conditions.clear();elsewhere.clear();host=0;id=0;publishedAt=-Infinity;
    kitchenHands.clear();clearPeers();offline();joined=false;pickup=false;slices=false;onPickup?.({court:null});onSlice?.({disconnected:true});socket=null;gate=null;best='';space=null;
    resetSignal();el('status').textContent=message;el('race').textContent=startSprint;controls();
  }
  function settle(){clearTimeout(retryTimer);retryTimer=null;attempt=0;}
  function leave(){
    const previous=socket;
    settle();reset('Offline');previous?.close(1000,'Left lobby');
  }
  // Rejoin after a drop. `ending` is what to say if every attempt fails.
  function lost(detail,ending='Disconnected from the public lobby. Select Join to reconnect.'){
    if(attempt>=RETRY_MS.length){
      settle();reset(ending);announce('Online lobby disconnected · open the map to rejoin');return;
    }
    if(!attempt)announce('Online connection lost · reconnecting…');
    const delay=RETRY_MS[attempt++];
    reset('Connection lost'+detail+' · reconnecting…');
    retryTimer=setTimeout(()=>{retryTimer=null;controls();void join(false,true);},delay);
    controls();
  }
  async function join(closeOnWelcome = false, signedIn = false){
    if(socket || connecting)return;
    clearTimeout(retryTimer);retryTimer=null;
    connecting=true;controls();
    try {
      if(!signedIn && !await account.enter())return;
      el('status').textContent=attempt?'Reconnecting to the public lobby…':'Joining the public lobby…';
      const {url,ticket}=await account.join();
      socket=new WebSocket(url,[PROTOCOL,'cj-ticket.'+ticket]);
    } catch(error) {
      // A restarting lobby is unreachable or answers 502 for a few seconds.
      if(attempt && (!error.status || error.status>=500 || error.status===429))lost('');
      else{settle();reset(error.status ? error.message : 'Could not reach the public lobby. Try again.');}
      return;
    } finally {connecting=false;controls();}
    const conn=socket;controls();el('status').textContent='Connecting…';
    const timeout=setTimeout(()=>{if(socket===conn&&!joined)conn.close();},10000);
    conn.onmessage=event=>{
      if(conn!==socket)return;
      heardAt=performance.now();
      let m;try{m=JSON.parse(event.data);}catch{return conn.close(1002,'Invalid lobby message');}
      if(!m || typeof m!=='object')return;
      if(m.type==='welcome' && typeof m.name==='string'){
        clearTimeout(timeout);joined=true;pickup=m.pickup===true;slices=m.pizzaShift===2;id=m.id;me=m.name;assignedTint=(m.id-1)%COLOURS.length;capacity=m.capacity;online=1;lastSent=-Infinity;controls();
        welcomedAt=heardAt;
        // `attempt` clears once this session has lasted, so a lobby that keeps closing it is not rejoined forever.
        if(attempt)announce('Reconnected to the online lobby · '+m.name);
        el('status').textContent='Connected as '+me;
        if (closeOnWelcome && dialog.open) {
          dialog.close();
          announce('Connected to the online lobby · ' + me);
        }
        onJoined?.();
      }else if(joined && m.type==='pizzaShift'){
        if(!m.error){
          kitchenHands.clear();
          for(const t of m.state?.tickets||[])if(t.holder!=null)kitchenHands.set(t.holder,pieModel(t));
        }
        onSlice?.(m);
      }else if(joined && m.type==='pizzaPay' && Number.isSafeInteger(m.balance)){
        account.updateBalance(m.balance);controls();
      }else if(joined && m.type==='pickup'){
        onPickup?.(m);
      }else if(joined && m.type==='news' && Array.isArray(m.items)){
        for(const item of m.items.slice(0,64)){
          if(!Array.isArray(item))continue;
          const [kind,who,name,tint,detail]=item;
          if(!Object.hasOwn(NEWS,kind) || typeof name!=='string' || name.length>32 || !COLOURS[tint])continue;
          // What this player did is not news to them, except whom they killed.
          if(who===id && kind!=='killed')continue;
          const text=NEWS[kind](who===id?'You':name,detail);
          if(text && who===id)combat?.killed(detail,[...peers.values()].find(p=>p.body?.name===detail)?.body);
          if(text)feed.add(text,hex(tint));
        }
      }else if(joined && m.type==='appearance'){
        designs.set(m.id,m.design);peers.get(m.id)?.character.dress(m.design);
      }else if(joined && m.type==='city' && m.space===space){
        if(m.host!==host){city.release(m.host===id);host=m.host;publishedAt=-Infinity;}
        seconds=m.seconds;serverTimeAt=performance.now();
        // How far the lobby has brought the bus timetable forward for everyone.
        transit=Number.isFinite(m.transit) && m.transit>=0?m.transit:0;
        motion.clear();
        for(const [peer,pose,ride,status,seat,craft,,armed,door,phone,,bicycle] of m.motion){
          const aboard=!ride && validBerth(craft)?craft:null;
          motion.set(peer,{pose,ride,bicycle,seat:validSeat(seat)?seat:null,craft:aboard,armed:armed===1,door:validDoor(door)?door:null,phone:validPhone(phone)?phone:0});
          if(aboard?.length===11)city.transport?.pilot(peer,aboard);
          const condition=status===1 || status===2?status:0;
          if((conditions.get(peer)||0)!==condition){
            conditions.set(peer,condition);
            const known=peers.get(peer);
            if(known)showCondition(known,condition);
          }
        }
        // The cars other players' games move: the one each drives or rides in, and a cab on its way to them.
        city.drivers(m.motion.flatMap(row=>[row[2],row[6]].filter(Boolean)));
        // Whose car it is, so that whoever it runs down knows who did it.
        for(const row of m.motion){
          const ride=row[2]||row[6],car=ride && city.car(ride[0]);
          if(!car || !car.onlineDriver)continue;
          car.onlineDriverId=row[0];
          if(car.chauffeured)city.cabInfo(car,row[0],validCabRow(row[10])?row[10]:null);
        }
      }else if(joined && m.type==='cabDestination' && typeof m.key==='string' && validCabPoint(m.point) &&
          typeof m.from==='string' && m.from.length<=32){
        onDestination?.(m.key,{x:m.point[0],z:m.point[1],name:m.point[2]},m.from);
      }else if(joined && m.type==='contact' && host===id && m.space===space){
        city.contact(m.event,m.source);
      }else if(joined && m.type==='decor' && m.space===space && Array.isArray(m.rows)){
        // The home this player is visiting, as the friend who holds it furnished it.
        decor?.show(m.rows);
      }else if(joined && m.type==='hit' && Number.isSafeInteger(m.from) && typeof m.name==='string' && m.name.length<=32 &&
          (m.kind==='shot' || m.kind==='strike') && Number.isFinite(m.x) && Number.isFinite(m.z)){
        // Another player's round or blow landed on this one.
        combat?.struck(m);
      }else if(joined && m.type==='fire' && Array.isArray(m.row) && m.row.length===6 && m.row.every(Number.isFinite)){
        combat?.heard(m.from,m.row);
      }else if(joined && m.type==='seatChange' && validSeat(m.asked) &&
          (m.seat===null || validSeat(m.seat) && m.seat[0]===m.asked[0])){
        city.seatChange(m.asked,m.seat);
      }else if(joined && m.type==='occupied'){
        if(!onOccupied?.(m.car))city.denyDrive(m.car);
      }else if(joined && m.type==='crafts' && Array.isArray(m.rows)){
        // A craft this player just stepped out of can still carry their name for a moment.
        city.transport?.roster(m.rows.map(row=>Array.isArray(row) && row[0]===id?[0,...row.slice(1)]:row));
      }else if(joined && m.type==='craftTaken' && typeof m.craft==='string'){
        city.transport?.taken(m.craft,Number.isSafeInteger(m.pilot)?m.pilot:0,m.row);
      }else if(joined && m.type==='bump' && Number.isFinite(m.x) && Number.isFinite(m.z) && Math.hypot(m.x,m.z)<=12){
        city.bump(m.x,m.z,m.fall===true);
      }else if(joined && m.type==='scene' && m.space===space && m.host!==id){
        if(host!==m.host){city.release();host=m.host;}
        city.receive(m.frame);
      }else if(joined && m.type==='roster' && Array.isArray(m.players)){
        elsewhere.clear();
        for(const row of m.players.slice(0,MAX_ROSTER))if(validPlace(row) && row[0]!==id)
          elsewhere.set(row[0],{name:row[1],x:row[2],z:row[3],signal:-1,colour:hex(row[4])});
      }else if(joined && m.type==='snapshot' && Array.isArray(m.near)){
        online=m.online;best=m.best?.ms?m.best.name+' · '+(m.best.ms/1000).toFixed(1)+' s':'';
        const active=new Set();
        for(const row of (m.space===undefined || m.space===space ? m.near.slice(0,MAX_NEARBY) : [])){
          if(!validPeer(row))continue;
          const [id,,x,y,z,angle,mode,tint,signal]=row;
          let p=peers.get(id);
          if(!p || p.mode!==mode || p.tint!==tint){
            if(p)removePeer(p);
            p=createPeer(row,scene,layers,getShop,combat?.gun);peers.set(id,p);
            if(designs.has(id))p.character.dress(designs.get(id));
            showCondition(p,conditions.get(id)||0);
          }
          p.moving=Math.hypot(x-p.x,z-p.z)>.03;
          if(Math.hypot(x-p.x,z-p.z)>16)p.group.position.set(x,y,z);
          if(signal!==p.signal && signal!==-1)feed.add(p.name+' · '+SIGNALS[signal],p.colour);
          Object.assign(p,{x,y,z,angle,signal});active.add(id);
        }
        for(const [id,p] of peers)if(!active.has(id)){removePeer(p);peers.delete(id);}
        for(const key of designs.keys())if(!active.has(key))designs.delete(key);
        for(const key of conditions.keys())if(!active.has(key))conditions.delete(key);
        walkers.length=0;
        // Someone riding in a car is carried by it. Traffic gives way to the car, not to a walker inside it.
        for(const [key,p] of peers)if((p.mode===0 || p.mode>=4) && !riding(key))walkers.push(p);
        showOnMap([...everyone().values()].map(p=>({name:p.name,x:p.x,z:p.z,colour:p.colour})));
        const summary=online+' / '+capacity+' online · '+me+(best?' · Best sprint '+best:'');
        if(el('status').textContent!==summary){el('status').textContent=summary;controls();}
        if(dialog.open)roster.update(everyone(),sample());
      }else if(joined && m.type==='race'){
        const previous=SPRINT[gate];
        gate=Number.isInteger(m.gate) && SPRINT[m.gate]?m.gate:null;
        el('race').textContent=gate===null?startSprint:'Leave sprint';
        if(gate===null && previous)route(null,previous);
        if(m.interrupted)announce('Sprint ended · keep to the course');
        if(gate!==null){route(SPRINT[gate]);announce('Broadway sprint · '+SPRINT[gate].name);}
      }else if(joined && m.type==='finish' && Number.isFinite(m.ms)){
        if(gate!==null)route(null,SPRINT[gate]);
        gate=null;el('race').textContent=startSprint;if(Number.isSafeInteger(m.balance)){account.updateBalance(m.balance);controls();}
        announce('Sprint finished in '+(m.ms/1000).toFixed(1)+' s'+(Number.isSafeInteger(m.balance)?' · +$'+SPRINT_REWARD.toLocaleString('en-US'):''));

      }
    };
    conn.onerror=()=>{if(conn===socket)el('status').textContent='Could not reach the lobby.';};
    conn.onclose=event=>{
      clearTimeout(timeout);
      if(conn!==socket)return;
      const refused=({4401:'Sign in again to join.',4409:'Your account is already playing on another device.',
        4413:'The public lobby is full. Try joining again shortly.'})[event.code];
      // The lobby holds a dropped session for a few seconds, and answers its owner 4409 until it lets go.
      const mine=event.code===4409 && attempt>0;
      if(refused && !mine){settle();reset(refused);return;}
      if(!joined && !attempt){reset('Disconnected from the public lobby. Select Join to reconnect.');return;}
      // Say why, so a repeated drop can be told apart from a poor connection.
      lost(event.reason?' · '+event.reason:' (code '+event.code+')',refused);
    };
  }
  el('join').onclick=()=>join(true);
  for(const mode of ['outfit','rebuild'])el(mode).onclick=async()=>{await account.enter(mode);controls();};
  el('logout').onclick=async()=>{
    try{await account.logout();leave();controls();}catch{el('status').textContent='Could not sign out. Try again.';}
  };el('leave').onclick=leave;
  el('meet').onclick=()=>{dialog.close();travel(RENDEZVOUS);};
  el('race').onclick=()=>{if(joined)socket.send(JSON.stringify([gate===null?'sprint':'cancel']));};
  el('signal').onclick=()=>{
    if(!joined || socket?.readyState!==WebSocket.OPEN || signalTimer!==null)return;
    socket.send(JSON.stringify(['signal',Number(el('message').value)]));
    el('signal').textContent='Sent';
    signalTimer=setTimeout(resetSignal,1600);
  };
  for(const [i,name] of SIGNALS.entries())el('message').add(new Option(name,String(i)));
  // A hidden tab receives late. Give the lobby a moment to be heard before judging it silent.
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastSent=-Infinity;heardAt=performance.now();}});
  window.addEventListener('pagehide',leave);
  controls();
  function pad(index){
    if(index===1 || index===9){dialog.close();return true;}
    const items=[...dialog.querySelectorAll('button,input,select,#lobby-near[tabindex="0"]')].filter(item=>!item.disabled && !item.closest('[hidden]'));
    const focus=document.activeElement,at=items.indexOf(focus);
    if(index===12 || index===13){
      if(focus===el('near')){
        const top=focus.scrollTop;
        focus.scrollTop+=index===13?44:-44;
        if(focus.scrollTop!==top)return true;
      }
      items[(at+(index===13?1:-1)+items.length)%items.length]?.focus();
    }else if(focus===el('message') && (index===14 || index===15)){
      focus.selectedIndex=(focus.selectedIndex+(index===15?1:-1)+SIGNALS.length)%SIGNALS.length;
    }else if(index===0 && at>=0){
      if(focus===el('message'))focus.selectedIndex=(focus.selectedIndex+1)%SIGNALS.length;
      else focus.click();
    }
    return true;
  }
  const sendNow=message=>{if(joined && socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message));};
  return {walkers,bodies,targets,get playerId(){return id;},get joined(){return joined;},
    /** This player's round or blow landed on another: 'shot' with the way it was going and where it landed, or 'strike' with the way they faced and whether it was heavy. */
    hit(peer,kind,a,b,zone){sendNow(['hit',peer,kind,a,b,zone]);},
    /** This player fired, from the muzzle to where the round landed, for those in earshot. */
    fired(row){sendNow(['fire',row]);},
    /** Where a joint of another player's body is drawn, or nothing. */
    joint(peer,name,point){return peers.get(peer)?.character.joint(name,point) || null;},
    nameOf(peer){return peers.get(peer)?.name || elsewhere.get(peer)?.name || '';},
    /** Ask the lobby to bring the bus timetable forward by this many seconds for everyone. Returns whether it was asked. */
    skipTransit(ahead){
      if(!joined || socket?.readyState!==WebSocket.OPEN || !(ahead>0))return false;
      socket.send(JSON.stringify(['transit',Math.ceil(ahead)]));return true;
    },
    /** The lines now in the feed above the radar. */
    get news(){return feed.lines;},get supportsPickup(){return joined&&pickup;},
    passengerVehicle(peer){return motion.get(peer)?.seat?.[0];},
    /** Seats of this car that other players have taken, as [across, along] in metres. */
    seatsTaken(car){
      const taken=[];
      for(const state of motion.values())if(state.seat?.[0]===car)taken.push([state.seat[1],state.seat[2]]);
      return taken;
    },
    suggestDestination(key,place){
      if(!joined || socket?.readyState!==WebSocket.OPEN || !place)return false;
      const point=[place.x,place.z,(place.name||'Map pin').slice(0,72)];
      if(!validCabPoint(point))return false;
      socket.send(JSON.stringify(['cabDestination',key,point]));return true;
    },
    /** Tell the player who was walked into, so that their own game moves them. */
    bump(peer,vx,vz,fall){
      if(joined && socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(['bump',peer,vx,vz,fall]));
    },
    /** A craft went back to its boarding point in this game. It goes back for everyone, unless someone is flying it. */
    craftHome(craft){
      if(joined && socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(['craft','home',craft]));
    },
    get supportsSliceRush(){return joined && slices;},
    sendSlice(...command){
      if(!joined || !slices || socket?.readyState!==WebSocket.OPEN)return false;
      const local=sample();
      if(!local)return false;
      socket.send(JSON.stringify(['state',local.x,local.y,local.z,local.angle,MODES.indexOf(local.mode),local.space,assignedTint]));
      socket.send(JSON.stringify(['pizzaShift',...command]));return true;
    },
    sendPickup(command,value){
      if(!joined || !pickup || socket?.readyState!==WebSocket.OPEN)return false;
      socket.send(JSON.stringify(['pickup',command,value]));return true;
    },contact(event) {
    if(!joined || host===id || socket?.readyState!==WebSocket.OPEN)return;
    if(event[0]==='door'){
      const now=performance.now();
      if(now-doorSentAt<200)return;
      doorSentAt=now;
    }
    socket.send(JSON.stringify(['contact',host,event]));
  },async open(autoJoin = false,signedIn = false) {
    if(joined)roster.update(everyone(),sample());
    dialog.showModal();
    el(joined?'meet':'join').focus();
    if (autoJoin) {
      if(dialog.open && !socket) await join(true,signedIn);
    }
  },controls,pad,frame(now,dt,camera=null,viewportHeight=720){
    if(!joined)return;
    const clock=performance.now();
    if(attempt && clock-welcomedAt>SETTLED_MS)attempt=0;
    if(clock-heardAt>SILENCE_MS){
      // Snapshots arrive ten times a second. A silent lobby is a dead connection
      // that the browser can take minutes to report.
      const silent=socket;
      lost(' (no response)');silent.close();return;
    }
    const local=sample();
    if(!local)return;
    if(local.space!==space){clearPeers();city.release();host=0;space=local.space;}
    if(serverTimeAt)city.time(seconds+Math.max(0,now-serverTimeAt)/1000,transit);
    city.advance(dt);
    if(now-lastSent>=TICK_MS && socket.readyState===WebSocket.OPEN && socket.bufferedAmount<8192){
      lastSent=now;
      socket.send(JSON.stringify(['state',local.x,local.y,local.z,local.angle,MODES.indexOf(local.mode),space,assignedTint]));
      // In a home this player holds: how it is furnished, whenever that changes, for the friends in it.
      const furnished=decor?.mine() || null,key=furnished?space+JSON.stringify(furnished):'';
      if(key!==decorSent){decorSent=key;socket.send(JSON.stringify(['decor',furnished]));}
      const state=sampleMotion();
      // Wasted by another player: the lobby is told whose doing it was before it is told of the death.
      if(state.status===1 && !slainSent && state.slayer)socket.send(JSON.stringify(['slain',state.slayer]));
      slainSent=state.status===1;
      const report=['motion',state.pose,state.ride,state.awake,state.heat,state.status||0,state.seat||null,state.craft||null,state.cab||null,state.armed?1:0];
      if(state.bicycle)report.push(null,0,null,bicycleRow(state.bicycle));
      else if(validCabRow(state.trip))report.push(null,0,state.trip);
      else if(state.door)report.push(state.door);
      else if(validPhone(state.phone))report.push(null,state.phone);
      socket.send(JSON.stringify(report));
      if(host===id && now-publishedAt>=SCENE_INTERVAL){
        publishedAt=now;socket.send(JSON.stringify(['scene',city.capture()]));
      }
    }
    const f=1-Math.exp(-dt*17);
    // A non-attenuating sprite uses view units. Keep the rendered label
    // about 25 CSS pixels tall across different cameras and screen sizes.
    const tagSize=50/(Math.max(1,viewportHeight)*(camera?.projectionMatrix.elements[5]||2));
    const eye=camera?.position||local;
    bodies.length=0;targets.length=0;
    for(const [peerId,p] of peers){
      const pos=p.group.position, state=motion.get(peerId);
      if(state?.door && p.mode===0)doors.reach(city.car(state.door[0]),p,state.door);
      // A driver or passenger is drawn in the car as this game shows it, never trailing behind it.
      const carId=state?.ride?.[0] ?? state?.seat?.[0], car=carId==null?null:city.car(carId);
      // The same for an aircraft, a boat or a bike, with whoever is inside one left undrawn.
      const craft=state?.craft?city.transport?.craft(state.craft[0]):null;
      const inside=Boolean(craft) && !OPEN_CRAFT.includes(craft.home.type);
      let turn=0;
      if(car){
        pos.set(car.x,Number.isFinite(car.y)?car.y:p.y,car.z);
        p.figure.rotation.y=car.angle;turn=car.angle-p.angle;
      }else if(craft){
        // Whoever rides behind on a motorcycle sits further back than its rider.
        const back=state.craft.length===1 && craft.home.type==='motorcycle'?.62:0;
        pos.set(craft.x-Math.sin(craft.angle)*back,Number.isFinite(craft.y)?craft.y:p.y,craft.z-Math.cos(craft.angle)*back);
        p.figure.rotation.y=craft.angle;turn=craft.angle-p.angle;
      }else{
        const before=pos.x,beforeZ=pos.z;
        pos.x+=(p.x-pos.x)*f;pos.y+=(p.y-pos.y)*f;pos.z+=(p.z-pos.z)*f;
        const delta=p.angle-p.figure.rotation.y;p.figure.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*f;
        if(p.mode===0 && !state?.seat && !state?.craft){
          const body=p.body;
          body.speed=dt>0?Math.hypot(pos.x-before,pos.z-beforeZ)/dt:0;
          body.x=pos.x;body.y=pos.y;body.z=pos.z;body.heading=p.figure.rotation.y;
          bodies.push(body);
        }
      }
      p.group.visible=local.visible;
      const distance=Math.hypot(pos.x-eye.x,pos.y-eye.y,pos.z-eye.z);
      placeTag(p.tag,tagSize,distance,state?.seat);
      // The name stays readable above a craft with someone inside it, a passenger's a line above the pilot's.
      if(inside)p.tag.position.y=(craft.spec.eye?.[0]||2)+2.6+(state.craft.length===1?tagSize*distance*1.08:0);
      p.figure.visible=!(p.mode>=1 && p.mode<=3 && state?.ride);
      const bicycle=p.figure.userData.bicycle?.draw(state?.bicycle,f);
      p.character.frame(state?.pose,p.figure.rotation.y,f,now,pickupShirt?.(peerId),turn,inside,state?.phone,bicycle);
      p.character.arm(Boolean(state?.armed) && !craft);
      if(!inside && p.group.visible && !conditions.get(peerId)){
        // In a seat the body is wherever the car or the bike has it, and is hit only where it is drawn.
        const body=p.body;
        if(car || craft || p.mode!==0 || state?.seat){body.x=pos.x;body.y=pos.y;body.z=pos.z;body.heading=p.figure.rotation.y;}
        body.seated=Boolean(car || craft);
        targets.push(body);
      }
      const key=kitchenHands.get(peerId);
      if(key!==p.pie?.userData.key){
        p.pie?.removeFromParent();p.pie=null;
        if(key){
          p.pie=pies.sample(key);p.pie.userData.key=key;
          p.pie.traverse(c=>layers.forEach(layer=>c.layers.enable(layer)));p.group.add(p.pie);
        }
      }
      if(p.pie)p.character.placeCarry(p.pie,p.figure.rotation.y);
    }
    doors.step(dt);
  }};
}
