import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../dist/input.js';
import * as THREE from '../dist/vendor/three.module.min.js';

function movementInput(t, handleInterfaceKey, weaponControls, controls=[]){
  const original=new Map(['window','document','navigator'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  const listeners=new Map(),actions=[];
  const target={captures:[],captured:null,addEventListener(name,handler){if(!listeners.has(name))listeners.set(name,[]);listeners.get(name).push(handler);},
    emit(name,event={}){for(const handler of listeners.get(name)||[])handler({preventDefault(){},...event});},
    setPointerCapture(id){this.captures.push(id);this.captured=id;},
    hasPointerCapture(id){return this.captured===id;},releasePointerCapture(){this.captured=null;}};
  const pad={axes:[0,0,0,0],buttons:Array.from({length:12},()=>({pressed:false,value:0}))};
  const document={hidden:false,querySelectorAll:()=>controls,addEventListener:target.addEventListener};
  const globals={window:target,document,navigator:{getGamepads:()=>[pad]}};
  for(const [name,value] of Object.entries(globals))Object.defineProperty(globalThis,name,{value,configurable:true});
  t.after(()=>{for(const [name,descriptor] of original){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}});
  return {input:new Input(target,action=>actions.push(action),handleInterfaceKey,weaponControls),pad,target,actions,document};
}

test('a tap between polls survives once on foot and never latches the handbrake',t=>{
  let press,release,cancel;
  const brake={dataset:{control:'brake'},setPointerCapture(){},classList:{add(){},remove(){}},
    addEventListener(name,callback){
      if(name==='pointerdown')press=callback;
      if(name==='pointerup')release=callback;
      if(name==='pointercancel')cancel=callback;
    }};
  const {input,target}=movementInput(t,undefined,undefined,[brake]);
  const tap=(tagName='CANVAS')=>{
    for(const name of ['keydown','keyup'])target.emit(name,{code:'Space',target:{tagName}});
  };
  const sample=(onFoot=true,activity=null)=>input.sample(0,.09,onFoot,false,activity);
  for(const source of ['keyboard','touch']){
    if(source==='keyboard')tap();
    else {press({preventDefault(){}});release();}
    const controls=sample();
    assert.equal(controls.jumpPressed,true,source);
    assert.equal(controls.handbrake,false);
    assert.equal(sample().jumpPressed,false);
  }
  press({preventDefault(){}});cancel();
  assert.equal(sample().jumpPressed,false);
  tap();input.clear();
  assert.equal(sample().jumpPressed,false);
  tap('INPUT');
  assert.equal(sample().jumpPressed,false);
  tap();
  assert.equal(sample(true,'swim').jumpPressed,false);
  tap();
  assert.equal(sample(false).jumpPressed,false);
  assert.equal(sample().jumpPressed,false);
});

test('pickup keeps aim independent from movement and maps shot, pass and sprint without street actions',t=>{
  const {input,pad,actions}=movementInput(t);
  pad.axes=[.8,0,0,-.8];
  pad.buttons[0].pressed=pad.buttons[2].pressed=pad.buttons[7].pressed=true;
  const controls=input.sample(0,1/60,true,false,'pickup');
  assert.ok(controls.moveX<0 && controls.moveZ===0);
  assert.ok(controls.pickupAim.z>0 && controls.pickupAim.x===0);
  assert.ok(controls.pickup.pass && controls.pickup.shoot && controls.run);
  assert.deepEqual(actions,[]);
  pad.buttons[9].pressed=true;
  input.sample(0,1/60,true,false,'pickup');input.sample(0,1/60,true,false,'pickup');
  assert.deepEqual(actions,['pause']);
});

test('both pickup sports orbit with the right stick, cycle the normal view on an edge, and support held sprint on each device',t=>{
  const {input,pad,actions}=movementInput(t);
  for(const sport of ['pickup','soccer']){
    input.clear();pad.axes=[0,-1,.8,.4];pad.buttons.forEach(b=>{b.pressed=false;});
    const sample=()=>input.sample(.65,1/60,true,false,sport);
    assert.equal(sample().run,false);
    for(const source of ['key','touch','pad']){
      if(source==='key')input.keys.add('ShiftRight');
      if(source==='touch')input.touch.add('run');
      if(source==='pad')pad.buttons[7].pressed=true;
      assert.equal(sample().run,true);
      input.keys.clear();input.touch.clear();pad.buttons[7].pressed=false;
    }
    assert.ok(input.lookDelta<0 && input.lookVertical>0);
    const before=actions.length;pad.buttons[8].pressed=true;
    sample();sample();assert.deepEqual(actions.slice(before),['nextCamera']);
    pad.buttons[8].pressed=false;pad.buttons[sport==='soccer'?1:4].pressed=true;
    assert.ok(sample().pickup[sport==='soccer'?'slide':'crossover']);assert.equal(actions.length,before+1);
  }
});

test('keyboard, touch and controller movement follow the actual camera screen axes',t=>{
  const {input,pad}=movementInput(t);
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,.73]){
    const camera=new THREE.PerspectiveCamera();
    camera.position.set(-Math.sin(yaw)*10,5,-Math.cos(yaw)*10);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);right.y=0;right.normalize();
    const ahead=new THREE.Vector3();camera.getWorldDirection(ahead);ahead.y=0;ahead.normalize();
    for(const [key,touch,axis,value,expected,turn] of [
      ['KeyD','right',0,1,right,1],['KeyA','left',0,-1,right.clone().negate(),-1],
      ['KeyW','forward',1,-1,ahead,0],['KeyS','back',1,1,ahead.clone().negate(),0],
    ]){
      for(const source of ['keyboard','touch','controller']){
        input.clear();pad.axes.fill(0);
        if(source==='keyboard')input.keys.add(key);
        else if(source==='touch')input.touch.add(touch);
        else pad.axes[axis]=value;
        const result=input.sample(yaw,1/60),movement=new THREE.Vector3(result.moveX,0,result.moveZ);
        assert.ok(movement.distanceTo(expected)<1e-9,`${source} ${key} must match the rendered view at yaw ${yaw}`);
        assert.equal(result.turn,turn);
      }
    }
  }
});

test('controller triggers preserve forward and reverse while horizontal stick steers',t=>{
  const {input,pad}=movementInput(t);
  pad.axes[0]=.6;pad.buttons[7].value=.8;
  let controls=input.sample(0,1/60,false);
  assert.equal(controls.forward,.8);assert.ok(controls.turn>0&&controls.turn<.6);
  pad.buttons[7].value=0;pad.buttons[6].value=.7;
  controls=input.sample(0,1/60,false);
  assert.equal(controls.forward,-.7);assert.ok(controls.turn>0&&controls.turn<.6);
  pad.buttons[5].pressed=true;
  controls=input.sample(0,1/60,false);
  assert.equal(controls.handbrake,true);assert.equal(controls.brake,false);
});

test('analog steering is continuous at the deadzone, symmetric and reaches full lock',t=>{
  const {input,pad}=movementInput(t);
  for(const direction of [-1,1]){
    pad.axes[0]=direction*.159;
    assert.equal(Math.abs(input.sample(0,1/60).turn),0);
    pad.axes[0]=direction*.161;
    const edge=input.sample(0,1/60).turn;
    assert.equal(Math.sign(edge),direction);
    assert.ok(Math.abs(edge)<.002,'crossing the deadzone must allow a tiny steering correction');
    let previous=0;
    for(const amount of [.2,.3,.5,.75,1]){
      pad.axes[0]=direction*amount;
      const value=input.sample(0,1/60).turn;
      assert.equal(Math.sign(value),direction);
      assert.ok(Math.abs(value)>previous);
      previous=Math.abs(value);
    }
    assert.equal(previous,1);
  }
  for(const invalid of [NaN,Infinity,undefined]){
    pad.axes[0]=invalid;
    assert.equal(input.sample(0,1/60).turn,0);
  }
});

test('opposing triggers remain neutral despite a forward left stick',t=>{
  const {input,pad}=movementInput(t);
  pad.axes[1]=-1;pad.buttons[7].value=.8;pad.buttons[6].value=.8;
  const controls=input.sample(0,1/60,false);
  assert.equal(controls.forward,0);
  assert.equal(controls.moveZ,1,'walking keeps its camera-relative stick input');
});

test('Space, touch and controller RB engage the handbrake separately from service braking',t=>{
  const {input,pad}=movementInput(t);
  for(const source of ['keyboard','touch','controller']){
    input.clear();pad.buttons[5].pressed=false;
    if(source==='keyboard')input.keys.add('Space');
    if(source==='touch')input.touch.add('brake');
    if(source==='controller')pad.buttons[5].pressed=true;
    input.keys.add('KeyW');
    const controls=input.sample(0,1/60,false);
    assert.equal(controls.handbrake,true,source);
    assert.equal(controls.brake,false,source);
    assert.equal(controls.forward,1,source);
  }
});

test('pointer camera look is enabled by default and stops when the drag ends',t=>{
  const {input,target}=movementInput(t);
  assert.equal(input.pointerLookEnabled,true);
  target.emit('pointerdown',{pointerId:7,clientX:100,clientY:80});
  target.emit('pointermove',{pointerId:7,clientX:120,clientY:110});
  assert.equal(input.dragging,true);
  assert.deepEqual(target.captures,[7]);
  assert.equal(input.lookDelta,-.1);assert.equal(input.lookVertical,.09);
  target.emit('pointerup',{pointerId:7});
  target.emit('pointermove',{pointerId:7,clientX:200,clientY:200});
  assert.equal(input.dragging,false);
  assert.equal(input.lookDelta,-.1);assert.equal(input.lookVertical,.09);
});

test('browser shortcuts and context gestures do not activate gameplay input over the world',t=>{
  const {input,target,actions}=movementInput(t);
  let prevented=0;
  const preventDefault=()=>{prevented++;};
  target.emit('keydown',{code:'KeyC',target:{tagName:'CANVAS'},ctrlKey:true,shiftKey:true,preventDefault});
  target.emit('keydown',{code:'KeyD',target:{tagName:'CANVAS'},altKey:true,preventDefault});
  assert.equal(prevented,0,'browser shortcuts keep their default behavior');
  assert.equal(input.sample(0,1/60).turn,0);
  for (const event of [{button:0,ctrlKey:true},{button:1}]) {
    const click={...event,pointerId:1,clientX:10,clientY:20,preventDefault};
    target.emit('pointerdown',click);
    target.emit('mousedown',click);
    target.emit('pointerup',click);
  }
  assert.equal(prevented,1,'middle-click cannot start autoscroll');
  target.emit('contextmenu',{button:2,preventDefault});
  assert.equal(prevented,2,'the canvas context menu is blocked even without a weapon');
  assert.deepEqual(target.captures,[]);
  assert.deepEqual(actions,['phone']);
});

test('a missing mouse release cancels the drag and leaves the next click usable',t=>{
  const {input,target,actions}=movementInput(t,undefined,()=>true);
  const mouse={pointerId:1,pointerType:'mouse',clientX:10,clientY:20};
  target.emit('pointerdown',{...mouse,button:2,buttons:2});
  target.emit('mousedown',{...mouse,button:2,buttons:2});
  target.emit('contextmenu',{...mouse,button:2,buttons:2,preventDefault(){}});
  assert.equal(input.aiming,true,'suppressing the context menu preserves right-button aiming');
  target.emit('pointermove',{...mouse,buttons:2,clientX:25});
  assert.ok(input.lookDelta<0);
  target.emit('pointermove',{...mouse,buttons:0,clientX:200});
  assert.equal(input.dragging,false);
  assert.equal(input.aiming,false);
  assert.equal(input.lookDelta,0);
  assert.equal(target.captured,null);
  target.emit('pointerup',{...mouse,button:2,buttons:0});
  target.emit('pointerdown',{...mouse,button:2,buttons:2});
  target.emit('mousedown',{...mouse,button:2,buttons:2});
  assert.equal(input.aiming,true);
  // A fresh press also recovers when the browser never sent a hover event.
  target.emit('pointerdown',{...mouse,button:0,buttons:1});
  assert.equal(input.aiming,false);
  target.emit('pointerup',{...mouse,button:0,buttons:0});
  assert.deepEqual(actions,['fight']);
});

test('losing window focus or hiding the tab clears movement and pending camera input',t=>{
  const {input,target,document,actions}=movementInput(t);
  const key={code:'KeyW',target:{tagName:'CANVAS'}};
  const mouse={pointerId:1,clientX:10,clientY:20};
  for (const event of ['blur','visibilitychange']) {
    target.emit('keydown',key);
    input.touch.add('right');
    target.emit('pointerdown',mouse);
    target.emit('pointermove',{...mouse,clientX:30,clientY:50});
    const moving=input.sample(0,1/60);
    assert.deepEqual([moving.forward,moving.turn],[1,1]);
    document.hidden=event==='visibilitychange';
    target.emit(event);
    document.hidden=false;
    target.emit('keydown',{...key,repeat:true});
    target.emit('pointerup',mouse);
    const standing=input.sample(0,1/60);
    assert.deepEqual([standing.forward,standing.turn,input.lookDelta,input.lookVertical],[0,0,0,0]);
    assert.equal(target.captured,null);
  }
  assert.deepEqual(actions,[]);
});

test('map selection disables pointer capture and camera rotation until a new enabled drag',t=>{
  const {input,target}=movementInput(t);
  input.pointerLookEnabled=false;
  target.emit('pointerdown',{pointerId:2,clientX:20,clientY:30});
  target.emit('pointermove',{pointerId:2,clientX:180,clientY:190});
  assert.equal(input.dragging,false);
  assert.deepEqual(target.captures,[]);
  assert.equal(input.lookDelta,0);assert.equal(input.lookVertical,0);
  input.pointerLookEnabled=true;
  target.emit('pointermove',{pointerId:2,clientX:200,clientY:210});
  assert.equal(input.lookDelta,0,'enabling look must not resume an old selection drag');
  target.emit('pointerdown',{pointerId:3,clientX:200,clientY:210});
  target.emit('pointermove',{pointerId:3,clientX:190,clientY:230});
  assert.deepEqual(target.captures,[3]);
  assert.equal(input.lookDelta,.05);assert.equal(input.lookVertical,.06);
});

test('disabling pointer look mid-drag clears pending rotation without disabling keyboard or gamepad input',t=>{
  const {input,target,pad,actions}=movementInput(t);
  target.emit('pointerdown',{pointerId:1,clientX:0,clientY:0});
  target.emit('pointermove',{pointerId:1,clientX:50,clientY:20});
  input.pointerLookEnabled=false;
  assert.equal(input.dragging,false);
  assert.equal(input.lookDelta,0);assert.equal(input.lookVertical,0);
  target.emit('pointermove',{pointerId:1,clientX:100,clientY:60});
  assert.equal(input.lookDelta,0);assert.equal(input.lookVertical,0);
  target.emit('keydown',{code:'KeyD',target:{tagName:'CANVAS'},repeat:false});
  target.emit('keydown',{code:'KeyE',target:{tagName:'CANVAS'},repeat:false});
  pad.axes[2]=.5;pad.axes[3]=.25;pad.buttons[7].value=.8;pad.buttons[5].pressed=true;
  const controls=input.sample(0,1/60,false);
  assert.equal(controls.turn,1);assert.equal(controls.forward,.8);
  assert.ok(input.lookDelta<0&&input.lookVertical>0,'controller look remains independent of pointer selection');
  assert.deepEqual(actions,['interact']);
  target.emit('keyup',{code:'KeyD',target:{tagName:'CANVAS'}});
  assert.equal(input.sample(0,1/60).turn,0);
});

test('only Up opens the phone and no arrow moves or steers the player',t=>{
  const {input,target,actions}=movementInput(t);
  for(const code of ['KeyP','ArrowLeft','ArrowDown','ArrowRight','ArrowUp']){
    input.clear();
    target.emit('keydown',{code,target:{tagName:'CANVAS'},repeat:false,preventDefault(){}});
    const {forward,turn,moveX,moveZ}=input.sample(.7,1/60);
    assert.deepEqual([forward,turn,moveX,moveZ],[0,0,0,0],code);
  }
  assert.deepEqual(actions,['pause','phone']);
});

test('PC weapon and camera controls use GTA bindings and ignore legacy street shortcuts',t=>{
  const {input,target,actions}=movementInput(t);
  const press=(code,down=true)=>target.emit(down?'keydown':'keyup',{code,target:{tagName:'CANVAS'},preventDefault(){}});
  for(const code of ['KeyB','KeyL','KeyN','F7']){
    press(code);input.sample(0,.6);press(code,false);
  }
  assert.deepEqual(actions,[]);
  // T is the second thing to say to whoever the player has turned to (social-focus.js). With a gun out it holds the aim.
  press('KeyT');press('KeyT',false);
  assert.deepEqual(actions.splice(0),['taunt']);
  for(const code of ['KeyG','KeyI','KeyK','F6','KeyJ']){
    press(code);press(code,false);
    target.emit('keydown',{code,repeat:true,target:{tagName:'CANVAS'}});
    target.emit('keydown',{code,target:{tagName:'INPUT'}});
  }
  assert.deepEqual(actions.splice(0),['shop','inventory','skate','view','grapple']);
  press('KeyV');press('KeyR');press('Tab');press('Tab',false);press('Digit0');press('Digit1');
  assert.deepEqual(actions,['nextCamera','lightOrReload','weaponOpen','weaponClose','weaponSlot','weaponSlot']);
  press('KeyX');press('KeyX',false);assert.equal(actions.pop(),'useItem');
  const count=actions.length;
  input.context=()=>'drive';
  press('KeyX');assert.equal(actions.length,count);assert.ok(input.sample(0,.02,false).duck);
  press('KeyX',false);assert.equal(input.sample(0,.02,false).duck,false);
});

test('focused phone buttons share movement with the game and search fields accept typing', t => {
  const {input,target,actions} = movementInput(t, () => true);
  function press(code, tagName) {
    let prevented = false;
    target.emit('keydown', {code,target:{tagName},preventDefault(){ prevented = true; }});
    return prevented;
  }
  for (const code of ['KeyW','KeyD','ShiftLeft','KeyE']) press(code, 'BUTTON');
  assert.equal(press('Space', 'BUTTON'), true);
  const {forward,turn,run,handbrake} = input.sample(0, 1/60);
  assert.deepEqual([forward,turn,run,handbrake], [1,1,true,true]);
  assert.deepEqual(actions, []);
  for (const code of ['KeyW','KeyD','ShiftLeft','Space']) target.emit('keyup',{code,target:{tagName:'INPUT'}});
  for (const code of ['KeyS','KeyA','Space']) assert.equal(press(code, 'INPUT'), false);
  const typed = input.sample(0, 1/60);
  assert.deepEqual([typed.forward,typed.turn,typed.run,typed.handbrake], [0,0,false,false]);
});

test('typing an address does not trigger actions, movement, or browser-key suppression',t=>{
  const {input,target,actions}=movementInput(t);
  let prevented=0;
  for(const tagName of ['INPUT','TEXTAREA','SELECT']){
    for(const code of ['KeyW','KeyA','KeyS','KeyD','KeyE','KeyN','KeyR','KeyC','KeyV','KeyM','KeyH','Escape','Enter','ArrowDown','Space']){
      target.emit('keydown',{code,target:{tagName,id:'address-input'},repeat:false,preventDefault(){prevented++;}});
    }
  }
  assert.deepEqual(actions,[]);
  assert.equal(input.keys.size,0);
  assert.equal(prevented,0,'arrows, spaces and Escape remain available to the address field');
  const controls=input.sample(0,1/60,false);
  assert.equal(controls.forward,0);assert.equal(controls.turn,0);assert.equal(controls.brake,false);assert.equal(controls.handbrake,false);
  input.keys.add('KeyW');
  target.emit('keyup',{code:'KeyW',target:{tagName:'INPUT'}});
  assert.equal(input.keys.has('KeyW'),false,'releasing a movement key after focusing search cannot leave it stuck');
});

test('aim and fire use independent mouse buttons and controller trigger edges',t=>{
  let equipped=true;
  const {input,pad,actions,target}=movementInput(t,undefined,()=>equipped);
  target.emit('pointerdown',{button:2,pointerId:1,clientX:5,clientY:5});
  target.emit('mousedown',{button:2});
  assert.equal(input.aiming,true);
  target.emit('mousedown',{button:1,preventDefault(){}});
  target.emit('mouseup',{button:1});
  assert.deepEqual(actions.splice(0),['shoulder']);
  assert.equal(input.aiming,true);
  target.emit('mousedown',{button:0});target.emit('mouseup',{button:0});
  assert.equal(input.aiming,true);assert.deepEqual(actions,['fire']);
  target.emit('mouseup',{button:2});target.emit('pointerup',{pointerId:1,clientX:5,clientY:5});
  assert.equal(input.aiming,false);assert.deepEqual(actions,['fire']);
  target.emit('pointerdown',{pointerId:2,clientX:0,clientY:0});
  target.emit('pointermove',{pointerId:2,clientX:18,clientY:0});
  target.emit('pointerup',{pointerId:2,clientX:0,clientY:0});
  assert.deepEqual(actions,['fire'],'a camera drag can finish where it started');
  pad.buttons[7].value=1;pad.buttons[6].value=.4;
  assert.equal(input.sample(0,.02).forward,0);input.sample(0,.02);
  assert.equal(input.aiming,true);assert.deepEqual(actions,['fire','fire']);
  equipped=false;assert.equal(input.sample(0,.02).forward,0);
  pad.buttons[6].value=0;pad.buttons[7].value=0;input.sample(0,.02);
  equipped=true;pad.buttons[1]={pressed:true,value:1};input.sample(0,.02);input.sample(0,.02);
  assert.deepEqual(actions,['fire','fire','reload']);
});

test('T toggles pistol aim and a single primary click fires without holding a second button',t=>{
  let armed=true;
  const {input,target,actions,document}=movementInput(t,undefined,()=>armed);
  const key=(extra={})=>target.emit('keydown',{code:'KeyT',target:{tagName:'CANVAS'},...extra});
  key();key({repeat:true});
  assert.equal(input.aiming,true);
  const click={pointerType:'mouse',pointerId:1,clientX:10,clientY:10,button:0};
  for(const captured of [false,true]){
    document.pointerLockElement=captured?target:null;
    for(const event of ['pointerdown','mousedown','pointerup'])target.emit(event,click);
  }
  assert.deepEqual(actions,['fire','fire']);
  key();assert.equal(input.aiming,false);
  key({target:{tagName:'INPUT'}});assert.equal(input.aiming,false);
  armed=false;key();armed=true;assert.equal(input.aiming,false);
  key();input.clear();assert.equal(input.aiming,false);
});

test('play surface consumes held keys and repeats while leaving native editing and shortcuts available',t=>{
  const {input,target,actions}=movementInput(t);
  function press(code,key,tagName,options={}){
    let prevented=false;
    target.emit('keydown',{code,key,target:{tagName},preventDefault(){prevented=true;},...options});
    return prevented;
  }
  for(const tag of ['CANVAS','BODY']){
    for(const repeat of [false,true]){
      for(const [code,key] of [['ShiftLeft','Shift'],['ShiftRight','Shift'],['KeyW','W'],['KeyB','b'],['ArrowLeft','ArrowLeft']]){
        assert.equal(press(code,key,tag,{repeat}),true);
      }
    }
  }
  const controls=input.sample(0,.016);
  assert.equal(controls.forward,1);
  assert.equal(controls.run,true);
  assert.deepEqual(actions,[]);
  assert.equal(press('KeyW','w','CANVAS',{metaKey:true}),false);
  assert.equal(press('KeyW','w','DIV',{target:{tagName:'DIV',isContentEditable:true}}),false);
  assert.equal(press('KeyW','w','BUTTON'),false);
  input.context=()=>'menu';
  assert.equal(press('KeyW','w','BODY',{repeat:true}),false);
});

test('tapping pace while moving toggles jog, holding sprints, and stopping resets the jog', t=>{
  const {input,pad,target}=movementInput(t);
  input.keys.add('KeyW');
  const shift=(kind,timestamp)=>target.emit(kind,{code:'ShiftLeft',timeStamp:timestamp,target:{tagName:'CANVAS'}});
  shift('keydown',1000);shift('keyup',1080);
  assert.equal(input.sample(0,.1).jog,true);
  shift('keydown',1600);assert.equal(input.sample(0,.1).run,true);shift('keyup',2500);
  assert.equal(input.sample(0,.1).jog,true);
  input.keys.clear();assert.equal(input.sample(0,.1).jog,false);
  input.tapSprint=false;pad.axes[1]=-.8;pad.buttons[0].pressed=true;input.sample(0,.1);
  pad.buttons[0].pressed=false;assert.equal(input.sample(0,.1).jog,true);
});

test('classic controller pacing holds a jog and sustains sprint only while presses continue', t=>{
  const {input,pad}=movementInput(t);input.tapSprint=true;pad.axes[1]=-1;
  pad.buttons[0].pressed=true;
  for(let i=0;i<10;i++){const state=input.sample(0,.1);assert.ok(state.jog && !state.run);}
  pad.buttons[0].pressed=false;input.sample(0,.1);
  for(let i=0;i<4;i++){
    pad.buttons[0].pressed=true;assert.equal(input.sample(0,.1).run,i>0);
    pad.buttons[0].pressed=false;input.sample(0,.1);
  }
  for(let i=0;i<6;i++)input.sample(0,.1);
  assert.equal(input.sample(0,.1).run,false);
});

test('keyboard alone links a kickflip, nose manual and nollie and feathers either axle',async t=>{
  const {Simulation}=await import('../dist/simulation.js');
  const {input,target,actions}=movementInput(t);
  navigator.getGamepads=()=>[];
  const sim=new Simulation({bounds:{minX:-100,maxX:100,minZ:-100,maxZ:100},
    spawn:{x:0,z:0,angle:0},roads:[],buildings:[]});
  sim.cars=[];sim.toggleSkateboard();
  const p=sim.player;
  const frame=()=>sim.step(input.sample(0,1/60,false,true),1/60);
  const key=(type,code)=>target.emit(type,{code,target:{tagName:'CANVAS'},timeStamp:performance.now()});
  frame();
  key('keydown','KeyW');for(let i=0;i<90;i++)frame();key('keyup','KeyW');
  assert.ok(p.speed>2);
  key('keydown','Digit1');frame();key('keyup','Digit1');
  assert.equal(p.board.trick,'kickflip');
  key('keydown','KeyX');
  for(let i=0;i<120&&!p.grounded;i++)frame();
  assert.equal(p.board.last,'Kickflip');assert.equal(p.board.manual,-1);
  key('keydown','Digit4');frame();key('keyup','Digit4');key('keyup','KeyX');
  assert.equal(p.board.trick,'nollie');
  for(let i=0;i<120&&!p.grounded;i++)frame();
  assert.equal(p.board.last,'Nollie');assert.equal(p.board.manual,0);
  for(const [code,sign] of [['ShiftLeft',1],['KeyX',-1]]){
    key('keydown',code);frame();const shallow=p.board.manual*sign;
    frame();assert.ok(shallow>0 && shallow<p.board.manual*sign && p.board.manual*sign<1);
    key('keyup',code);for(let i=0;i<10;i++)frame();assert.equal(p.board.manual,0);
  }
  assert.deepEqual(actions,[]);assert.equal(input.jogging,false);
  key('keydown','KeyX');frame();target.emit('blur');frame();
  assert.equal(p.board.manual,0);
});

test('on a board the pad pushes with either foot, brakes, flicks without moving the camera, and steps off',t=>{
  const {input,pad,actions}=movementInput(t);
  const sample=()=>input.sample(0,1/30,false,true);
  pad.buttons[0].pressed=true;assert.equal(sample().forward,1);assert.deepEqual(actions,[]);
  pad.buttons[0].pressed=false;pad.buttons[2].pressed=true;assert.equal(sample().pushFoot,-1);
  pad.buttons[2].pressed=false;pad.buttons[1].pressed=true;assert.equal(sample().forward,-1);
  pad.buttons[1].pressed=false;pad.axes[3]=.43;
  const shallow=sample().manual;
  pad.axes[3]=.58;assert.ok(shallow>0 && sample().manual>shallow);
  pad.axes[3]=1;for(let i=0;i<9;i++)sample();
  pad.axes[2]=-.65;pad.axes[3]=-.8;const pop=sample();
  assert.equal(pop.skateTrick,'kickflip');assert.ok(pop.charge>.7);
  assert.equal(sample().skateTrick,undefined);assert.equal(input.lookDelta,0);assert.equal(input.lookVertical,0);
  pad.axes[2]=0;pad.axes[3]=-.5;
  for(let i=0;i<5;i++)assert.ok(sample().manual<0);
  pad.axes[3]=-1;assert.ok(sample().load>0);
  pad.axes[3]=1;assert.equal(sample().skateTrick,'nollie');
  pad.buttons[7].value=1;assert.equal(sample().grab,1);assert.equal(sample().forward,0);
  pad.buttons[3].pressed=true;sample();assert.deepEqual(actions,['skate']);
});

test('Flickit distinguishes tail and nose pops, diagonal flips and scoops, and releases a cancelled setup',async()=>{
  const {flickStick}=await import('../dist/skate-tricks.js');
  for(const [load,x,y,trick] of [[1,0,-1,'ollie'],[-1,0,1,'nollie'],[1,-.7,-.8,'kickflip'],[1,.7,-.8,'heelflip'],[1,-1,0,'shove'],[1,1,0,'frontShove']]){
    const state={};flickStick(state,0,load,.15);
    assert.equal(flickStick(state,x,y,.04).trick,trick);
    assert.equal(flickStick(state,x,y,.04).trick,null);
  }
  const state={};flickStick(state,0,1,.13);flickStick(state,0,0,.17);
  assert.equal(flickStick(state,.8,-.5,.02).trick,null);
});

test('View tap cycles the camera, hold opens the menu, and aiming changes A from pace to heavy',t=>{
  const {input,pad,actions}=movementInput(t);
  const sample=()=>input.sample(0,.1);
  pad.buttons[8].pressed=true;sample();pad.buttons[8].pressed=false;sample();
  pad.buttons[8].pressed=true;for(let i=0;i<6;i++)sample();pad.buttons[8].pressed=false;sample();
  pad.buttons[0].pressed=true;sample();pad.buttons[0].pressed=false;sample();
  pad.buttons[6].value=1;pad.buttons[0].pressed=true;sample();sample();
  assert.deepEqual(actions,['nextCamera','interactionMenu','heavy']);
});

test('captured mouse movement turns the camera, and Escape returns control to the pause menu',t=>{
  const {input,target,actions,document}=movementInput(t);
  document.pointerLockElement=target;
  target.emit('pointerlockchange');
  target.emit('mousemove',{movementX:30,movementY:-10});
  assert.ok(input.lookDelta<0 && input.lookVertical<0);
  target.emit('mousedown',{button:0});
  assert.deepEqual(actions,['fight']);
  document.pointerLockElement=null;target.emit('pointerlockchange');
  assert.deepEqual(actions,['fight','pause']);
  document.pointerLockElement=target;target.emit('pointerlockchange');
  document.exitPointerLock=()=>{document.pointerLockElement=null;target.emit('pointerlockchange');};
  input.clear();
  assert.deepEqual(actions,['fight','pause']);
});

test('a fresh movement key retries capture when unpausing without a browser gesture',async t=>{
  const {input,target,actions,document}=movementInput(t);
  document.pointerLockElement=target;target.emit('pointerlockchange');
  document.exitPointerLock=()=>{document.pointerLockElement=null;target.emit('pointerlockchange');};
  input.releaseLook();
  let attempts=0;
  target.requestPointerLock=()=>{if(++attempts===1)return Promise.reject(new Error('Gesture required'));
    document.pointerLockElement=target;target.emit('pointerlockchange');};
  input.resumeLook();await Promise.resolve();
  target.emit('keydown',{code:'KeyW',target:{tagName:'CANVAS'}});
  assert.equal(attempts,2);
  assert.equal(document.pointerLockElement,target);
  assert.deepEqual(actions,[]);
});

test('a mouse click to regain capture never punches, even when the browser denies the request', async t=>{
  const {target,actions}=movementInput(t);
  let attempts=0;
  target.requestPointerLock=()=>{attempts++;return Promise.reject(new Error('Gesture required'));};
  const mouse={pointerId:1,pointerType:'mouse',button:0,clientX:8,clientY:12};
  target.emit('pointerdown',mouse);target.emit('mousedown',mouse);target.emit('pointerup',mouse);
  await Promise.resolve();
  assert.equal(attempts,1);
  assert.deepEqual(actions,[]);
});

test('bicycle controls pedal with A, sprint on repeated presses and brake with either trigger',t=>{
  const {input,pad,actions}=movementInput(t);
  input.context=()=>'bike';
  const sample=()=>input.sample(0,.1,false);
  input.keys.add('ShiftLeft');input.keys.add('Space');
  assert.equal(sample().run,false);assert.equal(sample().handbrake,false);
  assert.equal(sample().wheelie,true);
  input.keys.clear();input.keys.add('KeyS');
  assert.equal(sample().forward,-1);assert.equal(sample().wheelie,false);
  input.keys.clear();input.touch.add('climb');
  assert.equal(sample().wheelie,true);
  input.touch.clear();pad.axes[1]=.83;
  assert.equal(sample().wheelie,true);pad.axes[1]=0;
  pad.buttons[6].value=.86;assert.equal(sample().forward,-.86);pad.buttons[6].value=0;
  input.keys.add('CapsLock');assert.equal(sample().run,true);input.keys.clear();
  pad.buttons[0].pressed=true;assert.equal(sample().forward,1);
  pad.buttons[0].pressed=false;assert.equal(sample().forward,0);
  pad.buttons[0].pressed=true;assert.equal(sample().run,true);
  for(const i of [6,7]){
    pad.buttons[i].value=.7;assert.equal(sample().handbrake,true);
    pad.buttons[i].value=0;
  }
  input.keys.add('KeyQ');assert.equal(sample().handbrake,true);
  pad.buttons[10].pressed=true;sample();sample();assert.deepEqual(actions,['horn']);
});

test('DualSense on PC resolves tap and hold once, gates actions by context and preserves PC keys',t=>{
  let armed=false,mode='walk';
  const {input,pad,actions,target}=movementInput(t,undefined,()=>armed);
  const car = {};
  input.context=()=>mode;
  input.headlightTarget=()=>mode==='drive' ? car : null;
  pad.id='Sony Interactive Entertainment DualSense Wireless Controller';pad.mapping='standard';
  pad.buttons=Array.from({length:18},()=>({pressed:false,value:0}));
  const sample=(dt=.02)=>input.sample(0,dt,mode==='walk');
  const set=(i,value)=>Object.assign(pad.buttons[i],{pressed:!!value,value:Number(value)});
  const tap=i=>{set(i,true);sample();set(i,false);sample();};
  tap(2);assert.deepEqual(actions.splice(0),['fight']);
  set(2,true);for(let i=0;i<8;i++)sample(.08);set(2,false);sample();
  assert.deepEqual(actions.splice(0),['heavyMelee']);
  set(2,true);sample();mode='menu';sample();mode='walk';set(2,false);sample();
  assert.deepEqual(actions,[]);
  set(0,true);assert.ok(sample().handbrake);set(0,false);sample();
  pad.axes[1]=-1;tap(10);assert.equal(sample().jog,true);tap(10);assert.equal(sample().run,true);
  pad.axes[1]=0;assert.equal(sample().run,false);
  tap(17);tap(9);tap(1);assert.deepEqual(actions.splice(0),['map','pause','stealth']);
  tap(7);assert.deepEqual(actions,[]);set(7,true);sample(.15);set(7,false);sample();
  assert.deepEqual(actions.splice(0),['grapple']);
  tap(4);assert.deepEqual(actions.splice(0),['draw']);
  set(4,true);sample(.1);sample(.1);pad.axes[2]=1;sample();
  pad.axes[2]=0;set(4,false);sample();
  assert.deepEqual(actions.splice(0),['weaponOpen','wheelPistol','weaponCommit']);
  set(13,true);sample(.2);sample(.2);set(13,false);sample();tap(13);
  assert.deepEqual(actions.splice(0),['interactionMenu','status']);
  armed=true;set(6,true);tap(14);tap(7);tap(2);set(6,false);
  assert.deepEqual(actions.splice(0),['shoulder','fire','reload']);
  mode='drive';tap(10);tap(1);set(0,true);assert.ok(sample().handbrake);set(0,false);set(7,true);
  assert.equal(sample().forward,1);set(7,false);set(6,true);assert.equal(sample().forward,-1);
  set(6,false);assert.deepEqual(actions.splice(0),['horn','lights']);
  set(1,true);sample(.12);sample(.14);
  assert.equal(input.headlightFlash,car);
  mode='menu';sample();mode='drive';set(1,false);sample();
  assert.equal(input.headlightFlash,null);
  assert.deepEqual(actions,[]);
  set(15,true);assert.ok(sample().duck);set(15,false);assert.equal(sample().duck,false);
  set(12,true);sample(.2);sample(.2);set(12,false);sample();tap(12);
  assert.deepEqual(actions.splice(0),['tripInteract','phone']);
  mode='bike';tap(10);assert.deepEqual(actions.splice(0),['horn']);
  for(const code of ['KeyF','KeyR','KeyQ']){
    target.emit('keydown',{code,target:{tagName:'CANVAS'},preventDefault(){}});
    target.emit('keyup',{code,target:{tagName:'CANVAS'}});
  }
  assert.deepEqual(actions,['vehicle','lightOrReload','heavy']);
});

test('PS5 adapter override, disconnect during loadout and transport axes on a shared keyboard',t=>{
  const {input,pad,actions}=movementInput(t);
  input.controllerLayout='ps5';input.context=()=>'walk';
  pad.id='generic';pad.buttons=Array.from({length:17},()=>({pressed:false,value:0}));
  pad.buttons[8].pressed=true;input.sample(0,.05);pad.buttons[8].pressed=false;input.sample(0,.05);
  assert.deepEqual(actions.splice(0),['map']);
  pad.buttons[4].pressed=true;input.sample(0,.2);input.controllerLayout='classic';pad.buttons[4].pressed=false;input.sample(0,.01);
  assert.deepEqual(actions.splice(0),['weaponOpen','weaponCancel']);
  input.controllerLayout='ps5';input.context=()=>'transport';
  const sample=kind=>input.sample(0,.02,false,false,kind);
  pad.buttons[7].value=.8;pad.axes[1]=-.65;
  assert.ok(sample('rotor').forward>.4);assert.equal(sample('rotor').lift,.8);
  assert.equal(sample('plane').forward,.8);assert.ok(sample('plane').lift<-.4);
  pad.buttons[7].value=0;pad.axes[1]=0;input.keys.add('KeyW');input.keys.add('Numpad8');
  assert.equal(sample('rotor').lift,1);assert.equal(sample('rotor').forward,1);
  // A plane climbs on Space and descends on Shift, as its controls say, and on the number pad's stick.
  input.keys.clear();input.keys.add('Space');assert.equal(sample('plane').lift,1);
  input.keys.clear();input.keys.add('ShiftLeft');assert.equal(sample('plane').lift,-1);
  input.keys.clear();input.keys.add('Numpad5');assert.equal(sample('plane').lift,1);
  input.keys.clear();input.context=()=>'bike';pad.buttons[7].value=.7;pad.buttons[0].pressed=true;
  assert.equal(sample('bike').forward,.7);assert.ok(sample('bike').run);
  pad.buttons[7].value=0;pad.buttons[0].pressed=false;pad.buttons[6].value=.7;
  assert.ok(sample('bike').handbrake);
  input.context=()=>'walk';pad.buttons[6].value=0;pad.buttons[5].pressed=true;
  assert.equal(sample('swim').lift,-1);pad.buttons[5].pressed=false;pad.buttons[0].pressed=true;
  assert.equal(sample('swim').lift,1);
});

test('session markers use distinct button edges on both controller layouts',t=>{
  const {input,pad,actions}=movementInput(t);
  while(pad.buttons.length<18)pad.buttons.push({value:0,pressed:false});
  for(const layout of ['xbox','ps5']){
    input.controllerLayout=layout;
    for(const index of [14,15]){
      pad.buttons[index].pressed=true;
      input.sample(0,1/60,false,true);
      input.sample(0,1/60,false,true);
      pad.buttons[index].pressed=false;input.sample(0,1/60,false,true);
    }
    assert.deepEqual(actions.splice(0),['skateMark','skateRetry']);
  }
});

test('a focused conversation can be steered by keyboard or d-pad without taking other controls',t=>{
  const {target,input,actions}=movementInput(t);
  const key=repeat=>target.emit('keydown',{code:'KeyB',repeat,target:{tagName:'CANVAS'},preventDefault(){}});
  key(false);
  input.mouseAim=true;
  key(false);key(true);
  assert.deepEqual(actions.splice(0),['intimidate']);
  input.mouseAim=false;input.padAim=true;
  assert.equal(input.socialButton(15),false);
  input.socialActive=true;
  for(let i=12;i<16;i++)assert.equal(input.socialButton(i),true);
  assert.deepEqual(actions.splice(0),['shop','intimidate','taunt','interact']);
  input.context=()=>'drive';key(false);
  assert.equal(input.socialButton(13),false);
  assert.deepEqual(actions,[]);
});

for(const layout of ['standard','ps5'])test(layout+' keeps both pedals, steering and the handbrake free while aiming out of a car',t=>{
  let mode='drive',armed=false;
  const {input,pad,actions}=movementInput(t,undefined,()=>armed);
  input.controllerLayout=layout;
  input.context=()=>mode;
  input.action=name=>{
    if(name==='pistol')armed=true;
    if(name==='unarmed')armed=false;
    actions.push(name);
  };
  const sample=()=>input.sample(0,.016,false);
  const set=(i,value)=>Object.assign(pad.buttons[i],{value,pressed:value>.25});
  set(6,.6);pad.axes[0]=.55;
  assert.equal(sample().forward,-.6);
  assert.equal(input.aiming,false);
  set(6,0);set(7,.75);set(4,1);set(2,1);
  const c=sample();
  assert.ok(input.aiming && c.turn>.4);
  assert.equal(c.forward,.75);
  assert.equal(c.handbrake,false);
  sample();sample();set(11,1);sample();
  assert.equal(input.lookingBack,false);
  assert.deepEqual(actions.splice(0),['pistol','fire','reload']);
  set(11,0);set(4,0);set(2,0);sample();
  assert.deepEqual(actions.splice(0),['unarmed']);
  mode='passenger';armed=true;
  set(4,1);set(2,1);sample();
  set(4,0);set(2,0);sample();
  assert.deepEqual(actions.splice(0),['fire'],'the manual loadout is preserved');
  armed=false;set(4,1);sample();navigator.getGamepads=()=>[];sample();
  assert.deepEqual(actions,['pistol','unarmed']);
});

test('keyboard, locked mouse and drag aiming work in both rows of a car',t=>{
  const {input,target,actions,document}=movementInput(t,undefined,()=>true);
  const tap=code=>{for(const type of ['keydown','keyup'])target.emit(type,{code,target:{tagName:'CANVAS'}});};
  for(const mode of ['drive','passenger']){
    input.context=()=>mode;
    document.pointerLockElement=target;
    tap('Digit1');tap('Tab');tap('KeyT');
    assert.ok(input.aiming);
    target.emit('mousedown',{button:0});
    tap('KeyT');tap('KeyR');
    document.pointerLockElement=null;
    target.emit('mousedown',{button:2});
    target.emit('mousedown',{button:0});
    target.emit('mouseup',{button:2});
    assert.equal(input.aiming,false);
    assert.deepEqual(actions.splice(0),['weaponSlot','weaponOpen','weaponClose','fire','lightOrReload','fire']);
  }
});

test('surrender is a deliberate hold on foot, released with the key, touch or D-pad',t=>{
  const handlers={};
  const touch={dataset:{control:'surrender'},setPointerCapture(){},classList:{add(){},remove(){}},
    addEventListener(name,callback){handlers[name]=callback;}};
  const {input,target,pad}=movementInput(t,undefined,undefined,[touch]);
  input.context=()=>'walk';
  const raised=()=>input.sample(0,1/60,true).surrender;
  assert.equal(raised(),false);
  target.emit('keydown',{code:'KeyN',target:{tagName:'CANVAS'}});
  assert.equal(raised(),true);
  assert.equal(input.sample(0,1/60,false).surrender,false);
  target.emit('keyup',{code:'KeyN'});
  assert.equal(raised(),false);
  handlers.pointerdown({pointerId:1,preventDefault(){}});
  assert.equal(raised(),true);
  handlers.lostpointercapture();
  assert.equal(raised(),false);
  pad.buttons.push(...Array.from({length:4},()=>({pressed:false,value:0})));
  pad.buttons[14].pressed=true;
  assert.equal(raised(),true);
  pad.buttons[14].pressed=false;
  assert.equal(raised(),false);
});
