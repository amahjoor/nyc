import {modelSpeakers} from './npc-voices.js';
import {mouthPoseAt} from './speech-motion.js';
import {sipElapsed} from './service-timing.js';

// Little conversations you can pass halfway through. Keep these short
// enough for a reply between sips, even for a slow-speaking guest.
export const overheard=[
  ["You still have his MetroCard?", "It’s the bookmark in my cookbook."],
  ["How was your date?", "We missed the movie on purpose."],
  ["Is that your apartment up there?", "Just the window with the basil."],
  ["You rode past your stop.", "I know. I wanted to hear the end."],
  ["You know that piano in the park?", "Yeah. My dad tuned it."],
  ["You ever take the ferry to work?", "Only when I’m already late."],
  ["Did you tell her about the show?", "She’s the one who got us tickets."],
  ["You really walked the whole way?", "Across the bridge and back."],
  ["How much sun does it get?", "About ten minutes, if I hurry."],
  ["What happened to your bike?", "My sister rides it in Queens now."],
  ["Is the cat still in the window?", "He’s working the night shift."],
  ["Where did you find that jacket?", "A little place off Orchard."],
  ["They finally fixed the elevator.", "Just in time for us to move."],
  ["Did the tomatoes ever turn red?", "The squirrels would know."],
  ["How long have you lived here?", "Long enough to miss three bakeries."],
  ["You made that on the train?", "I get a whole row done per stop."],
  ["What’s the score?", "I promised I wouldn’t check."],
  ["Where should I meet you?", "Under the clock at Grand Central."],
  ["Does he still play on Sundays?", "Every week, down on Second."],
  ["Have you finished the book?", "I’m saving the last page for tonight."],
  ["You got your keys back?", "The guy at the deli kept them."],
  ["I thought you hated running.", "I do. I like the breakfast after."],
  ["Can I see the picture?", "The one with the pigeon in it?"],
  ["How was the new place?", "We could see the river from the roof."]
];

const close=(a,p)=>Math.hypot(a.x-p.x,a.z-p.z,(a.y||0)-(p.y||0))<4.35;
const settled=(a,outdoor)=>a.sitting && a.seat && !a.seat.leaving && (a.seat.weight??1)>.99 &&
  a.tableGlass && (!outdoor || a.tableGlass.patio) && !a.tableGlass.timed && !a.laptop && !a.reading && !a.suspendCarry &&
  !a.gone && !a.escape && !a.reaction && !a.talkingTo && !a.onPhone && !a.dead && !a.out;

function canSpeak(mark,clock,length){
  const t=sipElapsed(mark,clock);
  return t>mark.duration-.15 && t+length<mark.interval+.19;
}

// One quiet exchange at a time, with its own gain and mouth cues. Never
// claim the dialogue channel, queue work ahead of an order, or start a
// sentence that the next sip would cut short.
export class TableTalk {
  constructor(world){
    this.world=world;
    this.next=0;
    this.unheard=[];
    this.opened=new WeakSet();
  }
  line(){
    if(!this.unheard.length)this.unheard=overheard.slice();
    const n=Math.floor(Math.random()*this.unheard.length);
    const pick=this.unheard[n]===this.last?(n+1)%this.unheard.length:n;
    return this.last=this.unheard.splice(pick,1)[0];
  }
  stop(delay){
    const now=this.world.c.currentTime;
    if(this.voice && now<this.end){
      this.voice.gain.gain.setTargetAtTime(0,now,.024);
      this.voice.source.stop(now+.105);
    }
    this.pair=this.voice=this.speaker=null;
    this.next=now+delay;
  }
  async prepare(pair){
    const w=this.world;
    for(let i=0;i<2;i++){
      if(w.pendingSpeech || w.synthesis.busy)return;
      const actor=i?pair.b:pair.a,line=pair.lines[i];
      const {voice,rate}=w.speakerFor(actor);
      const result=await w.synthesis.render(modelSpeakers[voice],line);
      if(this.pair!==pair || !result?.pcm?.length || !result.cues)return;
      const buffer=w.c.createBuffer(1,result.pcm.length,22050);
      buffer.copyToChannel(result.pcm,0);
      const bank={buffer,regions:{table:[0,buffer.duration]}};
      pair.takes.push({actor,rate,bank,cues:result.cues,length:buffer.duration/rate});
    }
  }
  partner(actor){
    if(!this.voice)return null;
    const {a,b}=this.pair;
    return actor===a?b:actor===b?a:null;
  }
  mouth(actor){
    const v=this.voice;
    if(!v || this.speaker!==actor || this.world.c.currentTime>=this.end)return null;
    return mouthPoseAt(v.cues,(this.world.c.currentTime-v.started)*v.rate);
  }
  nearby(view,mate,p){
    let first,other,best=Infinity;
    for(const a of view.actors){
      if(!a.diningTable || !settled(a,view.outdoor) || !close(a,p))continue;
      const b=mate(a);
      if(!b || b.diningTable!==a.diningTable || !settled(b,view.outdoor) || !close(b,p))continue;
      const distance=Math.hypot(a.x+b.x-2*p.x,a.z+b.z-2*p.z)*.5;
      const score=distance+(this.recent===a.diningTable?2.25:0);
      if(score>=best)continue;
      first=a;other=b;best=score;
    }
    if(!first)return;
    // Let another table be heard and take turns opening the conversation.
    if(this.opened.has(first))[first,other]=[other,first];
    return {a:first,b:other,lines:this.line(),takes:[],until:this.world.c.currentTime+15};
  }
  update(view,mate,clock){
    const w=this.world,now=w.c.currentTime;
    if(view!==this.room){
      this.room=view;
      this.recent=null;
      this.stop(1.6);
    }
    if(!view?.hasDiningSeat || !mate || clock==null || !w.playing || w.synthesis.failed ||
        w.pendingSpeech || w.exchange || (w.voice && now<w.voiceEnd)){
      if(this.pair)this.stop(5);
      return;
    }
    if(now<this.next)return;
    const pair=this.pair;
    if(!pair){
      this.next=now+1.13;
      if(w.synthesis.busy)return;
      const job=this.nearby(view,mate,w.listener);
      if(!job)return;
      this.pair=job;
      this.prepare(job).then(()=>{
        if(this.pair===job && job.takes.length!==2)this.stop(18);
      },()=>{
        if(this.pair===job)this.stop(18);
      });
      return;
    }
    const {a,b,takes}=pair;
    if(now>pair.until || !settled(a,view.outdoor) || !settled(b,view.outdoor) || !close(a,w.listener) || !close(b,w.listener) ||
        !view.actors.includes(a) || !view.actors.includes(b) || a.diningTable!==b.diningTable)return this.stop(4);
    const v=this.voice;
    if(v && now<this.end){
      const at=w.position(this.speaker,6,!!view.outdoor);
      v.pan?.pan.setTargetAtTime(at.pan,now,.08);
      v.gain.gain.setTargetAtTime(.38*at.gain,now,.08);
      v.filter.frequency.setTargetAtTime(at.cutoff,now,.08);
      return;
    }
    if(takes.length!==2)return;
    if(v){
      if(this.speaker===b)return this.stop(18+Math.random()*23);
      if(now<this.end+.41)return;
    }
    const take=takes[v?1:0];
    if(!canSpeak(take.actor.tableGlass,clock,take.length))return;
    if(!v && !canSpeak(b.tableGlass,clock+take.length+.41,takes[1].length))return;
    const voice=w.play('table',take.actor,.38,6,take.rate,!!view.outdoor,take.bank);
    if(!voice)return this.stop(4);
    voice.cues=take.cues;
    voice.rate=take.rate;
    if(!v){
      this.recent=a.diningTable;
      this.opened.delete(b);this.opened.add(a);
    }
    this.speaker=take.actor;
    this.voice=voice;
    this.end=voice.started+take.length;
    pair.until=this.end+3;
  }
}
