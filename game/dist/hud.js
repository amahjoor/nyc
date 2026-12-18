import { tripInstruction } from './driver-work.js';
import { GUN } from './player-moves.js';
import { formatMoney } from './money.js';
import { title } from './local-search.js';
import { isAircraft } from './transport-catalog.js';
import { createControlsCard } from './controls-card.js';
import { MAX_STARS, STATUS, CLUES } from './wanted.js';
import {relationshipView} from './relationship-view.js';
import { socialPrompts } from './social-focus.js';

const $ = id => document.getElementById(id);

export class HUD {
  constructor(city) {
    this.city = city;
    this.mapPanel = $('map-panel');
    this.map = $('minimap'); this.ctx = this.map.getContext('2d');
    this.expanded = false;
    this.radarExpanded = false;
    this.lastHealth = null;
    this.gainAt = -Infinity;
    this.previous = {};
    this.controls = createControlsCard(document);
  }
  /** Bring up, or put away, the controls for what the player is doing. */
  toggleControls(device) { return this.controls.toggle(device); }
  text(id, text) { if(this.previous[id] !== text) { $(id).textContent = text; this.previous[id] = text; } }
  attachMap(gameMap) { this.gameMap = gameMap; }
  /**
   * What can be said to whoever the player has turned to (social-focus.js), listed in the corner of the screen.
   * `about` is null when nobody is focused. Returns the prompts shown, so that the keys can be acted on.
   */
  social(about) {
    const rows = about ? socialPrompts(about) : [], box = $('social-prompts');
    const bond=about?.bond;
    const title=String(about?.title||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const signature=rows.length?[title,bond?.closeness,bond?.trust,bond?.lastChange,bond?.chemistry,bond?.dating,bond?.engaged,bond?.married,bond?.tension,about.romance,
      about.change?.closeness,about.change?.trust,about.change?.chemistry,about.change?.tension,...rows.map(r=>r.key+r.label)].join('|'):'';
    if(this.focusSignature===signature)return rows;
    this.focusSignature=signature;
    const meters=bond?'<div class="bond-panel">'+relationshipView(bond,about.romance,about.change)+'</div>':'';
    const text=rows.length?'<span class="who">'+title+'</span>'+meters+rows.map(row=>'<span class="row">'+row.label+' <kbd>'+row.key+'</kbd></span>').join(''):'';
    if (this.previous['social-prompts'] !== text) { this.previous['social-prompts'] = text; if (box) { box.innerHTML = text; box.hidden = !rows.length; } }
    return rows;
  }
  exchange(sim,person,turn,audio,look){
    this.stopExchange();
    const voice=this.playerVoice??={voiceKey:'local-player'};
    Object.assign(voice,{look,x:sim.player.x,y:sim.player.y,z:sim.player.z});
    this.dialogue={person,turn,voice,since:sim.elapsed,controller:new AbortController()};
    if(turn.player){
      // A short exchange leaves the simulation running. Share the listener
      // with the gesture and attention systems without freezing the actor.
      person.conversationBeat=this.dialogue.beat={target:sim.player,elapsed:0,answering:false,mood:person.dialogueMood,
        listening:turn.result==='greets'||turn.result==='calms'};
      this.caption('You',turn.player);
      if(audio.enabled)audio.reply(voice,turn.player,undefined,this.dialogue.controller.signal);
    }
  }
  caption(speaker,line){
    const box=$('social-caption');
    if(!box)return;
    $('social-speaker').textContent=speaker;
    $('social-words').textContent=line;box.hidden=false;
  }
  stopExchange(){
    if(!this.dialogue)return;
    const {person,beat,controller}=this.dialogue;
    if(beat && person.conversationBeat===beat){
      person.conversationBeat=null;
      if(person.dialogueMood===beat.mood)delete person.dialogueMood;
    }
    controller.abort();this.dialogue=null;
    const box=$('social-caption');
    if(box)box.hidden=true;
  }
  stepExchange(sim,audio,visible){
    const d=this.dialogue;
    if(!d)return;
    const {person,turn,voice}=d,p=sim.player;
    if(!visible || person.gone || person.dead || person.out || person.reaction?.fall ||
      Math.hypot(person.x-p.x,person.z-p.z)>12){this.stopExchange();return;}
    const t=sim.elapsed-d.since;
    if(d.beat && !d.reply)d.beat.elapsed=t;
    if(d.reply){
      if(t>Math.min(6,1.5+turn.text.length*.044) && (!audio.replyingTo(person) || t>9))this.stopExchange();
      return;
    }
    voice.x=p.x;voice.z=p.z;voice.y=p.y;
    // Give the player time to speak, even with the sound off. A slow
    // speech model must never hold up the other person's answer.
    if(turn.player && (t<Math.min(2.65,.54+turn.player.length*.034) ||
      audio.enabled && audio.replyingTo(voice) && t<4.4))return;
    d.reply=true;d.since=sim.elapsed;
    if(d.beat)d.beat.answering=true;
    this.caption(turn.name,turn.text);
    audio.reply(person,turn.text,undefined,d.controller.signal);
  }
  toggleMap() {
    if (this.gameMap) { this.gameMap.toggle();this.expanded = this.gameMap.open;return; }
    this.expanded = !this.expanded;
    this.mapPanel.classList.toggle('expanded', this.expanded);
    $('map-button').setAttribute('aria-label', this.expanded ? 'Close expanded map' : 'Expand map');
    this.map.width = this.map.height = this.expanded ? 1000 : 440;
  }
  revealCash() {
    const cashDisplay = $('cash-display');
    cashDisplay.hidden = false;
    clearTimeout(this.cashTimer);
    this.cashTimer = setTimeout(() => { cashDisplay.hidden = true; }, 4000);
  }
  showStatus(balance, health = null, checking = 0) {
    this.text('hud-checking',formatMoney(checking));
    this.text('cash', formatMoney(this.infiniteMoney?Infinity:balance));
    this.cashRoll = null;
    this.revealCash();
    if (health !== null) this.showHealth(health);
    this.setRadarExpanded(health !== null);
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => this.setRadarExpanded(false), 4000);
  }
  showCashGain(cents, balance, checking = 0) {
    this.text('hud-checking',formatMoney(checking));
    const now = performance.now(), to = Math.round(balance * 100);
    const from = this.cashRoll?.to === to - cents ? this.displayedCents : to - cents;
    this.cashRoll = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? null : { from, to, start: now };
    this.gainCents = now - this.gainAt < 750 ? this.gainCents + cents : cents;
    this.gainAt = now;
    this.revealCash();
    const gain = $('cash-gain');
    this.text('cash-gain', '+' + formatMoney(this.gainCents / 100));
    gain.hidden = false;
    gain.classList.remove('fading');
    this.updateCash(balance, now);
  }
  updateCash(balance, now = performance.now()) {
    const gain = $('cash-gain');
    if (!gain.hidden) {
      const age = now - this.gainAt;
      gain.classList.toggle('fading', age >= 2600);
      gain.hidden = age >= 3000;
    }
    if ($('cash-display').hidden) return;
    let cents = Math.round(balance * 100);
    const roll = this.cashRoll;
    if (roll && roll.to === cents && now - roll.start < 500) {
      const remaining = (1 - (now - roll.start) / 500) ** 3;
      const step = (roll.to - roll.from) % 100 === 0 ? 100 : 1;
      cents -= step * Math.round((roll.to - roll.from) * remaining / step);
    } else this.cashRoll = null;
    this.displayedCents = cents;
    this.text('cash', formatMoney(this.infiniteMoney?Infinity:cents / 100));
  }
  setRadarExpanded(expanded) {
    this.radarExpanded = expanded;
    this.mapPanel.classList.toggle('radar-expanded', expanded);
  }
  updateHealth({health,ending}) {
    if(health===this.lastHealth)return;
    if(this.lastHealth===null || ending)this.lastHealth=health;
    else this.showHealth(health);
  }
  showHealth(health) {
    const display = $('health-display');
    const previous=this.lastHealth, value=health>0?Math.max(1,Math.round(health)):0;
    this.lastHealth=health;
    $('health-bar').value=health;
    this.text('health-value',String(value));
    display.classList.toggle('low',health<=25);
    display.hidden=false;
    // The bar is already at the true value on the very first visible
    // frame. Only the pale strip between the old and new values recedes.
    if(health!==previous){
      this.healthDrop?.cancel();
      if(previous>health && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
        const from='scaleX('+previous/100+')',to='scaleX('+health/100+')';
        this.healthDrop=$('health-loss').animate?.([
          {transform:from},{transform:from,offset:.26,easing:'ease-out'},{transform:to}
        ],{duration:690});
      }
    }
    clearTimeout(this.healthTimer);
    this.healthTimer = setTimeout(() => { display.hidden = true; }, 4000);
  }
  update(sim, aiming = false, cityRides = null, kitchen = null, device = 'keyboard') {
    const p=sim.player, driving=p.mode==='drive', passenger=p.mode==='passenger', mission=sim.mission;
    const ride=sim.transport?.active, flying=isAircraft(ride?.spec);
    const cycling=p.mode==='bike', skating=p.mode==='skate';
    this.controls.update(sim, flying, $('phone')?.hidden === false);
    $('touch-skate').hidden=Boolean(p.water || sim.subway || sim.room || sim.seat || sim.ending || !skating && p.mode!=='walk');
    $('touch-run').hidden=(!cycling && p.mode!=='walk') || Boolean(sim.seat || p.water);
    this.text('touch-skate',skating?'STEP OFF':'BOARD');
    $('touch-horn').hidden=!(cycling || driving) || Boolean(sim.ending || driving && sim.vehicle?.destroyed);
    $('touch-lights').hidden=!driving || Boolean(sim.ending || sim.vehicle?.destroyed);
    this.text('touch-horn',cycling?'BELL':'HORN');
    this.text('touch-brake',skating?'POP / FLICK':p.mode==='walk'?'JUMP':'BRAKE');
    $('touch-climb').hidden=!cycling&&!flying&&!p.water;
    $('touch-descend').hidden=!flying&&!p.water;
    this.text('touch-climb',cycling?'WHEELIE':p.water?'SURFACE':'CLIMB');this.text('touch-descend',p.water?'DIVE':'DESCEND');
    $('touch-climb').setAttribute('aria-label',cycling?'Hold while pedaling to wheelie':p.water?'Swim to the surface':'Climb');
    $('touch-descend').setAttribute('aria-label',p.water?'Dive':'Descend');
    const carWeapon=(p.mode==='drive' || p.mode==='passenger') && sim.weaponReady;
    const equipped=!sim.subway && (carWeapon || p.mode==='walk') && p.armed && !sim.seat && !sim.ending;
    $('touch-brake').setAttribute('aria-label',skating?'Hold to load, release to ollie or swipe to flick':p.mode==='walk'?'Jump':'Brake');
    $('touch-brake').hidden=Boolean(flying || p.water || equipped && !carWeapon || passenger);
    $('touch-fire').hidden=$('touch-aim').hidden=!equipped;
    $('touch-aim').setAttribute('aria-pressed',String(aiming));
    $('touch-reload').hidden=!equipped;
    $('touch-reload').disabled=Boolean(p.reloading>0 || !(p.rounds<GUN.rounds));
    this.infiniteMoney=sim.infiniteMoney;
    const checking=sim.bank?.checking ?? 0;
    if(this.lastChecking!==undefined && (this.lastChecking!==checking || this.lastWallet!==sim.cash))this.revealCash();
    this.lastWallet=sim.cash;
    this.lastChecking=checking;
    if(!$('cash-display').hidden)this.text('hud-checking',formatMoney(checking/100));
    this.updateCash(sim.cash);
    const body=p.water||p.cabinWater||p.move?.waterExit,air=body?.air??1;
    const submerged=Boolean(body?.depth>0 || air<.995);
    $('breath-display').hidden=Boolean(!submerged || sim.ending);
    if(submerged){
      $('breath-bar').value=Math.round(air*100);
      $('breath-display').classList.toggle('low',air<=.25);
      this.text('dive-depth',body.depth>0?Math.ceil(body.depth*3.281)+' FT':'SURFACE');
    }
    const dock=ride?.grounded && (ride.spec.kind==='boat'||ride.spec.floats) ? sim.transport.nearestLanding(p) : null;
    const dockDistance=dock ? Math.hypot(dock.berth.x-p.x,dock.berth.z-p.z) : 0;
    const sailing=sim.ferry?.ride?.ship;
    const port=sailing?.at || sim.ferry?.near();
    this.text('street-name',port?port.name:sailing?'New York Harbor':dock ? dock.place+' · '+(dockDistance < 29 ? 'DOCK' : Math.round(dockDistance)+' m') : flying ? ride.spec.name : title(sim.getStreet()));
    // The look of the stars says where things stand (wanted.js, STATUS): outlined while the police do not know who
    // they are after, dim while they have a description and no sight of the player, steady in a pursuit, flashing
    // once sight is lost, and red where the chase is over and the area is still hot. Under them is what the police
    // know the player by that is still true: each is something to change.
    const police = sim.police, stars = police.stars, status = police.status ?? (stars ? 'pursuit' : 'clear'), shown = police.shownStars ?? stars;
    const searching = Boolean(stars && police.state === 'search');
    // Stars earned and stars not: outlines while the police do not know who they are after.
    const outlined = status === 'reported' || status === 'unknown';
    const starRow = '<span class="on">' + (outlined ? '☆' : '★').repeat(shown) + '</span><span class="off">' + '☆'.repeat(MAX_STARS - shown) + '</span>';
    if (this.previous['wanted-stars'] !== starRow) { $('wanted-stars').innerHTML = starRow; this.previous['wanted-stars'] = starRow; }
    this.text('wanted-label', police.roadside?.stage==='order' ? 'STEP OUT' : police.arrest > .55 ? 'CUFFING' : police.arrest>0 ? 'IN THEIR GRIP' : police.surrendering ? 'HANDS UP' : searching && police.searchRoom ? 'POLICE INVESTIGATING' : STATUS[status].label);
    this.text('wanted-clues', (police.clues || []).map(clue => CLUES[clue]).join(' · '));
    const wanted = $('wanted');
    wanted.classList?.toggle('calm', status === 'clear');
    wanted.classList?.toggle('spotted', Boolean(stars && sim.spotted));
    wanted.classList?.toggle('searching', status === 'lost');
    for (const key of ['reported', 'unknown', 'wanted', 'heat']) wanted.classList?.toggle('is-' + key, status === key);
    const hands=$('give-up');
    if(hands){
      hands.hidden=!police.canSurrender;
      if(!hands.hidden)this.text('give-up',police.surrendering?'KEEP HANDS UP':
        device==='touch'?'HOLD TO SURRENDER':device==='pad'?'HOLD ◀ TO SURRENDER':'HOLD N TO SURRENDER');
    }
    wanted.classList?.toggle('cuffing',police.arrest>0);
    const evade = $('wanted-evade');
    if (evade?.style) evade.style.width = police.arrest>0 ? Math.round(100*police.arrest)+'%' : status === 'lost' && Number.isFinite(police.evadeTotal) && police.evadeTotal ? Math.round(100 * (1 - Math.max(0, police.evade) / police.evadeTotal)) + '%' : '0%';
    const trip=cityRides?.trip;
    const freeWheel=passenger && cityRides && sim.freeWheel?.();
    const whereTo=passenger && cityRides?.whereTo;
    $('ride-speed').hidden=!(freeWheel || whereTo || passenger && trip?.phase==='traveling' && !trip.stopping && !sim.ending);
    if (!$('ride-speed').hidden) this.text('ride-speed-label',freeWheel?'TAKE THE WHEEL':whereTo?'TELL DRIVER WHERE TO GO':trip.car.rideHurry?'ASK FOR NORMAL SPEED':'ASK DRIVER TO HURRY');
    $('touch-equip').hidden = !carWeapon && p.mode!=='walk' || Boolean(sim.seat || sim.subway);
    this.text('touch-equip',p.armed?'HOLSTER':'EQUIP');
    const board=p.board;
    const trick=skating && (board.grind ? board.grind.label || '50–50 grind' :
      board.manual ? (board.manual>0?'Manual':'Nose manual') : board.feedback>0 && board.last);
    const message=trick || (sim.noticeTime>0 && sim.notice) || '';
    this.text('toast',message);
    $('toast').classList.toggle('visible',Boolean(message));
    const active=mission.phase==='active' && mission.target;
    if(kitchen){
      for(const key of ['kicker','title','description','distance','timer'])this.text('mission-'+key,kitchen[key]);
    }else if(active) {
      this.text('mission-kicker', mission.kind==='driver'?'D RIDE · '+mission.customer.toUpperCase():mission.kind==='paper' ? 'PAPER ROUND · '+(mission.index+1)+'/'+mission.stops.length : mission.stage === 'pickup' ? 'FOOD PICKUP' : mission.meal ? 'FOOD DROP-OFF' : 'SPECIAL DELIVERY');
      this.text('mission-title', mission.target.name);
      this.text('mission-description', ['driver','courier'].includes(mission.kind)?tripInstruction(mission):mission.kind==='paper'?'Stop on foot or by bike. Press E to leave the bundle.':mission.meal ? `Stop at the marker to ${mission.stage === 'pickup' ? 'collect' : 'deliver'} the ${mission.meal.toLowerCase()}.` : 'Follow the orange marker. Slow to a stop inside the ring to make the drop.');
      this.text('mission-distance', Math.round(Math.hypot(p.x-mission.target.x,p.z-mission.target.z))+(mission.stage === 'pickup' || mission.stage === 'boarding' ? ' M TO PICKUP' : ' M TO DROP'));
      const sec=Math.max(0,Math.ceil(mission.timeLeft));
      this.text('mission-timer',Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
    } else {
      this.text('mission-kicker', mission.phase==='complete'?(mission.kind==='driver'?'RIDE COMPLETE':'DELIVERY COMPLETE'):'THE NIGHT SHIFT');
      this.text('mission-title', mission.phase==='complete'?'Another block. Another dollar.':mission.phase==='failed'?'Next one’s yours.':'Make your first drop.');
      this.text('mission-description',mission.phase==='complete'?'Your payment is in. Keep exploring or pick up another delivery.':'Find a car and take a delivery job. The city is yours to explore.');
      this.text('mission-distance','FREE ROAM'); this.text('mission-timer','NO RUSH');
    }
    $('mission-panel').classList?.toggle('idle', !kitchen && !active && mission.phase !== 'complete' && mission.phase !== 'failed');
    this.text('mission-number',kitchen?.number||String(sim.deliveries+1).padStart(2,'0'));
    if(!sim.player.inPickup)this.drawMap(sim,kitchen?.route);
  }
  drawMap(sim,workTarget=null) {
    if (this.gameMap) { this.gameMap.setCity(this.city);this.gameMap.update(sim, this.radarExpanded, workTarget);return; }
    const c=this.ctx, size=this.map.width, {bounds,roads,buildings}=this.city;
    const span=this.expanded?Math.max(bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ)*1.1:this.radarExpanded?480:240;
    const scale=size/span;
    const center=this.expanded?{x:(bounds.minX+bounds.maxX)/2,z:(bounds.minZ+bounds.maxZ)/2}:sim.player;
    const xy=(x,z)=>[(x-center.x)*scale+size/2,(z-center.z)*scale+size/2];
    c.fillStyle=this.expanded?'#263e4a':'#242c2d'; c.fillRect(0,0,size,size);
    c.save();
    if(this.expanded&&this.city.boroughs){
      if(!this.boroughMap||this.boroughMap.width!==size){
        this.boroughMap=document.createElement('canvas');this.boroughMap.width=this.boroughMap.height=size;
        const map=this.boroughMap.getContext('2d');map.fillStyle='#536460';map.strokeStyle='#84918a';map.lineWidth=1;
        for(const borough of this.city.boroughs){
          map.beginPath();
          for(const polygon of borough.polygons)for(const ring of [polygon.outer,...(polygon.holes||[])]){
            ring.forEach(([x,z],i)=>{const [px,py]=xy(x,z);i?map.lineTo(px,py):map.moveTo(px,py);});map.closePath();
          }
          map.fill('evenodd');map.stroke();
        }
        map.fillStyle='#e7e9db';map.font='bold 15px Arial';map.textAlign='center';
        for(const borough of this.city.boroughs)if(borough.label){const [x,y]=xy(borough.label.x,borough.label.z);map.fillText(borough.name.toUpperCase(),x,y);}
      }
      c.drawImage(this.boroughMap,0,0);
    }
    c.fillStyle='#465151';
    for(const b of buildings) {
      if(!b.polygon.length)continue;
      c.beginPath();
      for(const ring of [b.polygon,...(b.holes||[])]){
        ring.forEach(([x,z],i)=>{const [px,py]=xy(x,z);i?c.lineTo(px,py):c.moveTo(px,py);});c.closePath();
      }
      c.fill('evenodd');
    }
    c.strokeStyle='#6d7772';c.lineCap='round';c.lineJoin='round';
    for(const r of roads) {
      c.lineWidth=Math.max(1,r.width*scale*.53);c.beginPath();r.points.forEach(([x,z],i)=>{const [px,py]=xy(x,z);i?c.lineTo(px,py):c.moveTo(px,py);});c.stroke();
    }
    const mission=sim.mission;
    const target=workTarget || (mission.phase==='active' && mission.target);
    if(target) {
      const [tx,ty]=xy(target.x,target.z),[px,py]=xy(sim.player.x,sim.player.z);
      c.strokeStyle='#ff996b';c.lineWidth=2;c.setLineDash([5,7]);c.beginPath();c.moveTo(px,py);c.lineTo(tx,ty);c.stroke();c.setLineDash([]);
      c.fillStyle='#ff794f';c.beginPath();c.arc(tx,ty,8,0,Math.PI*2);c.fill();c.strokeStyle='#191d20';c.lineWidth=3;c.stroke();
      // Keep distant destinations visible on the edge of the local map.
      const cx=Math.max(12,Math.min(size-12,tx)),cy=Math.max(12,Math.min(size-12,ty));
      if(cx!==tx||cy!==ty){c.beginPath();c.arc(cx,cy,6,0,Math.PI*2);c.fill();}
    }
    if (sim.heat > 0) {
      for (const car of sim.cars) {
        if (car.type !== 'police') continue;
        const [x, y] = xy(car.x, car.z);
        const px = Math.max(10, Math.min(size - 10, x)), py = Math.max(10, Math.min(size - 10, y));
        c.fillStyle = '#7ec8ff'; c.beginPath(); c.moveTo(px, py - 6); c.lineTo(px - 4.5, py + 4); c.lineTo(px + 4.5, py + 4); c.closePath(); c.fill();
      }
      for (const officer of sim.police?.officers || []) { const [x, y] = xy(officer.x, officer.z); c.fillStyle = '#7ec8ff'; c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
    }
    for (const mark of sim.threats || []) {
      const [x, y] = xy(mark.x, mark.z);
      c.fillStyle = mark.kind === 'down' ? '#8d928a' : '#ff5d3c'; c.fillRect(x - 3, y - 3, 6, 6);
    }
    const [px,py]=xy(sim.player.x,sim.player.z);c.translate(px,py);c.rotate(-sim.player.angle);c.fillStyle='#f8f2df';c.strokeStyle='#101918';c.lineWidth=3;c.beginPath();c.moveTo(0,11);c.lineTo(-7,-7);c.lineTo(0,-3);c.lineTo(7,-7);c.closePath();c.fill();c.stroke();
    c.restore();
  }
}
