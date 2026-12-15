import {glassContact,plateContact,wineStream,writing} from './service-timing.js';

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
