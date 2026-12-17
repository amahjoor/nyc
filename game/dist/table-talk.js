import {modelSpeakers} from './npc-voices.js';
import {mouthPoseAt} from './speech-motion.js';
import {sipElapsed} from './service-timing.js';

// Little conversations you can pass halfway through. Keep these short
// enough for a reply between sips, even for a slow-speaking guest.
const stories=[
  ["You still have his MetroCard?", "It’s the bookmark in my cookbook.", "Which page?", "His pancakes. I can’t make them yet."],
  ["How was your date?", "We missed the movie on purpose.", "Was it that good?", "We walked to Coney Island.", "From here?", "We saw the sun come up."],
  ["Is that your apartment up there?", "Just the window with the basil.", "That’s a lot of basil.", "My roommate keeps buying the same plant."],
  ["You rode past your stop.", "I know. I wanted to hear the end.", "What were you listening to?", "Two strangers planning a proposal."],
  ["You know that piano in the park?", "Yeah. My dad tuned it.", "He left a note inside.", "Wait. You found his number?", "He asked who keeps playing at dawn.", "I owe my dad a phone call."],
  ["You ever take the ferry to work?", "Only when I’m already late.", "That boat takes twice as long.", "Yeah, but you get a seat outside."],
  ["Did you tell her about the show?", "She’s the one who got us tickets.", "I thought it sold out.", "She knows the guy who sweeps up."],
  ["You really walked the whole way?", "Across the bridge and back.", "What did you forget?", "My nerve. I’m going back tomorrow."],
  ["How much sun does it get?", "About ten minutes, if I hurry.", "Can you grow anything?", "I turn the mint every morning."],
  ["What happened to your bike?", "My sister rides it in Queens now.", "You gave her the good one?", "She got the job at the hospital."],
  ["Is the cat still in the window?", "He’s working the night shift.", "Does anybody let him in?", "He has keys. Look at his collar."],
  ["Where did you find that jacket?", "A little place off Orchard.", "He told me it was his last one.", "He told me it was his brother’s."],
  ["They finally fixed the elevator.", "Just in time for us to move.", "Did you get the deposit back?", "We spent it on the movers."],
  ["Did the tomatoes ever turn red?", "The squirrels would know.", "You could put a net up.", "They already ate through one."],
  ["How long have you lived here?", "Long enough to miss three bakeries.", "What was the first one called?", "I just called it Grandma’s."],
  ["You made that on the train?", "I get a whole row done per stop.", "How far to finish the scarf?", "Two more trips to the Bronx."],
  ["What’s the score?", "I promised I wouldn’t check.", "You’re looking at your watch.", "It buzzes when we score.", "How many times?", "Once. That might have been my mom."],
  ["Where should I meet you?", "Under the clock at Grand Central.", "You said that last time.", "You were at the clock outside."],
  ["Does he still play on Sundays?", "Every week, down on Second.", "He still owes me a song.", "Ask for the one about the flood."],
  ["Have you finished the book?", "I’m saving the last page for tonight.", "Do you want my copy?", "I want the one with your notes."],
  ["You got your keys back?", "The guy at the deli kept them.", "How did he know they were yours?", "My name’s on the library card."],
  ["I thought you hated running.", "I do. I like the breakfast after.", "So why the marathon?", "My kid drew a sign already."],
  ["Can I see the picture?", "The one with the pigeon in it?", "The one with my dad.", "He’s behind the pigeon. Zoom in."],
  ["How was the new place?", "We could see the river from the roof.", "Are you taking it?", "The shower was in the kitchen."]
];

// Work two lines ahead at most. A table the listener passes on the way
// to the counter should never tie up the worker for an entire story.
export const overheard=stories.map(story=>story.slice(0,2));
const storyOf=new Map(overheard.map((opening,i)=>[opening,stories[i]]));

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
    this.end=now;
    this.next=now+delay;
  }
  beginExchange(pair){
    pair.until=this.world.c.currentTime+16;
    pair.takes=[];
    this.prepare(pair).then(()=>{
      if(this.pair===pair && pair.takes.length!==2)this.stop(6);
    },()=>{
      if(this.pair===pair)this.stop(12);
    });
  }
  async prepare(pair){
    const w=this.world;
    for(let i=0;i<2;i++){
      if(w.pendingSpeech || w.synthesis.busy)return;
      const actor=i?pair.b:pair.a,line=pair.lines[pair.offset+i];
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
    return {a:first,b:other,lines:storyOf.get(this.line()),offset:0};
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
      this.beginExchange(job);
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
      if(this.speaker===b){
        if(pair.offset+2>=pair.lines.length)return this.stop(16+Math.random()*21);
        if(now<this.end+.57 || w.synthesis.busy)return;
        // Keep the same two people, and only continue if the listener
        // stayed with them. A new order always has first call on speech.
        this.voice=this.speaker=null;
        pair.offset+=2;
        this.beginExchange(pair);
        return;
      }
      if(now<this.end+.41)return;
    }
    const take=takes[v?1:0];
    if(!canSpeak(take.actor.tableGlass,clock,take.length))return;
    // A listener can sip while the other guest talks. Check the reply
    // against its own cup when it starts. Requiring both windows to
    // line up in advance can leave an entire table silent.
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
    pair.until=this.end+6;
  }
}
