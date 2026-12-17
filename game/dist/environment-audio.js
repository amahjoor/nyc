import { cabinVisit } from './car-door.js';
import { rainBuffer } from './rain-sound.js';

const immersedInWater=p=>p.cabinWater?.depth>0 || p.move?.waterExit?.depth>0 || p.water && (p.water.depth ?? (p.water.level-p.y-1.57))>0;
const unit = value => Math.max(0, Math.min(1, value));

// Openings in a shop or vehicle admit the same outside mix for passing
// traffic, voices and weather. Keep the shop's distance attenuation past the sill.
export function streetTransmission(sim, cabin = cabinVisit(sim.player)) {
  const p = sim.player;
  const enclosed = sim.room || sim.subway?.enclosed || sim.subway?.journey?.aboard;
  if (immersedInWater(p)) return { enclosed, underwater:true, cutoff:580, gain:.15 };
  if (enclosed) {
    const frame = sim.doorway?.plan;
    const distance = frame ? Math.hypot(frame.x - p.x, frame.z - p.z) : 0;
    const door = unit(Math.abs(sim.doorway?.door?.angle || 0)) / (1 + distance * .12);
    return { enclosed, cutoff:1100 + door * 5700, gain:.13 + door * .32 };
  }
  if (cabin?.roof) {
    const car = sim.vehicle || sim.cars.find(item => item.id === cabin.id);
    const open = unit(Math.max(car?.doorOpen || 0, car?.missingDoors ? 1 : car?.brokenGlass || car?.shotGlass ? .62 : 0));
    return { cutoff:16000 - cabin.roof * (12800 - open * 8400), gain:1 - cabin.roof * (.38 - open * .32) };
  }
  return { cutoff:16000, gain:1 };
}

function whiteNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

function loop(context, output, buffer, type, frequency, stereo = false) {
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  gain.gain.value = 0;
  const pan = stereo ? context.createStereoPanner?.() : null;
  source.connect(filter).connect(gain);
  if (pan) gain.connect(pan).connect(output);
  else gain.connect(output);
  source.start(context.currentTime, Math.random() * buffer.duration);
  return { source, filter, gain: gain.gain, pan: pan?.pan };
}

/** Street layers follow the simulation's traffic, walkers and nearby water. */
export class EnvironmentAudio {
  constructor(context, output, rumble) {
    this.context = context;
    this.output = output;
    const noise = this.noise = whiteNoise(context);
    this.air = loop(context, output, rumble, 'lowpass', 480);
    this.road = loop(context, output, noise, 'lowpass', 720, true);
    this.nextSample = this.nextShoreSample = this.nextMix = -Infinity;
  }

  // Each layer runs only where it can be heard. Retire loops after their
  // envelope decays, retaining the rendered samples for the next shower.
  weatherLayer(key, buffer, level, type, hz, pan, fade = .14) {
    const now = this.context.currentTime;
    let layer = this[key];
    if (!level && !layer) return;
    if (!layer) {
      const clip = buffer === 'street' ? this.rainClip ??= rainBuffer(this.context)
        : buffer === 'roof' ? this.roofClip ??= rainBuffer(this.context, true) : this.noise;
      layer = this[key] = loop(this.context, this.output, clip, type, hz, pan != null);
    }
    if (level) layer.end = undefined;
    else if (layer.end == null) layer.end = now + fade * 8;
    else if (now > layer.end) {
      layer.source.stop(now);
      this[key] = null;
      return;
    }
    layer.gain.setTargetAtTime(level, now, fade);
    layer.filter.frequency.setTargetAtTime(hz, now, fade);
    layer.pan?.setTargetAtTime(pan, now, fade);
  }

  weather(sim, rain, wet, phase) {
    const player = sim.player;
    const bus = sim.busPassenger;
    const cabin = cabinVisit(player);
    const cover = bus ? 1 : cabin?.roof || 0;
    const car = cabin?.roof ? sim.vehicle || sim.cars.find(c => c.id === cabin.id) : bus?.bus?.frame;
    const { cutoff, gain } = bus ? { cutoff:2950, gain:.56 } : streetTransmission(sim,cabin);
    const roll = !car || car.grounded === false ? 0 : unit(Math.abs(car.speed || 0) / 20);
    const nearby = (this.trafficLevel || 0) * (1 - roll);
    const hiss = wet * gain * (.134 * roll + .084 * nearby);
    const pan = (this.trafficPan || 0) * nearby;
    this.weatherLayer('spray', null, hiss, 'bandpass', Math.min(cutoff * .62, 1560 + 1530 * roll), pan);
    const fade = player.move?.access ? .052 : .14;
    this.weatherLayer('rain', 'street', rain * gain, 'lowpass', cutoff, 0, fade);
    const roof = cover * rain * (.55 + roll * .22);
    this.weatherLayer('roof', 'roof', roof, 'lowpass', 4600, 0, fade);

    // The same phase as the two physical blades. A lower rubber note on
    // reversal gives way to a faster swish through the centre of the arc.
    const active = rain && cabin?.roof && Number.isFinite(phase);
    const sweep = active ? Math.abs(Math.sin(phase * 2 * Math.PI)) : 0;
    const pressure = (1 - sweep) ** 3;
    this.weatherLayer('blades', null, active ? cover * (.053 * sweep + .103 * pressure) : 0,
      'bandpass', 240 + 955 * sweep, active ? .23 * Math.cos(phase * 2 * Math.PI) : 0, .034);
  }

  update(sim, time, playing, { altitude = 0, yaw = 0, shore = () => 0, rain = 0, wet = rain, wiperPhase } = {}) {
    const now = this.context.currentTime;
    const player = sim.player;
    const subway = sim.subway?.enclosed || sim.subway?.journey?.aboard;
    const sheltered = Boolean(sim.room || subway);
    const high = unit((altitude - 8) / 65);
    const immersed = immersedInWater(player);
    const exterior = playing && !sheltered ? (player.mode === 'drive' ? .54 : 1) * (1 - high) : 0;

    if (playing && time >= this.nextSample) {
      this.nextSample = time + .12;
      let traffic = 0, loudest = 0, pan = 0, pitch = 500;
      if (exterior > 0) {
        for (const car of sim.cars) {
          const speed = Math.abs(car.speed);
          if (car.id === player.vehicleId || !(speed > 2) || car.destroyed) continue;
          const dx = car.x - player.x, dz = car.z - player.z;
          const distance = Math.hypot(dx, dz, (car.y || 0) - (player.y || 0));
          if (distance > 90) continue;
          const volume = unit(speed / 13) / (1 + (distance / 15) ** 2);
          traffic += volume;
          if (volume <= loudest) continue;
          loudest = volume;
          pan = (dz * Math.sin(yaw) - dx * Math.cos(yaw)) / Math.max(5, distance);
          pitch = 420 + speed * 30;
        }
      }
      this.trafficLevel = unit(traffic * .73);
      this.trafficPan = pan * .82;
      this.road.pan?.setTargetAtTime(this.trafficPan, now, .12);
      this.road.filter.frequency.setTargetAtTime(immersed ? 230 : pitch, now, .16);
      if (time >= this.nextShoreSample) {
        this.nextShoreSample = time + .48;
        this.waterLevel = exterior > 0 ? shore(player) : 0;
      }
    } else if (!playing) {
      this.nextSample = this.nextShoreSample = -Infinity;
    }

    if (playing !== this.playing || now >= this.nextMix) {
      this.playing = playing;
      this.nextMix = now + (player.move?.access ? .033 : .08);
      const air = playing ? sheltered ? .05 : .22 + high * .22 : 0;
      this.air.gain.setTargetAtTime(air, now, .23);
      this.air.filter.frequency.setTargetAtTime(sheltered || immersed ? 180 : 480 + 490 * high, now, .24);
      this.road.gain.setTargetAtTime(exterior * (.32 * (this.trafficLevel || 0)) * (immersed ? .3 : 1), now, .18);
      const ferry=sim.ferry?.ride?.ship;
      if(ferry || this.wash || this.bowWave){
        const speed=playing && ferry ? unit(Math.abs(ferry.speed)/15) : 0;
        const chop=.88+.079*Math.sin(time*3.3)+.053*Math.cos(time*5.27);
        this.weatherLayer('wash',null,speed*.174*chop,'bandpass',690+1110*speed,.17*Math.sin(time*.74),.24);
        this.weatherLayer('bowWave',null,speed*speed*.082,'lowpass',435+speed*255,-.25,.31);
      }
      if (rain || wet || this.rain || this.roof || this.blades || this.spray) {
        const audible = playing && !immersed && !subway;
        this.weather(sim, audible ? rain : 0, audible ? wet : 0, wiperPhase);
      }
    }
  }
}
