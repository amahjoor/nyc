// The bank contains independent, complete MP3s. Leave all but the handful
// of upcoming and recent calls compressed, particularly on mobile devices.
export function readStationPack(bytes){
  const size=new DataView(bytes).getUint32(0,true),base=4+size;
  const index=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
  return id=>{
    if(!Object.hasOwn(index,id))return null;
    const [start,length]=index[id];
    if(!(start>=0 && length>0 && base+start+length<=bytes.byteLength))return null;
    return bytes.slice(base+start,base+start+length);
  };
}

async function fetchStations(){
  const response=await fetch(new URL('./assets/audio/stations.bin',import.meta.url));
  if(!response.ok)throw new Error('Station audio '+response.status);
  return readStationPack(await response.arrayBuffer());
}

export class StationPA{
  constructor(world,load=fetchStations){
    this.world=world;
    this.load=load;
    this.recent=new Map();
    this.loading=new Set();
    this.retry=0;
    this.until=0;
  }
  async warm(id){
    const {c}=this.world;
    if(!id || this.recent.has(id) || this.loading.has(id) || c.currentTime<this.retry)return;
    this.loading.add(id);
    try{
      this.pack??=this.load();
      const bytes=(await this.pack)(id);
      if(!bytes)return;
      const buffer=await c.decodeAudioData(bytes);
      this.recent.set(id,{buffer,regions:{[id]:[0,buffer.duration]}});
      if(this.recent.size>8)this.recent.delete(this.recent.keys().next().value);
    }catch{
      // Sound effects keep working offline. Don't retry the bank every tick.
      this.pack=null;
      this.retry=c.currentTime+45;
    }finally{
      this.loading.delete(id);
    }
  }
  silence(){
    if(this.voice){
      const t=this.world.c.currentTime;
      this.voice.gain.gain.setTargetAtTime(0,t,.016);
      this.voice.source.stop(t+.09);
      this.until=0;
      this.voice=null;
    }
  }
  update(j,position){
    const {world}=this,now=world.c.currentTime;
    if(now>=this.until)this.voice=null;
    if(!j?.service || !j.inside){
      this.silence();
      return false;
    }
    const {service,index,phase,remaining,platform}=j;
    if(this.service!==service || this.index!==index){
      this.service=service;
      this.index=index;
      this.spoken=null;
    }
    const next=service.pattern.stops[index+1];
    const dwell=next?(platform.path?'pathDoors':'doors'):(platform.path?'pathTerminal':'terminal');
    if(phase!=='departing'){
      this.warm(dwell);
      if(next)this.warm(next);
    }
    // Asynchronous loads never initiate playback. Only the current stop,
    // phase, time window and listener position can trigger an announcement.
    if(position.gain<.06){
      this.silence();
      return false;
    }
    if(this.voice)return true;
    const riding=phase==='running';
    if((phase!=='dwell' && !riding) || this.spoken===phase)return false;
    if(riding && (!j.aboard || j.duration-remaining<1.1))return false;
    if(!riding && (next?remaining>4.1:!j.aboard || j.duration-remaining<.85))return false;
    const id=riding?next:dwell;
    const bank=this.recent.get(id);
    const window=riding?remaining-.3:next?remaining-1.8:Infinity;
    if(!bank || bank.buffer.duration>window)return false;
    const level=j.aboard ? .59 : .36;
    const voice=world.source(id,false,level*position.gain,position.pan,1,5300*position.cutoff,bank);
    if(!voice)return false;
    this.voice=voice;
    this.until=now+voice.length+.07;
    this.spoken=phase;
    return true;
  }
}
