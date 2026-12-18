import * as THREE from './vendor/three.module.min.js';

// A tile lists the cars whose headlights or tail lights can reach it. The
// receiver evaluates each light at its own world height, even on stacked roads.
const TILES = 24, WIDTH = 128;
const BEAM_START = 2, BEAM_LENGTH = 30, BEAM_WIDTH = 7.5;
const HIGH_LENGTH = 65, HIGH_WIDTH = 9;
const TAIL_OFFSET = 3.2, TAIL_RADIUS = 3;

export function headlightSetting(car) {
  return car.headlights ?? (car.lampsOn === false ? 'off' : car.lampsOn === true ? 'normal' : 'auto');
}

export function effectiveHeadlights(car) {
  if (!car.controlled) return car.parked && !car.hired && !car.chauffeured ? 'off' : 'auto';
  if (car.highBeamFlash) return 'high';
  return headlightSetting(car);
}

// Bits 0 and 1 of the rear circuit are brake and reverse. One value
// serves both the lamp shader and the pools cast onto nearby surfaces.
export function rearLights(car){
  if(car.destroyed || car.burningSince!=null || car.driverEjected || (car.parked && !car.controlled))return 0;
  return (car.braking?1:0)+(car.reversing?2:0);
}

export class VehicleLights {
  constructor() {
    this.tiles = Array.from({ length: TILES * TILES }, () => []);
    this.texture = null;
  }

  update(cars, minX, minZ, span) {
    for (const tile of this.tiles) tile.length = 0;
    const scale = TILES / span;
    let texels = this.tiles.length;
    for (const car of cars) {
      const lamps=effectiveHeadlights(car),rear=rearLights(car),off=lamps==='off';
      if ((off && !rear) || car.destroyed || car.burningSince!=null || !Number.isFinite(car.y))continue;
      const high=lamps==='high',width=off?TAIL_RADIUS:high?HIGH_WIDTH:BEAM_WIDTH;
      // Pack the switches into the last component of the existing
      // two-texel record. Do not extend a rear-only light 30 m ahead.
      const switches=(high?1:0)+rear*2+(off?8:0);
      const sin = Math.sin(car.angle), cos = Math.cos(car.angle);
      const end = off ? 0 : BEAM_START + (high ? HIGH_LENGTH : BEAM_LENGTH), back = -TAIL_OFFSET - TAIL_RADIUS;
      const mid = (end + back) / 2, half = (end - back) / 2;
      const cx = car.x + mid * sin, cz = car.z + mid * cos;
      const rx = half * Math.abs(sin) + width * Math.abs(cos);
      const rz = half * Math.abs(cos) + width * Math.abs(sin);
      const x0 = Math.max(0, Math.floor((cx - rx - minX) * scale));
      const z0 = Math.max(0, Math.floor((cz - rz - minZ) * scale));
      const x1 = Math.min(TILES - 1, Math.floor((cx + rx - minX) * scale));
      const z1 = Math.min(TILES - 1, Math.floor((cz + rz - minZ) * scale));
      // The four wheel contacts already provide the road's grade and crossfall.
      const rise = -Math.tan(car.pitch || 0), bank = Math.tan(car.roll || 0);
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          this.tiles[z * TILES + x].push(car.x, car.y, car.z, cos, sin, rise, bank, switches);
          texels += 2;
        }
      }
    }
    if (!this.texture || texels > this.texture.image.data.length / 4) {
      this.texture?.dispose();
      const rows = THREE.MathUtils.ceilPowerOfTwo(Math.ceil(texels / WIDTH));
      const data = new Float32Array(WIDTH * rows * 4);
      this.texture = new THREE.DataTexture(data, WIDTH, rows, THREE.RGBAFormat, THREE.FloatType);
      this.texture.name = 'Vehicle lights by street tile';
    }
    const data = this.texture.image.data;
    let cursor = this.tiles.length;
    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      data[i * 4] = cursor;
      data[i * 4 + 1] = tile.length / 8;
      data.set(tile, cursor * 4);
      cursor += tile.length / 4;
    }
    this.texture.needsUpdate = true;
    return this.texture;
  }

  dispose() { this.texture?.dispose(); }
}

export const VEHICLE_LIGHT_GLSL = /* glsl */`
uniform highp sampler2D uNycCarLights;
vec4 nycCarTexel( int index ) {
  return texelFetch( uNycCarLights, ivec2( index % ${WIDTH}, index / ${WIDTH} ), 0 );
}
vec3 nycVehicleLight( vec3 world, vec2 uv, float normalY, float night ) {
  ivec2 tile = ivec2( uv * ${TILES}.0 );
  ivec2 list = ivec2( nycCarTexel( tile.y * ${TILES} + tile.x ).xy );
  vec3 light = vec3( 0.0 );
  for ( int i = 0; i < list.y; i++ ) {
    vec4 car = nycCarTexel( list.x + 2 * i );
    vec4 direction = nycCarTexel( list.x + 2 * i + 1 );
    float high=mod(direction.w,2.);
    float rear=floor(direction.w*.5);
    float brake=mod(rear,2.);
    float reverseLight=mod(floor(rear*.5),2.);
    bool off=direction.w>=8.;
    vec2 delta = world.xz - car.xz;
    float along = dot( delta, vec2( direction.x, car.w ) );
    float across = dot( delta, vec2( car.w, -direction.x ) );
    float above = world.y - ( car.y + along * direction.y + across * direction.z );
    // An underside directly below the tyres faces away from the lamps.
    if ( normalY < -0.4 && above < 0.7 ) continue;
    float ground = smoothstep( -0.8, -0.2, above );
    float reach = ground * ( 1.0 - smoothstep( mix( 0.8, 1.5, high ), mix( 2.5, 4.0, high ), above ) );
    float ahead = ( along - ${BEAM_START}.0 ) / mix( ${BEAM_LENGTH}.0, ${HIGH_LENGTH}.0, high );
    if ( !off && ahead > 0.0 && ahead < 1.0 ) {
      float side = across / ( mix( ${BEAM_WIDTH}, ${HIGH_WIDTH}.0, high ) * mix( 0.16, 1.0, ahead ) );
      float beam = max( 1.0 - side * side, 0.0 ) * pow( 1.0 - ahead, 1.35 ) * smoothstep( 0.0, 0.05, ahead );
      float strength = mix( 2.6, 4.0, high ) * max( night, mix( 0.25, 0.45, high ) );
      light += vec3( 1.0, 0.93, 0.78 ) * ( strength * reach * beam );
    }
    vec2 tail = vec2( across, along + ${TAIL_OFFSET} ) / ${TAIL_RADIUS}.0;
    float pool = max( 1.0 - dot( tail, tail ), 0.0 );
    float tailReach = ground * ( 1.0 - smoothstep( 0.8, 2.5, above ) );
    vec3 color=vec3(.53,.026,.014)*(off?0.:night);
    color+=vec3(2.18,.052,.018)*(brake*mix(.16,1.,night));
    color+=vec3(.91,1.,1.13)*(reverseLight*mix(.19,1.55,night));
    light+=color*(tailReach*pow(pool,2.2));
  }
  return light;
}`;
