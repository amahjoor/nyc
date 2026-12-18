import {roomPoint} from './room.js';

// Full recordings and reuse notes live together in assets/audio/records.
// The offsets are fractions of a beat, measured on the packaged tracks.
export const records=[
  ['Busted Jazz','busted-jazz',90.03,0],['Dancing','dancing',99,-.035],
  ['Bus Stop','bus-stop',88.01,-.046],['Good Vibes','good-vibes',89.99,.015],
  ['Make Funk','make-funk',98.99,-.074],['Unwind','unwind',94.99,0]
].map(([title,id,bpm,offset])=>({title,id,bpm,offset,artist:'HoliznaCC0',url:'assets/audio/records/'+id+'.mp3'}));

export function listenAtDeck(sim,track){
  const room=sim.room;
  if(!room || !records.includes(track))return false;
  const booth=room.things.find(t=>t.more?.type==='turntable') ||
    room.things.find(t=>t.more?.type==='vinyl') || room.register || {a:room.a,b:room.b};
  const [x,z]=roomPoint(room,booth.a,booth.b);
  room.listening={track,x,z,y:(room.floor||0)+(booth.h||.94)};
  return true;
}

export function activeDJ(view){
  if(!view || view.closed || view.handoff || !view.plan?.finish?.console)return;
  return view.actors?.find(a=>a.dj && !a.gone && !a.dead && !a.escape && !a.reaction)?.dj;
}

// Stream only the decks within earshot. Full stereo tracks would take
// tens of megabytes each as PCM. Keep this off the startup path and let
// ordinary dialogue duck the music along with other ambient sounds.
export class RecordPlayer {
  constructor(world,makeAudio=()=>new Audio()){
    this.world=world;
    this.makeAudio=makeAudio;
  }
  connect(){
    const {c,background}=this.world;
    const audio=this.makeAudio();
    audio.preload='none';
    const gain=c.createGain(),tone=c.createBiquadFilter(),pan=c.createStereoPanner?.();
    tone.type='lowpass';
    gain.gain.value=0;
    c.createMediaElementSource(audio).connect(tone).connect(gain);
    if(pan)gain.connect(pan).connect(background);
    else gain.connect(background);
    Object.assign(this,{audio,tone,gain,pan});
    audio.onended=()=>{
      if(!this.source)return;
      if(this.source.track)this.source.finished=true;
      else if(this.source.set){
        const set=this.source.set;
        this.source.index=set[(set.indexOf(this.source.index)+1)%set.length];
      }else this.source.index=(this.source.index+1)%records.length;
    };
  }
  pause(){
    this.stopDeck();
    this.upstairs?.stopDeck();
  }
  stopDeck(){
    if(this.source)this.source.beat=null;
    if(this.audio && !this.audio.paused)this.audio.pause();
    this.playing=false;
  }
  update(sim,playing){
    const view=sim.doorway,inside=!!sim.room;
    const lobby=view?.lobby??view;
    if(inside && sim.room.venue && !sim.room.venue.fitness && lobby?.upper){
      // Keep both playheads running. Crossing the half-landing must not
      // restart either record, or the dancers locked to its downbeat.
      const t=Math.max(0,Math.min(1,(sim.player.y-lobby.floor)/sim.room.venue.rise));
      const mix=t*t*(3-2*t);
      this.upstairs??=new RecordPlayer(this.world,this.makeAudio);
      this.mix(lobby,playing,true,null,1-mix);
      this.upstairs.mix(lobby.upper,playing,true,null,mix);
    }else{
      if(this.upstairs?.playing)this.upstairs.stopDeck();
      this.mix(view,playing,inside,sim.room?.listening,1);
    }
  }
  mix(view,playing,inside,preview,presence){
    const {c}=this.world,now=c.currentTime;
    const door=Math.min(1,Math.abs(view?.door?.angle||0));
    const source=preview || (inside||door>.06?activeDJ(view):null);
    if(!playing || !source || source.finished || view?.closed || view?.handoff || !c.createMediaElementSource){
      this.stopDeck();
      return;
    }
    if(source.index==null && !preview){
      const seed=view.plan.finish.seed||0;
      const dancing=view.plan.finish.dance;
      if(view.plan.venue){
        source.set=dancing?[4,1]:[0,2,3,5];
        source.index=source.set[seed%source.set.length];
      }else source.index=dancing?(seed%2?1:4):Math.abs(seed)%records.length;
    }
    const song=source.track||records[source.index];
    if(source!==this.source || this.song!==song){
      this.stopDeck();
      this.nextMix=0;
      this.source=source;this.song=song;
      this.retry=0;
      if(!this.audio){
        try{this.connect();}
        catch{this.unavailable=true;return;}
      }
      this.gain.gain.value=0;
      this.audio.src=new URL(song.url,import.meta.url).href;
    }
    if(!this.audio || this.unavailable)return;
    const {audio}=this;
    if(!this.playing && now>=this.retry){
      const ticket=this.ticket={};
      this.playing=true;
      const failed=()=>{
        if(this.ticket!==ticket)return;
        this.retry=c.currentTime+4;
        this.playing=false;
      };
      try{audio.play()?.catch(failed);}catch{failed();}
    }
    if(!preview && this.playing && !audio.paused){
      source.beat=audio.currentTime*song.bpm/60-song.offset;
    }
    if(this.nextMix>now && this.playing)return;
    this.nextMix=now+.06;
    const at=this.world.position(source,preview?16:33);
    const volume=inside?(preview?.74:.92)*(.26+.74*at.gain):.27*at.gain*door;
    this.pan?.pan.setTargetAtTime(at.pan*(inside?.63:1),now,.05);
    this.gain.gain.setTargetAtTime(volume*(.035+.965*presence),now,.081);
    const cutoff=presence<1?Math.min(at.cutoff,300+16400*presence*presence):at.cutoff;
    this.tone.frequency.setTargetAtTime(inside?cutoff:480+door*3200,now,.09);
  }
}
