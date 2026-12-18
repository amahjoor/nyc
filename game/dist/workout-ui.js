import {SETS_PER_DAY,TRAINING_STATS} from './fitness.js';
import {nearbyStation,stationBusy,stationFor} from './training-stations.js';
import {setLoad} from './workout.js';
import {menuFor} from './menu.js';

const skills=stats=>Object.entries(TRAINING_STATS).map(([key,label])=>label+' '+stats[key]).join('   ·   ');
const receipt=min=>Math.floor(min/60)+'h '+String(min%60).padStart(2,'0')+'m left';
const mistakes=new Set(['Early','Late','Miss']);

export function createGym({$,sim,interaction,save,sale,closed,growth,atDesk,notice,button}){
  const f=sim.fitness,w=sim.workout;
  const hud=$('workout'),zone=$('rep-target'),needle=$('rep-needle');
  w.onFinish=result=>{
    if(result.grew)growth();
    save();
  };

  function ready(){
    const view=sim.doorway;
    return sim.room?.finish?.fitness && view && !view.closed && !view.handoff && !sim.player.armed &&
      !sim.player.reaction && !sim.seat && !sim.ending && !w.active && !closed(view.plan.place);
  }
  function checkIn(place){
    const enabled=()=>ready() && sim.room.place===place && atDesk();
    const minutes=f.remaining();
    const rows=menuFor(place).map(item=>{
      const pass=item.effect==='dayPass';
      if(pass && minutes)return {name:'Day pass',note:receipt(minutes),disabled:true};
      return {item,name:item.name,note:(pass?'24h   ·   ':'')+'$'+item.price.toFixed(2)};
    });
    rows.push({name:'Training log',note:f.sets+(f.sets===1?' set':' sets'),record:true});
    interaction.openList(place.name,rows,({item,record})=>{
      if(record){log();return;}
      if(enabled() && sim.buy(item,{sale}))save(place.name);
    },{available:enabled,cash:sim.cash,message:f.free?'First set free today. A pass covers every room at this gym.':skills(f.stats)});
  }
  function log(){
    const pass=f.remaining(),floors=sim.room.venue?.titles;
    const rows=[
      {name:'Strength',note:f.stats.strength+' / 100',disabled:true},
      {name:'Endurance',note:f.stats.cardio+' / 100',disabled:true},
      {name:'Boxing',note:f.stats.boxing+' / 100',disabled:true},
      {name:'Today',note:f.done+' / '+SETS_PER_DAY+' sets',disabled:true},
      {name:'Career',note:f.reps+' reps',disabled:true},
    ];
    if(atDesk())rows.push({name:'Check in',note:'Front desk'});
    const status=pass?receipt(pass):f.free?'First set free today':'Day pass at the desk · $25';
    interaction.openList('Training log',rows,()=>checkIn(sim.room.place),{available:ready,
      message:(floors?floors[0]+'  /  '+floors[1]+' upstairs. ':'')+status});
  }
  let recovering=null;
  function select(t){
    const station=stationFor(t),available=()=>ready() && nearbyStation(sim)===t;
    if(stationBusy(sim.doorway,t)){notice('That one’s in use. Try another station.');return;}
    const rows=[];
    for(const hard of [false,true])for(const drill of station.drills){
      const stat=TRAINING_STATS[drill.stat],state=f.status(drill.stat);
      const disabled=state!=='ready',weight=setLoad(f,drill,hard);
      const detail=weight?weight+' lb':stat;
      const note=state==='rest'?'Rest briefly':state==='pass'?'Pass required':state==='tomorrow'?'Rest today':
        drill.reps+' reps  ·  '+detail;
      rows.push({name:drill.name+(hard?'  +':''),note,disabled,drill,hard});
    }
    const state=f.status(),message=state==='pass'?'Check in at the front desk for a $25 day pass.':
      state==='tomorrow'?'Six sets done today. Come back tomorrow.':
      (f.free?'Free set. ':'')+'Tap '+button()+' in the gold band. The + sets need closer timing.';
    const rest=rows.find(r=>f.status(r.drill.stat)==='rest');
    const list=interaction.openList(station.name,rows,({drill,hard})=>{
      if(!w.start(t,drill,hard) && stationBusy(sim.doorway,t))notice('Someone just took this station.');
    },{message,available,onClose:()=>{recovering=null;}});
    if(list && rest)recovering={t,stat:rest.drill.stat,available};
  }
  function interact(shop,seat){
    if(!ready())return false;
    if(shop && atDesk()){checkIn(sim.room.place);return true;}
    if(shop){log();return true;}
    if(seat)return false;
    const t=nearbyStation(sim);
    if(!t)return false;
    select(t);return true;
  }
  function hint(other){
    if(w.active)return '';
    if(!ready())return other;
    const t=nearbyStation(sim),desk=atDesk();
    if(t)return button()+' · '+stationFor(t).name+(stationBusy(sim.doorway,t)?' in use':'')+
      (desk?'    G · Check in':'    G · Training log');
    if(desk)return 'G · '+(f.remaining()?'Front desk':'Check in')+(f.free?'   ·   First set free':'');
    return other || 'Face a machine to train    G · Training log';
  }
  function touch(){
    if(w.active)return 'REP';
    if(ready() && nearbyStation(sim))return 'TRAIN';
  }
  function draw(visible){
    if(recovering && visible && f.status(recovering.stat)!=='rest'){
      const {t,available}=recovering;
      recovering=null;
      if(available())select(t);
    }
    const a=w.active;
    if(!a || !visible){
      if(!hud.hidden)hud.hidden=true;
      return;
    }
    hud.hidden=false;
    const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
    text('set-title',a.drill.name+(a.hard?' +':''));
    text('set-stat',TRAINING_STATS[a.drill.stat]+'  '+f.stats[a.drill.stat]+(a.load?'   /   '+a.load+' lb':''));
    text('rep-count',a.reps+' / '+a.drill.reps);
    const moving=a.stage==='set';
    $('rep-meter').hidden=!moving;
    if(moving){
      zone.style.left=(55-a.width*100)+'%';zone.style.width=(a.width*200)+'%';
      needle.style.left=a.phase*100+'%';
    }
    const drive=moving && !a.pressed && Math.abs(a.phase-.55)<=a.width;
    const feedback=a.pulse>0 && moving?a.feedback:'';
    const result=feedback?(mistakes.has(feedback)?'miss':'good'):drive?'now':'wait';
    if(hud.dataset.result!==result)hud.dataset.result=result;
    text('rep-key',moving?button():'');
    text('rep-call',feedback || (moving?drive?'Now':'On the gold':a.stage==='dismount'?a.feedback:
      a.stage==='approach'?'Moving into position':'Get ready'));
    text('rep-note',moving?'Move to stop'+(a.missed?'    ·    '+a.missed+'/3 missed':''):a.result?'+'+a.result.gain+' '+TRAINING_STATS[a.result.stat]:'');
  }
  return {interact,hint,touch,draw};
}
