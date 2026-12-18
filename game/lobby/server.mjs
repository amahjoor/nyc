import {openAccounts, accountRoutes} from './accounts.mjs';
import {accountMailer} from './account-mail.mjs';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createPickupSessions} from './pickup-sessions.mjs';
import {createSliceSessions} from './slice-sessions.mjs';
import {pathToFileURL} from 'node:url';
import {WebSocketServer, WebSocket} from 'ws';
import {validBicycle,LEGACY_PROTOCOL,PROTOCOL,TICK_MS,RADIUS,MAX_NEARBY,MAX_ROSTER,ROSTER_TICKS,MODES,SIGNALS,SPRINT,SPRINT_REWARD,COLOURS} from '../dist/lobby-protocol.js';

import {validPhone} from '../dist/phone-pages.js';
import { cabRowFor, visibleCab, suggestionTarget } from '../dist/cab-share.js';
import { claimSeat } from '../dist/car-seats.js';
import { SCENE_INTERVAL, SCENE_RADIUS, validCar, validScene, validPane, validSeat, validCraft, validAboard, validDecor, validDoor } from '../dist/shared-scene.js';

const {courts}=JSON.parse(readFileSync(new URL('../dist/courts.json',import.meta.url)));

const streets = ['Canal','Mulberry','Vestry','Bleecker','Mercer','Orchard','Prince','Bowery'];
const gridKey = (x,z) => Math.floor(x/RADIUS)+','+Math.floor(z/RADIUS);
const send = (socket, message) => socket.send(JSON.stringify(message));
const bounded = (value,limit) => Number.isFinite(value) && Math.abs(value)<=limit;
const withinGate = (p, gate) => p.space==='street' && Math.hypot(p.x-gate.x,p.z-gate.z)<17;
// A stalled connection delivers its backlog at once. Budget sixty messages a
// second and bank five seconds of them, so a network pause is never a kick.
const RATE = 60, BURST = 300, FLOOD = 1200;
// A playing client reports ten times a second. Silence this long means the
// tab is hidden or the connection is gone, and its owner may sign in again.
const STALE_MS = 3000;
// The city has a few dozen aircraft, boats and bikes to board. Remember where this many were left.
const MAX_CRAFTS = 64;
// Players can hurt each other. A round carries the pistol's 70 metres and a little more for what the two games
// disagree on; a blow needs arm's length. Someone just back from hospital cannot be hurt for a few seconds,
// unless they start it.
const SHOT_REACH = 90, STRIKE_REACH = 4, SHOT_GAP_MS = 140, STRIKE_GAP_MS = 300, HEARD = 220, SAFE_MS = 10000;

export function createLobby({limit=512, origins=null, accounts=null, accountOrigins=new Set(), clock=()=>performance.now(), staleMs=STALE_MS}={}) {
  if (!Number.isInteger(limit) || limit<1 || limit>4096) throw Error('Capacity must be 1–4096');
  // What the whole lobby is told as it happens: who came and went, who was wasted or busted, who took
  // which craft, who is riding with whom, a court game starting, a sprint finished.
  const news = [], leaving = new Map();
  const tell = (kind,p,detail='') => { if(news.length<64)news.push([kind,p.id,p.name,p.tint,detail]); };
  const players = new Map(), pickup=createPickupSessions(courts,send,(player,sport)=>tell('court',player,sport));
  const slices=createSliceSessions({send,accounts,players});
  let sliceClock=clock();
  let pickupClock=clock();
  const pickupTimer=setInterval(()=>{
    const now=clock();pickup.advance((now-pickupClock)/1000,Date.now());pickupClock=now;
  },1000/60);
  accounts?.onRevoke(id=>{
    for(const p of players.values())if(p.account===id)p.ws.close(4401,'Session ended');
  });
  const startedAt=clock();
  let nextId = 1, best = null, ticks = 0, decorSerial = 0;
  // Seconds the bus and subway timetables have been brought forward, for everyone, by players picking a departure.
  let transit = 0;
  // Each craft that has left its boarding point: where it is, and who has the controls.
  const crafts = new Map();
  function letGo(p) {
    const held=p.craft && crafts.get(p.craft[0]);
    if(held?.pilot===p.id){
      // Left to itself it neither flies on nor drifts.
      const row=[...held.row];row[7]=row[8]=0;
      held.row=row;held.pilot=0;
    }
    p.craft=null;
  }
  /** `craft` is where the pilot has it, or only its name from someone riding along. */
  function fly(p,craft) {
    const row=craft?.length===11 ? craft : null;
    if(p.craft && p.craft[0]!==row?.[0])letGo(p);
    const rode=p.aboard?.[0];
    p.aboard=null;
    if(!row){
      if(craft && crafts.has(craft[0])){
        p.aboard=craft;
        const pilot=players.get(crafts.get(craft[0]).pilot);
        if(craft[0]!==rode && pilot && pilot!==p)tell('with',p,pilot.name);
      }
      p.craftRefused=null;return;
    }
    if(Math.hypot(row[1]-p.x,row[3]-p.z)>80)return;
    const held=crafts.get(row[0]);
    const pilot=held?.pilot && held.pilot!==p.id && players.has(held.pilot) ? held.pilot : 0;
    // A game that has not yet heard where a craft went still shows it at its boarding point.
    const elsewhere=held && held.pilot!==p.id && Math.hypot(row[1]-held.row[1],row[3]-held.row[3])>80;
    if(pilot || elsewhere){
      if(p.craftRefused!==row[0])send(p.ws,{type:'craftTaken',craft:row[0],pilot,row:held.row});
      p.craftRefused=row[0];return;
    }
    if(!held && crafts.size>=MAX_CRAFTS)return;
    if(held?.pilot!==p.id)tell('craft',p,row[0]);
    crafts.set(row[0],{row,pilot:p.id});p.craft=row;p.craftRefused=null;
  }
  const aloft = p => {
    const row=p.craft || crafts.get(p.aboard?.[0])?.row;
    return Boolean(row) && !row[9];
  };
  const accountAPI = accounts && accountRoutes(accounts,accountOrigins,(id,profile)=>{
    for (const p of players.values()) if (p.account===id) {
      p.profile=profile.design; p.revision=profile.revision;
    }
  });
  const server = createServer((req,res)=>{
    if(accountAPI && req.url.startsWith('/account/')) return void accountAPI(req,res);
    if(req.method==='GET' && req.url==='/health'){
      res.writeHead(200,{'Content-Type':'application/json'});
      return res.end(JSON.stringify({protocol:PROTOCOL,online:players.size,capacity:limit}));
    }
    res.writeHead(404);res.end();
  });
  const sockets = new WebSocketServer({noServer:true,maxPayload:128*1024,perMessageDeflate:{threshold:1024,serverNoContextTakeover:true,clientNoContextTakeover:true,concurrencyLimit:4},
    handleProtocols:offered=>offered.has(PROTOCOL) ? PROTOCOL : offered.has(LEGACY_PROTOCOL) && LEGACY_PROTOCOL});
  server.on('upgrade',(req,socket,head)=>{
    const offered=(req.headers['sec-websocket-protocol'] || '').split(',').map(v=>v.trim());
    if(req.url!=='/lobby' || !offered.some(value=>value===PROTOCOL || value===LEGACY_PROTOCOL) ||
      (origins && !origins.has(req.headers.origin))){
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
    }
    const credential = offered.find(value=>value.startsWith('cj-ticket.'));
    const account = accounts?.redeem(credential?.slice(10));
    sockets.handleUpgrade(req,socket,head,ws=>{
      if (accounts && !account) return ws.close(4401,'Sign in to play online');
      const previous=account && [...players.values()].find(p=>p.account===account);
      if (previous) {
        if (Date.now()-previous.heardAt<staleMs) return ws.close(4409,'Account already online');
        // A dropped connection lingers until its heartbeat fails. Seat its owner now.
        depart(previous);previous.ws.close(4409,'Signed in again');
      }
      if (players.size>=limit) return ws.close(4413,'Lobby full');
      sockets.emit('connection',ws,account);
    });
  });
  function depart(p) {
    if(players.get(p.id)!==p)return;
    pickup.leave(p,false);slices.leave(p,false);letGo(p);players.delete(p.id);
    // A dropped connection that comes straight back is not news. Say so only once it has stayed away.
    if(p.seen)leaving.set(p.name,{id:p.id,name:p.name,tint:p.tint,at:Date.now()});
  }
  function raceUpdate(p) {
    if(p.gate===null)return;
    const now=clock();
    if(p.gate>0){
      const last=SPRINT[p.gate-1];
      // Allow the width of both gates and packet jitter at highway speeds.
      const distance=Math.hypot(p.x-last.x,p.z-last.z);
      if(p.space!=='street' || distance>34+80*(.25+(now-p.gateAt)/1000)){
        p.gate=null;send(p.ws,{type:'race',gate:null,interrupted:true});return;
      }
    }
    if(!withinGate(p,SPRINT[p.gate]))return;
    if(!p.gate)p.start=now;
    p.gateAt=now;
    p.gate++;
    if(p.gate===SPRINT.length){
      const ms=Math.round(now-p.start);
      p.gate=null;
      if(!best || ms<best.ms) best={name:p.name,ms};
      const balance = p.account ? accounts.reward(p.account,SPRINT_REWARD) : undefined;
      send(p.ws,{type:'finish',ms,balance});tell('sprint',p,ms);
    }else send(p.ws,{type:'race',gate:p.gate});
  }
  sockets.on('connection',(ws,account)=>{
    const id=nextId++, number=account || id, name=streets[(number-1)%streets.length]+' '+number;
    const p={ws,id,name,account,space:'',x:0,y:0,z:0,angle:0,mode:0,tint:(id-1)%COLOURS.length,
      signal:-1,signalAt:-Infinity,gate:null,alive:true,tokens:BURST,refilled:Date.now(),dropped:0,
      joinedAt:Date.now(),heardAt:Date.now(),seen:false};
    Object.assign(p,{modern:ws.protocol===PROTOCOL,host:0,scene:null,sceneAt:0,profile:null,revision:0,
      profiles:new Map(),pose:null,ride:null,seat:null,cab:null,decor:null,decorSeen:0,craft:null,aboard:null,craftRefused:null,status:0,bumpAt:0,awake:true,heat:0,lastState:0,
      armed:0,shotAt:0,strikeAt:0,fireAt:0,slainBy:0,slainAt:0,safeUntil:0,transitAt:0});
    if (account) { const saved=accounts.profile(account); p.profile=saved.design; p.revision=saved.revision; }
    players.set(id,p);
    send(ws,{type:'welcome',id,name,capacity:limit,pickup:p.modern,pizzaShift:p.modern?2:0});
    ws.on('pong',()=>{p.alive=true;p.heardAt=Date.now();});
    ws.on('error',()=>ws.terminate());
    ws.on('close',()=>depart(p));
    ws.on('message',(bytes,binary)=>{
      if(ws.readyState!==WebSocket.OPEN) return;
      const now=Date.now();
      p.heardAt=now;
      if(binary) return ws.close(1008,'Invalid input type');
      p.tokens=Math.min(BURST,p.tokens+Math.max(0,now-p.refilled)*RATE/1000);p.refilled=now;
      if(p.tokens===BURST)p.dropped=0;
      if(p.tokens<1){
        // Skip what is over budget. Only a sustained flood ends the session.
        if(++p.dropped>FLOOD) ws.close(1008,'Invalid input rate');
        return;
      }
      p.tokens--;
      let m;
      try{m=JSON.parse(bytes);}catch{return ws.close(1007,'Invalid JSON');}
      if(!Array.isArray(m)) return ws.close(1008,'Invalid message');
      if(p.modern && m[0]==='pizzaShift'){
        slices.message(p,m,now);
        if(p.sliceRoom && p.gate!==null){p.gate=null;send(ws,{type:'race',gate:null});}
      }else if(p.modern && m[0]==='pickup' && !p.sliceRoom){
        pickup.message(p,m,now);
      }else if(m[0]==='state'){
        const [,x,y,z,angle,mode,space,tint]=m;
        if(m.length!==8 || !bounded(x,65000) || !bounded(z,65000) || !bounded(y,2500) ||
          !bounded(angle,100) || !Number.isInteger(mode) || !MODES[mode] ||
          !Number.isInteger(tint) || tint<0 || tint>=COLOURS.length ||
          typeof space!=='string' || !/^[a-z0-9:,._/-]{1,80}$/i.test(space)) return ws.close(1008,'Invalid position');
        if(p.space!==space || Math.hypot(p.x-x,p.z-z)>SCENE_RADIUS){
          p.host=0;p.scene=null;p.lastScene=0;p.ride=null;p.seat=null;p.cab=null;p.cabInfo=null;p.door=null;p.phone=0;
          // What they said of a home belongs to that home, and what they were shown of one to the last one they stood in.
          if(p.space!==space){p.decor=null;p.decorSeen=0;}
        }
        const arriving=!p.seen;
        Object.assign(p,{x,y,z,angle,mode,space,tint,seen:true});
        if(arriving && !leaving.delete(p.name))tell('joined',p);
        p.lastState=now;
        if(p.pickup && (p.space!=='street' || p.mode!==0))pickup.leave(p);
        raceUpdate(p);
      }else if(!account && p.modern && m[0]==='appearance'){
        if (!m[1] || m[1].v!==2 || bytes.length>16384 ||
            p.profile && now-p.profileAt<500) return;
        p.profile=m[1];p.profileAt=now;p.revision++;
      }else if(p.modern && m[0]==='motion'){
        // Status is 1 while wasted and 2 while busted. Earlier clients send neither it, a seat nor a craft.
        const [,pose,ride,awake,heat,status=0,seat=null,craft=null,cab=null,armed=0,door,phone,trip,bicycle]=m;
        if (pose!==null && !(Array.isArray(pose) && pose.length===8 &&
          pose.slice(0,7).every(n=>bounded(n,10)) && typeof pose[7]==='string' &&
          pose[7].length<=1024 && pose[7].length%4===0 && /^[A-Za-z0-9+/]+={0,2}$/.test(pose[7]))) return;
        if (ride!==null && (!validCar(ride) || Math.hypot(ride[2]-p.x,ride[4]-p.z)>15))return;
        if (seat!==null && !validSeat(seat))return;
        if (craft!==null && !validCraft(craft) && !validAboard(craft))return;
        const occupied=ride && [...players.values()].some(other=>other!==p && other.space===p.space &&
          other.ride?.[0]===ride[0] && Math.hypot(other.x-p.x,other.z-p.z)<=SCENE_RADIUS);
        if(occupied && !p.rejected)send(ws,{type:'occupied',car:ride[0]});
        p.rejected=occupied;
        p.pose=pose;p.ride=occupied?null:ride;p.awake=awake===true;p.heat=bounded(heat,100)?heat:0;
        const condition=status===1 || status===2?status:0, sat=p.seat?.[0];
        if(condition && condition!==p.status){
          // Wasted by another player is their doing, and is said so.
          const killer=condition===1 && now-p.slainAt<6000 ? players.get(p.slainBy) : null;
          if(killer)tell('killed',killer,p.name);else tell(condition===1?'wasted':'busted',p);
        }else if(!condition && p.status===1)p.safeUntil=now+SAFE_MS;
        // Whether the pistol is in their hand, for the others to see.
        p.armed=armed===1?1:0;
        // Someone riding in a cab they booked reports the cab and their seat in it.
        p.status=condition;
        const request=seat && !condition && !occupied && !craft && p.space==='street' &&
          (!ride || ride[0]===seat[0] && ride[1]==='taxi' && (ride[13]&32))?seat:null;
        p.seat=request?claimSeat(p,request,players,now):null;
        if(request && (!p.seat || p.seat[1]!==request[1] || p.seat[2]!==request[2])){
          // Bind a correction to the original car and door. A late reply
          // must not move someone who has already left or changed seats.
          if(now-(p.seatCorrectionAt??-Infinity)>300){
            send(ws,{type:'seatChange',asked:request,seat:p.seat});
            p.seatCorrectionAt=now;
          }
        }
        p.door=p.mode===0 && p.space==='street' && !ride && !seat && !craft && !condition && validDoor(door) ? door : null;
        if(p.door)p.doorAt=now;
        // Only the public app category can cross to a nearby avatar.
        p.phone=p.mode===0 && pose && !condition && !p.door && !p.armed && !ride && !seat && !craft && validPhone(phone)?phone:0;
        if(p.phone)p.phoneAt=now;
        p.bicycle=p.mode===4 && p.space==='street' && !condition && !ride && !seat && !craft &&
          validBicycle(bicycle)?bicycle:null;
        if(p.seat && p.seat[0]!==sat){
          const driver=[...players.values()].find(other=>other!==p && other.space===p.space && other.ride?.[0]===p.seat[0]);
          if(driver)tell('with',p,driver.name);
        }
        fly(p,ride?null:craft);
        // A cab the player has booked, on its way to them or waiting: theirs to move, though they are not in it.
        p.cab=cab!==null && !ride && validCar(cab) && Math.hypot(cab[2]-p.x,cab[4]-p.z)<=400?cab:null;
        p.cabInfo=cabRowFor(p,trip);
      }else if(p.modern && m[0]==='cabDestination' && m.length===3){
        const owner=suggestionTarget(p,m[1],m[2],players,now);
        if(owner)send(owner.ws,{type:'cabDestination',key:m[1],point:m[2],from:p.name});
      }else if(p.modern && m[0]==='decor' && m.length===2){
        // The player is in a home they hold and says how it is furnished, for the friends in it with them.
        if(m[1]===null)p.decor=null;
        else if(validDecor(m[1]) && p.space.startsWith('room/home-') && bytes.length<=24000)p.decor={space:p.space,rows:m[1],serial:++decorSerial};
      }else if(p.modern && m[0]==='craft' && m[1]==='home' && m.length===3){
        // A craft goes back to its boarding point for everyone, unless another player has the controls.
        const held=crafts.get(m[2]);
        if(held && (!held.pilot || held.pilot===p.id || !players.has(held.pilot))){
          crafts.delete(m[2]);
          for(const other of players.values()){
            if(other.craft?.[0]===m[2])other.craft=null;
            if(other.aboard?.[0]===m[2])other.aboard=null;
          }
        }
      }else if(p.modern && m[0]==='hit' && m.length===6){
        // One player shot or struck another. Whoever was hit takes it in their own game. A shot gives the way the
        // round was going and where it landed; a blow the way the attacker faced and whether it was a heavy one.
        const [,target,kind,a,b,zone]=m, other=players.get(target), shot=kind==='shot';
        if(!other || other===p || !other.modern || other.space!==p.space || p.status || other.status ||
          p.pickup || other.pickup || p.sliceRoom || other.sliceRoom)return;
        if(shot){
          if(!bounded(a,1) || !bounded(b,1) || !['head','torso','legs'].includes(zone) || now-p.shotAt<SHOT_GAP_MS ||
            Math.hypot(other.x-p.x,other.z-p.z)>SHOT_REACH)return;
          p.shotAt=now;
        }else{
          if(kind!=='strike' || !bounded(a,100) || (b!==0 && b!==1) || zone!=='' || now-p.strikeAt<STRIKE_GAP_MS ||
            Math.hypot(other.x-p.x,other.z-p.z)>STRIKE_REACH)return;
          p.strikeAt=now;
        }
        p.safeUntil=0;
        if(other.safeUntil>now)return;
        send(other.ws,{type:'hit',from:p.id,name:p.name,kind,x:a,z:b,zone});
      }else if(p.modern && m[0]==='fire' && m.length===2){
        // A shot, from the muzzle to where it landed: the players in earshot hear it and see the flash.
        const row=m[1];
        if(!Array.isArray(row) || row.length!==6 || !row.every(v=>bounded(v,65000)) || now-p.fireAt<SHOT_GAP_MS || p.status ||
          Math.hypot(row[0]-p.x,row[2]-p.z)>8 || Math.hypot(row[3]-row[0],row[4]-row[1],row[5]-row[2])>SHOT_REACH)return;
        p.fireAt=now;p.safeUntil=0;
        const heard=JSON.stringify({type:'fire',from:p.id,row});
        for(const other of players.values())if(other!==p && other.modern && other.space===p.space &&
          Math.hypot(other.x-p.x,other.z-p.z)<=HEARD && other.ws.readyState===WebSocket.OPEN)other.ws.send(heard);
      }else if(p.modern && m[0]==='transit' && m.length===2){
        // A player at a stop chose a departure. Nobody waits out a timetable: it comes forward for the whole lobby.
        if(!Number.isFinite(m[1]) || m[1]<=0 || m[1]>7*86400 || now-p.transitAt<1500 || p.space!=='street')return;
        p.transitAt=now;transit+=Math.ceil(m[1]);
      }else if(p.modern && m[0]==='slain' && m.length===2){
        // Sent just before the player says they are wasted: whose shot, blow or car it was.
        const killer=players.get(m[1]);
        if(killer && killer!==p && killer.space===p.space && Math.hypot(killer.x-p.x,killer.z-p.z)<=400){p.slainBy=killer.id;p.slainAt=now;}
      }else if(p.modern && m[0]==='bump'){
        // One player walked into another. The one who was hit moves their own body.
        const [,target,x,z,fall]=m, other=players.get(target);
        if(m.length!==5 || !other || other===p || !other.modern || other.space!==p.space || now-p.bumpAt<400 ||
          Math.hypot(other.x-p.x,other.z-p.z)>4 || !bounded(x,8) || !bounded(z,8) || typeof fall!=='boolean')return;
        p.bumpAt=now;send(other.ws,{type:'bump',from:p.id,x,z,fall});
      }else if(p.modern && m[0]==='scene' && p.host===p.id && now-p.sceneAt>=SCENE_INTERVAL*.75){
        if (!validScene(m[1]))return;
        p.scene=m[1];p.sceneAt=now;
      }else if(p.modern && m[0]==='contact' && m[1]===p.host && p.host!==p.id){
        const h=players.get(p.host), e=m[2];
        if(!h || h.space!==p.space || !Array.isArray(e) || e.length!==5)return;
        const [kind,key,x,z,zone]=e;
        const ok=kind==='prop'?typeof key==='string' && key.length<=96 && bounded(x,100) && bounded(z,100) &&
          Array.isArray(zone) && zone.length===3 && bounded(zone[0],1) && bounded(zone[1],1) && typeof zone[2]==='boolean':
          kind==='glass'?typeof key==='string' && key.length<=96 && validPane(zone) && x===0 && z===0:
          kind==='window'?typeof key==='string' && key.length<=96 && [1,2,4,8,32,64].includes(x) && bounded(z,4) && zone==='':
          kind==='door'?typeof key==='string' && key.length<=96 && bounded(x,2) && bounded(z,12) && zone==='':
          Number.isSafeInteger(key) && key>0 && (kind==='shot' && ['head','torso','legs'].includes(zone) && bounded(x,1) && bounded(z,1) ||
          kind==='strike' && bounded(x,100) && z===0 && zone==='');
        if(kind==='intervene'){
          // The room owner rechecks this against the moving pedestrian.
          // Position and identity come from the lobby, never the action.
          if(p.space!=='street' || p.mode!==0 || p.status || p.armed || p.ride || p.seat || p.door || p.craft ||
            now-p.lastState>1700 || now-(p.interveneAt??-Infinity)<220 || !Number.isSafeInteger(key) || key<1 ||
            !bounded(x,1) || !bounded(z,1) || Math.abs(Math.hypot(x,z)-1)>.02 ||
            (zone!=='SHOUT' && zone!=='STOP'))return;
          p.interveneAt=now;
          send(h.ws,{type:'contact',event:e,space:p.space,source:{id:p.id,x:p.x,y:p.y,z:p.z}});
        }else if(ok){p.contactAt=now;send(h.ws,{type:'contact',event:e,space:p.space,source:{x:p.x,y:p.y,z:p.z}});}
      }else if(m[0]==='signal' && Number.isInteger(m[1]) && SIGNALS[m[1]] && now-p.signalAt>1500){
        p.signal=m[1];p.signalAt=now;
      }else if(m[0]==='sprint' && p.gate===null && !p.sliceRoom){
        p.gate=0;send(ws,{type:'race',gate:0});
      }else if(m[0]==='cancel'){
        p.gate=null;send(ws,{type:'race',gate:null});
      }
    });
  });
  const tick=setInterval(()=>{
    const stamp=clock();slices.advance(Math.max(0,stamp-sliceClock)/1000,Date.now());sliceClock=stamp;
    pickup.broadcast(players.values());
    const grid=new Map(), localLists=new Map(), now=Date.now();
    // Nearby rows carry the detail. The map also places friends who are across the city or indoors.
    const roster=++ticks%ROSTER_TICKS ? null : JSON.stringify({type:'roster',players:[...players.values()]
      .filter(p=>p.seen).slice(0,MAX_ROSTER).map(p=>[p.id,p.name,Math.round(p.x),Math.round(p.z),p.tint])});
    for(const [name,gone] of leaving)if(now-gone.at>4000){leaving.delete(name);tell('left',gone);}
    const told=news.length ? JSON.stringify({type:'news',items:news.splice(0)}) : null;
    let fleet=null;
    if(roster){
      // A craft let go of in the air with nobody left in it goes back to its boarding point.
      for(const [id,held] of crafts)if(!held.pilot && !held.row[9] && ![...players.values()].some(p=>p.aboard?.[0]===id))crafts.delete(id);
      fleet=JSON.stringify({type:'crafts',rows:[...crafts.values()].map(held=>[held.pilot,...held.row])});
    }
    const heading='{"type":"snapshot","online":'+players.size+',"best":'+JSON.stringify(best)+',"near":[';
    for(const p of players.values()) {
      if(!p.seen) continue;
      const key=gridKey(p.x,p.z);
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(p);
      p.row=JSON.stringify([p.id,p.name,Math.round(p.x*10)/10,Math.round(p.y*10)/10,Math.round(p.z*10)/10,
        Math.round(p.angle*100)/100,p.mode,p.tint,now-p.signalAt<3000?p.signal:-1]);
    }
    // Elect once per neighbourhood. An active pursuit or an unpaused client can
    // take over; late joiners otherwise keep the existing publisher.
    // Someone in the air has no street round them to share.
    const candidates=[...players.values()].filter(p=>p.modern && p.seen && p.space!=='travel' && now-p.lastState<4000 && !aloft(p));
    candidates.sort((a,b)=>Number(b.awake)-Number(a.awake) || b.heat-a.heat ||
      Number(b.host===b.id)-Number(a.host===a.id) || a.id-b.id);
    const eligible=new Set(candidates);
    for(const p of players.values())if(!eligible.has(p)){p.host=0;p.scene=null;p.lastScene=0;}
    const hosts=[];
    for(const p of candidates){
      const host=hosts.find(h=>h.space===p.space && Math.hypot(h.x-p.x,h.z-p.z)<=SCENE_RADIUS) || p;
      if(host===p)hosts.push(p);
      if(p.host!==host.id){p.scene=null;p.lastScene=0;}
      p.host=host.id;
    }
    for(const p of players.values()){
      if(p.ws.readyState!==WebSocket.OPEN || p.ws.bufferedAmount>128*1024)continue;
      const nearby=[], visible=[];
      if(p.seen && p.space!=='travel'){
        // Players on one block can share a distance ordering. The individual
        // radius check at its edge stays exact and dense crowds stay bounded.
        const bx=Math.floor(p.x/24),bz=Math.floor(p.z/24),key=p.space+':'+bx+','+bz;
        let candidates=localLists.get(key);
        if(!candidates){
          const cx=bx*24+12,cz=bz*24+12;
          candidates=[];
          for(let x=Math.floor((cx-RADIUS-12)/RADIUS);x<=Math.floor((cx+RADIUS+12)/RADIUS);x++)
            for(let z=Math.floor((cz-RADIUS-12)/RADIUS);z<=Math.floor((cz+RADIUS+12)/RADIUS);z++)
              for(const other of grid.get(x+','+z)||[])if(other.space===p.space)
                candidates.push({distance:(other.x-cx)**2+(other.z-cz)**2,other});
          candidates.sort((a,b)=>a.distance-b.distance || a.other.id-b.other.id);
          localLists.set(key,candidates);
        }
        for(const {other} of candidates){
          if(other!==p && (other.x-p.x)**2+(other.z-p.z)**2<=RADIUS**2){nearby.push(other.row);visible.push(other);}
          if(nearby.length===MAX_NEARBY)break;
        }
      }
      if(p.modern){
        const visibleIds=new Set(visible.map(other=>other.id));
        for(const id of p.profiles.keys())if(!visibleIds.has(id))p.profiles.delete(id);
        for(const other of visible)if(other.profile && p.profiles.get(other.id)!==other.revision){
          send(p.ws,{type:'appearance',id:other.id,design:other.profile});
          p.profiles.set(other.id,other.revision);
        }
        if(roster){p.ws.send(roster);p.ws.send(fleet);}
        if(told)p.ws.send(told);
        // A friend's home is shown as they furnished it, once when it changes or this player walks in.
        const furnished=p.space.startsWith('room/home-') && visible.find(other=>other.decor?.space===p.space);
        if(furnished && p.decorSeen!==furnished.decor.serial){
          send(p.ws,{type:'decor',space:p.space,rows:furnished.decor.rows});p.decorSeen=furnished.decor.serial;
        }
        const host=players.get(p.host);
        if(host?.scene && p!==host && p.space===host.space && p.lastScene!==host.sceneAt){
          send(p.ws,{type:'scene',host:host.id,space:p.space,frame:host.scene});p.lastScene=host.sceneAt;
        }
        send(p.ws,{type:'city',host:p.host,space:p.space,seconds:(clock()-startedAt)/1000,transit,
          motion:visible.filter(o=>o.modern).map(o=>{
            const row=[o.id,o.pose,o.ride,o.status,o.seat,o.craft || o.aboard,o.cab,o.armed];
            if(o.bicycle && o.mode===4)row.push(null,0,null,o.bicycle);
            else if(o.cabInfo)row.push(null,0,visibleCab(p,o));
            else if(o.door && now-o.doorAt<500)row.push(o.door);
            else if(o.phone && now-o.phoneAt<1150)row.push(null,o.phone);
            return row;
          })});
      }
      p.ws.send(heading+nearby.join(',')+'],"space":'+JSON.stringify(p.space)+'}');
    }
  },TICK_MS);
  const heartbeat=setInterval(()=>{
    for(const p of players.values()){
      if(!p.alive || !p.seen && Date.now()-p.joinedAt>30000){p.ws.terminate();continue;}
      p.alive=false;p.ws.ping();
    }
  },15000);
  return {server, async close(){
    slices.settle(Infinity);
    clearInterval(tick);clearInterval(heartbeat);clearInterval(pickupTimer);
    for(const p of players.values())p.ws.terminate();
    sockets.close();
    if(server.listening) await new Promise(resolve=>server.close(resolve));
    accounts?.close();
  }};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const devMail=process.argv.includes('--dev-mail');
  if (devMail && (process.env.PUBLIC_ORIGIN || process.env.LOBBY_ORIGINS))
    throw Error('Development email requires a localhost lobby.');
  const origins=process.env.LOBBY_ORIGINS?.split(',').map(item=>item.trim());
  const accountOrigins=new Set(['concrete://game',
    ...(!process.env.PUBLIC_ORIGIN ? ['http://localhost:5173','http://127.0.0.1:5173'] : []),
    ...(origins || []), ...(process.env.PUBLIC_ORIGIN ? [process.env.PUBLIC_ORIGIN] : [])]);
  const sendCode=devMail
    ? ({action,code})=>console.log(`Local ${action} code: ${code}`)
    : accountMailer(process.env);
  if (!sendCode) console.warn('Set RESEND_API_KEY and ACCOUNT_EMAIL_FROM to enable account email.');
  const database=devMail ? 'accounts.sqlite.dev' : process.env.ACCOUNTS_DB || 'accounts.sqlite';
  const accounts=openAccounts(database,{sendCode});
  const lobby=createLobby({accounts,accountOrigins,limit:Number(process.env.LOBBY_CAPACITY||512),origins:origins?new Set(origins):null});
  const port=devMail ? 8787 : Number(process.env.PORT||8787);
  const host=devMail ? '127.0.0.1' : process.env.HOST || '127.0.0.1';
  lobby.server.listen(port,host,()=>{
    console.log('Lobby listening',lobby.server.address());
    if (devMail) console.log('Development email codes appear in this terminal.');
  });
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>void lobby.close());
}
