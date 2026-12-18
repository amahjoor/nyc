import { materialImpact } from './impact-sounds.js';
import { TableTalk } from './table-talk.js';
import { PlatformMusic } from './subway-music.js';
import { TrainSound } from './rail-acoustics.js';
import { RecordPlayer } from './record-player.js';
import { RoomSounds } from './room-sounds.js';
import { playPiano } from './piano-sound.js';
import { cabinVisit } from './car-door.js';
import { streetTransmission } from './environment-audio.js';
import { advanceEngine } from './engine-motion.js';
import { exchanges, pedestrianSituation, situations, streetLines } from './street-reactions.js';
import { vehicleHorn, hornGestures } from './vehicle-horns.js';
import { dialogue } from './voice-lines.js';
import { npcVoice, modelSpeakers, recordedSpeakers } from './npc-voices.js';
import { VoiceSynthesis } from './voice-synthesis.js';
import { mouthPoseAt } from './speech-motion.js';
import recordedMouth from './assets/audio/voices/recorded-mouth.json' with {type:'json'};
import { sirenPath, sirenProfile } from './siren-acoustics.js';

// The core recordings and the variation bank can become playable independently.
// Emitters have separate positions, envelopes and playback rates.
const limit = (n, a, b) => Math.max(a, Math.min(b, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, (a.y || 0) - (b.y || 0));
const heavy = (car) => ['van', 'pickup', 'suv', 'minivan', 'bus'].includes(car?.shape || car?.type);


export class WorldSounds {
  constructor(context, output) {
    this.c = context;
    this.output = output;
    this.background = context.createGain();
    this.background.connect(output);
    this.transients = new Set();
    this.streetTails = new Map();
    this.loops = new Map();
    this.cars = new WeakMap();
    this.sirens = new WeakMap();
    this.walkers = new WeakMap();
    this.kitchenTasks = new WeakMap();
    this.rooms = new RoomSounds(this);
    this.tables = new TableTalk(this);
    this.records = new RecordPlayer(this);
    this.trains = new TrainSound(this);
    this.platformMusic = new PlatformMusic(this);
    this.patio = { actors:null, hasDiningSeat:true, outdoor:true };
    this.contacts = new WeakMap();
    this.speakers = new WeakMap();
    this.observations = new WeakMap();
    this.voiceBanks = new Map();
    this.voiceLoads = new Map();
    this.voiceRetries = new Map();
    this.speakerCount = 0;
    this.synthesis = new VoiceSynthesis();
    this.spokenLines = new Map();
    this.stride = 0;
    this.stepIndex = 0;
    this.nextVoice = 0;
    this.variants = new Map();
    this.lastVariant = new Map();
  }
  async readBank(index, audio) {
    const [regions, buffer] = await Promise.all(
      [index, audio].map(async (file) => {
        const response = await fetch(new URL('./assets/audio/' + file, import.meta.url));
        if (!response.ok) throw new Error(file + ' ' + response.status);
        return file.endsWith('.json') ? response.json() : this.c.decodeAudioData(await response.arrayBuffer());
      }),
    );
    return { regions, buffer };
  }
  async load(detail = false) {
    const street = detail === 'street';
    const key = street ? 'loadingStreet' : detail ? 'loadingDetail' : 'loading';
    if ((street ? this.streetBank : detail ? this.detailBuffer : this.buffer) || this[key]) return;
    this[key] = true;
    try {
      const file = street ? 'street' : detail ? 'detail' : 'world';
      const bank = await this.readBank(detail ? file + '.json' : 'regions.json', file + (street ? '.mp3' : '.flac'));
      if (detail) {
        for (const name of Object.keys(bank.regions)) {
          const family = name.split('.')[0];
          if (!this.variants.has(family)) this.variants.set(family, []);
          this.variants.get(family).push(name);
        }
      }
      if (street) this.streetBank = bank;
      else if (detail) {
        this.detailRegions = bank.regions;
        this.detailBuffer = bank.buffer;
      } else {
        this.regions = bank.regions;
        this.buffer = bank.buffer;
      }
    } finally {
      this[key] = false;
    }
  }
  loadRideSounds() {
    if (!this.rideLoad) {
      this.rideLoad = this.readBank('ride.json', 'ride.flac').then(bank => {
        this.rideBank = bank;
        for (const name of Object.keys(bank.regions)) {
          if (!name.includes('.')) continue;
          const family = name.split('.')[0];
          if (!this.variants.has(family)) this.variants.set(family, []);
          this.variants.get(family).push(name);
        }
      }).catch(error => { this.rideLoad = null; throw error; });
    }
    return this.rideLoad;
  }
  loadBells() {
    if (!this.bellLoad) {
      this.bellLoad = this.readBank('bells.json', 'bells.flac').then(bank => {
        this.bells = bank;
        return bank;
      }).catch(error => { this.bellLoad = null; throw error; });
    }
    return this.bellLoad;
  }
  position(actor, range, exterior = false) {
    const p = this.listener;
    if (!actor || !p) return { gain: 1, pan: 0, cutoff: 16000 };
    const d = distance(actor, p);
    const forward = ((actor.x - p.x) * Math.sin(this.yaw) + (actor.z - p.z) * Math.cos(this.yaw)) / Math.max(2, d);
    const cutoff = limit((16000 / (1 + d * 0.018)) * (forward < 0 ? 1 + 0.3 * forward : 1), 1200, 16000);
    return {
      cutoff: exterior ? Math.min(cutoff, this.streetCutoff) : cutoff,
      gain:
        ((exterior ? this.streetLevel : 1) * Math.max(0, 1 - (d / range) ** 2)) / (1 + (d / (range * 0.22)) ** 2),
      pan: (0.88 * ((actor.z - p.z) * Math.sin(this.yaw) - (actor.x - p.x) * Math.cos(this.yaw))) / Math.max(2, d),
    };
  }
  source(name, repeating, level, side, rate, cutoff, bank, phase, direction, note) {
    if (!bank && this.rideBank?.regions[name]) bank = this.rideBank;
    if (!bank && this.streetBank?.regions[name]) bank = this.streetBank;
    const detail = this.detailRegions?.[name];
    const region = bank?.regions[name] || detail || this.regions?.[name];
    if (!region || level <= 0.0001) return;
    const c = this.c,
      source = c.createBufferSource(),
      gain = c.createGain(),
      spatial = direction && c.createPanner?.(),
      pan = spatial ? null : c.createStereoPanner?.();
    source.buffer = bank?.buffer || (detail ? this.detailBuffer : this.buffer);
    source.playbackRate.value = rate;
    gain.gain.value = repeating ? 0 : level;
    const destination = repeating ? this.background : this.output;
    if (spatial) {
      spatial.panningModel = 'HRTF'; spatial.rolloffFactor = 0;
      spatial.setPosition(direction.x, direction.y, direction.z);
      gain.connect(spatial).connect(destination);
    } else if (pan) {
      pan.pan.value = limit(side, -1, 1);
      gain.connect(pan).connect(destination);
    } else gain.connect(destination);
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter).connect(gain);
    source.onended = () => {
      this.transients.delete(source);
      this.streetTails.delete(source);
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      pan?.disconnect();
      spatial?.disconnect();
    };
    const [start, length] = region, started = c.currentTime;
    if (note?.release) {
      this.transients.add(source);
      source.start(note.at, start, length);
      gain.gain.setTargetAtTime(0, note.at + note.duration, note.release);
      source.stop(note.at + note.duration + note.release * 5);
    } else if (note) {
      source.loop = true;
      source.loopStart = start + region[2];
      source.loopEnd = start + region[3];
      this.transients.add(source);
      source.start(note.at, start);
      if (note.duration != null) {
        gain.gain.setTargetAtTime(0, note.at + note.duration, .019);
        source.stop(note.at + note.duration + .09);
      }
    } else if (repeating) {
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start + length;
      const offset = phase == null ? Math.random() * length : (phase * length + c.currentTime * rate) % length;
      source.start(c.currentTime, start + offset);
    } else {
      this.transients.add(source);
      source.start(started, start, length);
    }
    return { source, filter, gain, pan, spatial, name, length, started };
  }
  play(name, actor, volume, range, rate = 1, exterior = false, bank, timing) {
    if (!this.playing) return;
    const at = this.position(actor, range, exterior);
    const voice = this.source(name, false, volume * at.gain, at.pan, rate, at.cutoff, bank, null, null, timing);
    // TableTalk follows each speaker and fades the line on interruption.
    // A second gain update here would undo that fade before the source stops.
    if (exterior && actor && name !== 'table' && voice?.length > .55) {
      this.streetTails.set(voice.source, {voice, actor, volume, range});
    }
    return voice;
  }
  variation(family, fallback) {
    const clips = this.variants.get(family);
    if (!clips?.length) return fallback;
    const last = this.lastVariant.get(family);
    const count = clips.length + (fallback ? 1 : 0);
    const index =
      last == null
        ? Math.floor(Math.random() * count)
        : (last + 1 + Math.floor(Math.random() * Math.max(1, count - 1))) % count;
    this.lastVariant.set(family, index);
    return clips[index] ?? fallback;
  }
  effect(family, actor, volume, range, exterior = false) {
    if(family==='panelHit' || family==='roofStomp' || family==='basketHit'){
      if(!this.playing || !this.listener || this.position(actor,range,exterior).gain*volume<.001)return;
      const heavy=volume>.61, key=family+(heavy ? 'Hard':'Soft');
      const cache=this.impactBanks??=new Map();
      if(!cache.has(key))cache.set(key,materialImpact(this.c,family,heavy));
      const rate=(heavy ? .92:.99)+Math.random()*.08;
      this.play(family,actor,volume,range,rate,exterior,cache.get(key));
      if(family!=='basketHit'){
        // A little of the recorded in-cabin rattle behind the panel.
        this.play(heavy?'cabinHit2':'cabinHit1',actor,volume*.41,range,rate,exterior);
      }
      return;
    }
    this.play(this.variation(family), actor, volume, range, 0.97 + Math.random() * 0.06, exterior);
  }
  pickupContact(sport, kind, at, force) {
    if(!this.playing || !this.listener)return;
    const distanceToBall=distance(at,this.listener);
    if(distanceToBall>38)return;
    const time=this.c.currentTime, c=this.c;
    const metal=kind==='rim', bounce=kind==='bounce', scored=kind==='score',whistle=kind==='whistle';
    const swish=sport==='basketball' && scored,board=kind==='board';
    const duration=swish?.19:whistle?.29:metal?.17:(scored || board)?.14:.095;
    const source=swish?c.createBufferSource():c.createOscillator(),gain=c.createGain();
    if(swish){
      if(!this.netSound){
        this.netSound=c.createBuffer(1,Math.ceil(c.sampleRate*duration),c.sampleRate);
        const data=this.netSound.getChannelData(0);
        let last=0;
        for(let i=0;i<data.length;i++){
          const noise=Math.random()*2-1;
          data[i]=(noise-last)*(.35+.16*Math.sin(i/c.sampleRate*165));last=noise;
        }
      }
      source.buffer=this.netSound;
    }else{
      const base=whistle?2150:metal?510:board?224:scored?164:sport==='basketball'?(bounce?119+force*22:84):65;
      source.type=metal || board?'triangle':'sine';
      source.frequency.setValueAtTime(base,time);
      source.frequency.exponentialRampToValueAtTime(base*(whistle?1.10:metal?.85:.52),time+duration);
    }
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime((whistle?.09:.32)*force/(1+distanceToBall*.14)+.0001,time+.009);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    const pan=c.createStereoPanner?.();
    if(pan){
      const {x,z}=this.listener, heading=this.yaw||0;
      pan.pan.value=limit((-(at.x-x)*Math.cos(heading)+(at.z-z)*Math.sin(heading))/12,-1,1);
      gain.connect(pan).connect(this.output);
    }else gain.connect(this.output);
    source.connect(gain);source.start(time);source.stop(time+duration+.01);
    source.onended=()=>{source.disconnect();gain.disconnect();pan?.disconnect();};
  }
  vehicleContact(kind, car, other, speed) {
    if (!this.playing || !this.listener || !car || !(speed >= 0.85)) return;
    const person = kind !== 'crash';
    const site = person
      ? other
      : other
        ? { x: (car.x + other.x) / 2, y: ((car.y || 0) + (other.y || 0)) / 2, z: (car.z + other.z) / 2 }
        : car;
    if (!site || distance(site, this.listener) > (person ? 40 : 90)) return;
    const now = this.c.currentTime;
    const partner = other || car;
    const contacts = this.contacts.get(car) || new WeakMap();
    const previous = contacts.get(partner) ?? this.contacts.get(partner)?.get(car);
    const sustained = previous && now - previous.time < 0.3 && speed < previous.peak + 4;
    const contact = { time: now, peak: sustained ? Math.max(speed, previous.peak) : speed };
    contacts.set(partner, contact);
    this.contacts.set(car, contacts);
    if (other && other !== car) {
      const reverse = this.contacts.get(partner) || new WeakMap();
      reverse.set(car, contact);
      this.contacts.set(partner, reverse);
    }
    if (sustained) return;
    const outside = !(car.controlled || other?.controlled || other === this.listener);
    const force = limit(speed / 19, 0, 1);
    const gain = 0.42 + 0.76 * Math.sqrt(force);
    if (person) {
      this.play(this.variation('bagHit') || 'fall', site, gain, 42, 0.91 + Math.random() * 0.1, outside);
      if (speed >= 7 && this.detailBuffer) this.play('fall', site, 0.26 + force * 0.35, 35, 0.93, outside);
      if (speed > 4) this.effect('roofHit', site, 0.19 + force * 0.3, 35, outside);
      if (kind === 'cyclist') this.effect('tinHit', site, 0.37 + force * 0.25, 34, outside);
    } else {
      this.crashTake = this.crashTake === 1 ? 2 : 1;
      const light = speed < 5.5,
        inside = !outside && this.listener.mode === 'drive';
      const hit = this.play(
        (light ? 'bumper' : 'crash') + this.crashTake,
        site,
        (light ? 0.21 + speed * 0.085 : gain) * (inside ? 0.83 : 1),
        light ? 32 : 92,
        0.98 + Math.random() * 0.04,
        outside,
      );
      if (inside && hit) {
        hit.filter.frequency.value = this.streetCutoff;
        if (speed >= 5.5) this.play('cabinHit' + this.crashTake, this.listener, 0.24 + force * 0.27, 10);
      }
    }
    if (speed > 4 && distance(site, this.listener) < 17) {
      this.impactUntil = now + 0.26;
      this.witnessSite = { x: site.x, y: site.y, z: site.z, victim: other, situation: person ? 'injured' : 'crash', time: now };
    }
  }
  loop(key, name, actor, volume, range, rate = 1, exterior = false) {
    return this.mixLoop(key, name, this.position(actor, range, exterior), volume, rate);
  }
  mixLoop(key, name, at, volume, rate, bank, phase) {
    const level = volume * at.gain, now = this.c.currentTime;
    if (level < 0.001) return;
    let voice = this.loops.get(key);
    if (voice && voice.name !== name) {
      voice.gain.gain.setTargetAtTime(0, now, 0.025);
      voice.source.stop(now + 0.12);
      this.loops.delete(key);
      voice = null;
    }
    if (!voice) {
      voice = this.source(name, true, level, at.pan, rate, at.cutoff, bank, phase, at.direction);
      if (!voice) return;
      this.loops.set(key, voice);
    }
    voice.filter.frequency.setTargetAtTime(at.cutoff, now, 0.12);
    voice.used = true;
    voice.gain.gain.setTargetAtTime(level, now, 0.08);
    voice.pan?.pan.setTargetAtTime(at.pan, now, 0.065);
    if (voice.spatial) {
      const {x,y,z} = at.direction;
      if (voice.spatial.positionX) {
        voice.spatial.positionX.setTargetAtTime(x, now, .055);
        voice.spatial.positionY.setTargetAtTime(y, now, .055);
        voice.spatial.positionZ.setTargetAtTime(z, now, .055);
      } else voice.spatial.setPosition(x, y, z);
    }
    voice.source.playbackRate.setTargetAtTime(rate, now, 0.12);
    return voice;
  }
  speakerFor(actor) {
    let speaker = this.speakers.get(actor);
    if (!speaker) {
      speaker = {...npcVoice(actor,this.speakerCount++), last:-Infinity};
      this.speakers.set(actor, speaker);
    }
    return speaker;
  }
  loadVoice(id, extension = 'flac') {
    if (!this.voiceLoads.has(id)) {
      const loaded = this.readBank('voices/' + id + '.json', 'voices/' + id + '.' + extension)
        .then((bank) => {
          this.voiceBanks.set(id, bank);
          if (this.voiceBanks.size > 3) this.voiceBanks.delete(this.voiceBanks.keys().next().value);
        })
        .catch(() => this.voiceRetries.set(id, this.c.currentTime + 15))
        .finally(() => this.voiceLoads.delete(id));
      this.voiceLoads.set(id, loaded);
    }
    return this.voiceLoads.get(id);
  }
  bump(actor, speed, situation, line) {
    if (!this.playing || !actor || actor.out) return;
    const now = this.c.currentTime;
    this.effect('cloth', actor, Math.min(0.3, 0.09 + speed * 0.025), 8);
    if (actor.talkingTo || now < (this.nextBump || 0) || now < this.voiceEnd || this.pendingSpeech?.deliberate) return;
    this.nextBump = now + 1.4;
    if(line)this.say(actor,line,true);
    else this.react(actor, situation, true);
  }
  react(actor, situation, deliberate = false) {
    this.say(actor, streetLines.choose(actor, situation), deliberate, undefined, undefined, situations[situation].fallback);
  }
  say(actor, line, deliberate = false, phones, signal, fallback) {
    if (!this.playing || !actor || actor.dead || actor.out || actor.gone || !this.listener || signal?.aborted) return;
    if (typeof line === 'string') {
      if (!line.trim()) return;
      const recording = dialogue.indexOf(line);
      if (recording >= 0) line = recording;
    } else if (!Number.isInteger(line) || !dialogue[line]) return;
    if (typeof line === 'string') {
      this.synthesis.warm();
      if (this.synthesis.failed) {
        if (!fallback?.length) return;
        line = fallback[Math.floor(Math.random() * fallback.length)];
      }
    }
    const spoken = typeof line === 'string';
    if (!spoken || !Array.isArray(phones) || phones.length>2048 || phones[0]!==1 || phones.at(-1)!==2 ||
        !phones.every(id=>Number.isInteger(id) && id>=0 && id<256)) phones=undefined;
    if (this.c.currentTime < this.nextVoice && !deliberate) return;
    const speaker = this.speakerFor(actor);
    if (!deliberate && this.c.currentTime - speaker.last < 17) return;
    if (speaker.line === line && this.c.currentTime - speaker.last < 1.2) return;
    if (!deliberate && this.pendingSpeech?.deliberate) return;
    if (speaker.voice >= recordedSpeakers.length) this.synthesis.warm();
    const id = this.synthesis.failed && speaker.voice >= recordedSpeakers.length ? speaker.fallback : speaker.voice;
    const name = (spoken ? 'conversation-' : 'line') + line + '-' + id;
    const extended = id >= recordedSpeakers.length;
    const greetingPack = 'hello/' + Math.floor((id - recordedSpeakers.length) / 32);
    const greeting = extended && line === 0 && this.c.currentTime >= (this.voiceRetries.get(greetingPack) || 0);
    const synthesize = spoken || (extended && !greeting);
    const bankKey = greeting ? greetingPack : id;
    const bank = synthesize ? this.spokenLines.get(name) : this.voiceBanks.get(bankKey);
    if (!bank && (spoken || extended || (id >= 2 && this.c.currentTime >= (this.voiceRetries.get(id) || 0)))) {
      const pending = this.pendingSpeech;
      if (pending && (!deliberate || (pending.actor === actor && pending.line === line && pending.deliberate))) return;
      const request = this.pendingSpeech = {actor, line, deliberate, time: this.c.currentTime};
      const ready = synthesize
        ? this.synthesis.render(modelSpeakers[id], spoken ? line : dialogue[line], phones)
        : this.loadVoice(bankKey, greeting ? 'mp3' : 'flac');
      const cancel=()=>{if(this.pendingSpeech===request)this.pendingSpeech=null;};
      signal?.addEventListener('abort',cancel,{once:true});
      ready.then(result => {
        signal?.removeEventListener('abort',cancel);
        if (this.pendingSpeech !== request) return;
        this.pendingSpeech = null;
        const pcm = result?.pcm ?? result;
        if (synthesize && pcm) {
          const buffer = this.c.createBuffer(1, pcm.length, 22050);
          buffer.copyToChannel(pcm, 0);
          this.spokenLines.set(name, {buffer, cues:result.cues, regions: {[name]: [0, buffer.duration]}});
          if (this.spokenLines.size > 32) this.spokenLines.delete(this.spokenLines.keys().next().value);
        }
        if ((!synthesize || pcm || this.synthesis.failed) && this.playing && !actor.gone &&
            (!spoken || (!actor.talkingTo || deliberate) && distance(actor,this.listener) < (deliberate ? 12 : 28)) &&
            (deliberate || this.c.currentTime - request.time < 2.5)) {
          this.say(actor, line, deliberate, phones, signal, fallback);
        }
      });
      return;
    }
    if (bank && !synthesize) {
      this.voiceBanks.delete(bankKey);
      this.voiceBanks.set(bankKey, bank);
    }
    const clip = !bank && id >= 2 ? 'line' + line + '-' + (id % 2) : name;
    const voice = this.play(clip, actor, 0.85, deliberate ? 12 : 28, speaker.rate, !deliberate, bank);
    if (!voice) return;
    this.pendingSpeech = null;
    if (this.voice && this.c.currentTime < this.voiceEnd) {
      this.voice.gain.gain.setTargetAtTime(0, this.c.currentTime, 0.015);
      this.voice.source.stop(this.c.currentTime + 0.06);
    }
    speaker.line = line;
    this.voiceRange = deliberate ? 12 : 28;
    this.voiceOutside = !deliberate;
    this.voice = voice;
    this.talker = actor;
    voice.cues = bank?.cues ?? recordedMouth[clip];
    voice.rate = speaker.rate;
    voice.signal = signal;
    signal?.addEventListener('abort',()=>{
      if (this.voice!==voice || this.c.currentTime>=this.voiceEnd) return;
      voice.gain.gain.setTargetAtTime(0,this.c.currentTime,.015);
      voice.source.stop(this.c.currentTime+.06);this.voiceEnd=this.c.currentTime;this.nextVoice=this.voiceEnd;
    },{once:true});
    this.voiceEnd = voice.started + (bank?.regions || this.regions)[clip][1] / speaker.rate;
    const firstTurn = this.exchange?.a === actor && this.exchange.lines[0] === line;
    this.nextVoice = this.voiceEnd + (firstTurn ? .28 : 3);
    speaker.last = this.c.currentTime;
  }
  conversationPartner(actor) {
    const pair=this.exchange;
    if(!this.playing)return null;
    if(!pair)return this.tables.partner(actor);
    return pair.a===actor?pair.b:pair.b===actor?pair.a:null;
  }
  mouthPose(actor) {
    const voice=this.voice;
    if (!this.playing) return null;
    if (actor!==this.talker || !voice?.cues) return this.tables.mouth(actor);
    const now=this.c.currentTime;
    if (now>=this.voiceEnd) return this.tables.mouth(actor);
    return mouthPoseAt(voice.cues,(now-voice.started)*voice.rate);
  }
  horn(car, gesture = 'tap') {
    if (!car || !this.playing) return;
    if (gesture === 'hold') {
      if (this.heldHorn?.car === car) return;
      this.releaseHorn();
    }
    let bank = this.rideBank;
    let {name,rate} = vehicleHorn(car);
    if (!bank && this.buffer) {
      name = heavy(car) ? 'truckHorn' : 'horn';
      const clip = this.regions[name];
      if (gesture === 'tap') {
        this.play(name,car,.85,95,1,true);
        return;
      }
      const loop = name === 'truckHorn' ? [.129,.192] : [.075,.226];
      bank = {buffer:this.buffer, regions:{[name]:[...clip,...loop]}};
      rate = 1;
    }
    if (!bank) {
      const request = {car,time:this.c.currentTime};
      if (gesture === 'hold') this.heldHorn = request;
      this.loadRideSounds().then(() => {
        if (!this.playing) return;
        if (gesture === 'hold' && this.heldHorn !== request) {
          if (request.tapped && this.listener.mode === 'drive' && this.listener.vehicleId === car.id &&
              this.c.currentTime-request.time < .35) this.horn(car,'tap');
          return;
        }
        if (gesture === 'hold') this.heldHorn = null;
        if (gesture === 'hold' || this.c.currentTime-request.time < .4) this.horn(car,gesture);
      }).catch(() => { if (this.heldHorn === request) this.heldHorn = null; });
      return;
    }
    const at = this.position(car,95,true);
    if (at.gain < .002) return;
    const now = this.c.currentTime;
    for (const [delay,duration] of gesture === 'hold' ? [[0,null]] : hornGestures[gesture] || hornGestures.tap) {
      const voice = this.source(name,false,.85*at.gain,at.pan,rate,at.cutoff,bank,
        null,null,{at:now+delay,duration});
      if (gesture === 'hold' && voice) this.heldHorn = {car,voice,time:now};
    }
  }
  releaseHorn(tapped = false) {
    const held = this.heldHorn;
    if (held) held.tapped = tapped;
    this.heldHorn = null;
    if (!held?.voice) return;
    const end = Math.max(this.c.currentTime,held.time+.065);
    held.voice.gain.gain.setTargetAtTime(0,end,.018);
    held.voice.source.stop(end+.085);
  }
  // Reactions suspend the ordinary footstep clock. A tumbling body
  // touches down in stages, and can be in the air for several seconds.
  fallContact(p){
    const r=p.reaction;
    if(!r?.fall || p.water || p.mode!=='walk'){this.fall=null;return;}
    if(this.fall?.reaction!==r)this.fall={reaction:r};
    if(!this.playing || !r.grounded)return;
    const contact=this.fall;
    const load=limit(Math.max(r.landingSpeed||0,r.exit?.speed||0)/19,.18,1);
    const shoulder=r.roll ? r.roll.phase>.53 : r.angle>1.225;
    if(!contact.touch && (r.roll ? r.roll.phase>.184 : r.angle>.64 || r.landingSpeed>4)){
      contact.touch=true;
      if(!shoulder)this.play(this.variation('bagHit','hard2'),p,.26+.16*load,11,1.03-load*.14);
    }
    if(!contact.landed && shoulder){
      contact.landed=true;
      this.play('fall',p,.32+.54*load,16,1.06-.224*load);
      if(r.roll)this.effect('cloth',p,.285+.23*load,8);
    }
    if(!contact.rise && r.recover>.392){
      contact.rise=true;
      this.effect('cloth',p,.29,8);
    }
  }

  feet(sim, time, stepCount) {
    const p = sim.player,
      previous = this.foot;
    const point=p.touchdown;
    const contact=point && point!==this.lastLanding && point.age<=.25?point:null;
    this.lastLanding=point;
    this.foot =
      this.playing && p.mode === 'walk' && !p.move && !p.reaction && !sim.seat && !sim.subway?.journey.aboard
        ? { x: p.x, z: p.z, y: p.y, ground: p.grounded, vy: p.vy || 0, time, stepCount }
        : null;
    if (!previous || !this.foot || time <= previous.time) {
      this.stride = 0;
      return;
    }
    const travel = Math.hypot(p.x - previous.x, p.z - previous.z);
    // Stroke contacts follow the hands. Wading still follows the feet.
    if (!contact && (travel > 2.5 || (!p.grounded && (!p.water || Number.isFinite(p.water.phase))))) {
      this.stride = 0;
      return;
    }
    const landing = contact || p.grounded && !previous.ground,
      speed = travel / (time - previous.time);
    const weight=landing?limit(((contact?.impact??-previous.vy)-2)/6,0,1):0;
    if (!landing && p.slide > 0) { this.stride = 0; return; }
    const stride = 0.78 + limit((speed - 2) / 5, 0, 1) * 0.48;
    this.stride += travel;
    const synced = !p.water && Number.isFinite(stepCount) && Number.isFinite(previous.stepCount);
    if (!landing && (synced ? stepCount === previous.stepCount || travel < .001 : this.stride < stride)) return;
    this.stride = landing ? 0 : this.stride % stride;
    const site=contact||p;
    let surface;
    if(p.water)surface=p.grounded?'wade':'water';
    else if(contact?contact.metal:p.standing)surface='metalStep';
    else if(contact?.floor)surface=contact.floor;
    else if(!contact && sim.room)surface=sim.room.finish?.floor==='wood'?'wood':'tile';
    else surface=this.footing?.(site)||'hard';
    const basic = p.water ? 'water' : surface === 'wood' ? 'wood' : 'hard';
    const variants = basic === 'wood' ? 2 : 3;
    this.stepIndex = (this.stepIndex + 1 + Math.floor(Math.random() * (variants - 1))) % variants;
    this.play(
      this.variation(surface, basic === surface ? basic + (1 + this.stepIndex) : undefined) ||
        basic + (1 + this.stepIndex),
      site,
      0.205 + limit(speed * 0.021, 0, 0.135) + .16*weight,
      10,
      0.96 + 0.08 * Math.random() - .08*weight,
    );
    if (weight>0 && !p.water){
      if(weight>.45)this.play('fall',site,.16+.27*weight,14,1.16-.2*weight);
      this.effect('cloth',site,.074+.18*weight,8);
    }
  }
  boardContact(p,loose) {
    if(loose && loose.taps && this.playing &&
        (this.looseBoard!==loose || loose.taps!==this.boardTaps)){
      this.play(this.variation('wheelLand')||'deckLand',loose,Math.min(.74,.1+.12*loose.impact),16,
        .91+(loose.taps%3)*.08,true);
    }
    if(loose?.pickup?.held && this.caughtBoard!==loose && this.playing)
      this.play('wheelSet',loose,.2,8,1.14);
    this.caughtBoard=loose?.pickup?.held?loose:null;
    this.looseBoard=loose;this.boardTaps=loose?.taps;
    const board = this.playing && p.mode === 'skate' ? p.board : null;
    if (board && this.board === board) {
      const grinding = Boolean(board.grind);
      if (this.boardGround && !p.grounded && !grinding && board.trick) {
        const family = ['kickflip','heelflip'].includes(board.trick) ? 'flipPop' : 'olliePop';
        this.play(this.variation(family) || 'deckPop',p,.53,12,.97+Math.random()*.06);
      }
      if (!this.boardGround && p.grounded && !grinding) {
        const impact = limit(.27-this.boardVy*.08,.29,.90);
        this.play(this.variation('wheelLand') || 'deckLand',p,impact,12,1.04-impact*.12);
      }
      if (grinding && !this.boardGrinding) this.play('railOn',p,.58,12);
      if (this.boardManual && !board.manual && p.grounded && !grinding)
        this.play('wheelSet',p,.28,10);
      // The pushing sole reaches the pavement at 27% of the animated stroke.
      const nextStroke = !this.boardPushing || board.phase < this.boardPhase || board.pushFoot !== this.boardFoot;
      if (board.pushing && p.grounded && !grinding && board.phase >= .27 && (nextStroke || this.boardPhase < .27)) {
        this.play(this.variation('shoePush'),p,.27+Math.min(.08,(p.speed||0)*.01),10,.96+Math.random()*.08);
      }
    } else if (!loose && !board && this.board && this.playing && p.reaction) {
      this.play(this.variation('wheelLand') || 'deckLand',p,.65,15,.89);
    }
    this.board = board;
    this.boardGround = p.grounded || Boolean(board?.grind);
    this.boardGrinding = Boolean(board?.grind);
    this.boardManual = board?.manual;
    this.boardPhase = board?.phase;
    this.boardFoot = board?.pushFoot;
    this.boardPushing = board?.pushing;
    this.boardVy = p.vy || 0;
  }
  wheels(p, pedaling, boardSurface) {
    const speed = Math.abs(p.speed);
    if (speed < 0.35) return;
    const volume = limit(speed / 5, 0, 1);
    if (p.mode === 'skate' && (p.grounded || p.board?.grind)) {
      const board = p.board || {}, surface = boardSurface?.(p) || 'concrete';
      const soft = ['grass','dirt','woodland'].includes(surface);
      const roll = board.grind ? 'boardRail' : surface === 'deck' ? 'boardWood' :
        surface === 'road' || soft || surface === 'rock' ? 'boardAsphalt' : 'boardConcrete';
      const name = this.rideBank ? roll : board.grind ? 'deckScrape' : 'deckRoll';
      const gain = volume * (soft ? .18 : board.manual ? .31 : .47);
      const at = {pan:0,gain:1,cutoff:soft ? 1350 : 5800 + Math.min(speed,10)*850};
      this.mixLoop('board',name,at,gain,limit(.68+speed*.076,.68,1.47));
      if (board.braking && p.grounded && !board.grind)
        this.loop('shoeBrake','boardBrake',p,.36*volume,10,.84+volume*.23);
    } else if (p.mode === 'bike') {
      this.loop(
        'bike',
        pedaling ? 'bikeChain' : 'bikeHub',
        p,
        0.41 * volume,
        12,
        limit(0.56 + speed * 0.1, 0.6, 1.65),
      );
    }
  }
  streetLife(sim, {hours, daylight, altitude}) {
    const p = sim.player, now = this.c.currentTime;
    // The contact map contains only currently loaded street trees, park trunks and scaffold posts.
    if (!(now < this.nextStreetScan)) {
      this.nextStreetScan = now + 1;
      this.canopy = this.scaffold = null;
      let treeRange = 36, workRange = 48;
      for (const [group, bodies] of sim.streetObjects?.groups || []) {
        const shed = group === 'shedPost';
        if (typeof group !== 'string' || !shed && group !== 'tree' && !group.startsWith('park-trees')) continue;
        for (const body of bodies) {
          if (body.pose) continue;
          const d = distance(body, p);
          if (shed && d < workRange) {
            workRange = d;
            this.scaffold = {x:body.x, y:body.y + body.height, z:body.z};
          } else if (!shed && d < treeRange) {
            treeRange = d;
            this.canopy = {x:body.x, y:body.y + Math.min(7,body.height || 4), z:body.z};
          }
        }
      }
    }
    if (this.streetBank && this.scaffold && hours >= 8 && hours < 17 && !(now < this.nextWork)) {
      this.effect('worksite', this.scaffold, .39, 54, true);
      this.nextWork = now + 12 + Math.random() * 21;
    }
    if (this.canopy) {
      this.loop('leaves', 'leaves.street.0', this.canopy, .18, 36, 1, true);
      if (this.streetBank && daylight && !(now < this.nextSparrow)) {
        this.effect('sparrow', this.canopy, .33, 37, true);
        this.nextSparrow = now + 10 + Math.random() * 19;
      }
    }
    const street = Math.max(0, 1 - Math.max(0, altitude - 3) / 40);
    const plaza = limit(1 - Math.hypot(p.x - 1305, p.z + 3764) / 245, 0, 1);
    const traffic = this.trafficLevel || 0;
    const late = hours < 5 || hours >= 23;
    const at = {gain:this.streetLevel * street, cutoff:Math.min(5500,this.streetCutoff), pan:0};
    this.mixLoop('plazaBed', 'plaza.street.0', at, plaza * (late ? .10 : .28), 1);
    const cityLevel = (1 - plaza) * (late ? .07 + .10*traffic : .23*traffic);
    this.mixLoop('streetBed', late ? 'nightStreet.street.0' : 'avenue.street.0', at, cityLevel, 1);
    // A passing rider carries the sound with them, even when the listener is still.
    let closest = null, near = 22;
    for (const r of sim.bikeTraffic?.riders || []) {
      if (r.abandoned || r.crash || r.speed < .65) continue;
      const d = distance(r,p);
      if (d < near) { closest = r; near = d; }
    }
    if (closest) this.loop('passingBike', 'bikeHub', closest, .24 * Math.min(1,closest.speed / 4),
      22, limit(.66 + closest.speed * .09,.72,1.55), true);
  }
  pedestrianSteps(people, now) {
    // A few individual pairs of feet can be distinguished over the crowd bed.
    const nearby = [];
    for (const person of people) {
      if (person.gone || person.sitting || person.cycling || person.reaction || person.state === 'down') continue;
      const d = distance(person, this.listener);
      if (d < 11) nearby.push({ person, d });
    }
    nearby.sort((a, b) => a.d - b.d);
    for (const { person } of nearby.slice(0, 4)) {
      const old = this.walkers.get(person);
      const travel = old ? Math.hypot(person.x - old.x, person.z - old.z) : 0;
      const dt = now - (old?.time ?? now);
      const continuous = dt > 0 && dt < 0.4 && travel < 9 * dt;
      let stride = continuous ? old.stride + travel : Math.random() * 0.65;
      const pace = continuous ? travel / dt : 0;
      const length = 0.69 + Math.min(pace, 5) * 0.07;
      let variant = old?.variant ?? 0;
      if (travel > 0 && stride >= length) {
        stride %= length;
        variant = (variant + 1 + Math.floor(Math.random() * 2)) % 3;
        const surface = this.footing?.(person) || 'hard';
        this.play(
          this.variation(surface, surface === 'hard' ? 'hard' + (variant + 1) : undefined) ||
            'hard' + (variant + 1),
          person,
          0.125 + Math.min(pace, 5) * 0.019,
          13,
          0.91 + Math.random() * 0.13,
          true,
        );
      }
      this.walkers.set(person, { x: person.x, z: person.z, time: now, stride, variant });
    }
  }
  streetVoices(sim, people, enclosed) {
    const p = sim.player;
    let count = 0,
      nearest = null;
    let witness = null, candidate = null, companion = null, bystander = null;
    const incident = this.witnessSite, now = this.c.currentTime;
    let conversing = false, unsafe = false;
    const offer = (actor, kind, priority, d) => {
      if (!candidate || priority > candidate.priority || priority === candidate.priority && d < candidate.d)
        candidate = {actor, kind, priority, d};
    };
    for (const person of people) {
      // Somebody knocked flat says nothing. Somebody lying there with a round in them does.
      if (enclosed || person.gone || person.dead || person.out || person.state === 'down' && !person.wound) continue;
      const d = distance(person, p);
      if (d >= 18) continue;
      count += 1 - d / 18;
      if (!nearest || d < distance(nearest, p)) nearest = person;
      if (person.talkingTo) { conversing = true; continue; }
      const last = this.observations.get(person);
      const dt = last ? now - last.time : Infinity;
      // Close behind, both walking in the same direction, for several seconds.
      // Waiting at a light or briefly overtaking someone shouldn't trigger it.
      const dx = p.x - person.x, dz = p.z - person.z, heading = person.heading || 0;
      const fx = Math.sin(heading), fz = Math.cos(heading);
      const following = p.mode === 'walk' && person.state === 'walk' && d < 3.4 &&
        dx * fx + dz * fz < -.55 && Math.abs(dx * fz - dz * fx) < 1.2 &&
        (p.velocityX || 0) * fx + (p.velocityZ || 0) * fz > .65 && person.walkSpeed > .65;
      const seconds = following && dt < .45 ? (last.follow || 0) + dt : 0;
      const kind = pedestrianSituation(person) || (seconds > 5 ? 'followed' : null);
      if (kind && kind !== 'followed') unsafe = true;
      // The wounded call out again when nobody has come.
      const fresh = !last || last.kind !== kind || dt >= .45 || kind === 'wounded' && now - last.since > 14;
      const since = fresh ? now : last.since;
      const used = !fresh && last.used;
      this.observations.set(person, {time:now, kind, since, used, follow:seconds});
      const speaker = this.speakers.get(person);
      const quiet = now - (speaker?.last ?? -Infinity) >= 17;
      const justChatting = this.exchange && (person === this.exchange.a || person === this.exchange.b);
      if (kind && !used && now - since < 1.4 && d < 15 && (quiet || justChatting))
        offer(person, kind, kind === 'followed' ? 1 : kind === 'flee' ? 2 : 3, d);
      if (incident && person !== incident.victim && distance(person, incident) < 11 &&
          (!witness || distance(person, incident) < distance(witness, incident))) witness = person;
      if (!kind && !this.exchange && now >= (this.nextExchange ?? 0) && d < 8 && (person.state === 'wait' || person.state === 'rest')) {
        if (!bystander) bystander = person;
        else if (!companion && Math.abs((person.y||0)-(bystander.y||0)) < .8 && distance(person,bystander) < 2.7) companion = person;
      }
    }
    if (nearest && p.mode === 'walk') this.synthesis.warm();
    if (incident && now - incident.time >= .28) {
      if (witness && now - incident.time < 1.4) offer(witness, incident.situation, 4, distance(witness,p));
      this.witnessSite = null;
    }
    for (const officer of sim.police?.officers || []) {
      const d = distance(officer,p),stop=sim.police.roadside;
      const radio=officer.radio;
      if(radio?.start && !radio.spoken && radio.until>sim.elapsed && !officer.reaction && !officer.dead && d<24 &&
          (!enclosed || officer.room && officer.room.plan===sim.room)){
        radio.spoken=true;
        this.say(officer,radio.text,true,undefined,undefined,[8]);
        continue;
      }
      if(stop?.id===officer.id && stop.stage==='order' && !enclosed && stop!==this.spokenStop){
        this.spokenStop=stop;
        this.say(officer,'Driver, step out of the car. Keep your hands where I can see them.',true,undefined,undefined,[8]);
        continue;
      }
      if (!enclosed && !stop && !officer.exiting && sim.police.state === 'chase' && officer.sees && !officer.returning &&
          !officer.reaction && !officer.dead && d < 23 && now - this.speakerFor(officer).last >= 17)
        offer(officer, officer.cuffing || officer.aiming ? 'arrest' : 'chase', 5, d);
    }
    if (count > 1) this.loop('people', 'crowd', nearest, Math.min(.3, count * .045), 28, 1, true);
    const pair = this.exchange;
    if (pair) {
      const present = actor => this.observations.get(actor)?.time === now && !pedestrianSituation(actor) &&
        !actor.talkingTo && ['rest','wait'].includes(actor.state) && distance(actor,p) < 9;
      if (conversing || enclosed || unsafe || candidate || p.mode !== 'walk' || now >= pair.until ||
          !present(pair.a) || !present(pair.b) || distance(pair.a,pair.b) >= 3) {
        const belongs = (actor, line) => (actor === pair.a && line === pair.lines[0]) ||
          (actor === pair.b && line === pair.lines[1]);
        if (this.pendingSpeech && belongs(this.pendingSpeech.actor,this.pendingSpeech.line)) this.pendingSpeech = null;
        if ((candidate || conversing) && this.talker && belongs(this.talker,this.speakers.get(this.talker)?.line)) {
          if (this.voice && now < this.voiceEnd) {
            this.voice.gain.gain.setTargetAtTime(0,now,.025);
            this.voice.source.stop(now+.1);
          }
          this.nextVoice = this.voiceEnd = now;
        }
        this.exchange = null;
      }
    }
    if (conversing || now < this.nextVoice || this.pendingSpeech) return;
    if (candidate) {
      const seen = this.observations.get(candidate.actor);
      if (seen) seen.used = true;
      const speaker = this.speakerFor(candidate.actor);
      if (pair && (candidate.actor === pair.a && speaker.line === pair.lines[0] ||
                   candidate.actor === pair.b && speaker.line === pair.lines[1])) speaker.last = -Infinity;
      if (now - speaker.last >= 17) this.react(candidate.actor, candidate.kind);
      return;
    }
    if (unsafe || enclosed || p.mode !== 'walk' || this.synthesis.failed) return;
    if (this.exchange) {
      if (!pair.answering && this.speakers.get(pair.a)?.line === pair.lines[0]) {
        pair.answering = true;
        this.say(pair.b, pair.lines[1]);
      } else this.exchange = null;
    } else if (companion && !this.tables.pair && now >= (this.nextExchange ?? 0) &&
        [bystander,companion].every(actor => now - this.speakerFor(actor).last >= 17) &&
        (!sim._hasSight || sim._hasSight(bystander,companion))) {
      this.exchangeDeck ??= [];
      if (!this.exchangeDeck.length) this.exchangeDeck.push(...exchanges);
      const [lines] = this.exchangeDeck.splice(Math.floor(Math.random()*this.exchangeDeck.length),1);
      this.exchange = {a:bystander,b:companion,lines,until:now+12};
      this.nextExchange = now + 24 + Math.random()*14;
      this.say(bystander, lines[0]);
    }
  }
  patrolSiren(sim, car) {
    const now = this.c.currentTime, p = sim.player;
    if (!this.sirenBank && !this.sirenLoad && now >= (this.sirenRetry || 0)) {
      this.sirenLoad = this.readBank('sirens.json', 'sirens.flac')
        .then(bank => { this.sirenBank = bank; })
        .catch(() => { this.sirenRetry = this.c.currentTime + 15; })
        .finally(() => { this.sirenLoad = null; });
    }
    let unit = this.sirens.get(car);
    if (!unit) {
      unit = sirenProfile(car.id);
      this.sirens.set(car, unit);
    }
    const angle = car.angle || 0, fx = Math.sin(angle), fz = Math.cos(angle);
    const horn = { x: car.x + 1.6 * fx, y: (car.y || 0) + .75, z: car.z + 1.6 * fz };
    const ear = { x: p.x, y: (p.y || 0) + 1.5, z: p.z };
    const d = distance(ear, horn), dt = now - unit.lastTime;
    // Measure actual relative motion, including AI turns and a moving listener.
    // Discard jumps from travel, car recycling or returning from pause.
    const radial = dt > 0 && dt < .45 ? (d - unit.distance) / dt : 0;
    const speed = Math.abs(radial) < 100 ? radial : 0;
    unit.lastTime = now; unit.distance = d;
    const fromSeat = p.vehicleId === car.id;
    const facing = limit(((p.x - horn.x) * fx + (p.z - horn.z) * fz) / Math.max(1, d), -1, 1);
    const at = this.position(horn, 450, true);
    const dx = horn.x - ear.x, dy = horn.y - ear.y, dz = horn.z - ear.z;
    const forward = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), norm = Math.max(d, .1);
    at.direction = {
      x: (dz * Math.sin(this.yaw) - dx * Math.cos(this.yaw)) / norm,
      y: (dy * cp - forward * sp) / norm,
      z: -(forward * cp + dy * sp) / norm,
    };
    if (!unit.path || now >= unit.probeAt || !(dt < .45) || Math.abs(radial) >= 100) {
      // Trace the outside portion to the entrance. The room's door filter
      // handles the rest of the path from the entrance to the player's ears.
      const entry = sim.room && sim.doorway?.plan;
      const portal = entry && Number.isFinite(entry.nx) ?
        { x: entry.x + entry.nx, y: (sim.doorway.floor ?? p.y ?? 0) + 1.5, z: entry.z + entry.nz } : ear;
      unit.path = sirenPath(sim, portal, horn);
      unit.probeAt = now + .23 + .12 * unit.phase;
    }
    const blocked = 1 - Math.exp(-unit.path.solid / 7);
    at.gain = this.streetLevel * (1 - Math.min(1, d / 450) ** 2) / (1 + d / 42)
      * (.84 + .16 * facing) * (1 - .72 * blocked);
    at.cutoff = Math.min(at.cutoff, (11200 + 4200 * facing) / (1 + d / 240) * (1 - .88 * blocked));
    if (fromSeat) at.pan *= .2;
    const cycle = (now + unit.phase * unit.cycle) % unit.cycle;
    const junction = car._edge?.to;
    if (junction?.plan && car.speed > 3 && Math.hypot(car.x - junction.x, car.z - junction.z) < 12 + 20 * unit.phase)
      unit.junctionUntil = now + 1.2;
    const yelp = now < unit.junctionUntil || cycle < unit.yelpSeconds;
    const name = this.sirenBank ? (yelp ? 'yelp' : 'wail') : 'siren';
    const rate = unit.tuning * (fromSeat ? 1 : limit(343 / (343 + speed), .8, 1.25));
    const voice = this.mixLoop('siren' + car.id, name, at, .95, rate, this.sirenBank, unit.phase);
    if (voice) this.sirenReflection(voice, unit.path.bounce);
  }
  sirenReflection(voice, bounce) {
    const c = this.c, now = c.currentTime;
    if (!voice.echo && bounce && c.createDelay) {
      const delay = c.createDelay(.25), filter = c.createBiquadFilter(), gain = c.createGain();
      const pan = c.createStereoPanner?.();
      filter.type = 'lowpass'; filter.frequency.value = 2900; gain.gain.value = 0;
      delay.delayTime.value = bounce.delay;
      voice.gain.connect(delay).connect(filter).connect(gain);
      if (pan) gain.connect(pan).connect(this.background); else gain.connect(this.background);
      voice.echo = { delay, gain, pan };
      const release = voice.source.onended;
      voice.source.onended = () => { release(); delay.disconnect(); filter.disconnect(); gain.disconnect(); pan?.disconnect(); };
    }
    if (!voice.echo) return;
    const { delay, gain, pan } = voice.echo;
    gain.gain.setTargetAtTime(bounce?.level || 0, now, .12);
    if (bounce) {
      delay.delayTime.setTargetAtTime(bounce.delay, now, .12);
      pan?.pan.setTargetAtTime(this.position(bounce, 450).pan, now, .09);
    }
  }
  vehicles(sim, throttle, braking) {
    const p = sim.player;
    const cabin = cabinVisit(p);
    const engines = [];
    for (const car of sim.cars) {
      const d = distance(car, p);
      if (d > 450) continue;
      const speed = Math.abs(car.speed || 0);
      if ((car.type==='police' || car.unit==='medical') && car.siren && !car.destroyed)
        this.patrolSiren(sim, car);
      if (d > 65) continue;
      const observed = this.cars.get(car);
      const old = observed && this.c.currentTime - observed.seen < 0.45 ? observed : null,
        open = (car.doorOpen || 0) > 0.035;
      if (old && old.open !== open && !car.destroyed) {
        const outside = !cabin || car.id !== cabin.id || cabin.roof < .5;
        const door = open ? 'unlatch' : 'latch';
        this.play(outside ? door : this.variation(open ? 'cabDoorOpen' : 'cabDoorClose', door), car, .85, 38, 1, outside);
      }
      const driving = Boolean(car.controlled || (p.vehicleId != null && car.id === p.vehicleId));
      const atWheel = driving && p.mode === 'drive';
      const dt = old ? this.c.currentTime - old.seen : 0;
      const acceleration = dt > 0 ? (speed - old.speed) / dt : 0;
      const slowing = atWheel ? braking || throttle * car.speed < 0 : acceleration < -1.8;
      const demand = atWheel ? (slowing ? 0 : Math.abs(throttle)) : limit(acceleration / 3.5, 0, 1);
      // Keep a distinct state for traffic so it cannot advance a
      // player's engine a second time, even during a change of driver.
      const traffic = atWheel && car._motor ? null : advanceEngine(old?.traffic, car, demand, dt);
      const {gear, electric, load, revs, shifting} = traffic ?? car._motor;
      const glass = car.brokenGlass | car.shotGlass;
      let shifted = old?.shifted ?? -Infinity;
      if (old && glass & ~old.glass) this.effect('glassBreak', car, 0.68, 42, !driving);
      if (old && driving && !old.driving && old.parked && !car.destroyed)
        this.effect(electric ? 'evOn' : heavy(car) ? 'heavyOn' : 'motorOn', car, 0.63, 36);
      if (old?.driving && !driving && car.parked && !electric && !car.destroyed)
        this.effect(heavy(car) ? 'heavyOff' : 'motorOff', car, 0.48, 28);
      if (
        old?.driving &&
        atWheel &&
        gear !== old.gear &&
        !electric &&
        car.speed > 0 &&
        this.c.currentTime - shifted > 0.65
      ) {
        this.effect('gear', car, 0.22, 9);
        shifted = this.c.currentTime;
      }
      if (car.speed < -0.6 && ['van', 'bus'].includes(car.shape || car.type) && !car.destroyed)
        this.loop('reverse' + car.id, 'reverse.0', car, 0.47, 50, 1, true);
      this.cars.set(car, {
        seen: this.c.currentTime,
        traffic,
        distance: d,
        open,
        speed,
        driving,
        glass,
        gear,
        shifted,
        parked: car.parked,
      });
      const tireSpeed = Math.hypot(car.velocityX || 0, car.velocityZ || 0);
      const sideways = tireSpeed * Math.abs(Math.sin(car.slipAngle || 0));
      const scrub = Math.max((sideways - 1.8) / 9, (car.tireScrub || 0) * .58);
      if (!car.destroyed && car.grounded !== false && tireSpeed > 4 && scrub > .015) {
        this.loop(
          'skid' + car.id,
          'tireSkid',
          car,
          limit(scrub, 0, 0.72),
          48,
          0.91 + Math.min(sideways / 45, 0.28),
          true,
        );
      }
      if (car.destroyed || car.burningSince != null) continue;
      if (!driving && (car.parked || (speed < 1 && !car._edge && !car.hired))) continue;
      const radial = dt > 0 && !driving ? (d - old.distance) / dt : 0;
      const doppler = 343 / (343 + limit(radial, -45, 45));
      engines.push({ car, speed, d, revs, shifting, driving, electric, load, slowing, acceleration, doppler });
    }
    engines.sort((a, b) => Number(b.driving) - Number(a.driving) || a.d - b.d);
    for (const { car, speed, revs, shifting, driving, electric, load, slowing, acceleration, doppler } of engines.slice(0, 8)) {
      const performance = car.identity?.performance;
      const outside = !driving;
      const at = this.position(car, 55, outside);
      if (driving) at.pan = 0;
      if (!electric) {
        const idle = driving && this.detailBuffer ? (heavy(car) ? 'heavyCab.0' : 'motorCab.0')
          : heavy(car) ? 'largeMotor' : 'motor';
        this.mixLoop('motor' + car.id, idle, at, (driving ? .43 : speed < 1 ? .17 : .30) * (1 + load * .17), revs * doppler);
      }
      if (!this.rideBank) continue;
      if (electric) {
        this.mixLoop('drive' + car.id, 'electricDrive', at, limit(speed / 7, 0, 1) * (.14 + .09 * load),
          (.75 + Math.min(speed, 40) * .023) * doppler);
      } else {
        const sporty = performance?.hp >= 300 || (car.shape === 'coupe' && !performance?.hp);
        const pull = performance?.fuel === 'D' ? 'dieselPull' : sporty ? 'sportPull' : 'petrolPull';
        const pullVolume = load * (driving ? .39 : .30) * (shifting ? 1 - .62 * load : 1);
        this.mixLoop('drive' + car.id, pull, at, pullVolume, revs * doppler);
      }
      if (car.grounded === false || speed < .45) continue;
      const surface = driving || car._loose > 0 ? this.footing?.(car) : 'hard';
      const loose = ['dirt', 'grass', 'woodland', 'gravel'].includes(surface);
      const road = this.position(car, 48, outside);
      if (driving) {
        road.pan = 0;
        road.cutoff = Math.min(road.cutoff, this.streetCutoff);
      }
      const roadLevel = Math.min(1, speed / 24) ** .74 * (driving ? .38 : .53);
      this.mixLoop('tread' + car.id, loose ? 'looseTread' : 'roadTread', road, roadLevel,
        (.78 + Math.min(speed, 40) * .018) * doppler);
      // Ordinary stops leave just the diminishing tread noise. Hard braking on
      // pavement brings in a separate contact sound while the wheels slow.
      if (slowing && !loose && speed > 2) {
        const pressure = limit((-acceleration - 2) / 6, 0, 1);
        this.mixLoop('brake' + car.id, 'brakeFriction', road, .24 * pressure * Math.min(1, speed / 9),
          (.81 + Math.min(speed, 30) * .012) * doppler);
      }
    }
  }
  interiors(sim, reading) {
    const view = sim.doorway;
    const openness = Math.abs(view?.door?.angle || 0);
    if (view && view === this.doorView && view.door && view.plan) {
      const frame = { x: view.plan.x, z: view.plan.z, y: view.floor };
      if (!this.doorOpen && openness > 0.21) {
        this.doorOpen = true;
        this.play(this.variation('shopOpen', 'shopOpen'), frame, 0.64, 16);
      } else if (this.doorOpen && openness < 0.065) {
        this.doorOpen = false;
        this.play(this.variation('shopClose', 'shopClose'), frame, 0.62, 19);
      }
    } else this.doorOpen = openness > 0.21;
    this.doorView = view;
    const level = sim.room ? 1 : Math.min(1, openness) * 0.32;
    if (!level) return;
    if (view?.hasDiningSeat || sim.room?.place?.kind === 'library' || reading) this.rooms.prepare();
    this.rooms.read(reading?.work, sim.player, .3);
    for (const actor of view?.actors || []) {
      if (actor.gone || actor.escape) continue;
      if (actor.sitting && actor.piano) playPiano(this, actor, level);
      const owner = actor.serviceOwner,
        station = owner?.cooking?.at;
      const task = owner?.task;
      if (actor.sitting && actor.reading) {
        this.rooms.prepare();
        this.rooms.read(actor.reading, actor.reading, .21 * level);
      }
      this.rooms.service(task, actor, level);
      if (task !== this.kitchenTasks.get(actor)) {
        this.kitchenTasks.set(actor, task);
        if (task && !task.point && !task.delivery && !task.glass && task.actor === actor) {
          if (task.phase === 'setting down plate' || station === 'pass')
            this.effect('plate', actor, 0.43 * level, 12);
          else if (['wok', 'range', 'flat'].includes(station)) this.effect('pot', actor, 0.34 * level, 12);
          else if (station === 'bar' || (task.phase === 'making drink' && task.face?.shape === 'espresso'))
            this.effect('glassClink', actor, 0.33 * level, 11);
        }
      }
      if (actor.clip === 'cutHair') this.loop(actor, 'snip', actor, 0.64 * level, 13);
      else if (actor.clip === 'chop') this.loop(actor, 'chop', actor, 0.54 * level, 13);
      else if (
        actor.clip === 'reach' &&
        (actor.preparation ? ['steam','steamFoam','extract'].includes(actor.preparation.action) :
          station === 'espresso' || (owner?.phase === 'making drink' && owner.task?.face?.shape === 'espresso'))
      )
        this.loop(actor, 'espresso', actor, 0.51 * level, 17);
      else if (
        actor.clip === 'flip' ||
        (actor.clip === 'toss' && station === 'wok') ||
        (actor.clip === 'stir' && ['range', 'boil', 'steam'].includes(station)) ||
        (station === 'fry' && actor.clip === 'reach')
      )
        this.loop(actor, 'sizzle', actor, 0.55 * level, 15);
    }
  }
  update(sim, time, playing, { reading, tableMate, seatedTime, yaw = 0, pitch = 0, people = [], throttle = 0, braking = false, pedaling = false, footing, boardSurface, stepCount, hours = 12, daylight = true, altitude = 0 } = {}) {
    this.listener = sim.player;
    this.yaw = yaw;
    this.pitch = pitch;
    this.playing = playing;
    this.footing = footing;
    const p = sim.player;
    const { enclosed, underwater, cutoff, gain } = streetTransmission(sim);
    this.streetCutoff = cutoff;
    this.streetLevel = gain;
    // Reuse the current bystanders. The patio stays the same listening
    // space when a chair is freed or another guest comes into view.
    this.patio.actors = playing && p.mode==='walk' && !enclosed && !underwater && !sim.busPassenger &&
      !sim.subway && sim.bystanders?.length ? sim.bystanders : null;
    const dining = this.patio.actors ? this.patio : sim.room && playing ? sim.doorway : null;
    this.tables.update(dining, tableMate, seatedTime);
    this.records.update(sim,playing);
    this.fallContact(p);
    this.feet(sim, time, stepCount);
    if (this.heldHorn && (!playing || p.mode !== 'drive' || sim.vehicle !== this.heldHorn.car ||
        sim.vehicle?.destroyed || sim.ending)) this.releaseHorn();
    this.boardContact(p,sim.looseBoard);
    if (playing && this.voice && this.voiceEnd > this.c.currentTime) {
      const at = this.position(this.talker, this.voiceRange, this.voiceOutside);
      this.voice.pan?.pan.setTargetAtTime(at.pan, this.c.currentTime, 0.08);
      this.voice.filter.frequency.setTargetAtTime(at.cutoff, this.c.currentTime, 0.08);
      this.voice.gain.gain.setTargetAtTime(0.85 * at.gain, this.c.currentTime, 0.08);
    }
    if (playing && this.nextMix > this.c.currentTime) return;
    this.nextMix = playing ? this.c.currentTime + 0.065 : 0;
    for (const voice of this.loops.values()) voice.used = false;
    this.trains.update(playing ? sim.subway : null);
    this.platformMusic.update(playing ? sim.subway?.musician : null);
    const duck =
      playing && this.c.currentTime < this.impactUntil
        ? 0.43
        : playing && this.voice && this.c.currentTime < this.voiceEnd
          ? 0.58
          : 1;
    if (duck !== this.lastDuck) {
      this.background.gain.setTargetAtTime(duck, this.c.currentTime, duck < 1 ? 0.05 : 0.25);
      this.lastDuck = duck;
    }
    if (playing) {
      for (const {voice,actor,volume,range} of this.streetTails.values()) {
        const at = this.position(actor, range, true);
        voice.pan?.pan.setTargetAtTime(at.pan, this.c.currentTime, .07);
        voice.filter.frequency.setTargetAtTime(at.cutoff, this.c.currentTime, .09);
        voice.gain.gain.setTargetAtTime(volume * at.gain, this.c.currentTime, .08);
      }
      const water = p.water || sim.transport?.active?.spec.kind === 'boat' ? 1 : this.shoreLevel;
      if (!enclosed && water > 0) this.loop('shore', 'shore', null, 0.34 * water, 1);
      if (!enclosed && !underwater) this.streetLife(sim, {hours, daylight, altitude});
      this.streetVoices(sim, people, enclosed);
      if (!enclosed) this.pedestrianSteps(people, this.c.currentTime);
      this.wheels(p, pedaling, boardSurface);
      this.vehicles(sim, throttle, braking);
      this.interiors(sim, reading);
    } else {
      if (this.wasPlaying) {
        this.cars = new WeakMap();
        this.walkers = new WeakMap();
        this.contacts = new WeakMap();
        this.pendingSpeech = null;
        this.witnessSite = null;
        this.exchange = null;
        this.impactUntil = 0;
        this.doorView = null;
        for (const source of this.transients) source.stop();
        this.transients.clear();
        this.streetTails.clear();
      }
      this.voice = null;
    }
    this.wasPlaying = playing;
    for (const [key, voice] of this.loops)
      if (!voice.used) {
        voice.gain.gain.setTargetAtTime(0, this.c.currentTime, 0.025);
        voice.source.stop(this.c.currentTime + 0.12);
        this.loops.delete(key);
      }
  }
}
