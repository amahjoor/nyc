import * as T from './vendor/three.module.min.js';
import {marketKind} from './street-market.js';
import {shared} from './gfx-common.js';
import {MarketShape} from './market-geometry.js';
import {cartColors} from './halal-signs.js';
import {takeawayServing} from './food-catalog.js';
import {servingGeometry} from './serving-models.js';
import {servingMaterial} from './food-surface.js';
import {halalCart,dressCart} from './halal-cart.js';
import {canalBlanket} from './canal-display.js';
import {pugPitch} from './pug-booth.js';

// A small silhouette for the next block. Keep the awning, the coloured
// rows of bags, or the dog in the wagon even before the detail streams in.
function silhouette({kind,style}){
  const root=new T.Group(),s=new MarketShape();
  if(kind==='canal'){
    const colours=[0x744327,0xdec89e,0xd9a223,0x251d1e,0xb0342f,0x333840];
    s.box(.22,.04,0,2.84,.08,1.21,style%2?0x385991:0x232631);
    for(let i=0;i<7;i++)s.box(-.97+i*.392,.224,-.35,.36,.343,.181,colours[(i+style)%6]);
    s.box(-1.4,.215,-.389,.46,.401,.35,0x224b83);
  }else if(kind==='halalcart'){
    const [paint,trim]=cartColors[style];
    s.box(0,.36,0,2.27,.716,1.12,0x252526);
    s.box(0,.648,0,3.085,.734,1.437,0xafb3b6);
    s.box(0,1.46,-.64,3.07,1.08,.112,0x818a8f);
    for(const sign of [-1,1])s.box(sign*1.35,1.36,0,.372,1.27,1.38,trim);
    s.box(0,2.21,0,3.056,.5,1.39,paint);
    s.box(0,2.038,.95,2.99,.06,.65,0x484b52,0,.13);
    s.box(0,.611,.728,2.746,.44,.027,0xc08437);
    if(style!==2){
      const x=style===3?-.395:.671;
      s.rod([x,2.614,-.04],[x,3.091,-.04],1.12,paint,.054,10);
      if(style<2)s.box(-1.114,2.65,.589,.858,1.001,.089,paint);
    }
  }else{
    s.box(-.51,.781,.09,1.98,.08,.86,0xfaf5e9);
    s.box(-.53,.524,.52,.93,.61,.013,0xeee3ce);
    s.box(1.02,.393,.09,1.141,.55,.686,0x242536);
    s.oval(1.02,.744,.125,.157,.28,.14,0xc39455);
    s.oval(1.02,.894,.227,.186,.139,.161,0x724631);
  }
  s.build(root,'Street market at a distance');
  return root;
}

function release(resources){
  const elements=new Set();
  for(const root of resources)root?.traverse(mesh=>{
    if(mesh.geometry)elements.add(mesh.geometry);
    if(mesh.material)elements.add(mesh.material);
    if(mesh.material?.map)elements.add(mesh.material.map);
  });
  for(const item of elements)item.dispose();
}

// Two layers of tileable noise rise and fold at different speeds. Dissolve
// the edges and let the wisp thin out before it reaches the awning.
function grate(root){
  const uniforms={grain:shared.uNycNoise,seconds:{value:0},heat:{value:0}};
  const vapour=new T.Mesh(new T.PlaneGeometry(.98,.74),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D grain;
      uniform float seconds,heat;
      void main(){
        vec2 uv=v*vec2(.68,.41);
        vec2 curl=texture2D(grain,uv*.65-vec2(.017,.105)*seconds).rg-.5;
        vec2 puff=texture2D(grain,uv+curl*.18-vec2(-.019,.171)*seconds).gr;
        float shape=smoothstep(.43,.87,puff.x*.69+puff.y*.31);
        float sides=1.-smoothstep(.23,.49,abs(v.x-.5+curl.x*.1));
        float fade=smoothstep(.0,.09,v.y)*(1.-smoothstep(.05,.98,v.y));
        gl_FragColor=vec4(.98,.948,.886,heat*shape*fade*sides);
      }`
  }));
  vapour.position.set(-.529,1.436,.42);
  root.add(vapour);
  return (time,heat,distance)=>{
    vapour.visible=distance<15;
    uniforms.seconds.value=time;
    uniforms.heat.value=heat?.38:.19;
  };
}

export function marketView(parent,heightAt){
  const active=new Map(),templates=new Map();
  const model=(name,make)=>{
    if(!templates.has(name))templates.set(name,make());
    return templates.get(name).clone();
  };
  function closeView(entry){
    const place=entry.stand.place,{style,kind}=place;
    if(kind==='pugbooth'){
      const {root,dog}=pugPitch();
      entry.owned=entry.close=root;entry.dog=dog;
    }else if(kind==='halalcart'){
      const root=model('cart'+style,()=>halalCart(style));
      entry.owned=new T.Group();
      dressCart(entry.owned,place);
      entry.steam=grate(entry.owned);
      entry.spit=root.getObjectByName('Rotisserie');
      root.add(entry.owned);
      entry.close=root;
    }else entry.close=model('blanket'+style,()=>canalBlanket(style));
    entry.root.add(entry.close);
  }
  function drop(id,entry){
    entry.plate?.material.dispose();
    release([entry.owned]);
    entry.root.removeFromParent();active.delete(id);
  }
  function update(stands){
    const remaining=new Set(active.keys());
    for(const stand of stands){
      const {kind,place,x,z,nx,nz}=stand;
      if(!marketKind(kind))continue;
      let entry=active.get(place.id);
      if(!entry){
        const root=new T.Group(),far=model(kind+place.style,()=>silhouette(place));
        root.name=place.name;
        root.add(far);parent.add(root);
        active.set(place.id,entry={root,far});
      }
      entry.stand=stand;
      entry.root.position.set(x,heightAt(x,z),z);
      entry.root.rotation.y=Math.atan2(-nx,-nz);
      remaining.delete(place.id);
    }
    for(const id of remaining)drop(id,active.get(id));
  }
  function step(focus,time,night,trade){
    let prepared=false,nearest=22;
    const light=shared.uNycCounter.value;
    light.w=0;
    for(const entry of active.values()){
      const {root,stand,far}=entry,{place,kind,tx,tz,nx,nz}=stand;
      const dx=focus.x-stand.x,dz=focus.z-stand.z,d=Math.hypot(dx,dz);
      root.visible=d<122;
      if(!root.visible)continue;
      const range=kind==='pugbooth'?22:kind==='canal'?27:66;
      // Stagger the expensive templates as the player comes down the block.
      if(!entry.close && (d<9 || d<range && !prepared)){closeView(entry);prepared=true;}
      far.visible=!entry.close || d>range+4;
      if(!entry.close)continue;
      entry.close.visible=!far.visible;
      if(far.visible)continue;
      if(entry.dog){
        const side=dx*tx+dz*tz-1.02,front=-dx*nx-dz*nz-.09;
        const bearing=T.MathUtils.clamp(Math.atan2(side,front),-1,1);
        const attention=T.MathUtils.smoothstep(front,-.41,.2)*(1-T.MathUtils.smoothstep(Math.hypot(side,front),1.32,4));
        const pose=trade?.pet?.snap?trade.stroke:0;
        entry.dog.animate(time,T.MathUtils.lerp(bearing,.748,pose),attention,trade?.stroke??0);
      }
      if(entry.spit){
        entry.spit.rotation.y=time*.84;
        const tray=trade?.tray?.(place);
        if(tray){
          const key=takeawayServing(tray.item);
          if(key){
            if(!entry.plate){
              entry.plate=new T.Mesh(servingGeometry(key),servingMaterial());
              entry.plate.name='Order up';
              entry.close.add(entry.plate);
            }
            entry.plate.geometry=servingGeometry(key);
            entry.plate.visible=true;
            entry.plate.position.set(tray.x,tray.y,tray.z);
          }
        }else if(entry.plate)entry.plate.visible=false;
        entry.steam(time,trade?.cooking(place),d);
        if(d<nearest){
          nearest=d;
          light.set(stand.x-.74*nx,root.position.y+1.926,stand.z-.74*nz,
            (night?3.4:1.19)*(1-T.MathUtils.smoothstep(d,14,22)));
        }
      }
    }
  }
  return {update,step,
    crown(stand,out){return active.get(stand.place.id)?.dog?.crown(out);},
    dispose(){
      for(const [id,entry] of active)drop(id,entry);
      shared.uNycCounter.value.w=0;
      release(templates.values());templates.clear();
    }};
}
