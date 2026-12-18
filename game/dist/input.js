import { dualSense, PS5Controls } from './ps5-controls.js';
import { flickStick } from './skate-tricks.js';

const browserModifier = event => event.ctrlKey || event.metaKey || event.altKey;
const textEntry = event => event.target.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName);
const inCar=mode=>mode==='drive'||mode==='passenger';
const weaponMode=mode=>mode==='walk'||inCar(mode);
const CAB_TAKEOVER_HOLD = .5;
const HEADLIGHT_HOLD = .25;

/** Input is sampled each physics frame; one-shot actions run on key-down edges. */
export class Input {
  constructor(canvas, action, handleInterfaceKey = () => false, weaponControls = () => false, phoneButton = () => false, context = () => this.sampledMode || 'walk', headlightTarget = () => null) {
    this.canvas = canvas;
    this.keys = new Set();
    this.touch = new Set();
    this.hornInputs = new Set();
    this.headlightPresses = new Map();
    this.headlightTarget = headlightTarget;
    this.tapSprint=true;
    this.context=context;
    this.controllerLayout='auto';this.ps5=false;this.psControls=new PS5Controls();
    this.lastDevice='keyboard';
    this.keyManual=0;
    this.stick={};this.skateKeys={Digit1:"kickflip",Digit2:"heelflip",Digit3:"shove",Digit4:"nollie",Digit5:"frontShove"};
    this.lookDelta = 0;
    this.lookVertical = 0;
    this.dragPointer = null;
    this._pointerLookEnabled = true;
    this.padButtons = [];
    this.action = action;
    this.weaponControls = weaponControls;
    this.phoneButton = phoneButton;
    const actions = {
      KeyF:'vehicle',KeyE:'interact',KeyR:'lightOrReload',KeyQ:'heavy',KeyT:'taunt',
      KeyV:'nextCamera',KeyP:'pause',Escape:'pause',KeyM:'interactionMenu',ArrowUp:'phone',KeyZ:'status',
      BracketLeft:'skateMark',BracketRight:'skateRetry',KeyU:'useItem',KeyY:'tossEmpty',KeyK:'skate',KeyG:'shop',KeyI:'inventory',F6:'view',
    };
    window.addEventListener('keydown', e => {
      this.lastDevice='keyboard';
      if (e.code==='ControlLeft' && !e.repeat && !e.altKey && !e.metaKey && !textEntry(e) && this.context()==='walk'){
        this.stealthPending=true;return;
      }
      if (e.ctrlKey) this.stealthPending=false;
      if (browserModifier(e)) return;
      const interfaceHandled = handleInterfaceKey(e);
      if (textEntry(e)) return;
      // Escape or a controller can close a menu without giving the browser
      // a capture gesture. A fresh movement key can finish that resume.
      if(this.resumeOnMovement && !e.repeat && !interfaceHandled && this.context()!=='menu' &&
          ['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){
        this.resumeOnMovement=false;
        if(!document.pointerLockElement)this.requestLook();
      }
      if (!interfaceHandled && !e.repeat && weaponMode(this.context()) && !this.skating && /^Digit[0-9]$/.test(e.code)) {
        action('weaponSlot', {slot:Number(e.code.slice(5))});
        return;
      }
      if (!interfaceHandled && e.code==='KeyT' && weaponMode(this.context()) && weaponControls()) {
        e.preventDefault();
        if (!e.repeat) {
          this.aimToggled=!this.aimToggled;
          if (this.aimToggled && !document.pointerLockElement) this.requestLook();
        }
        return;
      }
      if (!interfaceHandled && e.code==='Tab' && weaponMode(this.context())) {
        if (!e.repeat && action('weaponOpen')!==false) { this.keyWheel=true;e.preventDefault(); }
        else if (this.keyWheel) e.preventDefault();
        return;
      }
      if (e.code === 'Space' && e.target.tagName === 'BUTTON' && !interfaceHandled) return;
      // Held keys keep sending keydowns. Cancel native text handling on the
      // play surface on every repeat, while still sampling movement below.
      const playSurface = e.target === canvas || ['CANVAS','BODY','HTML'].includes(e.target.tagName);
      const playKey = e.key?.length === 1 || e.key === 'Shift' || e.code.startsWith('Arrow') || actions[e.code];
      if (e.code === 'ArrowUp' || e.code === 'Space' ||
          (playSurface && !interfaceHandled && this.context() !== 'menu' && playKey && !e.isComposing)) e.preventDefault();
      // Sample held movement even while the phone owns shortcuts and app navigation.
      if (!e.repeat && e.code.startsWith('Shift') && !this.skating && this.shiftDown == null) this.shiftDown = e.timeStamp;
      if (!e.repeat) this.keys.add(e.code);
      // A quick press can start and finish between two animation frames.
      // Preserve the edge without extending the held brake or swim input.
      if(e.code==='Space' && !interfaceHandled && !e.repeat && this.context()==='walk')this.jumpPress='keyboard';
      if (!interfaceHandled && !e.repeat && e.code==='KeyH') this.pressHeadlights('keyboard',e.timeStamp);
      // X doubles as duck in a vehicle, where sample() reads the held key.
      if(!interfaceHandled && !e.repeat && e.code==='KeyB' && this.focusing && this.context()==='walk' &&
        !this.skating && !this.weaponControls())action('intimidate',e);
      if(!interfaceHandled && !e.repeat && e.code==='KeyX' && this.context()==='walk')action('useItem',e);
      if(!interfaceHandled && !e.repeat && e.code==='KeyJ' && this.context()==='walk' && !this.skating)action('grapple');
      if(this.skating && !interfaceHandled && !e.repeat){
        if(e.code==='Space')this.spaceDown=e.timeStamp;
        if(this.skateKeys[e.code] && this.spaceDown!=null)this.spaceTrick=true;
        if(this.skateKeys[e.code])this.nextTrick={name:this.skateKeys[e.code],charge:this.spaceDown==null ? .32 : Math.min(1,(e.timeStamp-this.spaceDown)/380)};
      }
      if (!interfaceHandled && !e.repeat && !(this.skating && this.skateKeys[e.code]) && actions[e.code]) action(actions[e.code], e);
    });
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
      if(e.code==='KeyE')this.releaseHorn('keyboard');
      if (e.code==='KeyH') {
        if (textEntry(e) || browserModifier(e)) this.headlightPresses.delete('keyboard');
        else this.releaseHeadlights('keyboard',e.timeStamp);
      }
      if(e.code==='KeyF' && this.cabPress?.source==='keyboard'){
        if(textEntry(e) || browserModifier(e))this.cabPress=null;
        else this.updateCabPress(false,0,e.timeStamp);
      }
      if(e.code==='ControlLeft' && this.stealthPending){
        this.stealthPending=false;if(!textEntry(e) && this.context()==='walk')action('stealth');
      }
      if(e.code==='Tab' && this.keyWheel){this.keyWheel=false;action('weaponClose');}
      if(e.code==='Space' && this.spaceDown!=null){
        if(this.skating && !this.spaceTrick)this.nextTrick={name:'ollie',charge:Math.min(1,(e.timeStamp-this.spaceDown)/380)};
        this.spaceDown=null;this.spaceTrick=false;
      }
      if (e.code.startsWith('Shift') && !this.keys.has('ShiftLeft') && !this.keys.has('ShiftRight')) {
        if (this.shiftDown != null && e.timeStamp - this.shiftDown < 220) this.jogging = !this.jogging;
        this.shiftDown = null;
      }
    });
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
    canvas.addEventListener('pointerdown', e => {
      const button=e.button??0;
      if (document.pointerLockElement===canvas || !this.pointerLookEnabled || e.isPrimary===false) return;
      if (this.dragging) {
        if (e.pointerId!==this.dragPointer) return;
        this.cancelPointer();
      }
      if (browserModifier(e) || (button!==0 && button!==2)) return;
      this.dragPointer = e.pointerId;
      this._press = button===0 ? { x:e.clientX, y:e.clientY } : null;
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    // Pointer events describe the whole mouse. Mouse button events also fire
    // when the primary button is pressed while the secondary one is held.
    canvas.addEventListener('mousedown', e => {
      this.lastDevice='keyboard';
      // Middle-click autoscroll can keep tracking the mouse after release.
      if (e.button===1) {
        e.preventDefault();
        if(this.pointerLookEnabled && !browserModifier(e) && this.context()!=='menu') {
          action(this.aiming ? 'shoulder' : 'phone',e);
        }
        return;
      }
      const mode=this.context();
      if (!this.pointerLookEnabled || browserModifier(e) || !(mode==='walk' || inCar(mode) && weaponControls())) return;
      if (document.pointerLockElement===canvas && e.button===0){action(weaponControls()?'fire':'fight');return;}
      if (e.button===2) {this.mouseAim=true;this._press=null;}
      if (e.button===0 && this.mouseAim) {this._press=null;action(weaponControls()?'fire':'fight');}
    });
    window.addEventListener('mouseup', e => {if(e.button===2)this.mouseAim=false;});
    canvas.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (e.button!==2 || browserModifier(e)) this.cancelPointer();
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.pointerLookEnabled || !this.dragging || e.pointerId!==this.dragPointer) return;
      // Browser UI can swallow the release. Read the actual button state
      // before treating a mouse movement as part of the drag.
      if (e.pointerType==='mouse' && typeof e.buttons==='number') {
        if (!(e.buttons&3)) { this.cancelPointer(); return; }
        if (!(e.buttons&2)) this.mouseAim=false;
      }
      this.lookDelta -= (e.clientX - this.pointerX) * .005;
      this.lookVertical += (e.clientY - this.pointerY) * .003;
      if (this._press && Math.hypot(e.clientX-this._press.x,e.clientY-this._press.y)>=7) this._press=null;
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
    });
    canvas.addEventListener('pointerup', e => {
      if (!this.dragging || e.pointerId!==this.dragPointer) return;
      const press = this._press;
      this._press = null;
      this.dragPointer = null;
      this.mouseAim = false;
      // A click punches. A drag is the camera, and it should not swing.
      if (!this._pointerLookEnabled || !press || (e.button??0)!==0 || browserModifier(e)) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 7) {
        if(this.aimToggled && weaponControls())this.action('fire');
        else if(e.pointerType==='mouse' && this.context()!=='menu' && canvas.requestPointerLock){
          // A click to capture (or retry a denied capture) only resumes mouse look.
          this.requestLook();
        }else this.action('fight');
      }
    });
    document.addEventListener('mousemove',e=>{
      if(document.pointerLockElement!==canvas || !this.pointerLookEnabled)return;
      if(this.keyWheel || this.padWheel){
        if(Math.abs(e.movementX)>2) action(e.movementX>0?'wheelPistol':'wheelUnarmed');
      }else{
        this.lookDelta-=(e.movementX||0)*.005;this.lookVertical+=(e.movementY||0)*.003;
      }
    });
    document.addEventListener('pointerlockchange',()=>{
      const captured=document.pointerLockElement===canvas;
      const releasedByUser=this.captured && !captured && !this.releasingLook;
      this.captured=captured;
      this.releasingLook=false;
      this.cancelPointer();
      if(captured){
        this.usedMouseLook=true;this.resumeOnMovement=false;
        if(this.context()==='menu')this.releaseLook();
      }else if(releasedByUser && this.context()!=='menu')this.action('pause');
      else if(this.resumeAfterUnlock)this.resumeLook();
      this.resumeAfterUnlock=false;
    });
    for (const event of ['pointercancel','lostpointercapture']) canvas.addEventListener(event, e => {
      if (e.pointerId===this.dragPointer) this.cancelPointer();
    });
    this.controlButtons = document.querySelectorAll('[data-control]');
    for (const button of this.controlButtons) {
      const name = button.dataset.control;
      button.addEventListener('pointerdown', e => {
        e.preventDefault();button.setPointerCapture(e.pointerId);
        if(name==='brake' && this.context()==='walk')this.jumpPress??='touch';
        this.touch.add(name);button.classList.add('pressed');
      });
      for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>{
        if(event==='pointercancel' && name==='brake' && this.jumpPress==='touch')this.jumpPress=null;
        this.touch.delete(name);button.classList.remove('pressed');
      });
    }
    const pad=document.getElementById?.('touch-brake');
    pad?.addEventListener('pointerdown',e=>{if(this.skating)this.finger={x:e.clientX,y:e.clientY,at:e.timeStamp};});
    pad?.addEventListener('pointerup',e=>{
      if(!this.finger)return;
      const dx=e.clientX-this.finger.x,dy=e.clientY-this.finger.y;
      const name=Math.abs(dx)>18 ? dx<0?'kickflip':'heelflip' : dy>20?'shove':'ollie';
      this.nextTrick={name,charge:Math.min(1,(e.timeStamp-this.finger.at)/380)};this.finger=null;
    });
    pad?.addEventListener('pointercancel',()=>{this.finger=null;});
  }
  get lookingBack() { return this.keys.has('KeyC') || this.padLookBack; }
  socialButton(i){
    if(!this.padAim || !this.socialActive || this.keyWheel || this.padWheel || this.context()!=='walk' ||
       this.weaponControls() || i<12 || i>15)return false;
    this.action(['shop','intimidate','taunt','interact'][i-12],{fromPad:true});
    return true;
  }
  get focusing() { return Boolean(this.mouseAim || this.padAim); }
  get aiming() { return this.weaponControls() && Boolean(this.mouseAim || this.padAim || this.aimToggled); }
  get dragging() { return this.dragPointer!==null; }
  get pointerLookEnabled() { return this._pointerLookEnabled; }
  set pointerLookEnabled(enabled) {
    enabled = Boolean(enabled);
    if (enabled === this._pointerLookEnabled) return;
    this._pointerLookEnabled = enabled;
    if (!enabled) {
      // Map selection can take ownership mid-drag. Discard queued pointer
      // movement so returning to the street cannot rotate the camera later.
      this.cancelPointer();
    }
  }
  cancelPointer() {
    const pointer = this.dragPointer;
    this.dragPointer = null;
    this._press = null;
    this.mouseAim = false;
    this.lookDelta = 0;
    this.lookVertical = 0;
    if (pointer!==null && this.canvas.hasPointerCapture?.(pointer)) this.canvas.releasePointerCapture(pointer);
  }
  requestLook() {
    this.canvas.requestPointerLock?.()?.catch?.(()=>{});
  }
  resumeLook() {
    if(!this.usedMouseLook)return;
    // Closing the phone can open the map in the same click. Wait for the
    // destination UI before requesting capture with this gesture.
    queueMicrotask(()=>{
      if(this.context()==='menu' || !this.pointerLookEnabled || document.hidden || document.hasFocus?.()===false)return;
      if(this.releasingLook){this.resumeAfterUnlock=true;return;}
      if(!document.pointerLockElement){this.resumeOnMovement=true;this.requestLook();}
    });
  }
  releaseLook() {
    this.resumeOnMovement=false;
    if(document.pointerLockElement!==this.canvas || this.releasingLook)return;
    this.releasingLook=true;
    document.exitPointerLock?.();
  }
  startCabPress(car,event,source=event.fromPad?'pad':'keyboard') {
    if(this.cabPress)return;
    this.cabPress={car,id:car.id,source,context:this.context(),at:event.timeStamp,elapsed:0};
  }
  updateCabPress(down,dt,timeStamp) {
    const press=this.cabPress;
    if(!press)return;
    if(this.context()!==press.context || press.car.id!==press.id){this.cabPress=null;return;}
    press.elapsed+=dt;
    const held=Math.max(press.elapsed,Number.isFinite(timeStamp-press.at)?(timeStamp-press.at)/1000:0);
    if(down && held<CAB_TAKEOVER_HOLD)return;
    this.cabPress=null;
    this.action(held>=CAB_TAKEOVER_HOLD?'takeCab':'boardCab',{car:press.car});
  }
  pressHorn(source) {
    const first = this.hornInputs.size === 0;
    this.hornInputs.add(source);
    return first;
  }
  releaseHorn(source) {
    if (this.hornInputs.delete(source) && !this.hornInputs.size) this.action('hornRelease');
  }
  pressHeadlights(source, timeStamp) {
    const car = this.headlightTarget();
    if (car && !this.headlightPresses.has(source)) this.headlightPresses.set(source,{car,timeStamp,held:0});
  }
  cancelHeadlights(source) {
    this.headlightPresses.delete(source);
  }
  releaseHeadlights(source, timeStamp) {
    const press = this.headlightPresses.get(source);
    if (!this.headlightPresses.delete(source) || press.car!==this.headlightTarget()) return;
    const elapsed = Number.isFinite(timeStamp-press.timeStamp) ? (timeStamp-press.timeStamp)/1000 : 0;
    // A long press only flashes. Releasing it never advances the stored setting.
    if (Math.max(elapsed,press.held)<HEADLIGHT_HOLD) this.action('lights',{car:press.car});
  }
  get headlightFlash() {
    const car = this.headlightTarget();
    for (const press of this.headlightPresses.values()) if (press.car===car && press.held>=HEADLIGHT_HOLD) return car;
    return null;
  }
  releaseTemporaryAim(){
    if(!this.borrowedAim || this.context()==='menu' || this.keyWheel)return;
    this.borrowedAim=false;
    if(inCar(this.context()) && this.weaponControls())this.action('unarmed',{fromPad:true});
  }
  clear() {
    this.releaseTemporaryAim();
    for (const source of this.hornInputs) this.releaseHorn(source);
    this.cabPress=null;
    this.headlightPresses.clear();
    this.psControls.reset();this.cancelPointer();this.stealthPending=false;
    this.releaseLook();
    if (this.keyWheel || this.padWheel) this.action('weaponCancel');
    this.keyWheel=this.padWheel=false;this.viewPress=null;this.padLookBack=false;
    this.stick={};this.nextTrick=null;this.spaceDown=null;this.spaceTrick=false;this.finger=null;this.skating=false;
    this.jogging=false;this.shiftDown=null;this.padPace=this.tapWindow=this.sprintWindow=0;this.padAim=false;
    this.keys.clear();this.touch.clear();this.aimToggled=false;this.jumpPress=null;
    this.keyManual=0;
    for (const button of this.controlButtons) button.classList.remove('pressed');
  }
  sample(cameraYaw, dt, onFoot = true, skating = false, activity = null) {
    if(this.context()==='menu')this.releaseLook();
    if(this.hornInputs.size && this.context()!=='drive')for(const source of this.hornInputs)this.releaseHorn(source);
    if(this.cabPress && this.cabPress.source!=='pad')this.updateCabPress(true,dt);
    if(!skating){this.stick={};this.nextTrick=null;this.spaceDown=null;this.finger=null;this.spaceTrick=false;this.keyManual=0;}
    this.skating=skating;this.sampledMode=skating?'skate':onFoot?'walk':'drive';
    let manual=0, grab=0, load=0, pushFoot=1;
    const jumpPressed=Boolean(this.jumpPress && onFoot && !skating && !activity && this.context()==='walk');
    this.jumpPress=null;
    const has = (...keys) => keys.some(key => this.keys.has(key));
    // Arrows belong to the phone and map. WASD controls walking and vehicles.
    let forward = Number(has('KeyW') || this.touch.has('forward')) - Number(has('KeyS') || this.touch.has('back'));
    let turn = Number(has('KeyD') || this.touch.has('right')) - Number(has('KeyA') || this.touch.has('left'));
    const aircraft=activity==='rotor' || activity==='plane';
    const pitchInput=Number(has('Numpad5'))-Number(has('Numpad8'));
    if(aircraft)turn=Math.max(-1,Math.min(1,turn+Number(has('Numpad6'))-Number(has('Numpad4'))));
    if(activity==='rotor')forward=Number(this.touch.has('forward'))-Number(this.touch.has('back'))-pitchInput;
    const keyboardThrottle=forward;
    let walkForward = forward, padJog=false;
    const cycling=this.context()==='bike';
    let wheelie=cycling && (has('Space') || this.touch.has('climb'));
    let handbrake=(cycling?has('KeyQ','KeyS'):has('Space')) || this.touch.has('brake');
    let run=(cycling?has('CapsLock'):has('ShiftLeft','ShiftRight')) || this.touch.has('run');
    let climb=this.touch.has('climb'), descend=this.touch.has('descend');
    if(activity==='rotor'){climb ||= has('KeyW');descend ||= has('KeyS');}
    // A plane's stick is on the number pad, and on Space and Shift for a keyboard that has none, as its controls say.
    else if(activity==='plane'){climb ||= pitchInput>0 || has('Space');descend ||= pitchInput<0 || run;}
    else {climb ||= has('Space');descend ||= run;}
    const pads=Array.from(navigator.getGamepads?.() || []).filter(Boolean);
    let pad=pads[0];
    if(pads.length>1){
      const active=p=>p.buttons.some(b=>b?.pressed || b?.value>.25) || p.axes.some(axis=>Math.abs(axis)>.22);
      const current=pads.find(p=>p.index===this.padIndex);
      pad=current && active(current) ? current : pads.find(active) || current || pads.find(dualSense) || pad;
    }
    this.padIndex=pad?.index;
    const ps5=this.controllerLayout==='ps5' || this.controllerLayout==='auto' && dualSense(pad);
    const device=pad ? [pad.index,pad.id,ps5].join('/') : null;
    if(device!==this.padDevice){
      this.releaseTemporaryAim();
      this.releaseHorn('pad');
      this.headlightPresses.delete('pad');
      if(this.cabPress?.source==='pad')this.cabPress=null;
      if(this.padWheel)this.action('weaponCancel');
      this.padWheel=false;this.padButtons=[];this.viewPress=null;this.psControls.reset();
      this.padPace=this.tapWindow=this.sprintWindow=0;this.padLookBack=false;
      this.padDevice=device;
    }
    this.ps5=ps5;this.padAim=false;this.padGrapple=false;
    if(!pad?.buttons[4]?.pressed)this.releaseTemporaryAim();
    if(activity==='pickup' || activity==='soccer'){
      const dead=n=>Number.isFinite(n) && Math.abs(n)>.18 ? Math.sign(n)*(Math.abs(n)-.18)/.82 : 0;
      const pressed=i=>Boolean(pad?.buttons[i]?.pressed || pad?.buttons[i]?.value>.3);
      const soccer=activity==='soccer';
      const exit=pressed(9) || !soccer && pressed(1);
      if(exit && !this.pickupExit)this.action('pause',{fromPad:true});
      this.pickupExit=exit;
      const lateral=dead(pad?.axes[0])||turn, ahead=-dead(pad?.axes[1])||walkForward;
      const aimX=dead(pad?.axes[2]),aimZ=-dead(pad?.axes[3]);
      if(pad && (pad.axes.some(axis=>Math.abs(axis)>.18) || pad.buttons.some((_,i)=>pressed(i))))this.lastDevice='pad';
      const world=(x,z)=>({x:Math.sin(cameraYaw)*z-Math.cos(cameraYaw)*x,z:Math.cos(cameraYaw)*z+Math.sin(cameraYaw)*x});
      const move=world(lateral,ahead);
      this.lookDelta-=aimX*dt*2;this.lookVertical-=aimZ*dt;
      const view=pressed(8);
      if(view && !this.pickupView)this.action('nextCamera',{fromPad:true});
      this.pickupView=view;
      const help=pressed(12);
      if(help && !this.pickupHelp)this.action('status',{fromPad:true});
      this.pickupHelp=help;
      const aiming={x:Math.sin(cameraYaw+this.lookDelta),z:Math.cos(cameraYaw+this.lookDelta)};
      return {moveX:move.x,moveZ:move.z,run:run||pressed(7),pickupAim:aiming,
        pickup:{pass:pressed(0),lob:pressed(3),shoot:pressed(2),guard:pressed(6),slide:soccer && pressed(1),crossover:!soccer && pressed(4),
          pad:Boolean(pad) && this.lastDevice==='pad',playstation:ps5}};
    }
    this.pickupExit=this.pickupView=this.pickupHelp=false;

    let padLift=0;
    if (pad) {
      // Remap the usable stick range continuously. Returning the raw axis
      // after the deadzone used to jump straight from zero to 16% steering.
      const dead = n => Number.isFinite(n) ? Math.sign(n) * Math.max(0, Math.min(1, (Math.abs(n) - .16) / .84)) : 0;
      const trigger = button => Number.isFinite(button?.value) ? Math.max(0, Math.min(1, button.value)) : 0;
      turn = dead(pad.axes[0]) || turn;
      walkForward = -dead(pad.axes[1]) || walkForward;
      const accelerator = trigger(pad.buttons[7]), reverse = trigger(pad.buttons[6]);
      const mode=this.context(), driving=mode==='drive', walking=mode==='walk';
      const pressed=i=>Boolean(pad.buttons[i]?.pressed);
      // In the car the triggers are always pedals. Hold the left bumper
      // to draw and aim, use Square/X to fire and click the right stick
      // to reload. Leave a manually equipped pistol equipped on release.
      const seated=inCar(mode);
      this.padAim=seated ? pressed(4):reverse>.25 || pressed(6);
      if(seated && this.padAim && !this.padButtons[4] && !this.keyWheel && !this.weaponControls()){
        this.action('pistol',{fromPad:true});
        this.borrowedAim=this.weaponControls();
      }
      const carAim=seated && this.padAim && !this.keyWheel && this.weaponControls();
      if(carAim){
        if(pressed(2) && !this.padButtons[2])this.action('fire',{fromPad:true});
        if(pressed(11) && !this.padButtons[11])this.action('reload',{fromPad:true});
      }
      const combat=walking && this.padAim && !this.weaponControls();
      forward = !walking && (accelerator || reverse) ? accelerator-reverse : walkForward;
      if(cycling)wheelie ||= dead(pad.axes[1])>.42;
      if(cycling && !ps5){
        forward=reverse>.1?-reverse:pressed(0)?1:keyboardThrottle;
        handbrake ||= accelerator>.1 || reverse>.1;
      }
      if(skating){
        pushFoot=pad.buttons[2]?.pressed?-1:1;
        const pushing=pad.buttons[0]?.pressed || pad.buttons[2]?.pressed;
        if(pad.buttons[1]?.pressed)forward=-1;else if(pushing)forward=1;
        else forward=Number(has('KeyW')||this.touch.has('forward'))-Number(has('KeyS')||this.touch.has('back'));
        const flick=flickStick(this.stick,pad.axes[2]||0,pad.axes[3]||0,dt);
        if(flick.trick)this.nextTrick={name:flick.trick,charge:flick.charge};
        load=flick.loading?flick.charge:0;manual=flick.manual;
        grab=reverse>.22?-1:accelerator>.22?1:0;
      }else if(!ps5)handbrake ||= driving ? pressed(5) : pressed(2);
      if(ps5){
        const psMode=mode==='menu' ? mode : activity || mode;
        const ps=this.psControls.sample(this,pad,psMode,dt,-dead(pad.axes[1]),dead(pad.axes[0]),accelerator,reverse);
        this.padGrapple=psMode==='walk' && !this.weaponControls() && Boolean(this.padButtons[7]);
        if(ps.forward!=null)forward=ps.forward || keyboardThrottle;
        if(ps.turn)turn=ps.turn;
        padLift=ps.lift || 0;
        handbrake ||= ps.jump || ps.handbrake;run ||= ps.run;padJog=ps.jog;
        if(!skating && !this.padWheel){this.lookDelta-=dead(pad.axes[2])*dt*2;this.lookVertical+=dead(pad.axes[3])*dt;}
      }else{
        climb ||= Boolean(pad.buttons[2]?.pressed);
        descend ||= Boolean(pad.buttons[4]?.pressed);
        const pace = (cycling || walking && !combat) && pressed(0);
        if(cycling || this.tapSprint && onFoot){
          this.tapWindow=Math.max(0,(this.tapWindow||0)-dt);
          this.sprintWindow=Math.max(0,(this.sprintWindow||0)-dt);
          if(pace && !this.padPace){
            if(this.tapWindow>0)this.sprintWindow=.55;
            this.tapWindow=.55;
          }
          padJog=pace || this.sprintWindow>0;
          run ||= this.sprintWindow>0;
        } else {
          if(!pace && this.padPace>0 && this.padPace<.22)this.jogging=!this.jogging;
          run ||= pace;
        }
        this.padPace=pace ? (this.padPace||0)+dt : 0;
        if(!skating){this.lookDelta-=dead(pad.axes[2])*dt*2;this.lookVertical+=dead(pad.axes[3])*dt;}
        // Keep the wheel's selection independent of the D-pad's world and menu actions.
        const bindings={
          0:combat?'heavy':null,1:walking ? (this.weaponControls()?'reload':'lightOrReload') : null,
          3:skating?'skate':'vehicle',4:walking?'weaponOpen':null,5:walking?'cover':null,
          7:walking?(this.weaponControls()?'fire':'fight'):null,9:'pause',
          10:(driving || cycling)?'horn':walking?'stealth':null,12:'phone',13:'status',14:skating?'skateMark':null,15:skating?'skateRetry':driving?null:'interact',
        };
        this.padLookBack=pressed(11);
        for(let i=0;i<16;i++){
          const down=i===7 ? accelerator>.25 || pressed(i) : pressed(i);
          if(down && !this.padButtons[i]){
            if((i===14 || i===15) && this.padWheel)this.action('wheelCycle');
            else if(!this.socialButton(i) && !this.phoneButton(i)){
              if(i===8)this.viewPress=0;
              else if(i===15 && driving)this.pressHeadlights('pad');
              else if(i===4 && walking)this.padWheel=this.action('weaponOpen')!==false;
              else if(bindings[i])this.action(bindings[i],{fromPad:true});
            }
          }
          if(i===8 && this.viewPress!=null){
            if(!down){this.viewPress=null;this.action('nextCamera');}
            else if((this.viewPress+=dt)>=.38){this.viewPress=null;this.action('interactionMenu');}
          }
          if(!down && i===4 && this.padWheel){this.padWheel=false;this.action('weaponClose');}
          if(!down && i===15)this.releaseHeadlights('pad');
          this.padButtons[i]=down;
        }
      }
      if(carAim)this.padLookBack=false;
      if(this.cabPress?.source==='pad')this.updateCabPress(pressed(3),dt);
      if(this.padWheel && Math.abs(pad.axes[2]||0)>.45)this.action(pad.axes[2]>0?'wheelPistol':'wheelUnarmed');
    } else {if(this.padWheel)this.action('weaponCancel');this.padWheel=false;this.viewPress=null;this.padLookBack=false;this.padButtons=[];this.stick={};this.padPace=this.tapWindow=this.sprintWindow=0;}
    if(!this.padButtons[10])this.releaseHorn('pad');
    const lightTarget = this.headlightTarget();
    for (const [source,press] of this.headlightPresses) {
      if (press.car!==lightTarget) this.headlightPresses.delete(source);
      else press.held += dt;
    }
    if (!cycling && (!onFoot || Math.hypot(walkForward, turn) < .01)) {this.jogging=false;this.tapWindow=this.sprintWindow=0;}
    const pop=this.nextTrick;this.nextTrick=null;
    if(skating){
      if(this.spaceDown!=null||this.finger)load=Math.min(1,(performance.now()-(this.spaceDown??this.finger.at))/380);
      // A short hold lifts an axle slightly. Feathering the key keeps the deck
      // low, and holding it for a quarter second reaches full weight transfer.
      const balance=Number(has('ShiftLeft','ShiftRight'))-Number(has('KeyX'));
      const delta=balance-this.keyManual;
      this.keyManual+=Math.sign(delta)*Math.min(Math.abs(delta),dt*(balance ? 4 : 8));
      manual=this.keyManual || manual || (this.touch.has('run') ? 1 : 0);
      grab=grab||(has('KeyJ')?-1:has('KeyL')?1:0);handbrake=false;
    }
    return {
      surrender:onFoot && !skating && this.context()==='walk' && (has('KeyN') || this.touch.has('surrender') ||
        Boolean(this.padButtons[14] && !this.padAim && !this.padWheel && !this.keyWheel)),
      skateTrick:pop?.name,charge:pop?.charge??load,load,manual,grab,pushFoot,
      duck:this.context()==='drive' && (has('KeyX') || ps5 && this.psControls.ducking),
      jog: Boolean(this.jogging || padJog), forward, turn, lift: Math.max(-1,Math.min(1,Number(climb) - Number(descend)+padLift)), brake: false, handbrake, jumpPressed, run, wheelie,
      // The chase camera looks toward +Z at yaw zero. Its screen-right basis
      // is forward cross up = (-cos(yaw), 0, sin(yaw)), not world +X.
      moveX: Math.sin(cameraYaw) * walkForward - Math.cos(cameraYaw) * turn,
      moveZ: Math.cos(cameraYaw) * walkForward + Math.sin(cameraYaw) * turn,
    };
  }
}
