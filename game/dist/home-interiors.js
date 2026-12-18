import { citySheet } from './keepsake-models.js';
import { bindServiceArt } from './service-art.js';
import { RUG_GLSL } from './home-rug.js';
import { homeDetail, pieceDetail, stairDetail } from './home-detail.js';
import { HOME_LIGHT, HOME_SUN, homeFixtures, homeGlazing, homeUniforms, setHomeLights } from './home-light.js';
import { bindFloorContacts } from './street-contact.js';
import { ROOM_LAYER } from './gfx-common.js';
import { keepsakeStand } from './keepsake-stand.js';
import * as THREE from './vendor/three.module.min.js';
import { createCar } from './world.js';
import { roomPoint } from './room.js';
import { bindCitySurface } from './city-materials.js';
import { formatMoney } from './money.js';
import { plateFor } from './license-plates.js';
import { goodObject, disposeGood } from './home-goods.js';
import { streetCarId } from './ownership.js';

const cube = new THREE.BoxGeometry(1,1,1).toNonIndexed().attributes.position;
// Only one private property is occupied at a time. Keep the finish
// through visits and prepare its shader when the first entries stream
// in. A visit still owns and releases every vertex of its own plan.
export function premisesFinish(prepare) {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,side:THREE.DoubleSide});
  mat.userData.roomSize=new THREE.Vector3();
  mat.userData.lighting=homeUniforms();
  mat.onBeforeCompile=(shader,renderer)=>{
    bindCitySurface(shader,renderer,'oak','roomOak','hasRoomOak');
    bindCitySurface(shader,renderer,'brick','roomBrick','hasRoomBrick');
    bindCitySurface(shader,renderer,'concrete','roomConcrete','hasRoomConcrete');
    bindFloorContacts(shader);
    bindServiceArt(shader,citySheet);
    Object.assign(shader.uniforms,mat.userData.lighting);
    shader.uniforms.roomSize={value:mat.userData.roomSize};
    shader.vertexShader='attribute float finish; varying float vFinish; varying vec2 printUV; varying vec3 vRoomPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish; vRoomPoint=position; printUV=uv;');
    shader.fragmentShader='varying vec2 printUV; uniform sampler2D shopArt; uniform bool artReady; uniform sampler2D roomOak,roomBrick,roomConcrete; uniform bool hasRoomOak,hasRoomBrick,hasRoomConcrete; uniform vec3 roomSize; varying float vFinish; varying vec3 vRoomPoint;\n'+HOME_SUN+RUG_GLSL+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p = vRoomPoint;
      if(vFinish>8.5 && vFinish<11.5)diffuseColor.rgb=rugFiber(printUV,diffuseColor.rgb,vFinish);
      else if(artReady && printUV.x>=0.)diffuseColor.rgb*=texture2D(shopArt,printUV).rgb;
      vec4 surfaceSample = vec4(.5,.5,.5,.82);
      if(vFinish > .5 && vFinish < 1.5){
        float grain = sin(p.x*134.0+p.y*102.0+1.4*sin(p.z*2.1+p.x*9.0))*.038 + .025*sin(31.0*p.x+p.z*1.7+p.y*23.0);
        diffuseColor.rgb *= 1.0+grain;
        if(hasRoomOak)surfaceSample=texture2D(roomOak,vec2(p.z+p.y,p.x+p.y*.5)/1.7);
      }else if(vFinish>1.5 && vFinish<2.5){
        if(hasRoomBrick){
          surfaceSample=texture2D(roomBrick,vec2(p.z+p.x,p.y)/2.05);
        }else{
        vec2 brick=vec2((p.z+p.x)*3.7,p.y*12.2);
        brick.x+=mod(floor(brick.y),2.0)*.5;
        vec2 f=fract(brick);
        float mortar=1.0-smoothstep(.02,.095,min(min(f.x,1.0-f.x),min(f.y,1.0-f.y)));
        float variation=fract(sin(dot(floor(brick),vec2(13.13,52.23)))*2156.9);
        diffuseColor.rgb=mix(diffuseColor.rgb*(.82+.32*variation),vec3(.46,.40,.32),mortar*.77);
        }
      }else if(vFinish>2.5 && vFinish<3.5 && hasRoomConcrete){
        surfaceSample=texture2D(roomConcrete,vec2(p.x,p.z)/3.0);
      }else if(vFinish>3.5 && vFinish<4.5){
        diffuseColor.rgb*=1.0+.024*sin(p.x*137.0+p.y*130.0)*sin(p.z*142.0+p.y*134.0);
      }
      diffuseColor.rgb*=clamp(1.0+(surfaceSample.r-.5)*2.65,.32,1.8);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(surfaceSample.a-.82)*.68,.24,.98);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',HOME_LIGHT+'\n#include <opaque_fragment>');
  };
  if(prepare)prepare(new THREE.Mesh(new THREE.BufferGeometry(),mat));
  return mat;
}

function surfaces() {
  const positions=[],colors=[],surfaces=[],tones=new Map();
  const tint=value=>{
    if(!tones.has(value))tones.set(value,new THREE.Color(value));
    return tones.get(value);
  };
  function vertex(x,y,z,tone,finish=0){
    positions.push(x,y,z);colors.push(tone.r,tone.g,tone.b);surfaces.push(finish);
  }
  return {
    box(x,y,z,w,h,d,color,finish=0) {
      const tone=tint(color);
      for(let i=0;i<cube.count;i++)vertex(x+w*cube.getX(i),y+h*cube.getY(i),z+d*cube.getZ(i),tone,finish);
    },
    model(t,pack,palette) {
      const [points,faces]=pack.models[t.model], turn=t.turn||0, angle=turn*Math.PI/2, sn=Math.sin(angle), cs=Math.cos(angle);
      for(const [mat,indices] of Object.entries(faces)){
        const tone=tint(palette[mat]||pack.palette[mat]),finish=mat.startsWith('wood')?1:mat.startsWith('carpet')?4:mat==='lamp'?7:mat==='glass'||mat.startsWith('metal')?6:0;
        for(const i of indices){
          const u=points[i*3]/1000-.5, v=points[i*3+2]/1000-.5;
          vertex(t.a+(cs*u+sn*v)*t.w,(t.y||0)+points[i*3+1]/1000*t.h,t.b+(cs*v-sn*u)*t.d,tone,finish);
        }
      }
    },
    mesh(mat,details) {
      const geo=new THREE.BufferGeometry(),base=surfaces.length,attrs=details?.attributes;
      // Furniture and scanned floorboards have separate face vertices.
      // Keep the smaller curved profiles indexed and append them once.
      function join(values,extra,components,scale=1){
        const data=new Float32Array(values.length+(extra?.array.length||0));
        data.set(values);
        if(extra)for(let i=0;i<extra.array.length;i++)data[values.length+i]=extra.array[i]*scale;
        return new THREE.BufferAttribute(data,components);
      }
      geo.setAttribute('position',join(positions,attrs?.position,3));
      geo.setAttribute('color',join(colors,attrs?.color,3,1/255));
      const finish=join(surfaces,attrs?.surfaceTile,1);
      for(let i=base;i<finish.count;i++)finish.array[i]&=31;
      geo.setAttribute('finish',finish);
      const uv=new Float32Array(finish.count*2);
      geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      uv.fill(-1,0,base*2);
      if(details){
        uv.set(attrs.uv.array,base*2);
        const Index=finish.count>=65535?Uint32Array:Uint16Array;
        const indices=new Index(base+details.index.count);
        for(let i=0;i<base;i++)indices[i]=i;
        for(let i=0;i<details.index.count;i++)indices[base+i]=base+details.index.array[i];
        geo.setIndex(new THREE.BufferAttribute(indices,1));
      }
      geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new THREE.Mesh(geo,mat);mesh.name='Architecture and furnishings';return mesh;
    },
  };
}
export function sign(text,width,height,background='#253e43',foreground='#fff4d7'){
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,640,128);
  ctx.strokeStyle=foreground;ctx.lineWidth=3;ctx.strokeRect(8,8,624,112);
  ctx.fillStyle=foreground;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 47px sans-serif';ctx.fillText(text,320,67,594);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));
}
const prints=[['haughwout-south',1699/1529],['72-greene',1636/2291],['101-spring',1024/685],['28-30-greene',1024/685]];
const printTextures=new Map();
function hangPrint(root,s,plan){
  const property=plan.property,side=property.corner?-property.corner:(property.variant&1)?1:-1;
  const [file,aspect]=prints[(property.variant>>>7)%prints.length],height=property.width>7?.88:.64,width=height*aspect;
  const x=side*(plan.width/2-.012),y=1.78,z=plan.rooms[0].back*.52;
  s.box(x,y,z,.075,height+.18,width+.18,plan.finish[5]);
  s.box(x-side*.042,y,z,.02,height+.13,width+.13,'#f0e9d8');
  const image=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({color:0xffffff}));
  image.rotation.y=-side*Math.PI/2;image.position.set(x-side*.062,y,z);root.add(image);
  image.onBeforeRender=renderer=>{
    if(!renderer.isWebGLRenderer || image.material.map)return;
    if(!printTextures.has(file)){
      const map=new THREE.TextureLoader().load(new URL('./assets/homes/'+file+'.webp',import.meta.url).href);
      map.colorSpace=THREE.SRGBColorSpace;printTextures.set(file,map);
    }
    image.material.map=printTextures.get(file);image.material.needsUpdate=true;
  };
  return image;
}
function floorBoards(s,plan,wood) {
  const {width:w,depth:d,rooms}=plan,half=w/2;
  const tones=[.88,.95,1,1.06,.98].map(k=>new THREE.Color(wood).multiplyScalar(k).getHex());
  const strips=Math.ceil(w/.25), step=w/strips;
  for(let i=0;i<strips;i++){
    let at=0,n=0;
    while(at<d-.001){
      const end=Math.min(d,at+(n===0?.85+.5*(i%4):2.25+.25*((i+n)%4)));
      s.box(-half+(i+.5)*step,.003,(at+end)/2,step-.009,.012,Math.max(.01,end-at-.013),tones[(i*3+n*7)%tones.length],1);
      at=end;n++;
    }
  }
  for(const r of rooms.filter(r=>r.kind==='bath'||r.kind==='kitchen')){
    const cols=Math.ceil((r.right-r.left)/.48),rows=Math.ceil((r.back-r.front)/.48),tw=(r.right-r.left)/cols,td=(r.back-r.front)/rows;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)s.box(r.left+(i+.5)*tw,.015,r.front+(j+.5)*td,tw-.010,.014,td-.010,(i+j)%2?'#bbb8ad':'#cecabd');
  }
}
function windowWall(s,plan,wall,trim,garage) {
  const half=plan.width/2,h=plan.ceiling;
  if(garage){
    s.box(0,h/2,0,plan.width,h,.15,wall);
    for(let i=0;i<Math.ceil(h/.32);i++)s.box(0,.16+i*.32,.095,plan.width-.70,.29,.05,'#6d7777');
    return;
  }
  const {wide,sill,head,panes,bay}=homeGlazing(plan);
  if(!plan.frontDoor)s.box(0,sill/2,0,plan.width,sill,.16,wall);
  s.box(0,(head+h)/2,0,plan.width,h-head,.18,wall);
  for(let i=0;i<=panes;i++){
    const x=-half+i*bay,frame=wide?.07:.16;
    s.box(x,(sill+head)/2,0,frame,head-sill,.18,trim);
    if(plan.property?.whole && !garage && i<panes && plan.frontDoor?.index!==i){
      for(const sgn of [-1,1])s.box(x+bay/2+sgn*bay*.4375,(sill+head)/2,0,bay*.125,head-sill,.16,wall);
    }
    if(plan.frontDoor && i<panes){
      const a=x+bay*.5;
      if(plan.frontDoor.index===i){
        s.box(a,1.12,0,bay,2.24,.16,wall);
        s.box(a,1.075,.064,1.18,2.15,.095,trim,1);
        s.box(a,1.043,.10,1.03,2.086,.052,plan.finish[2],1);
        for(const side of [-1,1]){
          for(const y of [.49,1.54])s.box(a+side*.233,y,.133,.39,.746,.032,plan.finish[2],1);
        }
        s.box(a-.415,1.05,.183,.044,.15,.095,'#c1a274',5);
        if(head>2.22)s.box(a,(head+2.22)/2,0,bay,head-2.22,.138,trim,1);
        continue;
      }
      s.box(a,sill/2,0,bay,sill,.16,wall);
      s.box(a,sill+.025,.045,bay,.07,.25,trim);
    }
    if(!wide && i<panes){
      s.box(x+bay/2,sill+(head-sill)*.56,0,bay,.055,.10,trim);
      s.box(x+bay/2,(sill+head)/2,0,.041,head-sill,.08,trim);
    }
  }
  if(!plan.frontDoor)s.box(0,sill+.025,.045,plan.width,.07,.25,trim);
  s.box(0,head-.025,.025,plan.width,.065,.17,trim);
}
function interiorShell(s,plan,lamps) {
  const {width:w,depth:d,ceiling:h,style}=plan,half=w/2;
  const home=style==='residence',garage=style==='homeGarage', finish=plan.finish||[];
  const wall=finish[1]||(garage?'#b5b2a9':'#e2e2df'), trim=finish[5]||'#424d50';
  s.box(0,-.09,d/2,w+.20,.18,d+.2,home?'#614c3f':'#a09f99',home?0:3);
  s.box(0,h+.06,d/2,w+.22,.12,d+.20,'#e6e3db');
  for(const side of [-1,1]){
    const end=plan.returns?.find(edge=>edge.side===side)?.length||0;
    if(end){
      s.box(side*half,.16,end/2,.12,.32,end,wall);
      s.box(side*half,h-.16,end/2,.12,.32,end,wall);
      const bays=Math.ceil(end/1.75);
      for(let i=0;i<=bays;i++)s.box(side*half,h/2,end*i/bays,.12,h-.60,.08,trim);
    }
    const brick=home && plan.property.layout==='loft' && side===-1;
    s.box(side*(half+.06),h/2,(end+d)/2,.12,h,d-end,brick?'#a36851':wall,brick?2:0);
    if(!home)s.box(side*(half-.008),.08,d/2,.04,.16,d,trim);
  }
  if(plan.stairs){
    const {portal,gap,rise,high}=plan.stairs;
    const head=high?h:rise;
    const left=portal-gap/2,right=portal+gap/2;
    s.box((left-half)/2,head/2,d+.07,left+half,head,.14,wall);
    s.box((right+half)/2,head/2,d+.07,half-right,head,.14,wall);
    s.box(portal,head/2+1.09,d+.07,gap,head-2.18,.14,wall);
  }else s.box(0,h/2,d+.065,w,h,.13,wall);
  windowWall(s,plan,wall,trim,garage);
  if(home)floorBoards(s,plan,finish[2]);
  else {
    for(let i=-half+.75;i<half;i+=1.5)s.box(i,.003,d/2,.012,.008,d,'#818581');
    for(let i=.75;i<d;i+=1.5)s.box(0,.003,i,w,.008,.012,'#818581');
  }
  for(const t of plan.walls){
    s.box(t.a,h/2,t.b,t.w,h,t.d,wall);
    s.box(t.a,.064,t.b,t.w+.02,.125,t.d+.02,trim);
  }
  // Solid rear hall and a visible, inset apartment/garage entrance.
  const elevator=home&&plan.property.floor>1;
  s.box(0,1.09,d-.018,1.18,2.18,.085,trim);
  s.box(0,1.045,d-.073,1.02,2.09,.055,elevator?'#9caaa8':home?finish[2]:'#748586');
  if(elevator)s.box(0,1.04,d-.105,.019,2.07,.014,'#545d5e');
  else if(!home)s.box(.39,1.02,d-.117,.12,.045,.08,'#ceb77d');
  if(!home)for(const {a,b,y} of lamps){
    s.box(a,h-.033,b,1.92,.066,.44,trim);
    s.box(a,y,b,1.87,.074,.38,'#fff0c9',7);
  }
  if(home){
    const {layout}=plan.property;
    if(layout==='loft'){
      for(let z=.35;z<d;z+=2.9){
        s.box(0,h-.14,z,w,.23,.085,'#4c514b');
        s.box(0,h-.27,z,w,.05,.20,'#535650');
      }
      for(let i=0;i<2;i++)s.box(-half+.22+i*.15,h-.26,d/2,.08,.08,d,'#907969');
    }
  }
  if(garage){
    for(const bay of plan.bays)for(const side of [-1,1])s.box(bay.a+side*1.42,.014,bay.b,.072,.022,5.45,'#e5d398');
    for(let i=0;i<4;i++)s.box(0,1.07+i*.08,.13,w-.85,.045,.01,'#d2c37e');
  }
}
export function buildPremises(plan,floor,pack,cars,vehicleMeshes,layer=ROOM_LAYER,prepared=null) {
  const root=new THREE.Group(),s=surfaces();
  const lamps=homeFixtures(plan);
  interiorShell(s,plan,lamps);
  // The photograph on the wall is the seller's, like the furniture. A floor the player furnishes has bare walls to hang things on.
  const print=plan.style==='residence' && !plan.own?hangPrint(root,s,plan):null;
  const finish=plan.finish||['','#dfded5','#95775d','#a9917b','#69818a','#445966'];
  const palette={wood:finish[2],woodDark:finish[5],carpet:finish[4],carpetDarker:finish[5],carpetBlue:finish[4],carpetWhite:'#e4dfce',plant:'#518568'};
  // What the player bought elsewhere is not in the furniture set. Each such thing is its shop's own model, added below.
  const stock=t=>{if(!t.good && !t.spin)s.model(t,pack,palette);};
  const details=plan.style==='residence'?homeDetail(plan,lamps,stock):null;
  if(!details)for(const t of plan.things)if(t.kind==='model')stock(t);
  const goods=plan.things.filter(t=>t.good).map(goodObject).filter(Boolean);
  for(const good of goods)root.add(good);
  const material=prepared||premisesFinish();
  // A piece placed off the square is built standing square at the origin, at its own size, then turned about its
  // middle and set in place. The turn is in the geometry, not the mesh: the room's light is worked out from where
  // each point of it is in the room.
  const turnedPieces=plan.things.filter(t=>t.spin && !t.good && t.kind==='model').map(t=>{
    const apart=surfaces(),square={...t,a:0,b:0,w:t.size[0],d:t.size[1],spin:0};
    const piece=apart.mesh(material,pieceDetail(plan,square,one=>apart.model(one,pack,palette)));
    piece.geometry.rotateY(t.spin).translate(t.a,0,t.b);
    piece.geometry.computeBoundingSphere();piece.name='Turned piece';root.add(piece);
    return piece;
  });
  const placards=[];
  if(plan.style==='showroom')for(let i=0;i<cars.length;i++){
    const bay=plan.bays[i],car=cars[i],x=bay.a+1.22,z=bay.b+2.13;
    s.box(x,.39,z,.047,.78,.047,'#47545c');
    const card=sign(car.name+'   '+formatMoney(car.price),1.06,.25,'#f1efdf','#203941');
    card.position.set(x,.84,z);root.add(card);placards.push(card);
  }
  material.userData.roomSize.set(plan.width,plan.depth,plan.ceiling);
  const mesh=s.mesh(material,details);root.add(mesh);
  const stairs=plan.stairs?surfaces().mesh(material,stairDetail(plan)):null;
  if(stairs){stairs.name='Return stair';root.add(stairs);}
  const title=plan.style==='showroom'?plan.name:plan.style==='homeGarage'?'RESIDENT PARKING':plan.property.unit?'APT '+plan.property.unit:'ENTRY';
  const plaque=sign(title,plan.style==='showroom'?4.4:1.09,plan.style==='showroom'?.72:.24);
  plaque.rotation.y=Math.PI;plaque.position.set(0,plan.style==='showroom'?2.77:2.39,plan.depth-.09);
  if(!plan.streetPreview)root.add(plaque);
  // Shared room uniforms drive the ceiling lamp, including for the
  // player's clothing and any vehicles standing in the bays.
  const pendingModels=[];
  cars.forEach((car,i)=>{
    const bay=plan.bays[i];if(!bay)return;
    const spec={...car,id:car.titleId?streetCarId(car):car.id,identity:car,type:'sedan'};
    const show=model=>{
      const vehicle=createCar({color:car.color,seed:spec.id,shape:car.shape,model,rims:car.rims,plate:plateFor(spec)});
      vehicle.rotation.y=plan.style==='showroom'?.25:0;vehicle.position.set(bay.a,.03,bay.b);
      vehicle.traverse(o=>o.layers.set(layer));root.add(vehicle);return vehicle;
    };
    const model=vehicleMeshes?.forCar(spec,true),initial=show(model);
    if(!model && vehicleMeshes)pendingModels.push({spec,initial,show});
    plan.things.push({kind:'vehicle',a:bay.a,b:bay.b,w:2.02,d:4.7,h:1.48,solid:true});
  });
  root.traverse(o=>o.layers.set(layer));
  root.rotation.y=Math.atan2(-plan.tz,plan.tx);root.position.set(plan.x,floor,plan.z);root.name=plan.name;
  const releaseLights=setHomeLights(material.userData.lighting,plan,lamps,floor);
  const setKeepsake=plan.atHome?keepsakeStand(plan,root,layer):null;
  return {group:root,plan,floor,cars,setKeepsake,occupied:new Set(),privateRoom:true,premises:true,updateDisplays(){
    for(let i=pendingModels.length-1;i>=0;i--){
      const pending=pendingModels[i],model=vehicleMeshes.forCar(pending.spec);
      if(model){pending.initial.removeFromParent();pending.show(model);pendingModels.splice(i,1);}
    }
  },dispose(){
    setKeepsake?.();releaseLights();
    for(const good of goods)disposeGood(good);
    for(const piece of turnedPieces)piece.geometry.dispose();
    root.removeFromParent();mesh.geometry.dispose();stairs?.geometry.dispose();
    if(!prepared)material.dispose();
    plaque.geometry.dispose();plaque.material.map.dispose();plaque.material.dispose();
    for(const card of placards){card.geometry.dispose();card.material.map.dispose();card.material.dispose();}
    if(print){print.geometry.dispose();print.material.dispose();}
  }};
}
// One piece by itself, for the designer: the ghost that follows the pointer and the outline of
// the piece under it. It stands at the origin of the home's frame and is moved by its parent.
export function pieceGhost(pack,layer=ROOM_LAYER) {
  const group=new THREE.Group(),solid=new THREE.MeshBasicMaterial({transparent:true,opacity:.5,depthWrite:false});
  const body=new THREE.Mesh(new THREE.BufferGeometry(),solid);
  const edge=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xfff4de}));
  group.add(body,edge);group.visible=false;group.name='Piece in hand';
  group.traverse(o=>o.layers.set(layer));
  let shown='';
  return {group,
    /** Show a piece: its model, size and turn, where it stands, and whether it may stand there. Nothing hides it. */
    show(thing,ok=true,filled=true) {
      group.visible=Boolean(thing);
      if(!thing)return;
      // A whole quarter turn is in the shape. What is over is a turn of the whole ghost about its middle.
      const quarter=Math.floor(thing.turn||0),key=[thing.model,thing.w,thing.d,thing.h,quarter].join(' ');
      group.rotation.y=((thing.turn||0)-quarter)*Math.PI/2;
      if(key!==shown){
        shown=key;
        body.geometry.dispose();
        if(pack.models[thing.model]){
          const [points,faces]=pack.models[thing.model],angle=quarter*Math.PI/2,sn=Math.sin(angle),cs=Math.cos(angle),positions=[];
          for(const indices of Object.values(faces))for(const i of indices){
            const u=points[i*3]/1000-.5,v=points[i*3+2]/1000-.5;
            positions.push((cs*u+sn*v)*thing.w,points[i*3+1]/1000*thing.h,(cs*v-sn*u)*thing.d);
          }
          body.geometry=new THREE.BufferGeometry();
          body.geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        // Something from another shop is small: a block of its size shows where it would go.
        }else body.geometry=new THREE.BoxGeometry(thing.w,thing.h,thing.d).translate(0,thing.h/2,0);
        edge.geometry.dispose();
        edge.geometry=new THREE.EdgesGeometry(new THREE.BoxGeometry(thing.w+.04,thing.h+.04,thing.d+.04));
      }
      edge.position.y=thing.h/2;
      body.visible=filled;
      solid.color.set(ok?0x6fd08c:0xe0584a);edge.material.color.set(ok?0xfff4de:0xe0584a);
      group.position.set(thing.a,thing.y||0,thing.b);
    },
    dispose(){group.removeFromParent();body.geometry.dispose();edge.geometry.dispose();solid.dispose();edge.material.dispose();}};
}
export function createEntrySigns(scene,ground) {
  const root=new THREE.Group();scene.add(root);
  let signature='';
  const pole=new THREE.CylinderGeometry(.033,.033,1.20,7),metal=new THREE.MeshStandardMaterial({color:0x514e42,roughness:.78});
  function clear(){for(const g of [...root.children]){g.removeFromParent();const plate=g.children[1];plate.geometry.dispose();plate.material.map.dispose();plate.material.dispose();}}
  return {update(entries){
    const key=entries.map(e=>e.id+':'+Math.round(e.x)+','+Math.round(e.z)).join('|');
    if(key!==signature){
      clear();signature=key;
      for(const e of entries){
        const group=new THREE.Group(), post=new THREE.Mesh(pole,metal);
        const plate=sign(e.dealer?'AUTO SALES':e.address,e.dealer?2.0:1.15,e.dealer?.52:.31,e.dealer?'#224e61':'#344b3b');
        post.position.y=.60;plate.position.y=1.17;group.add(post,plate);
        group.rotation.y=Math.atan2(e.nx,e.nz);root.add(group);
      }
    }
    entries.forEach((e,i)=>{const [x,z]=roomPoint(e,.98,-.80);root.children[i].position.set(x,ground(x,z),z);});
  }};
}

export function carPortrait(renderer,library,car,canvas) {
  if(!renderer?.isWebGLRenderer || !canvas.getContext)return;
  const w=canvas.width,h=canvas.height,stage=new THREE.Scene();
  stage.background=new THREE.Color('#d6d9d3');
  const camera=new THREE.PerspectiveCamera(32,w/h,.08,40);
  camera.position.set(5.1,2.8,5.8);camera.lookAt(0,.76,0);
  const model=library.forCar({identity:car,type:'sedan'},true);
  const mesh=createCar({color:car.color,shape:car.shape,model,seed:car.id,rims:car.rims});stage.add(mesh);
  const sky=new THREE.HemisphereLight(0xfff8e6,0x72818a,2.5);stage.add(sky);
  const sun=new THREE.DirectionalLight(0xfff1d7,2.5);sun.position.set(4,6,2);stage.add(sun);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,44),new THREE.MeshBasicMaterial({color:'#adb1aa'}));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.62,2.8,1);stage.add(shadow);
  const target=new THREE.WebGLRenderTarget(w,h,{colorSpace:THREE.SRGBColorSpace,samples:Math.min(4,renderer.capabilities.maxSamples||0)});
  const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),xr=renderer.xr.enabled;
  try{
    renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.clear();renderer.render(stage,camera);
    const pixels=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
    const ctx=canvas.getContext('2d'),frame=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)frame.data.set(pixels.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
    ctx.putImageData(frame,0,0);
  }finally{
    renderer.setRenderTarget(old,face,mip);renderer.xr.enabled=xr;target.dispose();shadow.geometry.dispose();shadow.material.dispose();stage.remove(mesh);
  }
}
