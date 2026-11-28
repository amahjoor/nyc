import * as THREE from './vendor/three.module.min.js';
import { paintSubwaySign } from './subway-signs.js';
import { LANDING, LIFT_TRAVEL, platformAt, streetPassage, localFloor, worldPoint } from './subway-space.js';
import { PLATFORM_EDGE, platformTrainOffset, TRAIN_X, CAR_CENTRES, BENCHES, GATE_Z, fareStation } from './subway-service.js';

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const stairs=14,landing=LANDING;
export const SUBWAY_LAYER=3;
export function createPlatformView(scene,platformLines=new Map()) {
  const root=new THREE.Group(), station=new THREE.Group(), hall=new THREE.Group(), tunnel=new THREE.Group(), train=new THREE.Group(), leaves=[new THREE.Group(),new THREE.Group()];
  root.name='Subway concourse and trains';station.name='Station platform';train.name='Scheduled train';
  scene.add(root);root.add(station,train,tunnel);station.add(hall);train.add(...leaves);
  const fill=new THREE.HemisphereLight(0xe5eced,0x98948a,1.05);
  fill.layers.set(SUBWAY_LAYER);root.add(fill);
  for(const [parent,x,y,z,power] of [[hall,0,3.26,-9,7],[station,0,3.36,11,11],[station,0,3.36,30,11],[train,TRAIN_X,2.5,12,4]]){
    const light=new THREE.PointLight(0xfff2d8,power,10,2);light.position.set(x,y,z);parent.add(light);
  }
  const cube=new THREE.BoxGeometry(1,1,1), materials=new Map(), batches=new Map(), labels=[];
  const material=(color,lit=true)=>{
    const key=color+lit;
    if(!materials.has(key))materials.set(key,lit?new THREE.MeshStandardMaterial({color,roughness:.69,emissive:color,emissiveIntensity:.045}):new THREE.MeshBasicMaterial({color}));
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
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.max(80,Math.round(1024*h/w));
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
  // Glazed tiles and raised warning domes repeat at their physical scale,
  // using a single face per surface even on the longest platform sightline.
  function finishSurface(parent,w,h,repeatX,repeatY,paint) {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    paint(canvas.getContext('2d'));
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(repeatX,repeatY);texture.anisotropy=8;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture,roughness:.62}));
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
  box(station,0x747372,0,-.22,21,7,.44,39);
  box(station,0xe1ad39,PLATFORM_EDGE+.24,.012,21,.48,.027,39);
  const edgeStrip=finishSurface(station,.48,39,2,162.5,ctx=>{
    ctx.fillStyle='#d8ab34';ctx.fillRect(0,0,128,128);
    for(let i=16;i<128;i+=32)for(let j=16;j<128;j+=32){
      for(const [offset,color,radius] of [[1.5,'#ae8028',7],[-1,'#efd06b',6.5],[0,'#e2b53f',5]]){
        ctx.beginPath();ctx.arc(i+offset,j+offset,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
      }
    }
  });
  edgeStrip.name='Tactile platform edge';edgeStrip.rotation.x=-Math.PI/2;
  edgeStrip.position.set(PLATFORM_EDGE+.24,.03,21);
  for(const x of [-5.81,-4.32])box(station,0x8a9293,x,-1.05,14,.095,.16,113);
  for(let z=-41;z<69;z+=1.1)box(station,0x4d4640,TRAIN_X,-1.18,z,2.15,.13,.23);
  for(const z of [38.4,39.85])box(station,steel,PLATFORM_EDGE-.07,-.52,z,.09,1.08,.08);
  for(const y of [-.92,-.60,-.28])box(station,steel,PLATFORM_EDGE-.12,y,39.12,.13,.075,1.5);
  box(station,0x363838,TRAIN_X,-1.36,15,3.6,.36,112);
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
  const wallTile=finishSurface(cutCover,39.8,3.8,65,12.5,ctx=>{
    ctx.fillStyle='#a7a69e';ctx.fillRect(0,0,128,128);
    for(let row=0;row<4;row++)for(let col=-1;col<3;col++){
      const x=col*64+(row%2)*32,y=row*32;
      ctx.fillStyle=['#e6e4d9','#eae8df','#e2e1d8','#e8e5db'][((row+col+4)%4)];
      ctx.fillRect(x+1,y+1,62,30);
      ctx.fillStyle='#f2f0e7';ctx.fillRect(x+2,y+2,60,1);
    }
  });
  wallTile.position.set(3.48,1.82,21);wallTile.rotation.y=-Math.PI/2;
  box(underground,0x435454,3.46,.16,21,.034,.32,39.8);
  box(cutCover,0x344945,3.45,2.89,21,.04,.31,39.8);
  box(cutCover,0x76958b,3.425,2.89,21,.023,.19,39.8);
  box(underground,0x44423c,-7.4,1.2,17,.36,5.1,77);
  box(outside,0x777e72,.5,3.55,18,6.4,.19,29);
  box(outside,0x728a80,3.45,.77,21,.09,1.55,39);
  for(const x of [-8.3,4.6])box(cutWalls,0x76766d,x,2.7,14,.36,8,111);
  for(let z=4;z<=40;z+=6){
    box(station,iron,2.75,1.85,z,.13,3.7,.31);
    for(const dz of [-.16,.16])box(station,iron,2.75,1.85,z+dz,.34,3.7,.055);
    box(station,iron,2.75,3.52,z,.50,.17,.53);
    box(station,iron,2.75,.14,z,.44,.28,.45);
    box(cutCover,iron,-1.95,3.72,z,10.7,.26,.24);
    box(vault,0x9fa8a8,2.75,2.16,z,.36,4.32,.38);
    box(vault,steel,-.45,4.5,z,.06,2.1,.06);
    box(station,steel,-.45,3.43,z,.31,.16,2.36);
    for(const x of [-.54,-.36])box(station,0xfff6dd,x,3.33,z,.06,.035,2.22,false);
  }
  for(const z of BENCHES){
    box(station,0x876447,2.2,.50,z,.65,.12,2.9);
    box(station,0x906c4d,2.49,.91,z,.1,.59,2.9);
    for(const dz of [-.95,.95])box(station,black,2.19,.23,z+dz,.21,.45,.13);
  }
  // The fare hall meets a staircase down to a subway, or up to an open-air platform.
  for(const [stairGroup,open] of [[stairDown,false],[stairUp,true]]){
    const startY=open?-landing:landing;
    box(stairGroup,0x83837c,0,startY-.14,-9,3.7,.28,10);
    for(let i=0;i<stairs;i++){
      const top=localFloor(-4+i*.42+.04,open);
      box(stairGroup,0x98998d,0,top-.15,-4+(i+.5)*.42,3.7,.30,.43);
      box(stairGroup,0xc4b99b,0,top+.004,-4+i*.42+.035,3.7,.018,.06);
      for(const x of [-1.72,1.72]){
        if(i%4===1)box(stairGroup,steel,x,top+.42,-4+(i+.5)*.42,.045,.84,.045);
      }
    }
    const run=stairs*.42,slope=Math.atan2(startY,run),mid=-4+run/2;
    for(const x of [-1.72,1.72])box(stairGroup,steel,x,startY/2+.91,mid,.07,.075,Math.hypot(run,landing),true,slope);
    if(!open){
      box(stairGroup,0x767975,0,landing/2+3.5,mid,3.84,.15,Math.hypot(run,landing),true,slope);
      for(const x of [-1.91,1.91])box(stairGroup,tile,x,2.65,mid,.14,5.6,run);
    }
  }
  box(hall,tile,0,3.05,-13.98,3.74,.98,.12);
  for(const x of [-1.89,1.89])box(hall,cream,x,1.65,-9,.17,3.6,10);

  box(hall,0xa4a499,0,3.5,-9,3.85,.2,10);
  box(hall,0xfff1c9,0,3.34,-9.4,1.4,.09,.32,false);
  const turnstile=new THREE.Group();
  gates.add(turnstile);turnstile.position.set(.89,.82,GATE_Z);
  box(turnstile,steel,-.85,0,0,1.7,.055,.065);
  for(const x of [-1.05,1.05]){
    box(gates,steel,x,.51,GATE_Z,.34,1.03,1.24);
    box(gates,black,x,1.05,GATE_Z-.32,.29,.13,.32);
    box(gates,0x79c2a3,x,1.125,GATE_Z-.34,.16,.015,.18,false);
  }
  const streetSign=plaque(hall,0,2.40,-13.88,2.3,.43,0);
  streetSign('↑ Street',{exit:true});
  const exitArrow=plaque(station,1.22,2.98,3.04,2.1,.43,0);
  exitArrow('↑ Street',{exit:true});
  const trainArrow=plaque(station,1.22,2.98,2.96,2.1,.43,Math.PI);trainArrow('↑ Trains');
  box(station,black,1.22,2.98,3,2.12,.45,.065);
  const gateSign=plaque(hall,0,2.68,GATE_Z,3.3,.48,Math.PI);
  const stationLabels=plaque(station,3.40,2.05,7,3.35,.54,-Math.PI/2,[[3.40,2.05,22,-Math.PI/2],[3.40,2.05,37,-Math.PI/2]]);
  for(const z of [7,22,37]){
    box(station,black,3.445,2.05,z,.07,.56,3.37);
    for(const dz of [-1.26,1.26])box(outside,iron,3.45,1.2,z+dz,.065,2.4,.065);
  }
  const tabletGroup=new THREE.Group(); underground.add(tabletGroup);
  const mosaicTablet=plaque(tabletGroup,3.43,2.10,14,3.83,.79,-Math.PI/2,[[3.43,2.10,30,-Math.PI/2]]);
  const columns=[4,10,16,22,28,34,40];
  const columnNames=plaque(station,2.75,1.67,3.78,.68,.29,Math.PI,columns.flatMap(z=>[
    [2.75,1.67,z+.22,0],...(z===4?[]:[[2.75,1.67,z-.22,Math.PI]])]));
  for(const z of columns)box(station,black,2.75,1.67,z,.70,.31,.42);
  const departureBoard=plaque(station,-1.30,2.97,15.93,3.18,.62,Math.PI,[[-1.30,2.97,16.07,0]]);
  box(station,black,-1.30,2.97,16,3.21,.65,.13);
  for(const x of [-2.54,-.06])box(station,steel,x,3.50,16,.035,.46,.035);

  const metal=0xb9bdba, carLength=19.8, windowTint=0x819e9d;
  Object.assign(material(windowTint),{transparent:true,opacity:.16,depthWrite:false,metalness:.25});
  for(const centre of CAR_CENTRES){
    box(train,0x787675,TRAIN_X,-.055,centre,2.90,.14,carLength);
    box(train,0xcdcbbd,TRAIN_X,2.70,centre,2.96,.16,carLength);
    for(const end of [-1,1]){
      const z=centre+end*9.84;
      box(train,metal,TRAIN_X,.50,z,2.88,1.0,.13);
      for(const x of [-1.04,0,1.04])box(train,metal,TRAIN_X+x,1.65,z,.26,1.55,.13);
      for(const x of [-.52,.52])box(train,windowTint,TRAIN_X+x,1.66,z,.77,1.28,.025);
      box(train,black,TRAIN_X,2.38,z,2.87,.49,.14);
    }
    for(const side of [-1,1]){
      const x=TRAIN_X+side*1.45;
      for(const [offset,width] of [[-8.3,2.96],[-3,4.4],[3,4.4],[8.3,2.96]]){
        const z=centre+offset;
        box(train,metal,x,.65,z,.1,1.3,width);
        box(train,metal,x,2.41,z,.1,.45,width);
        for(const dz of [-width/2+.11,width/2-.11])box(train,black,x,1.73,z+dz,.12,1.0,.2);
        for(const h of [1.32,2.15])box(train,black,x,h,z,.12,.055,width);
        box(train,windowTint,x,1.73,z,.022,.8,width-.31);
        if(width>4)box(train,black,x,1.73,z,.12,.8,.06);
        for(const h of [.39,.53,.67])box(train,0x959c99,x+side*.06,h,z,.032,.035,width);
        box(train,0x4e8c9a,x-side*.32,.55,z,.52,.15,width-.32);
        box(train,0x6ca0ae,x-side*.12,.89,z,.11,.65,width-.32);
      }
      for(const offset of [-6,0,6])for(const [index,sign] of [[0,-1],[1,1]]){
        const z=centre+offset+sign*.4, parent=side===1?leaves[index]:train;
        box(parent,metal,x,.68,z,.12,1.36,.80);
        box(parent,metal,x,2.31,z,.12,.56,.80);
        for(const dz of [-.34,.34])box(parent,black,x,1.69,z+dz,.12,.68,.095);
        box(parent,windowTint,x,1.69,z,.022,.68,.61);
      }
      box(train,steel,TRAIN_X+side*.81,2.27,centre,.055,.055,18.9);
    }
    for(const offset of [-3,3]){
      box(train,steel,TRAIN_X+.8,1.33,centre+offset,.055,2.57,.055);
      box(train,0xfff2d5,TRAIN_X,2.59,centre+offset,.34,.05,4.2,false);
    }
  }
  // Close the tunnel beyond the lit station so an underground sightline ends in darkness.
  // Leave the track bore open at both ends as the cars pass through.
  box(underground,tile,0,1.8,40.9,7,3.8,.25);
  const exteriorSigns=CAR_CENTRES.map(z=>[TRAIN_X+1.525,2.39,z+2.9,Math.PI/2]);
  const interiorSigns=CAR_CENTRES.flatMap(z=>[[TRAIN_X,2.36,z+9.7,Math.PI],[TRAIN_X,2.36,z-9.7,0]]);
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
      box(movingWalls,0x535550,TRAIN_X+side*2.07,1.0,z,.24,4.5,.31);
      box(movingWalls,0xd9bb82,TRAIN_X+side*1.92,1.45,z,.045,.15,.39,false);
      box(openSides,0x717971,TRAIN_X+side*4.4,1.4,z,.2,4,.2);
    }
  }
  const passageMesh=new THREE.Mesh(new THREE.BufferGeometry(),[
    material(0x787976),material(0xc7c7b8),material(0x838880),material(0xffefd0,false),
    material(0x546161),material(0x375955)]);
  passageMesh.name='Station passage';root.add(passageMesh);
  let drawnPassage=null;
  function buildPassage(path){
    if(path===drawnPassage)return;
    drawnPassage=path;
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
  let lastStation='',lastTrain='',outsideStation=false;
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
      for(const group of [station,train,tunnel,cabin,passageMesh])group.traverse(o=>{
        o.layers.set(SUBWAY_LAYER);if(!stationFrame.belowGrade)o.layers.enable(0);
      });
      if(display.structure==='At Grade'){
        for(const group of [hall,gates,stairUp,passageMesh,cabin])group.traverse(o=>o.layers.disable(0));
      }
      stationLabels(display.name);columnNames(display.name);
      // These Broadway local platforms retain mosaic name tablets. Other
      // stations retain the black enamel identity boards, including open air.
      const stop=running && travel>.5 ? service.pattern.stops[j.index+1] : j.stop ?? stationFrame.portal.stop;
      vault.visible=['Q03','Q04','Q05'].includes(stop);cutCover.visible=!vault.visible;
      tabletGroup.visible=['R21','R22','R23','R26'].includes(stop);
      if(tabletGroup.visible)mosaicTablet(display.name,{mosaic:true});
      const routes=platformLines.get(display) || [];
      gateSign('↑ Trains',{routes});trainArrow('↑ Platform',{routes});
      underground.visible=undergroundStop;outside.visible=!undergroundStop;cutWalls.visible=display.structure==='Open Cut';
      stairDown.visible=stationFrame.belowGrade;stairUp.visible=!stationFrame.belowGrade;gates.visible=fareStation(stationFrame.portal.station);
      hall.position.y=gates.position.y=stationFrame.belowGrade?landing:-landing;
    }
    const freeExit=j.inside && j.z<GATE_Z+1.45 && !(j.hasRidden && j.station.lines.includes('SIR') && fareStation(j.station));
    turnstile.rotation.y=j.entryPaid || freeExit?Math.PI*.48:0;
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
    const sign=service?.pattern.direction===1?-1:1;

    station.visible=!running || Math.hypot(trainFrame.x-stationFrame.x,trainFrame.z-stationFrame.z)<105;
    place(station,stationFrame);
    if(path)buildPassage(path);
    passageMesh.visible=Boolean(path && station.visible && !running);
    const portal=stationFrame.portal;
    cabin.visible=station.visible && portal.kind!==0;
    cabin.rotation.y=portal.angle;
    cabin.position.set(portal.x,portal.y+(portal.open?1:-1)*lift*LIFT_TRAVEL,portal.z);
    tunnel.visible=running && Math.hypot(trainFrame.x-stationFrame.x,trainFrame.z-stationFrame.z)>40;
    movingWalls.visible=!outsideStation;openSides.visible=outsideStation;
    place(tunnel,trainFrame,-sign*((trainFrame.distance||0)%4));
    const offset=platformTrainOffset(j);
    train.visible=offset!==null;
    place(train,trainFrame,offset??0);
    const door=j.phase==='dwell'?clamp(Math.min(j.duration-j.remaining,j.remaining)/.7,0,1):0;
    leaves[0].position.z=-door*.73;leaves[1].position.z=door*.73;
  }
  function preview(portal,platform,heightAt){
    const frame=platformAt(platform,portal,heightAt(platform.x,platform.z));
    update({platform,station:portal.station,phase:'station'},frame,frame,0,streetPassage(portal,frame,heightAt));
  }
  return {root,station,train,update,preview,dispose(){
    root.removeFromParent();
    root.traverse(object=>{if(object.isInstancedMesh)object.dispose();});
    root.traverse(o=>{if(o.isLight)o.dispose();});passageMesh.geometry.dispose();
    cube.dispose();for(const mat of materials.values())mat.dispose();
    for(const mesh of labels){mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose();}
  }};
}
