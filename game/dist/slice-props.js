import {viewHand} from './view-hand.js';
import {prepTool} from './prep-tools.js';
import * as THREE from './vendor/three.module.min.js';

const box=(w,h,d,x,y,z,c)=>[new THREE.BoxGeometry(w,h,d).translate(x,y,z),c];
const disc=(r,h,x,y,z,c,n=32)=>[new THREE.CylinderGeometry(r,r*.98,h,n).translate(x,y,z),c];
const crust=(r,t,y,c)=>[new THREE.TorusGeometry(r,t,7,36).rotateX(Math.PI/2).translate(0,y,0),c];
function pizzaLayers(kind){
  if(kind==='pizzaBox')return [
    box(.46,.054,.45,0,.028,0,0xb89563),box(.47,.012,.46,0,.061,0,0xf0dcb0),
    ...[-1,1].map(i=>box(.012,.002,.40,.202*i,.068,0,0x9e3127)),
    disc(.103,.002,0,.068,0,0xa23c2a),disc(.082,.002,0,.070,0,0xedd59e),
    ...[0,1,2].map(i=>disc(.013,.002,.044*Math.cos(i*2.1),.072,.044*Math.sin(i*2.1),0xab4730,10)),
    box(.085,.022,.002,0,.041,.226,0x956b48)];
  if(!/^pizza(?:Dough|Sauce|(?:Baked)?(?:Cheese|Basil|Pepperoni)|Burnt)$/.test(kind))return null;
  const burnt=kind==='pizzaBurnt',baked=kind.includes('Baked'),dough=kind==='pizzaDough',sauce=kind==='pizzaSauce';
  const parts=[disc(.219,.023,0,.016,0,burnt?0x503128:baked?0xc68437:0xe7be80),
    crust(.205,.019,.031,burnt?0x61382b:baked?0xd99b48:0xf0d29e)];
  if(dough)return parts;
  parts.push(disc(.191,.008,0,.031,0,burnt?0x552f25:0xb83923));
  if(sauce||burnt)return parts;
  parts.push(disc(.177,.006,-.004,.037,.004,baked?0xedaf51:0xf1d88c));
  for(let i=0;i<9;i++){
    const a=i*2.40,r=.034+(.128*i/9),x=Math.cos(a)*r,z=Math.sin(a)*r;
    parts.push(disc(.025+(i%3)*.004,.003,x,.041,z,baked?(i%2?0xe6a244:0xf8cf70):0xf9e9bc,9));
  }
  for(let i=0;i<7;i++){
    const a=i*Math.PI/3+.2,r=i===6?0:.121,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(kind.includes('Pepperoni'))parts.push(disc(.034,.006,x,.045,z,baked?0x9d3320:0xbb4131,14));
    if(kind.includes('Basil') && i%2===0)parts.push([new THREE.SphereGeometry(1,8,5).scale(.018,.004,.036).rotateY(a).translate(x,.046,z),baked?0x537237:0x568a43]);
    if(baked)parts.push(disc(.013,.003,Math.cos(a+.3)*.202,.047,Math.sin(a+.3)*.202,0xa26a35,8));
  }
  return parts;
}

// Bake the crust, sauce and toppings into one vertex-coloured mesh per pie.
function coloredGeometry(parts){
  const position=[],normal=[],colors=[],indices=[],tone=new THREE.Color();
  for(const [geometry,color] of parts){
    const offset=position.length/3,vertices=geometry.attributes.position,faces=geometry.index;
    position.push(...vertices.array);normal.push(...geometry.attributes.normal.array);
    tone.set(color);
    for(let i=0;i<vertices.count;i++)colors.push(tone.r,tone.g,tone.b);
    for(let i=0;i<(faces?.count||vertices.count);i++)indices.push(offset+(faces?faces.getX(i):i));
    geometry.dispose();
  }
  const merged=new THREE.BufferGeometry();merged.setIndex(indices);
  for(const [key,values] of [['position',position],['normal',normal],['color',colors]])
    merged.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
  return merged;
}
export function pizzaPieces(kind){
  const parts=pizzaLayers(kind);
  return parts?[[coloredGeometry(parts),0xffffff]]:null;
}
// Small reusable models for the worktop and for other cooks' hands.
export function pizzaModels(){
  const cache=new Map(),materials=new Map();
  function material(color,vertexColors=false){
    const key=vertexColors?'food':color;
    if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,vertexColors,roughness:.78}));
    return materials.get(key);
  }
  function sample(key){
    if(!cache.has(key)){
      const group=new THREE.Group();
      for(const [geo,color] of pizzaPieces(key)){
        const m=new THREE.Mesh(geo,material(color,true));m.castShadow=true;group.add(m);
      }
      cache.set(key,group);
    }
    return cache.get(key).clone();
  }
  return {material,sample};
}

function prepKit(material){
  const group=new THREE.Group();
  const parts=[disc(.236,.012,0,-.007,0,0xa0633e),disc(.224,.003,0,.001,0,0xd9b182)];
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.14;
    parts.push(box(.135,.066,.122,x,.033,-.269,0x88908b),box(.121,.008,.108,x,.067,-.269,0x383b36),
      box(.113,.008,.100,x,.069,-.269,[0xb94428,0xf0dca8,0x953d28,0x477741][i]));
    if(i===2)for(let n=0;n<3;n++)parts.push(disc(.025,.005,x+(n-1)*.026,.077,-.27+(n%2)*.014,0xb7432c,12));
    if(i===1)for(let n=0;n<4;n++)parts.push(disc(.015,.009,x+(n%2-.5)*.047,.075,-.269+(Math.floor(n/2)-.5)*.042,0xf8e8bd,6));
  }
  group.add(new THREE.Mesh(coloredGeometry(parts),material(0xffffff,true)));
  group.name='Floured board and ingredient tins';return group;
}

function ticketRail(material,layer){
  const root=new THREE.Group(),paper=new THREE.PlaneGeometry(.147,.173),slips=[];
  root.name='Kitchen ticket rail';
  for(const [geo,color] of [box(.46,.015,.019,0,.31,0,0x555a56),
    ...[-1,1].map(i=>box(.012,.31,.014,i*.209,.155,0,0x858780))])root.add(new THREE.Mesh(geo,material(color)));
  for(let i=0;i<2;i++){
    const canvas=typeof document==='undefined'?null:document.createElement('canvas');
    if(canvas){canvas.width=224;canvas.height=256;}
    const context=canvas?.getContext?.('2d'),texture=context?new THREE.CanvasTexture(canvas):null;
    if(texture)texture.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(paper,new THREE.MeshStandardMaterial({color:0xfff3d8,map:texture,side:THREE.DoubleSide,roughness:1}));
    mesh.position.set((i-.5)*.194,.216,.012);mesh.rotation.x=-.08;root.add(mesh);
    slips.push({mesh,context,texture,key:null});
  }
  root.traverse(o=>o.layers.set(layer));
  function update(state){
    const live=state.tickets.filter(t=>t.stage!=='served').slice(0,2);
    for(const [i,slip] of slips.entries()){
      const t=live[i],c=slip.context;slip.mesh.visible=!!t;
      if(!t || !c)continue;
      const key=[t.id,t.recipe,t.customer,t.drop].join('/');
      if(key===slip.key)continue;
      slip.key=key;c.fillStyle='#fff5dc';c.fillRect(0,0,224,256);
      c.fillStyle='#2a2825';c.font='bold 43px monospace';c.fillText('0'+t.id,14,54);
      c.fillRect(14,68,196,3);c.font='bold 23px sans-serif';c.fillText(t.recipe.toUpperCase(),14,108,194);
      c.font='23px monospace';c.fillText(t.customer,14,147,190);
      c.fillStyle='#843829';c.font='bold 22px monospace';c.fillText(t.drop===null?'PICKUP':'DELIVERY',14,208);
      slip.texture.needsUpdate=true;
    }
  }
  return {root,update};
}

export function kitchenDisplay(scene,roomLayer){
  const root=new THREE.Group(),items=new Map(),{material,sample}=pizzaModels();
  root.name='Slice Rush kitchen';scene.add(root);
  const prep=prepKit(material),rail=ticketRail(material,roomLayer);root.add(rail.root);
  prep.traverse(o=>o.layers.set(roomLayer));root.add(prep);
  const guide=new THREE.Mesh(new THREE.ConeGeometry(.075,.1,4),new THREE.MeshBasicMaterial({color:0xffbd58}));
  guide.name='Kitchen interaction marker';guide.rotation.z=Math.PI;root.add(guide);
  function update(s,location,goal,models,clock){
    root.visible=!!s;
    if(!s)return;
    const inside=location==='room/'+s.venue.id;
    const board=s.venue.board;
    prep.visible=inside && !board.stocked;rail.root.visible=inside;
    if(inside){
      const pass=s.venue.pass,angle=Math.atan2(pass.sx-pass.x,pass.sz-pass.z);
      rail.root.position.set(pass.x-.235*Math.sin(angle),pass.y,pass.z-.235*Math.cos(angle));
      rail.root.rotation.y=angle;rail.update(s);
    }
    prep.position.set(board.x,board.y,board.z);
    prep.rotation.y=Math.atan2(board.sx-board.x,board.sz-board.z);
    const seen=new Set();
    for(const {id,key,point,offset=0,height=0} of models){
      if(!inside)continue;
      seen.add(id);let item=items.get(id);
      if(item?.userData.key!==key){
        item?.removeFromParent();item=sample(key);item.userData.key=key;item.name='Ticket '+id+' · '+key;
        item.traverse(c=>c.layers.set(roomLayer));root.add(item);items.set(id,item);
      }
      // Offset multiple boxes along the shelf, keeping both on its surface.
      item.position.set(point.x+offset*(point.dx||0),point.y+height,point.z+offset*(point.dz||0));
    }
    for(const [id,obj] of items)if(!seen.has(id)){obj.removeFromParent();items.delete(id);}
    guide.visible=!!goal && goal.space===location;
    if(guide.visible){
      guide.layers.set(inside?roomLayer:0);guide.position.set(goal.x,goal.y+.45+.035*Math.sin(clock*3),goal.z);
      guide.rotation.y=clock*.6;
    }
  }
  return {update};
}

// Draw the player's own hands reaching from the first-person camera to the work surface.
export function kitchenHands(scene,roomLayer){
  const group=new THREE.Group(),hands=[viewHand('l'),viewHand('r')],utensils=new Map();
  const end=new THREE.Vector3(),start=new THREE.Vector3(),forward=new THREE.Vector3();
  for(const hand of hands){hand.group.layers.set(roomLayer);group.add(hand.group);}
  scene.add(group);group.name='Working hands';group.visible=false;
  return (gesture,camera)=>{
    group.visible=!!gesture;
    if(!gesture)return;
    const {op,spot,progress:t,tool}=gesture,reach=Math.sin(Math.PI*t);
    camera.getWorldDirection(forward);
    const angle=Math.atan2(forward.x,forward.z);
    for(let i=0;i<hands.length;i++){
      const {group:palm,pose}=hands[i],side=i?1:-1;
      palm.visible=i===1 || ['stretch','box','lift','load','unload'].includes(op);
      if(!palm.visible)continue;
      pose(tool && i?'wrap':op==='top'||op==='cheese'?'pinch':'support');
      camera.localToWorld(start.set(.16*side,-.27,-.32));
      const lateral=side*(op==='stretch'?.075+.075*Math.sin(Math.PI*2*t):.07);
      const stir=op==='sauce'?Math.cos(Math.PI*2*t)*.07:0;
      end.set(spot.x+lateral*Math.cos(angle)+stir*Math.sin(angle),spot.y+.06+(tool ? .045 : 0),
        spot.z-lateral*Math.sin(angle)+stir*Math.cos(angle));
      palm.position.copy(start).lerp(end,reach);
      palm.rotation.set(-.78-reach*.45,angle,side*(tool && i ? .35 : 1.1),'YXZ');
    }
    for(const obj of utensils.values())obj.visible=false;
    if(tool){
      if(!utensils.has(tool)){
        const obj=new THREE.Group();
        for(const [geometry,color] of prepTool(tool)||[])obj.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.48})));
        obj.traverse(o=>o.layers.set(roomLayer));group.add(obj);utensils.set(tool,obj);
      }
      const obj=utensils.get(tool);obj.visible=true;obj.position.copy(hands[1].group.position);
      obj.rotation.set(-.64-reach*.42,angle+.15,.12,'YXZ');
    }
  };
}
