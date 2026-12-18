import * as THREE from './vendor/three.module.min.js';
import {stationLamps,SUBWAY_LAYER} from './subway-light.js';
import {subwayActView} from './subway-act-view.js';
import {subwayContacts} from './subway-contacts.js';
import {fitStationBays,COLUMN_BAYS} from './subway-bays.js';
import {stationTilework} from './subway-tilework.js';
import {subwayFinish} from './subway-finish.js';
import {carPrints} from './subway-print.js';
import {elevatedWalkway,sameWalkway} from './subway-walkway.js';
import {openPlatform} from './subway-outside.js';
import {concourse} from './subway-concourse.js';
import {fareControl} from './subway-turnstile.js';
import {fitCabs} from './subway-cab.js';
import {fitCars,openDoors} from './subway-car.js';
import {fitSubwaySeats} from './subway-furniture.js';
import { paintSubwaySign } from './subway-signs.js';
import { LANDING, STAIR_END, LIFT_TRAVEL, platformAt, streetPassage, worldPoint } from './subway-space.js';
import { PLATFORM_EDGE, TRACK_LADDERS, platformTrainOffset, TRAIN_X, CAR_CENTRES, GATE_Z, fareStation } from './subway-service.js';

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const landing=LANDING;
export {SUBWAY_LAYER};
export function createPlatformView(scene,platformLines=new Map(),platforms,raisedTracks) {
  const root=new THREE.Group(), station=new THREE.Group(), hall=new THREE.Group(), tunnel=new THREE.Group(), train=new THREE.Group(), leaves=[new THREE.Group(),new THREE.Group()];
  root.name='Subway concourse and trains';station.name='Station platform';train.name='Scheduled train';
  scene.add(root);root.add(station,train,tunnel);station.add(hall);train.add(...leaves);
  const lamps=stationLamps();
  const cube=new THREE.BoxGeometry(1,1,1), materials=new Map(), batches=new Map(), labels=[];
  const material=(color,lit=true)=>{
    const key=color+lit;
    if(!materials.has(key))materials.set(key,lit?lamps.apply(new THREE.MeshStandardMaterial({color,roughness:.69,emissive:color,emissiveIntensity:.045})):new THREE.MeshBasicMaterial({color}));
    return materials.get(key);
  };
  const box=(parent,color,x,y,z,w,h,d,lit=true,tilt=0,roll=0)=>{
    const mat=material(color,lit);
    if(!batches.has(parent))batches.set(parent,new Map());
    const byMat=batches.get(parent);
    if(!byMat.has(mat))byMat.set(mat,[]);
    byMat.get(mat).push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt,0,roll)).scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z));
  };
  function flush(){
    for(const [parent,byMat] of batches)for(const [mat,items] of byMat){
      const mesh=new THREE.InstancedMesh(cube,mat,items.length);
      items.forEach((m,i)=>mesh.setMatrixAt(i,m));parent.add(mesh);
    }
    batches.clear();
  }
  function plaque(parent,x,y,z,w,h,rotation,copies=[]){
    const canvas=document.createElement('canvas');
    canvas.width=w<.6?256:1024;canvas.height=Math.max(80,Math.round(canvas.width*h/w));
    const ctx=canvas.getContext('2d'), tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex}));
    mesh.position.set(x,y,z);mesh.rotation.y=rotation;parent.add(mesh);labels.push(mesh);
    for(const [cx,cy,cz,angle] of copies){
      const copy=mesh.clone();copy.position.set(cx,cy,cz);copy.rotation.y=angle;parent.add(copy);
    }
    tex.anisotropy=4;
    return (text,options)=>{
      paintSubwaySign(ctx,canvas.width,canvas.height,text,options);tex.needsUpdate=true;
    };
  }
  // Tactile domes repeat at physical scale even on long platform sightlines.
  function finishSurface(parent,w,h,repeatX,repeatY,paint) {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    paint(canvas.getContext('2d'));
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(repeatX,repeatY);texture.anisotropy=8;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),lamps.apply(new THREE.MeshStandardMaterial({map:texture,roughness:.62})));
    parent.add(mesh);labels.push(mesh);return mesh;
  }

  const steel=0x728080, iron=0x455e54, cream=0xd2c9ae, tile=0xd6d4be, black=0x202728;
  const cabin=new THREE.Group();
  root.add(cabin);
  box(cabin,steel,0,-.09,0,1.58,.18,1.57);
  for(const x of [-.79,.79])box(cabin,steel,x,1.1,0,.08,2.2,1.55);
  box(cabin,steel,0,2.26,0,1.64,.12,1.55);
  box(cabin,0xffeabf,0,2.18,0,.7,.05,.24,false);
  const underground=new THREE.Group(),outside=new THREE.Group(),cutWalls=new THREE.Group(),gates=new THREE.Group(),stairDown=new THREE.Group(),stairUp=new THREE.Group();
  station.add(underground,outside,cutWalls,gates,stairDown,stairUp);
  const ceramic=stationTilework(lamps);
  // Stop the platform at the last riser. On an elevated flight a longer
  // slab would bury that tread while the walker is still one step below.
  const centre=(40.84+STAIR_END)/2,deck=40.84-STAIR_END,strip=40.5-STAIR_END;
  box(station,0x747372,0,-.224,centre,7,.432,deck);
  ceramic.face(station,'Inlaid platform pavers',.235,0,centre,6.53,deck,null);
  box(station,0xe1ad39,PLATFORM_EDGE+.24,.012,STAIR_END+strip/2,.48,.027,strip);
  const edgeStrip=finishSurface(station,.48,strip,2,strip/.24,ctx=>{
    ctx.fillStyle='#d8ab34';ctx.fillRect(0,0,128,128);
    for(let i=16;i<128;i+=32)for(let j=16;j<128;j+=32){
      for(const [offset,color,radius] of [[1.5,'#ae8028',7],[-1,'#efd06b',6.5],[0,'#e2b53f',5]]){
        ctx.beginPath();ctx.arc(i+offset,j+offset,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
      }
    }
  });
  edgeStrip.name='Tactile platform edge';edgeStrip.rotation.x=-Math.PI/2;
  edgeStrip.position.set(PLATFORM_EDGE+.24,.03,STAIR_END+strip/2);
  const localRails=new THREE.Group();station.add(localRails);
  for(const x of [-5.81,-4.32])box(localRails,0x8a9293,x,-1.05,14,.095,.16,113);
  for(let z=-41;z<69;z+=1.1)box(localRails,0x4d4640,TRAIN_X,-1.18,z,2.15,.13,.23);
  for(const rung of TRACK_LADDERS){
    for(const side of [-1,1]){
      const z=rung+side*.72;
      box(station,0xf3b52d,PLATFORM_EDGE-.058,-.52,z,.083,1.092,.086);
      box(station,0x21251e,PLATFORM_EDGE+.225,.033,z,.453,.004,.086);
    }
    for(const y of [-.92,-.60,-.28]){
      box(station,steel,PLATFORM_EDGE-.092,y,rung,.116,.079,1.5);
      box(station,0xf3b52d,PLATFORM_EDGE-.158,y,rung,.024,.046,1.405);
    }
  }
  box(localRails,0x363838,TRAIN_X,-1.36,15,3.6,.36,112);
  const cutCover=new THREE.Group(),vault=new THREE.Group();
  cutCover.name='Cut-and-cover station';vault.name='Second Avenue station vault';
  underground.add(cutCover,vault);
  box(cutCover,0x484841,0,4.28,21,17,.6,39);
  // The newer Second Avenue stations use a broad ribbed vault over the
  // platform, with pale wall panels and stainless steel trim.
  const vaultY=x=>5.8-.077*(x+1.9)**2;
  for(let x=-7.5;x<3.7;x+=.7){
    const y=vaultY(x),rise=vaultY(x+.7)-y;
    box(vault,0xc2c6c6,x+.35,y+rise/2,21,Math.hypot(.7,rise)+.015,.12,39,true,0,Math.atan2(rise,.7));
  }
  box(vault,0xd6d6d1,3.464,1.86,21,.075,3.82,39.8);
  for(let z=1.6;z<40.82;z+=1.3)box(vault,0xa7aaa7,3.417,1.86,z,.015,3.82,.015);
  for(let y=.84;y<3.82;y+=.96)box(vault,0xa7aaa7,3.416,y,21,.015,.015,39.8);
  for(let z=1.8;z<40.5;z+=1.2)box(vault,0x9a9fa0,-1.9,5.73,z,.28,.16,.033);
  box(underground,tile,3.61,1.82,21,.23,3.8,40);
  ceramic.face(cutCover,'Glazed running bond',3.48,1.86,21,39.8,3.8,-Math.PI/2);
  ceramic.face(underground,'Tiled end wall',0,1.86,40.756,7,3.8,Math.PI);
  box(underground,0x435454,3.46,.16,21,.034,.32,39.8);
  box(cutCover,0xdbcfac,3.452,3.04,21,.047,.071,39.8);
  box(underground,0x44423c,-7.4,1.2,17,.36,5.1,77);
  for(const x of [-8.3,4.6])box(cutWalls,0x76766d,x,2.7,14,.36,8,111);
  for(const z of COLUMN_BAYS){
    box(vault,0x9fa8a8,2.75,2.16,z,.36,4.32,.38);
    box(vault,steel,-.45,4.5,z,.06,2.1,.06);
    box(vault,steel,-.45,3.43,z,.31,.16,2.36);
    for(const x of [-.54,-.36])box(vault,0xfff6dd,x,3.33,z,.06,.035,2.22,false);
  }
  const fittings=subwayFinish(lamps);
  const acts=subwayActView(station,train,lamps,fittings);
  fitSubwaySeats(station,train,fittings);
  const contacts=subwayContacts(station,train,gates);
  concourse(hall,stairDown,stairUp,fittings,ceramic);
  ceramic.face(hall,'Fare hall floor',0,0,-9,3.66,10,null);
  for(const side of [-1,1])ceramic.face(hall,'Fare hall wainscot',side*1.802,1.71,-9,10,3.42,-side*Math.PI/2);
  // Close both returns of the stairwell where it meets the wider floor.
  // Keep the full 3.64 m opening and the adjacent track unobstructed.
  for(const side of [-1,1]){
    box(underground,tile,side*2.666,1.88,1.613,1.68,3.98,.44);
    ceramic.face(underground,'Tiled staircase return',side*2.666,1.89,1.84,1.68,3.78,0);
  }
  box(underground,cream,0,3.692,1.667,3.72,.57,.363);
  box(hall,tile,0,3.05,-13.98,3.74,.98,.12);
  for(const x of [-1.89,1.89])box(hall,cream,x,1.65,-9,.17,3.6,10);

  box(hall,0xa4a499,0,3.5,-9,3.85,.2,10);
  const turnstile=fareControl(gates,fittings);
  const streetSign=plaque(hall,0,2.40,-13.88,2.3,.43,0);
  const exitArrow=plaque(station,1.22,2.98,3.04,2.1,.43,0);
  const trainArrow=plaque(station,1.22,2.98,2.96,2.1,.43,Math.PI);trainArrow('↑ Trains');
  box(station,black,1.22,2.98,3,2.12,.45,.065);
  const gateSign=plaque(hall,0,2.68,GATE_Z-.038,3.3,.48,Math.PI);
  const gateExit=plaque(hall,0,2.68,GATE_Z+.038,3.3,.48,0);
  const closure=new THREE.Group();
  closure.name='Transfer only · street closed';closure.visible=false;hall.add(closure);
  // A closed roll-down gate terminates the paid hall outside the street map.
  box(closure,steel,0,1.7,GATE_Z-.14,3.61,3.42,.18);
  for(let i=0;i<29;i++)box(closure,iron,0,.116*i,GATE_Z-.038,3.61,.017,.04);
  for(const side of [-1,1])box(closure,black,side*1.7,1.7,GATE_Z,.112,3.42,.17);
  plaque(closure,0,1.6,GATE_Z+.035,2.12,.58,0)('Manhattan trains',{detail:'Return to the platform'});
  const stationLabels=plaque(station,3.40,2.05,7,3.35,.54,-Math.PI/2,[[3.40,2.05,22,-Math.PI/2],[3.40,2.05,37,-Math.PI/2]]);
  for(const z of [7,22,37]){
    box(station,black,3.445,2.05,z,.07,.56,3.37);
    for(const dz of [-1.26,1.26])box(outside,iron,3.45,1.2,z+dz,.065,2.4,.065);
  }
  const tabletGroup=new THREE.Group(); underground.add(tabletGroup);
  const mosaicTablet=plaque(tabletGroup,3.43,2.10,14,3.83,.79,-Math.PI/2,[[3.43,2.10,30,-Math.PI/2]]);
  const columnFaces=COLUMN_BAYS.flatMap(z=>[
    [2.75,1.66,z+.229,0],[2.75,1.66,z-.229,Math.PI],[2.49,1.66,z,-Math.PI/2]]);
  const [[columnX,columnY,columnZ,face],...copies]=columnFaces;
  const columnNames=plaque(station,columnX,columnY,columnZ,.436,.319,face,copies);
  const departureBoard=plaque(station,-1.30,2.97,15.93,3.18,.62,Math.PI,[[-1.30,2.97,16.07,0]]);
  box(station,black,-1.30,2.97,16,3.21,.65,.13);
  for(const x of [-2.54,-.06])box(station,steel,x,3.50,16,.035,.46,.035);

  const glazing=lamps.apply(new THREE.MeshStandardMaterial({color:0xc1d4cf,transparent:true,opacity:.17,
    depthWrite:false,roughness:.18,side:THREE.DoubleSide}));
  glazing.forceSinglePass=true;
  const setCanopy=openPlatform(outside,stairUp,fittings,glazing);
  fitCars(train,leaves,fittings,glazing);
  const cabs=fitCabs(train,fittings,plaque);
  const printed=carPrints(train,platforms);
  // Close the tunnel beyond the lit station so an underground sightline ends in darkness.
  // Leave the track bore open at both ends as the cars pass through.
  box(underground,tile,0,1.8,40.9,7,3.8,.25);
  const exteriorSigns=CAR_CENTRES.map(z=>[TRAIN_X+1.525,2.39,z+2.9,Math.PI/2]);
  const interiorSigns=CAR_CENTRES.flatMap(z=>[[TRAIN_X,2.34,z+9.668,Math.PI],[TRAIN_X,2.34,z-9.668,0]]);
  const signAt=(poses,w,h)=>{
    const [[x,y,z,angle],...copies]=poses;
    return plaque(train,x,y,z,w,h,angle,copies);
  };
  const carSign=signAt(exteriorSigns,2.5,.30),insideSign=signAt(interiorSigns,2.40,.33);
  const movingWalls=new THREE.Group(),openSides=new THREE.Group();tunnel.add(movingWalls,openSides);
  box(movingWalls,0x333631,TRAIN_X,-1.45,12,5,.35,88);
  box(movingWalls,0x333631,TRAIN_X,3.48,12,5,.3,88);
  for(const z of [-31,55])box(movingWalls,0x222421,TRAIN_X,1,z,4.75,5,.2);
  for(const side of [-1,1]){
    box(movingWalls,0x393b39,TRAIN_X+side*2.3,1.05,12,.30,4.8,88);
    for(let z=-30;z<56;z+=4){
      box(movingWalls,0xd9bb82,TRAIN_X+side*1.92,1.45,z,.045,.15,.39,false);
      box(openSides,0x717971,TRAIN_X+side*4.4,1.4,z,.2,4,.2);
    }
  }
  fitStationBays({station,cutCover,underground,movingWalls,material:fittings});
  const passageMesh=new THREE.Mesh(new THREE.BufferGeometry(),[
    material(0x787976),material(0xc7c7b8),material(0x838880),material(0xffefd0,false),
    material(0x546161),material(0x375955)]);
  passageMesh.name='Station passage';root.add(passageMesh);
  const footbridge=new THREE.InstancedMesh(new THREE.BufferGeometry(),fittings,1);
  footbridge.name='Elevated access walkway';footbridge.visible=false;footbridge.castShadow=true;root.add(footbridge);
  let drawnPassage=null,bridgePath=null;
  function buildPassage(path){
    if(path===drawnPassage)return;
    drawnPassage=path;
    if(path.raised){
      if(sameWalkway(bridgePath,path))return;
      bridgePath=path;
      footbridge.geometry.dispose();
      footbridge.geometry=elevatedWalkway(path);
      footbridge.boundingSphere=null;
      return;
    }
    const geometry=new THREE.BufferGeometry(),vertices=[],surfaces=passageMesh.material.map(()=>[]);
    function side(p,x,y){
      return [p.x+Math.cos(p.angle)*x,p.y+y,p.z-Math.sin(p.angle)*x];
    }
    function quad(mat,a,b,c,d){
      const i=vertices.length/3;vertices.push(...a,...b,...c,...d);
      surfaces[mat].push(i,i+1,i+2,i,i+2,i+3);
    }
    for(let i=1;i<path.points.length;i++){
      const a=path.points[i-1],b=path.points[i];
      const wa=a.width??1.45,wb=b.width??1.45,ha=a.clearance??2.52,hb=b.clearance??2.52;
      quad(0,side(a,-wa,0),side(b,-wb,0),side(b,wb,0),side(a,wa,0));
      quad(1,side(a,-wa,0),side(a,-wa,ha),side(b,-wb,hb),side(b,-wb,0));
      quad(1,side(b,wb,0),side(b,wb,hb),side(a,wa,ha),side(a,wa,0));
      quad(2,side(a,wa,ha),side(b,wb,hb),side(b,-wb,hb),side(a,-wa,ha));
      for(const [left,right] of [[a,b],[b,a]]){
        const inside=left===a?-1:1;
        const x0=inside*((left.width??1.45)-.008),x1=inside*((right.width??1.45)-.008);
        for(const [mat,low,high] of [[4,0,.17],[5,1.19,1.29]]){
          quad(mat,side(left,x0,low),side(left,x0,high),side(right,x1,high),side(right,x1,low));
        }
      }
      if(i%3===1)quad(3,side(a,.07,ha-.02),side(b,.07,hb-.02),side(b,-.07,hb-.02),side(a,-.07,ha-.02));
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    const indices=[];
    surfaces.forEach((list,i)=>{geometry.addGroup(indices.length,list.length,i);indices.push(...list);});
    geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    passageMesh.geometry.dispose();passageMesh.geometry=geometry;
  }
  flush();
  let lastStation='',lastTrain='',lastExit='',outsideStation=false;
  function place(group,frame,offset=0){
    const p=worldPoint(frame,0,0,offset);
    group.position.set(p.x,p.y,p.z);group.rotation.y=frame.angle;
  }
  function update(j,stationFrame,trainFrame,lift=1,path){
    const service=j.service,running=j.phase==='running',travel=running?1-j.remaining/j.duration:0;
    const display=running && travel>.5 ? j.nextPlatform : j.platform;
    const undergroundStop=!stationFrame.open;
    if(display!==lastStation || outsideStation===undergroundStop){
      lastStation=display;outsideStation=!undergroundStop;
      for(const group of [station,train,tunnel,cabin,passageMesh,footbridge])group.traverse(o=>{
        o.layers.set(SUBWAY_LAYER);if(!stationFrame.belowGrade)o.layers.enable(0);
      });
      if(display.structure==='At Grade'){
        for(const group of [hall,gates,stairUp,passageMesh,cabin])group.traverse(o=>o.layers.disable(0));
      }
      stationLabels(display.name);columnNames(display.name);
      // These Broadway local platforms retain mosaic name tablets. Other
      // stations retain the black enamel identity boards, including open air.
      const stop=running && travel>.5 ? service.pattern.stops[j.index+1] : j.stop ?? stationFrame.portal.stop;
      ceramic.palette(stop,stationFrame.open);
      localRails.visible=!raisedTracks?.served.has(platforms[stop]);
      if(stationFrame.open)setCanopy(stop,!localRails.visible);
      vault.visible=['Q03','Q04','Q05'].includes(stop);cutCover.visible=!vault.visible;
      tabletGroup.visible=['R21','R22','R23','R26'].includes(stop);
      if(tabletGroup.visible)mosaicTablet(display.name,{mosaic:true});
      const routes=platformLines.get(display) || [];
      gateSign('↑ Trains',{routes});trainArrow('↑ Platform',{routes});
      underground.visible=undergroundStop;outside.visible=!undergroundStop;cutWalls.visible=display.structure==='Open Cut';
      stairDown.visible=stationFrame.belowGrade;stairUp.visible=!stationFrame.belowGrade;gates.visible=fareStation(stationFrame.portal.station);
      hall.position.y=gates.position.y=stationFrame.belowGrade?landing:-landing;
    }
    const transferOnly=Boolean(display.transferOnly);
    const way=transferOnly?'Transfers only':stationFrame.portal.hallGate?'↑ Oculus · Street':'↑ Street';
    if(way!==lastExit){
      const options={exit:!transferOnly};
      streetSign(way,options);exitArrow(way,options);gateExit(way,options);
      lastExit=way;
    }
    closure.visible=transferOnly;
    if(transferOnly)gates.visible=false;
    if(gates.visible)turnstile.update(j);
    const next=j.nextPlatform?.name;
    const direction=service && (service.pattern.direction===0?display.north:display.south);
    const minutes=Math.ceil(j.remaining*12/60);
    const timing=j.phase==='waiting'?(minutes>1?minutes+' min':'Arriving'):j.phase==='dwell'?'At platform':j.phase==='departing'?'Departing':'';
    const board=[display.name,service?.route.name,service?.pattern.headsign,direction,next,timing].join('|');
    if(board!==lastTrain){
      const routes=service?[service.route]:[];
      departureBoard(service?.pattern.headsign || display.name,{routes,detail:service?[direction,timing].filter(Boolean).join('   ·   '):'Trains'});
      carSign(service?.pattern.headsign || '',{routes});
      insideSign(next?'Next stop: '+next:service?.pattern.headsign || '',{routes});
      lastTrain=board;
    }
    printed.update(j);
    const sign=service?.pattern.direction===1?-1:1;
    cabs.update(service?.route,sign);

    station.visible=!running || Math.hypot(trainFrame.x-stationFrame.x,trainFrame.z-stationFrame.z)<105;
    place(station,stationFrame);
    if(path)buildPassage(path);
    passageMesh.visible=Boolean(path && !path.raised && station.visible && !running);
    footbridge.visible=Boolean(path?.raised && station.visible && !running);
    const portal=stationFrame.portal;
    cabin.visible=station.visible && portal.kind!==0;
    cabin.rotation.y=portal.angle;
    cabin.position.set(portal.x,portal.y+(portal.open?1:-1)*lift*LIFT_TRAVEL,portal.z);
    tunnel.visible=running && Math.hypot(trainFrame.x-stationFrame.x,trainFrame.z-stationFrame.z)>40;
    movingWalls.visible=!outsideStation;openSides.visible=outsideStation && localRails.visible;
    place(tunnel,trainFrame,-sign*((trainFrame.distance||0)%4));
    const offset=platformTrainOffset(j);
    train.visible=offset!==null;
    place(train,trainFrame,offset??0);
    lamps.position(0,station,0,hall.position.y+3.26,-9,7);
    lamps.position(1,station,0,3.36,11,11);
    lamps.position(2,station,0,3.36,30,11);
    lamps.position(3,train,TRAIN_X,2.5,12,4);
    const door=j.phase==='dwell'?clamp(Math.min(j.duration-j.remaining,j.remaining)/.7,0,1):0;
    openDoors(leaves,door);
  }
  function preview(portal,platform,heightAt){
    const frame=platformAt(platform,portal,heightAt(platform.x,platform.z));
    acts.update(null,null);
    update({platform,station:portal.station,phase:'station'},frame,frame,0,streetPassage(portal,frame,heightAt,raisedTracks));
  }
  return {root,station,train,update,preview,contacts:contacts.place,acts:acts.update,dispose(){
    acts.dispose();
    root.removeFromParent();
    const shared=new Set();
    root.traverse(object=>{
      if(!object.isInstancedMesh)return;
      if(object.geometry!==cube)shared.add(object.geometry);
      object.dispose();
    });
    for(const geometry of shared)geometry.dispose();
    turnstile.dispose();ceramic.dispose();cabs.dispose();printed.dispose();contacts.dispose();fittings.dispose();glazing.dispose();
    passageMesh.geometry.dispose();
    cube.dispose();for(const mat of materials.values())mat.dispose();
    for(const mesh of labels){mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose();}
  }};
}
