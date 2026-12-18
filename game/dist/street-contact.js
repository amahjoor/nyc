import { BUS_AXLES, BUS_TRACK } from './passenger-bus.js';
import { WHEEL } from './fleet.js';
import * as THREE from './vendor/three.module.min.js';

// A small moving patch of ambient occlusion. Write it in world space so
// wheels, shoes and poles meet the *actual* draped paving, without floating
// transparent decals or a draw call per actor. R is coverage, G is height
// times coverage, so bilinear filtering preserves height at soft edges.
const SIZE = 512, SPAN = 72, SCALE = SIZE / SPAN;
const uniforms = {
  uNycContact: {value:null},
  uNycContactRect: {value:new THREE.Vector4(0,0,0,0)},
};

export function bindFloorContacts(shader) {
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader='uniform sampler2D uNycContact; uniform vec4 uNycContactRect;\n'+shader.fragmentShader;
}

export function bindStreetContacts(shader, drainage='1.0') {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = `uniform sampler2D uNycContact;
    uniform vec4 uNycContactRect;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
    vec2 nycContactUV = (vStreetXZ - uNycContactRect.xy)*uNycContactRect.z;
    if (all(greaterThan(nycContactUV,vec2(0.))) && all(lessThan(nycContactUV,vec2(1.)))) {
      vec2 occluder = textureLod(uNycContact, nycContactUV, 0.0).rg;
      float streetY = cameraPosition.y - (vViewPosition * mat3(viewMatrix)).y;
      float objectY = uNycContactRect.w + (occluder.g/max(occluder.r,0.05) - 0.5)*24.;
      float coverage = occluder.r * (1. - smoothstep(.38,1.12,abs(streetY-objectY)));
      outgoingLight *= 1. - coverage;
    }
    #include <opaque_fragment>
    if(uNycWetPass>0. && (normal*mat3(viewMatrix)).y>.78){
      float water=texture2D(uNycNoise,vStreetXZ*.031+.11).r;
      float pool=smoothstep(.41,.6,water);
      gl_FragColor.a=-uNycWetPass*(.42+.58*pool)*(${drainage});
    }`);
}

export class StreetContacts {
  constructor() {
    this.pixels = new Uint8Array(SIZE*SIZE*2);
    this.texture = new THREE.DataTexture(this.pixels,SIZE,SIZE,THREE.RGFormat);
    this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter;
    this.texture.name = 'Street contact shadows';
    this.foot = new THREE.Vector3();
  }

  // For cars the middle of the shadow has nearly constant density,
  // softening around the sill. A walker has a much smaller penumbra.
  stamp(x,y,z,angle,width,length,strength,car=false) {
    const rect = uniforms.uNycContactRect.value;
    if (!Number.isFinite(y) || Math.abs(y-rect.w)>11.8) return;
    const u=(x-rect.x)*SCALE-.5, v=(z-rect.y)*SCALE-.5;
    const fade=THREE.MathUtils.clamp(Math.min(u,v,SIZE-1-u,SIZE-1-v)/(SCALE*6),0,1);
    if (!(fade>0)) return;
    const c=Math.cos(angle),s=Math.sin(angle);
    const xRadius=(Math.abs(c)*width+Math.abs(s)*length)*SCALE;
    const zRadius=(Math.abs(s)*width+Math.abs(c)*length)*SCALE;
    const minX=Math.max(0,Math.floor(u-xRadius)), maxX=Math.min(SIZE-1,Math.ceil(u+xRadius));
    const minZ=Math.max(0,Math.floor(v-zRadius)), maxZ=Math.min(SIZE-1,Math.ceil(v+zRadius));
    const level=(y-rect.w)/24+.5, peak=255*strength*fade;
    const sx=1/(width*SCALE), sz=1/(length*SCALE), pixels=this.pixels;
    for(let j=minZ;j<=maxZ;j++) for(let i=minX;i<=maxX;i++) {
      const dx=((i-u)*c-(j-v)*s)*sx, dz=((i-u)*s+(j-v)*c)*sz;
      const radius=car ? dx*dx*dx*dx + dz*dz*dz*dz : dx*dx+dz*dz;
      if(radius>=1) continue;
      const edge=1-radius, value=peak*edge*edge, index=(j*SIZE+i)*2;
      if(value<=pixels[index]) continue;
      pixels[index]=Math.round(value); pixels[index+1]=Math.round(value*level);
    }
  }

  bicycle({x,y,z,angle},scale=1) {
    this.stamp(x,y,z,angle,.46*scale,1.15*scale,.3);
    const dx=Math.sin(angle)*.52*scale,dz=Math.cos(angle)*.52*scale;
    this.stamp(x+dx,y,z+dz,angle,.18,.36,.82);
    this.stamp(x-dx,y,z-dz,angle,.18,.36,.82);
  }

  // The same interpolated toe matrices that drew this frame. Keep the
  // wider, softer body shadow under a walker as each foot leaves the ground.
  shoes(actor,floor,joint){
    if(!joint || !joint(actor,'ball_l',this.foot))return false;
    const heading=actor.heading||0;
    const dx=.05*Math.sin(heading),dz=.05*Math.cos(heading);
    for(let i=0;i<2;i++){
      if(i && !joint(actor,'ball_r',this.foot))break;
      const {x,y,z}=this.foot;
      const pressure=1-THREE.MathUtils.smoothstep(y-floor,.068,.235);
      if(pressure>0)this.stamp(x-dx,floor,z-dz,heading,.218,.325,.86*pressure);
    }
    return true;
  }

  update(focus,{player,body,cars=[],pendingModels,buses=[],people=[],posedJoint,lamps=[],trees=[],rooms=[],rental,cycles=[],docked=[],hydrants=[],baskets=[],patio=[],debris=[],enabled=true}={}) {
    const rect=uniforms.uNycContactRect.value;
    if(!enabled) { rect.z=0; return; }
    // Snap the origin to texels, so parked objects remain perfectly still.
    const center=Number.isFinite(focus.y) ? focus.y : player?.y ?? 0;
    rect.set(Math.round((focus.x-SPAN/2)*SCALE)/SCALE,Math.round((focus.z-SPAN/2)*SCALE)/SCALE,1/SPAN,Math.round(center));
    this.pixels.fill(0);
    for(const car of cars) {
      if(car.hidden || car.airborne || pendingModels?.has(car) || Math.abs(car.x-focus.x)>36 || Math.abs(car.z-focus.z)>36) continue;
      const angle=car.angle||0, axle=car.identity?.asset?.wheels ?? WHEEL;
      const reach=Math.max(Math.abs(axle.front),Math.abs(axle.rear));
      this.stamp(car.x,car.y,car.z,angle,axle.x+.5,reach+1.49,.86,true);
      const near=THREE.MathUtils.clamp(4-Math.hypot(car.x-focus.x,car.z-focus.z)*.2,0,1);
      if(near>0){
        const c=Math.cos(angle),s=Math.sin(angle);
        for(const side of [-axle.x,axle.x])for(const z of [axle.front,axle.rear]){
          this.stamp(car.x+c*side+s*z,car.y,car.z-s*side+c*z,angle,.29,.4,.98*near,true);
        }
      }
    }
    for(const bus of buses){
      const {x,y,z,angle}=bus;
      if(Math.abs(x-focus.x)>41 || Math.abs(z-focus.z)>41)continue;
      this.stamp(x,y,z,angle,1.65,6.64,.87,true);
      const c=Math.cos(angle),s=Math.sin(angle);
      for(const dx of BUS_TRACK)for(const dz of BUS_AXLES){
        this.stamp(x+c*dx+s*dz,y,z-s*dx+c*dz,angle,.373,.635,.96,true);
      }
    }
    for(const bike of cycles) if(Math.abs(bike.x-focus.x)<37&&Math.abs(bike.z-focus.z)<37)
      this.bicycle(bike,(bike.owner?.look?.height||1.76)/1.76);
    for(const bike of docked) if(Math.abs(bike.x-focus.x)<37&&Math.abs(bike.z-focus.z)<37)this.bicycle(bike);
    if(rental)this.bicycle(player?.mode==='bike'?player:rental,(body?.rig.height||1.76)/1.76);
    for(const actor of people) {
      if(actor.gone || actor.hidden || actor.inside || actor.airborne || actor.state==='ride') continue;
      this.stamp(actor.x,actor.y,actor.z,actor.heading||0,.53,.64,.47);
      if(Math.abs(actor.x-focus.x)<16 && Math.abs(actor.z-focus.z)<16)this.shoes(actor,actor.y,posedJoint);
    }
    for(const view of rooms)for(const actor of view.actors) {
      if(view.partitioned || actor.hidden || actor.gone || actor.escape)continue;
      const heading=actor.heading||0;
      this.stamp(actor.x,view.floor,actor.z,heading,.56,.69,.52);
      if(this.shoes(actor,view.floor,posedJoint))continue;
      const forward=actor.sitting?.32:.01;
      for(const side of [-.105,.105])this.stamp(
        actor.x+Math.cos(heading)*side+Math.sin(heading)*forward,view.floor,
        actor.z-Math.sin(heading)*side+Math.cos(heading)*forward,heading,.206,.32,.76);
    }
    for(const lamp of lamps) this.stamp(lamp.x,lamp.y,lamp.z,0,.58,.58,.49);
    for(const p of patio)this.stamp(p.x,p.y,p.z,p.angle,p.w,p.d,p.strength,p.planter);
    for(const item of debris){
      if(Math.abs(item.x-focus.x)>37 || Math.abs(item.z-focus.z)>37)continue;
      const [type,width,length]=item.kind,scale=type===3||type===4;
      this.stamp(item.x,item.y,item.z,item.turn,scale?.133:width*.77+.04,scale?.158:length*.77+.04,.62/(1+item.lift*16));
    }
    for(const bin of baskets){
      const pose=bin.pose;
      if(!pose || pose.lift<.2)this.stamp(bin.x+(pose?.dx||0),bin.y,bin.z+(pose?.dz||0),0,.69,.69,.81);
    }
    for(const h of hydrants) this.stamp(h.x,h.y,h.z,0,.63,.63,.78);
    for(const tree of trees) this.stamp(tree.x,tree.y,tree.z,0,.95,.95,.53);
    if ((player?.mode==='walk'||player?.mode==='bike') && player.grounded!==false && !player.water) {
      if(player.mode==='walk')this.stamp(player.x,player.y,player.z,player.angle,.67,.54,.31);
      for(const name of ['ball_l','ball_r']) {
        const joint = body?.bones?.[body.rig.index.get(name)];
        if(!joint) continue;
        joint.getWorldPosition(this.foot);
        const {x,y,z}=this.foot, weight=1-THREE.MathUtils.smoothstep(y-player.y,.09,.37);
        this.stamp(x-.055*Math.sin(player.angle),player.y,z-.055*Math.cos(player.angle),player.angle,.235,.34,.75*weight);
      }
    }
    this.texture.needsUpdate=true;
    uniforms.uNycContact.value=this.texture;
  }

  dispose() {
    if(uniforms.uNycContact.value===this.texture) {
      uniforms.uNycContact.value=null;
      uniforms.uNycContactRect.value.z=0;
    }
    this.texture.dispose();
  }
}
