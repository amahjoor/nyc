import {portionLevel} from './food-catalog.js';
import {messages} from './handset-text.js';
import {handsetSounds} from './handset-sound.js';
import {cupDown,glassContact,plateContact,wineStream,writing} from './service-timing.js';

// A small bank for quiet, close-up actions. The animation owns the
// clock. Repeated frames and late decodes never replay an old gesture.
export class RoomSounds {
  constructor(world){
    this.world=world;
    this.actions=new WeakMap();
    this.pages=new WeakMap();
    this.last={};
    this.retry=0;
  }

  prepare(){
    if(this.bank||this.loading||this.world.c.currentTime<this.retry)return;
    this.loading=this.world.readBank('rooms.json','rooms.flac').then(bank=>{
      this.bank=bank;
    }).catch(()=>{
      this.retry=this.world.c.currentTime+45;
    }).finally(()=>{this.loading=null;});
  }

  sample(group,count,at,gain,range,duration){
    if(!this.bank)return;
    const last=this.last[group];
    const slot=last==null?Math.floor(Math.random()*count):
      (last+1+Math.floor(Math.random()*(count-1)))%count;
    this.last[group]=slot;
    this.clip(group+'.'+slot,at,gain,range,duration);
  }

  clip(name,at,gain,range,duration){
    const length=this.bank?.regions[name]?.[1];
    if(!length)return;
    const rate=Math.min(1.28,Math.max(.81,length/duration));
    this.world.play(name,at,gain,range,rate,false,this.bank);
  }

  read(work,at,gain){
    if(!work||work.leaf==null)return;
    const previous=this.pages.get(work),next=work.leaf;
    if(next===previous)return;
    this.pages.set(work,next);
    if(previous==null)return;
    const turning=(previous<.095&&next>=.095&&next<.64)||
      (previous>.905&&next<=.905&&next>.36);
    if(turning)this.sample('turn',4,at,gain,7,1.03);
  }

  // Use the same press and cup contact as the hands. Only cross a beat
  // on consecutive poses, so a guest reappearing after a long absence
  // never types the missed part of a sentence all at once.
  diner(actor,vessel,sip,frame,time){
    const mark=actor.tableGlass;
    if(mark.patio && (vessel.saucer || vessel.handle || vessel.iced))this.prepare();
    let last=this.actions.get(mark);
    const phase=sip?.phase??0,lift=sip?.lift??0;
    if(!last){
      this.actions.set(mark,{time,phase,lift,age:frame?.age});
      return;
    }
    const dt=time-last.time,previous=last.phase,was=last.lift,age=last.age;
    last.age=frame?.age;
    last.phase=phase;last.lift=lift;
    last.time=time;
    if(dt<=0 || dt>.135 || !this.bank || !this.world.playing)return;
    const lands=!sip?.toHand && previous<cupDown && phase>=cupDown && phase-previous<.12;
    if(vessel.iced){
      // A cup carried in or taken away never makes that table contact.
      const lifts=!sip?.fromHand && was<.28 && lift>=.28 && phase-previous<.12;
      if(lifts || lands){
        const sound=lifts?'ice.lift':portionLevel(actor.carry)<2?'ice.last':'ice.full';
        this.world.play(sound,mark,lifts?.044:.123,lifts?4.8:6,.952+.096*Math.random(),!!mark.patio,this.bank);
      }
    }else if(lands && (vessel.saucer || vessel.handle)){
      const rate=.96+.09*Math.random();
      if(vessel.saucer)this.world.play('saucer',mark,.225,7,rate,!!mark.patio,this.bank);
      else if(vessel.handle)this.world.play('cup',mark,.245,7,rate,!!mark.patio,this.bank);
    }
    if(!frame || !actor.laptop)return;
    const {pressed}=frame;
    if(!pressed || age==null || age>=pressed.at || frame.age<pressed.at)return;
    const {key}=pressed;
    if(key.name===' ')this.world.play('space',actor.laptop,.117,5,.97+.05*Math.random(),false,this.bank);
    else this.sample('key',6,actor.laptop,.164-.009*key.finger,5,.133+.012*Math.random());
  }

  // Follow the same clock as the key presses. Leave quiet phones
  // alone, and never catch up on taps missed behind a wall or on pause.
  handset(actor,cue,time){
    if(cue.mode!=='text' || cue.seed<.42)return;
    const at=cue.screenTime??cue.time;
    let state=this.actions.get(actor);
    if(!state || state.rhythm!==cue.rhythm){
      this.actions.set(actor,{rhythm:cue.rhythm,time,at});
      return;
    }
    const dt=time-state.time,previous=state.at;
    state.at=at;state.time=time;
    if(!this.world.playing || dt<=0 || dt>.135 || at<=previous || at-previous>.135 || cue.lift<.95)return;
    const {taps,delay}=messages[cue.thread];
    const arrives=taps.at(-1).at+delay;
    const answer=previous<arrives && at>=arrives;
    if(!answer){
      if((!actor.tablePhone && cue.seed<.65) || cue.typing<.96)return;
      let hit=false;
      for(const key of taps)if(previous<key.at && at>=key.at){hit=true;break;}
      if(!hit)return;
    }
    const top=actor.tablePhone;
    const source=top||actor;
    const bank=top?(this.onTable??=handsetSounds(this.world.c,true)):(this.handsets??=handsetSounds(this.world.c));
    const outside=!!actor.tableGlass?.patio;
    if(answer)this.world.play('buzz',source,.076,3.55,.91+.16*cue.seed,outside,bank);
    else this.world.play('tap',source,top?.052:.067,2.77,.95+.1*Math.sin(15*at),outside,bank);
  }

  service(task,actor,level){
    if(!task||task.actor!==actor||task.point)return;
    const {wine,delivery,glass,notes}=task;
    const target=delivery||glass;
    const action=target||notes||(wine?.phase==='pour'?wine:null);
    if(!action?.duration)return;
    const progress=1-task.time/action.duration;
    if(notes){
      const rows=(progress-writing.start)*notes.count/writing.span;
      if(rows<0||rows>=notes.count||rows%1>.63)return;
      const line=Math.floor(rows);
      if(this.actions.get(task)===line)return;
      this.actions.set(task,line);
      const stroke=writing.span*writing.stroke*notes.duration/notes.count;
      const index=stroke>.55?0:stroke>.35?1:2;
      this.clip('note.'+index,actor,.23*level,7,stroke);
      return;
    }
    if(this.actions.has(task))return;
    if(target){
      // The clearing gesture follows the placement curve in reverse.
      const touch=glass?glassContact:plateContact;
      if(progress<(target.collect?1-touch:touch))return;
      this.actions.set(task,true);
      this.world.effect(glass?'glassClink':'plate',target,(target.collect?.19:.36)*level,10);
    }else if(progress>=wineStream.start){
      this.actions.set(task,true);
      if(progress<wineStream.start+.067)this.sample('pour',2,wine.target,.49*level,9,(wineStream.end-wineStream.start)*wine.duration);
    }
  }
}
