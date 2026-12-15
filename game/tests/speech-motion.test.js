import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {mouthPoseAt, sentenceCues} from '../dist/speech-motion.js';
import {createHuman} from '../dist/human.js';
import {createFigures} from '../dist/people-figures.js';
import {createMotion} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createConversationCamera} from '../dist/conversation-camera.js';
import {PerspectiveCamera, Vector3} from '../dist/vendor/three.module.min.js';

test('trimmed acoustic frames drive full lip contact, vowel rounding and silence with continuous transitions',()=>{
  const durations=Float32Array.of(2,5,2,1,8,12,5,6,2);
  const cues=sentenceCues(['^','m','_','ˈ','a',' ','f','u','$'],durations,430,20,390,1000);
  assert.deepEqual(cues,[65,'M',160,'A',280,'-',330,'F',390,'U']);
  assert.ok(mouthPoseAt(cues,.028)[3]>.75);
  assert.ok(mouthPoseAt(cues,.105)[0]>.75);
  assert.deepEqual(mouthPoseAt(cues,.215),[0,0,0,0]);
  assert.ok(mouthPoseAt(cues,.304)[3]<-.9);
  assert.ok(mouthPoseAt(cues,.36)[2]>.9);
  assert.deepEqual(mouthPoseAt(cues,.391),[0,0,0,0]);
  const approaching=mouthPoseAt(cues,.058), arriving=mouthPoseAt(cues,.065);
  assert.ok(approaching[0]>0 && arriving[0]>approaching[0] && arriving[3]>0);
  for (const ms of cues.filter(n=>typeof n==='number')) {
    const a=mouthPoseAt(cues,(ms-.01)/1000),b=mouthPoseAt(cues,(ms+.01)/1000);
    assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.005));
  }
});

test('every packed utterance has ordered mouth cues fitted to its own recording',()=>{
  const root=new URL('../dist/assets/audio/',import.meta.url);
  const read=file=>JSON.parse(readFileSync(new URL(file,root)));
  const cues=read('voices/recorded-mouth.json'), regions={...read('regions.json')};
  for(const dir of ['voices/','voices/hello/']) for(const file of readdirSync(new URL(dir,root))) {
    if (/^\d+\.json$/.test(file)) Object.assign(regions,read(dir+file));
  }
  const names=Object.keys(regions).filter(k=>/^line\d+-\d+$/.test(k));
  assert.deepEqual(Object.keys(cues).sort(),names.sort());
  for(const name of names){
    const spans=cues[name]; let start=0, moving=false;
    for(let i=0; i<spans.length; i+=2) {
      const end=spans[i];
      assert.ok(end>start,name);
      moving ||= mouthPoseAt(spans,(start+end)/2000).some(Boolean);
      start=end;
    }
    assert.ok(moving,name);assert.ok(Math.abs(start-regions[name][1]*1000)<=.501,name);
  }
  assert.notDeepEqual(cues['line0-0'],cues['line0-1']);
});

test('facial sculpts move the lips and lower teeth on the fitted face while the upper teeth stay in place',()=>{
  const root=new URL('../dist/human/',import.meta.url);
  const asset=name=>readFileSync(new URL(name,root));
  const binary=name=>Uint8Array.from(asset(name)).buffer;
  const meta=JSON.parse(asset('../motion.json')), human=createHuman(JSON.parse(asset('human.json')),binary('body.bin'),binary('parts.bin'),meta);
  const design={height:1.65,sex:.8,african:.4,asian:.6,wear:['teeth/teeth_base']};
  const {pieces,mouthShapes}=human.build(design,{speech:true}), skin=pieces.find(p=>p.kind==='skin'), teeth=pieces.find(p=>p.kind==='teeth');
  let lowerLip=0,spreading=0,upperTeeth=0,lowerTeeth=0,tuck=0;
  for(let i=0; i<skin.mouth.length; i++){
    const b=skin.mouth[i]*20;
    if(skin.position[i*3+1]<1)assert.equal(b,0);
    if(mouthShapes[b+1]<-.019 && mouthShapes[b+10]>.005)lowerLip++;
    if(Math.abs(mouthShapes[b+4])>.004)spreading++;
    if(mouthShapes[b+17]>.002 && mouthShapes[b+18]<-.003)tuck++;
  }
  for(const i of teeth.mouth) {
    if(i===0)upperTeeth++;
    else if(mouthShapes[i*20+1]<-.01)lowerTeeth++;
  }
  assert.ok(lowerLip>10 && spreading>10 && tuck>10);
  assert.ok(upperTeeth>100 && lowerTeeth>100);
  const plain=human.build(design,{skinOnly:true}).pieces[0];
  assert.deepEqual(skin.position,plain.position);
  const player=human.build(design,{detail:'player'});
  assert.equal(plain.meal,undefined);
  assert.equal(player.mouthShapes,undefined);
  assert.deepEqual(player.pieces[0].lid,plain.lid);
  for(const source of [skin,teeth]){
    const piece=player.pieces.find(p=>p.kind===source.kind);
    const [open,chew,sip]=piece.meal;
    assert.equal(open.length,source.position.length);
    assert.ok(open.some(y=>y<-.008));
    assert.ok(chew.some(y=>y<-.001));
    assert.ok(sip.some(y=>y<-.002));
    for(let i=0;i<source.mouth.length;i++){
      const row=source.mouth[i]*20;
      for(let j=0;j<3;j++){
        const at=3*i+j;
        if(!row || mouthShapes[row+19]){
          assert.equal(open[at],0);
          assert.equal(chew[at],0);
          assert.equal(sip[at],0);
        }else{
          const moved=.48*mouthShapes[row+j]-.084*mouthShapes[row+4+j];
          assert.ok(Math.abs(open[at]-moved)<1e-7);
        }
      }
    }
  }
});

test('the dialogue camera frames a seated face in the available viewport and restores the player view',()=>{
  const camera=new PerspectiveCamera(58,1,.1,100);
  camera.position.set(2,2,4); camera.lookAt(0,1,0);
  const original=camera.quaternion.clone(), view=createConversationCamera(camera);
  const focus=new Vector3(0,1.2,0);
  const state={person:{x:0,y:0,z:0,sitting:true,heading:0},player:{x:0,y:0,z:2},playerEye:new Vector3(0,1.65,2),
    facePosition:(_,v)=>{v.copy(focus);return true;},clearance:()=>.86,dt:1/60};
  for (const [width,height,panel,firstPerson] of [[1280,800,{left:850,top:22},false],[390,800,{left:12,top:420},true]]) {
    for(let i=0;i<110;i++)view.update({...state,width,height,panel,firstPerson});
    camera.updateMatrixWorld();
    const screen=focus.clone().project(camera);
    const expected=firstPerson ? [0,1-panel.top/height] : [panel.left/width-1,0];
    assert.ok(Math.abs(screen.x-expected[0])<.01 && Math.abs(screen.y-expected[1])<.01);
    if(firstPerson)assert.deepEqual(camera.position,state.playerEye);
    else assert.ok(camera.position.distanceTo(focus)<.86);
  }
  view.release({...state.player,x:1});
  assert.deepEqual(camera.position.toArray(),[3,2,4]); assert.ok(camera.quaternion.angleTo(original)<1e-6);
  assert.equal(camera.fov,58);assert.equal(camera.near,.1);assert.equal(camera.view.enabled,false);
});

test('two instances of the same character keep separate mouths and a reused slot returns to rest',async()=>{
  const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url));
  const data=read('motion.bin'), motion=writeMovements(createMotion(JSON.parse(read('motion.json')),new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)));
  const mesh={position:new Float32Array(9),normal:new Float32Array(9),uv:new Float32Array(6),cloth:new Uint16Array(3),
    skinIndex:new Uint8Array(12),skinWeight:new Float32Array(12),index:Uint16Array.of(0,1,2)};
  const member={height:1.7,wide:3,frames:1,poses:new Uint16Array(12),mouthShapes:new Uint16Array(320*4),
    near:{...mesh,cloth:Uint16Array.of(0,0,0,1,0,2)},far:mesh,atlas:{close(){}}};
  const actor={}, listener={}, pose=mouthPoseAt([1000,'F'],.5);
  const figures=createFigures({motion,grow:{member:async()=>member},capacity:3,speechPose:a=>a===actor && pose});
  try {
    figures.ask(0);await new Promise(resolve=>setImmediate(resolve));
    const add=a=>figures.add(0,0,0,0,0,1.7,{top:0,bottom:0},2,'idle',0,null,0,0,null,null,a);
    figures.begin();add(actor);add(listener);figures.end();
    const speech=figures.types.get(0).near.speech;
    // Read the same per-instance components as the shader, even when
    // expressions share an interleaved stream with clothing and pose.
    const mouth=i=>Float32Array.of(speech.getX(i),speech.getY(i),speech.getZ(i),speech.getW(i));
    assert.deepEqual(mouth(0),Float32Array.from(pose));
    assert.deepEqual(mouth(1),new Float32Array(4));
    figures.begin();add(listener);figures.end();
    assert.deepEqual(mouth(0),new Float32Array(4));
    assert.equal(figures.types.get(0).far.speech,null);
  } finally {figures.dispose();}
});

test('G can address a seated guest past a nearer passerby with a clear view of their face',()=>{
  const camera=new PerspectiveCamera(58,16/9,.05,120);
  const player={x:0,y:0,z:0};
  const past={x:.57,y:0,z:-.44};
  const guest={x:0,y:0,z:-1.68,sitting:true,seat:{seatHeight:.455},look:{height:1.72}};
  const hidden={x:0,y:0,z:-.8};
  const crowd=[past,guest,hidden];
  const view=createConversationCamera(camera);
  const available=a=>a!==hidden;
  for(const pos of [[0,1.65,0],[0,2.03,2.32]]){
    camera.position.set(...pos);
    camera.lookAt(0,1.1,guest.z);
    assert.equal(view.speaker(player,crowd,available),guest);
    camera.lookAt(past.x,1.57,past.z);
    assert.equal(view.speaker(player,crowd,available),past);
    camera.lookAt(0,1.23,guest.z);
    assert.equal(view.speaker(player,crowd,a=>a!==guest && a!==hidden),past);
    assert.equal(view.speaker(player,crowd,()=>false),null);
    assert.equal(view.speaker(player,[{...guest,z:-4}],available),null);
  }
  const touching={...past,x:.13,z:0},closer={...guest,x:.04,z:0};
  assert.equal(view.speaker(player,[touching,closer],available),closer);
  // Use the actual pose when the guest is leaning away from the anchor.
  camera.position.set(0,1.67,0);
  camera.lookAt(0,1.17,-1.68);
  assert.equal(view.speaker(player,crowd,available,(a,out)=>a===guest && out.set(-.46,1.21,a.z)),past);
  camera.lookAt(-.46,1.17,-1.68);
  assert.equal(view.speaker(player,crowd,available,(a,out)=>a===guest && out.set(-.46,1.21,a.z)),guest);
});

test('the face, handset and cup fit beside the conversation menu on both sides of a sidewalk table',()=>{
  for(const [width,height,panel] of [[1366,768,{left:910,top:80}],[390,844,{left:12,top:411}],[1024,768,{left:592,top:20}]]){
    const camera=new PerspectiveCamera(70,width/height,.064,1234);
    const guest={x:0,y:0,z:0,heading:0,sitting:true,tableGlass:{patio:true,x:.077,y:.76,z:.501}};
    const face=new Vector3(0,1.235,0);
    for(const side of [-1,1])for(const firstPerson of [true,false]){
      const view=createConversationCamera(camera);
      const player={x:1.087*side,y:0,z:.84};
      const playerEye=new Vector3(player.x,1.68,player.z);
      camera.position.copy(playerEye);
      camera.lookAt(face);
      const shot={person:guest,player,playerEye,firstPerson,facePosition:(_,v)=>v.copy(face),
        clearance:()=>2,panel,width,height,dt:1/30};
      for(let i=0;i<74;i++)view.update(shot);
      camera.updateMatrixWorld();
      for(const point of [face.clone(),new Vector3(0,1.386,0),new Vector3(.077,.76,.501),new Vector3(.142*side,1.027,.346)]){
        point.project(camera);
        const x=(1+point.x)*width*.5,y=(1-point.y)*height*.5;
        assert.ok(x>12 && x<(width>720?panel.left:width)-12);
        assert.ok(y>12 && y<(width>720?height:panel.top)-12);
      }
      view.release(player);
    }
  }
});

test('a reader leaning forward in the chase view stays addressable as pedestrians pass behind',()=>{
  const camera=new PerspectiveCamera(57,16/9,.15,100);
  const player={x:0,y:0,z:0};
  const guest={x:.18,y:0,z:-1.35,sitting:true};
  const bystander={x:0,y:0,z:.61};
  const people=[bystander,guest];
  camera.position.set(0,1.24,4.22);
  camera.lookAt(0,1.54,-1.35);
  const view=createConversationCamera(camera);
  const faces=(a,out)=>out.set(a.x,a.sitting ? .989 : 1.54,a.z);
  assert.equal(view.speaker(player,people,()=>true,faces),guest);
  assert.equal(view.speaker(player,people,a=>a===bystander,faces),bystander);
});

test('closing a chat returns to the live walking camera and can be interrupted by another greeting',()=>{
  for(const hz of [15,30,60,120])for(const reopen of [false,true]){
    const camera=new PerspectiveCamera(57,1366/768,.14,100),view=createConversationCamera(camera);
    const player={x:0,y:.085,z:0},dt=1/hz;
    const guest={x:1,y:0,z:-1.4,heading:0,sitting:true};
    const shot={person:guest,player,playerEye:new Vector3(0,1.74,0),firstPerson:false,
      clearance:()=>1.8,panel:{left:934,top:14},width:1366,height:768,dt};
    const walk=new Vector3(0,2,4);
    camera.position.copy(walk);
    camera.lookAt(0,1.5,-2);
    const turn=camera.quaternion.clone();
    for(let i=0;i<hz;i++)view.update(shot);
    const offset=()=>camera.view?.enabled?camera.view.offsetX:0;
    let last=offset();
    for(let k=0;k<hz;k++){
      camera.clearViewOffset();
      if(reopen && k===Math.round(.19*hz)){
        view.update(shot);
        last=offset();
        continue;
      }
      player.x+=dt;
      view.release(player,true);
      // A new input can move the walking camera as the two shots blend.
      walk.x=player.x;walk.z+=.2*dt;
      camera.position.copy(walk);
      camera.quaternion.copy(turn);
      camera.fov=57;camera.updateProjectionMatrix();
      view.resume(player,dt);
      assert.ok(offset()<=last+.001 && last-offset()<88);
      last=offset();
    }
    assert.equal(last,0);
    assert.deepEqual(camera.position.toArray(),walk.toArray());
    assert.ok(camera.quaternion.angleTo(turn)<1e-6);
    assert.equal(camera.fov,57);
    assert.equal(camera.near,.14);
  }
});

test('a low table, a blocked shoulder or a tight chair never brings the lens into a patio guest',()=>{
  const p={x:-.45,y:.04,z:-1.3};
  const guest={x:0,y:0,z:0,heading:2.57,sitting:true,seat:{seatHeight:.47,nx:-.84,nz:-.54},
    tableGlass:{patio:true,x:.37,y:.76,z:-.42}};
  for(const obstruction of ['table','wall','both']){
    const camera=new PerspectiveCamera(57,1366/768,.15,100);
    camera.position.set(-1.85,1.34,-5.41);
    camera.lookAt(0,1.16,0);
    const view=createConversationCamera(camera),playerEye=new Vector3(p.x,1.66,p.z);
    const face=new Vector3(.11,1.186,-.156);
    let tries=0;
    const clearance=(from,direction,reach)=>{
      tries++;
      assert.ok(Math.abs(direction.length()-1)<1e-6);
      if(from.y<1.23 || obstruction==='both' || obstruction==='wall' && direction.x<-.32)return .16;
      return reach;
    };
    const shot={person:guest,player:p,playerEye,firstPerson:false,facePosition:(_,v)=>v.copy(face),
      clearance,panel:{left:994,top:14},width:1366,height:768,dt:1/30};
    for(let i=0;i<75;i++){
      view.update(shot);
      assert.ok(camera.position.distanceTo(face)>1);
      assert.ok(camera.position.distanceTo(playerEye)>.35);
    }
    if(obstruction==='wall')assert.ok(tries>75);
    camera.updateMatrixWorld();
    const f=face.clone().project(camera);
    assert.ok(f.x>-.92 && f.x<.43 && Math.abs(f.y)<.9);
  }
});

test('a patio camera eases toward one final field of view without passing through the player',()=>{
  for(const hz of [10,15,25,30,60,120]){
    const camera=new PerspectiveCamera(57,1366/768,.15,100);
    const player={x:-.45,y:.04,z:-1.3};
    const guest={x:0,y:0,z:0,heading:2.57,sitting:true,seat:{seatHeight:.47,nx:-.84,nz:-.54},
      tableGlass:{patio:true,x:.37,y:.76,z:-.42}};
    camera.position.set(-1.85,1.34,-5.41);
    camera.lookAt(0,1.16,0);
    const view=createConversationCamera(camera),playerEye=new Vector3(player.x,1.66,player.z);
    let fov=camera.fov;
    for(let i=0;i<hz;i++){
      view.update({person:guest,player,playerEye,firstPerson:false,clearance:(_,__,d)=>d,
        panel:{left:994,top:14},width:1366,height:768,dt:1/hz});
      assert.ok(Number.isFinite(camera.fov) && camera.fov<=fov+1e-6 && fov-camera.fov<9);
      assert.ok(Math.hypot(camera.position.x-player.x,camera.position.z-player.z)>1.024);
      fov=camera.fov;
    }
    assert.ok(fov<34);
  }
});
