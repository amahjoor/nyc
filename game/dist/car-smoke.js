import * as THREE from './vendor/three.module.min.js';
import { createTireTracks } from './tire-tracks.js';
import { shared } from './gfx-common.js';

// What a damaged car gives off: grey smoke from under the bonnet, thicker and
// darker the worse it is, and a burst of bits where something has just been
// hit. One set of points for all of it.
const PUFFS = 560;

const VERTEX = /* glsl */`
attribute float aHeat;
attribute float aRoll;
attribute vec4 aLife;   // age 0..1, size in metres, darkness 0..1, opacity
varying vec4 vLife;
varying float vHeat;
varying vec4 vEddy;
varying vec3 vLight;
uniform vec3 uNycSunDir;
uniform vec4 uNycFire;
void main(){
  vLife=aLife;vHeat=aHeat;
  vec4 view=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*view;
  float diameter=aLife.y*projectionMatrix[1][1]*uHeight/max(.1,-view.z);
  gl_PointSize=min(diameter,min(222.,uHeight*.48));
  vLife.w*=smoothstep(.14,.68,-view.z);
  float signRoll=sign(aRoll);
  float roll=aRoll+signRoll*aLife.x*(1.+abs(aRoll)*.16);
  vEddy=vec4(cos(roll),sin(roll),aRoll*.827,signRoll);
  vec3 towards=(viewMatrix*vec4(uNycSunDir,0.)).xyz;
  vec3 light=position-uNycFire.xyz;
  vLight=vec3(towards.x,-towards.y,min(1.,uNycFire.w*.068)/(1.+dot(light,light)*2.7));
}`;
const FRAGMENT = /* glsl */`
varying vec4 vEddy;
varying vec3 vLight;
uniform sampler2D uNycNoise;
uniform vec3 uNycAmbientSky;
uniform vec3 uNycKeyColor;
varying vec4 vLife;
varying float vHeat;
void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0;
	float radius2 = dot( p, p );
  if ( radius2 > 1.0 || vLife.w < .005 ) discard;
  float soft = 1.0 - smoothstep( .25, 1.0, sqrt( radius2 ) );
	// Thin as it starts, thickest a little after, gone by the end.
	float fade = smoothstep( 0.0, 0.12, vLife.x ) * ( 1.0 - vLife.x );
	vec3 colour = mix( vec3( 0.62, 0.62, 0.6 ), vec3( 0.09, 0.09, 0.09 ), vLife.z );
	if(vEddy.w!=0.){
    vec2 swirl=mat2(vEddy.x,vEddy.y,-vEddy.y,vEddy.x)*p;
    vec2 uv=swirl*.218+vec2(vEddy.z,vEddy.z*.33);
    vec3 curl=texture2D(uNycNoise,uv+vec2(.074,-.127)*vLife.x).rgb-.5;
    vec3 cloud=texture2D(uNycNoise,uv*1.43+curl.xy*.164-vec2(.18,.03)*vLife.x).rgb-.5;
    float eddy=dot(curl,vec3(.65,.39,.093))+dot(cloud,vec3(.42,.28,.094));
    float rim=1.-smoothstep(.6,1.,radius2);
    if(vHeat>.5){
      vec2 flame=vec2(p.x+.22*eddy,p.y);
      float pinch=1.3-.69*p.y;
      float jet=length(flame*vec2(pinch,.92))+.73*eddy;
      float core=1.-smoothstep(.03,.83,jet+.47*vLife.x);
      soft=rim*(1.-smoothstep(.18,.92,jet));
      colour=mix(vec3(.72,.069,.009),vec3(3.46,.61,.046),core);
      colour=mix(colour,vec3(5.29,3.31,.78),smoothstep(.49,.95,core));
    }else{
      float billow=clamp(1.-radius2*1.26+eddy*1.54,0.,1.);
      soft=rim*billow*(.67+.39*cloud.g+.46*eddy);
      float sun=clamp(.46+dot(p,vLight.xy)*.46-cloud.r*.6-.35*billow,.06,1.);
      vec3 light=vec3(.084)+uNycAmbientSky*.26+uNycKeyColor*(.22*sun);
      float soot=smoothstep(.14,.98,vLife.z);
      vec3 albedo=mix(vec3(.76,.83,.87),vec3(.041,.037,.033),soot);
      colour=albedo*light*(.81+.29*eddy+.39*sun);
      colour+=vLight.z*vec3(1.28,.29,.061)*(.56+.51*billow);
    }
  } else if (vHeat > 1.5) {
    float facet = abs(p.x+.36*p.y)+abs(p.y)*.82;
    soft = 1.0-smoothstep(.64,.91,facet);
    colour = mix(vec3(.32,.50,.54),vec3(1.2,1.28,1.31),.5+.5*cos(vLife.x*16.0+vLife.z*23.0));
  } else if (vHeat > 0.0) {
    float tip = clamp(.5-.5*p.y, 0.0, 1.0);
    vec2 tongue = vec2((p.x + .19*tip*sin(p.y*4.5+vLife.x*7.0))*(1.05+1.6*tip),p.y);
    float radius = length(tongue) + .07*sin(p.y*10.0+p.x*8.0+vLife.x*6.0);
    soft = 1.0-smoothstep(.40,1.0,radius);
    float core = max(0.0, 1.0 - radius - vLife.x * .48);
    colour = mix(vec3(.62,.035,.008), vec3(1.7, .44, .027), core);
    colour = mix(colour, vec3(2.5,1.9,.74), smoothstep(.47,.95,core) * vHeat);
  }
  // Below zero it is not heat but blood: a dark red mist where a bullet went in.
  if (vHeat < 0.0) colour = mix( vec3( 0.36, 0.015, 0.015 ), vec3( 0.10, 0.0, 0.0 ), vLife.z );
  gl_FragColor = vec4( colour, soft * fade * vLife.w );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Keep sideways motion during a spin. The handbrake can lock the rear
// pair while travelling straight with almost no front slip.
function axleSmoke(car,front){
  if(car.destroyed || car.grounded===false || car.parked)return 0;
  const slip=front ? car.frontScrub||0 : Math.max(car.rearScrub??car.tireScrub??0,car._handbrakeBlend||0);
  if(slip<=.36)return 0;
  const speed=Number.isFinite(car.velocityX)&&Number.isFinite(car.velocityZ)
    ? Math.hypot(car.velocityX,car.velocityZ):Math.abs(car.speed||0);
  return Math.max(0,Math.min(1,(slip-.36)/.64,(speed-3.4)/6.4));
}

export function tireSmoke(car){
  return Math.max(axleSmoke(car,true),axleSmoke(car,false));
}

export function createCarSmoke(scene) {
  const position = new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3), life = new THREE.BufferAttribute(new Float32Array(PUFFS * 4), 4);
  const heat = new THREE.BufferAttribute(new Float32Array(PUFFS), 1);
  const roll=new THREE.BufferAttribute(new Float32Array(PUFFS),1);
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('aRoll',roll); geometry.setAttribute('aHeat', heat); geometry.setAttribute('position', position); geometry.setAttribute('aLife', life);
  const material = new THREE.ShaderMaterial({ vertexShader: 'uniform float uHeight;\n' + VERTEX, fragmentShader: FRAGMENT, uniforms: {
    uHeight:{value:500},uNycSunDir:shared.uNycSunDir,uNycFire:shared.uNycFire,
    uNycNoise:shared.uNycNoise,uNycAmbientSky:shared.uNycAmbientSky,uNycKeyColor:shared.uNycKeyColor
  }, transparent: true, depthWrite: false });
  const points = new THREE.Points(geometry, material); points.frustumCulled = false; points.name = 'Car smoke'; points.renderOrder = 6; scene?.add(points);
  for (const attribute of [position,life,heat,roll]) attribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setDrawRange(0,0);
  // Changing the number of scene lights at ignition recompiles every lit material.
  const fireLight = shared.uNycFire.value;
  let flicker = 0, flash = 0;
  // Each puff: where it is, how it is moving, how old it is and how long it lasts.
  const puffs = Array.from({ length: PUFFS }, () => ({ live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, span: 1, size: 1, grow: 0, dark: 0, opacity: 1, falls: false }));
  const spin=()=> (Math.random()<.5?-1:1)*(.35+Math.random()*6.25);
  const visible=[];
  let next = 0; const owed = new Map();
  const tracks=createTireTracks(scene);
  const emit = () => { const puff = puffs[next]; next = (next + 1) % PUFFS; puff.live = true; puff.age = 0; puff.heat = 0; puff.roll=0; return puff; };
  return {
    points,
    collect(car,mesh,now,sources){
      if(car.flood?.entered || !(mesh.visible || car.controlled) || car.destroyed && now-car.explodedAt>=18)return;
      const frontSkid=axleSmoke(car,true),rearSkid=axleSmoke(car,false),skid=Math.max(frontSkid,rearSkid);
      const amount=Math.min(1,Math.max(0,((car.damage||0)-.45)/.5));
      if(!amount && !skid && car.burningSince==null)return;
      sources.push({id:car.id,burning:car.burningSince!=null,x:car.x,y:car.y||0,z:car.z,
        angle:car.angle,amount,vx:car.velocityX??Math.sin(car.angle)*(car.speed||0),
        vz:car.velocityZ??Math.cos(car.angle)*(car.speed||0),skid,
        layout:mesh.userData.detail,rear:mesh.userData.wheels?.[0]?.position,front:mesh.userData.wheels?.[1]?.position,
        rearSkid,frontSkid,wheelHeights:car.wheelHeights,supported:car.wheelSupported,transportId:car.transportId});
    },
    explosion(x, y, z) {
      fireLight.set(x,y+1.2,z,160); flash = .35;
      for (let i=0; i<62; i++) {
        const puff = emit(), angle = i * 2.4, speed = 1 + Math.random()*5, hot = i < 40;
        Object.assign(puff, { x, y: y+.75, z, vx: Math.cos(angle)*speed, vz: Math.sin(angle)*speed, vy: 1+Math.random()*4,
          span: hot ? .45 + Math.random()*.45 : 1.7 + Math.random(), size: hot ? .9 : 1.3, grow: hot ? 2.7 : 2,
          heat: hot ? 1 : 0, dark: .93, opacity: .88, falls: false });
      }
    },
    /** Bits thrown off where two things met: at (x, y, z), `force` in metres a second. */
    burst(x, y, z, force = 8, contact) {
      const count = Math.min(22, Math.round(Math.max(0,force-4) * .8));
      for (let i = 0; i < count; i++) {
        const puff = emit(), turn = Math.random() * Math.PI * 2, out = (.3 + Math.random()) * Math.min(7, force * .45);
        Object.assign(puff, { x, y: y + Math.random() * .5, z, vx: Math.sin(turn) * out, vy: 1 + Math.random() * 3.5, vz: Math.cos(turn) * out, span: .5 + Math.random() * .5, size: .06 + Math.random() * .09, grow: 0, dark: .25 + Math.random() * .6, opacity: 1, falls: true });
      }
      if (contact?.shattered) {
        for (let i=0; i<18; i++) {
          const along=(Math.random()-.5)*.8, outward=Math.random()*1.7;
          Object.assign(emit(), { x:x+along*contact.nz, y:y+.48+Math.random()*.3, z:z-along*contact.nx,
            vx:-contact.nx*outward+(Math.random()-.5)*2, vy:Math.random()*1.8, vz:-contact.nz*outward+(Math.random()-.5)*2,
            span:.32+Math.random()*.22, size:.025+Math.random()*.034, grow:0, dark:Math.random(), opacity:.93, falls:true, heat:2 });
        }
      }
      const dust=contact ? (contact.dusty ? Math.min(5,Math.floor(force/5)) : 0) : 5;
      for (let i = 0; i < dust; i++) {
        const puff = emit();
        Object.assign(puff, { x: x + (Math.random() - .5) * .8, y: y + .2, z: z + (Math.random() - .5) * .8, vx: (Math.random() - .5), vy: .6 + Math.random(), vz: (Math.random() - .5), span: 1 + Math.random() * .6, size: .7, grow: 1.6, dark: .15, opacity: .4, falls: false });
      }
    },
    /**
     * Steam off the street: the city's heating mains run under the avenues and breathe through the manholes. A vent at
     * (x, y, z) gives a slow white plume that leans with the air and thins as it climbs. Call it every frame it is in view.
     */
    steam(x, y, z, dt, id) {
      const due = (owed.get(id) || 0) + dt * 8, whole = Math.floor(due); owed.set(id, due - whole);
      for (let i = 0; i < whole; i++) Object.assign(emit(), { x: x + (Math.random() - .5) * .5, y: y + .05, z: z + (Math.random() - .5) * .5,
        vx: .22 + (Math.random() - .5) * .3, vy: .8 + Math.random() * .8, vz: (Math.random() - .5) * .3,
        span: 2.8 + Math.random() * 1.8, size: .3, grow: .95, dark: 0, opacity: .28 + Math.random() * .12, falls: false, roll:spin(),drag:.95 });
    },
    /**
     * Where a bullet lands, at (x, y, z); (dx, dy, dz) is the way it was going. `kind` is what it hit: 'body' throws a
     * little dark mist back along the shot and out the far side, 'metal' a few sparks, anything else grit and a puff of dust.
     */
    impact(x, y, z, dx, dy, dz, kind = 'wall') {
      const back = (spread, speed) => ({ vx: -dx * speed + (Math.random() - .5) * spread, vy: -dy * speed + (Math.random() - .3) * spread, vz: -dz * speed + (Math.random() - .5) * spread });
      if (kind === 'glass') {
        for (let i = 0; i < 24; i++) Object.assign(emit(), { x:x+(Math.random()-.5)*.4, y:y+(Math.random()-.5)*.65, z:z+(Math.random()-.5)*.4,
          ...back(4.4,Math.random()*2-.8),span:.38+Math.random()*.35,size:.025+Math.random()*.055,grow:0,dark:0,opacity:1,falls:true,heat:2 });
        return;
      }
      if (kind === 'body') {
        for (let i = 0; i < 9; i++) Object.assign(emit(), { x, y, z, ...back(1.1, .9 + Math.random() * 1.4), span: .28 + Math.random() * .22, size: .05 + Math.random() * .06, grow: .5, dark: Math.random() * .7, opacity: .85, falls: true, heat: -1 });
        for (let i = 0; i < 5; i++) Object.assign(emit(), { x: x + dx * .25, y: y + dy * .25, z: z + dz * .25, vx: dx * (1.5 + Math.random() * 2) + (Math.random() - .5) * .8, vy: dy * 2 + (Math.random() - .4) * .8, vz: dz * (1.5 + Math.random() * 2) + (Math.random() - .5) * .8,
          span: .3 + Math.random() * .25, size: .04 + Math.random() * .05, grow: .6, dark: .2 + Math.random() * .6, opacity: .8, falls: true, heat: -1 });
        return;
      }
      if (kind === 'metal') for (let i = 0; i < 7; i++) Object.assign(emit(), { x, y, z, ...back(3.2, 2 + Math.random() * 4), span: .12 + Math.random() * .2, size: .025 + Math.random() * .03, grow: 0, dark: 0, opacity: 1, falls: true, heat: 1 });
      for (let i = 0; i < (kind === 'metal' ? 3 : 8); i++) Object.assign(emit(), { x, y, z, ...back(1.6, .6 + Math.random() * 2.2), span: .25 + Math.random() * .3, size: .03 + Math.random() * .04, grow: 0, dark: .2 + Math.random() * .5, opacity: 1, falls: true });
      for (let i = 0; i < 3; i++) Object.assign(emit(), { x, y, z, ...back(.5, .5 + Math.random() * .6), span: .7 + Math.random() * .5, size: .16, grow: .9, dark: .1 + Math.random() * .2, opacity: .32, falls: false });
    },
    /**
     * @param {number} dt seconds
     * @param {Array} sources cars giving off smoke: { id, x, y, z, angle, amount } with amount from 0 (a wisp) to 1 (pouring)
     * @param {number} height of the picture in pixels, so that a puff is the size it should be
     */
    update(dt, sources, height, focus = null, eye=focus) {
      tracks.update(dt,sources,shared.uNycWet.value);
      material.uniforms.uHeight.value = height * .5;
      let nearest = null, range = Infinity;
      for (const source of sources) {
        if (source.burning) {
          const away = focus ? Math.hypot(source.x-focus.x,source.z-focus.z) : 0;
          if (away < range) { nearest = source; range = away; }
        }
        const {angle,amount,layout}=source,sin=Math.sin(angle),cos=Math.cos(angle);
        const vx=source.vx||0,vz=source.vz||0,speed=Math.hypot(vx,vz);
        const nose=layout?.bounds?.max.z??2.16,hood=layout?.hood?.position?.z??1;
        const forward=hood+(nose-hood)*.61;
        const top=(layout?.height??1.46)*.544;
        const width=layout?.width ?? .92;
        const id=source.id;
        if(amount>0 || source.burning){
          const rate=source.burning?49:9+amount*22;
          const due=(owed.get(id)||0)+dt*rate;
          const whole=Math.floor(due);owed.set(id,due-whole);
          for(let i=0;i<whole;i++){
            // Emit between simulation samples so a moving car leaves
            // a continuous, thinning trail rather than spaced-out balls.
            const lag=(due-i-1)/rate;
            const flame=source.burning && Math.random()<.575;
            const front=forward+(Math.random()-.5)*.48;
            const side=width*((i+next)%3 ? .42:-.39)+(Math.random()-.5)*.35;
            const puff=emit(),heavy=source.burning?1:amount;
            const jet=.7+1.27*heavy;
            const span=1.18+1.66*heavy+Math.random()*.77;
            Object.assign(puff,{
              x:source.x+sin*front+cos*side-vx*lag,
              y:source.y+top-.026+Math.random()*.11,
              z:source.z+cos*front-sin*side-vz*lag,
              vx:vx*.49+(Math.random()-.5)*.48,
              vy:jet*(.73+Math.random()*.66)+.022*speed,
              vz:vz*.49+(Math.random()-.5)*.48,
              span,size:.29+Math.random()*.19,grow:.84+heavy*.81,
              dark:Math.min(1,.052+.928*heavy+Math.random()*.1),
              opacity:.37+heavy*.49,falls:false,roll:spin(),drag:1.68,
            });
            if(flame)Object.assign(puff,{heat:1,vy:1.88+Math.random()*1.89,
              size:.636+Math.random()*.43,span:.35+Math.random()*.32,grow:.28,
              opacity:1,y:source.y+top-.096,drag:1.18});
          }
        }
        if(source.skid>0)for(let k=0;k<2;k++){
          const rear=k===0,axle=rear?source.rear:source.front;
          const strength=rear?source.rearSkid??source.skid:source.frontSkid;
          if(!strength)continue;
          const wet=shared.uNycWet.value;
          const key='axle:'+k+':'+id,rate=(6+strength*22)*Math.min(1,speed*.14);
          const due=(owed.get(key)||0)+rate*dt;
          const pairs=Math.floor(due);owed.set(key,due-pairs);
          for(let j=0;j<pairs;j++)for(const sign of [-1,1]){
            const wheel=k+(sign>0?2:0);
            if(source.supported?.[wheel]===false)continue;
            const side=sign*Math.abs(axle?.x ?? .76),along=axle?.z??(rear?-1.23:1.25);
            const lag=(due-j-1)/rate,spread=sign*(.31+Math.random()*.74);
            const air=wet>.36;
            Object.assign(emit(),{
              x:source.x+sin*along+cos*side-vx*lag,
              y:(source.wheelHeights?.[wheel]??source.y)+.104+Math.random()*.087,
              z:source.z+cos*along-sin*side-vz*lag,
              vx:vx*.22+cos*spread,vy:.54+Math.random()*.68,vz:vz*.22-sin*spread,
              span:(air ? .453:.865)+Math.random()*.41,size:.37,grow:1.57,
              dark:air ? .092:.214,opacity:strength*(air ? .413:.58),
              falls:false,roll:spin(),drag:2.3
            });
          }
        }
      }
      flicker += dt; flash = Math.max(0,flash-dt);
      if (flash > 0) fireLight.w = 160*flash/.35;
      else if (nearest) fireLight.set(nearest.x+Math.sin(nearest.angle)*1.1,nearest.y+1.25,nearest.z+Math.cos(nearest.angle)*1.1,
        16+3*Math.sin(flicker*17)+2*Math.sin(flicker*31));
      else fireLight.w = 0;
      if (owed.size > 40) owed.clear();
      visible.length=0;
      for (let i = 0; i < PUFFS; i++) {
        const puff = puffs[i];
        if (!puff.live) continue;
        puff.age += dt;
        if (puff.age >= puff.span) { puff.live = false; continue; }
        if (puff.falls) puff.vy -= 14 * dt;
        else if(puff.roll){
          // Air entrained around the faster rising centre rolls outward.
          // Neighbouring puffs share a slow street-level gust. The car's
          // initial velocity is then rapidly lost to the surrounding air.
          const advect=1-Math.exp(-dt*puff.drag);
          const pulse=Math.sin(puff.y*.93+puff.x*.367+flicker*1.42);
          const gust=.468+.25*Math.sin(flicker*.83+puff.z*.16);
          const swirl=Math.cos(puff.roll+puff.age*2.28);
          const k=puff.heat>0 ? .49:1;
          puff.vx+=((gust+.618*pulse+.54*swirl)*k-puff.vx)*advect;
          puff.vz+=((.26+.41*pulse-.56*swirl)*k-puff.vz)*advect;
          puff.vy+=dt*(.34*pulse-.153*puff.vy);
        }
        else { const drag = Math.exp(-dt * .9); puff.vx *= drag; puff.vz *= drag; }
        puff.x += puff.vx * dt; puff.y += puff.vy * dt; puff.z += puff.vz * dt;
        puff.distance=eye?(puff.x-eye.x)**2+(puff.z-eye.z)**2+(puff.y-(eye.y||0))**2:0;
        visible.push(puff);
      }
      // Keep opaque fragments at the front of the plume when the camera moves.
      if(eye)visible.sort((a,b)=>b.distance-a.distance);
      let count=0;
      for(const puff of visible){
        position.setXYZ(count, puff.x, puff.y, puff.z);
        roll.setX(count,puff.roll);
        heat.setX(count, puff.heat);
        life.setXYZW(count, puff.age / puff.span, puff.size + puff.grow * puff.age, puff.dark, puff.opacity);
        count++;
      }
      geometry.setDrawRange(0,count);
      if (count) {
        for (const attribute of [position,life,heat,roll]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0,count*attribute.itemSize);
          attribute.needsUpdate = true;
        }
      }
    },
    dispose() { tracks.dispose(); geometry.dispose(); material.dispose(); points.removeFromParent(); fireLight.w = 0; },
  };
}
