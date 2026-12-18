import {rounded,panel} from './rounded-case.js';
import {localScreen} from './phone-screen.js';
import {corePhone,cameraPositions} from './core-products.js';
import * as THREE from './vendor/three.module.min.js';
import {CORE_MARK,CORE_MARK_BOX,traceOutline} from './core-mark.js';
import {pages,validPhone} from './phone-pages.js';
import {handsetGrip} from './hand-poses.js';
import {wrist} from './hand-contact.js';

const colors=['','#436c8d','#747887','#ef972b','#16b960','#637485','#f7be28','#e9674a','#187aa7','#202636','#5779b8','#2360af','#36aa80','#b85887','#1d805b'];
const names=['','Home','Settings','Work','Messages','Camera','Rides','Homes','Autos','Stocks','Contacts','Bank','Maps','Photos','Call'];
const icons=['','','⚙','▣','●','◉','T','⌂','◆','↗','◒','$','➤','✿','☎'];
const width=192,height=368;

// Remote previews are drawn only from the page number. The device in
// the player's own hand can also sample the game's local UI canvases.
export function drawPreview(c,page,ui=null){
  const app=pages[page],color=colors[page],ink='#152539',paper='#f4f6f9';
  const fill=(x,y,w,h,tint,r=0)=>{
    c.fillStyle=tint;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  };
  const label=(text,x,y,size,tint,align='left',w=170)=>{
    c.fillStyle=tint;c.font='bold '+size+'px sans-serif';c.textAlign=align;
    c.fillText(text,x,y,w);
  };
  const local=id=>ui?.querySelector?.('#phone-'+id);
  const image=(node,x,y,w,h)=>{
    if(!node || !node.width || !node.height || node.complete===false)return false;
    c.drawImage(node,x,y,w,h);return true;
  };
  const home=app==='home',dark=home||app==='camera'||app==='call';
  const gradient=c.createLinearGradient(0,0,85,height);
  gradient.addColorStop(0,'#172343');gradient.addColorStop(.56,'#2b6688');gradient.addColorStop(1,'#c96761');
  fill(0,0,width,height,dark?gradient:paper);
  if(home){
    // Two rows of four apps and the same three shortcuts as the HUD.
    fill(7,273,178,76,'#1c2b469a',15);
    for(let i=0;i<11;i++){
      const dock=i>=8,id=i+2,x=dock?19+(i-8)*58:6+(i%4)*47,y=dock?282:40+Math.floor(i/4)*69;
      fill(x,y,38,38,colors[id],10);
      label(icons[id],x+19,y+28,23,'white','center');
      label(names[id],x+19,y+51,10,'white','center',45);
    }
  }else{
    fill(0,0,width,62,dark?'#152039':color);
    const title=local('title')?.textContent?.trim()||names[page];
    label('‹',9,50,30,'white');
    label(title,99,46,18,'white','center',144);
    if(app==='maps'||app==='rides'){
      if(!image(local(app==='maps'?'map-preview':'ride-map'),0,70,192,209)){
        fill(0,70,192,209,'#93c3da');
        c.save();c.beginPath();c.rect(0,70,192,209);c.clip();c.translate(94,169);c.rotate(.42);
        fill(-64,-161,128,322,'#e3dfcd');
        for(let i=-2;i<=2;i++)fill(i*25,-161,4,322,'#fff');
        for(let i=-7;i<=7;i++)fill(-64,i*21,128,3,'#fff');
        fill(-21,-81,41,60,'#8bba74');fill(8,12,15,15,'#e34434',7);
        c.restore();
      }
      fill(13,295,166,37,color,10);label(app==='rides'?'Choose a ride':'Search NYC',96,319,16,'#fff','center');
    }else if(app==='camera'||app==='gallery'){
      const canvas=app==='camera'?local('lens'):ui?.querySelector?.('#phone-photo img, .photo-tile:not([hidden]) img');
      if(!image(canvas,0,63,192,220)){
        fill(0,63,192,220,'#233449');
        for(let n=0;n<8;n++)fill(24*n,280-[50,100,72,142,95,125,75,46][n],24,144,'#587b93');
        fill(66,143,60,60,'#c3dddb',14);fill(78,155,36,36,'#233449',18);
      }
      fill(0,282,width,86,ink);fill(74,300,44,44,'white',22);
    }else if(app==='bank' && ui){
      fill(8,78,176,152,'#edf0fc',10);
      label(local('bank-total')?.textContent||'Bank',16,113,22,ink);
      image(local('bank-chart'),15,145,158,58);
      fill(9,255,174,37,color,12);
      label('Find an ATM',96,280,15,'white','center');
    }else if(app==='messages' && (!ui || !local('thread')?.hidden)){
      for(let i=0;i<5;i++){
        const x=i%2?61:9,y=80+i*46;
        fill(x,y,117,35,i%2?'#2f86e8':'#dbe3ee',14);
        for(let j=0;j<2;j++)fill(x+10,y+10+j*9,88-17*j-8*(i%3),4,i%2?'#f6f8ff':'#758697',2);
      }
      fill(9,320,173,33,'#dde4eb',16);fill(149,323,27,27,color,14);
    }else if(app==='call'){
      fill(55,118,82,82,'#a9c0cf',41);fill(74,291,44,44,'#ed4441',22);
      label('Calling',96,234,17,'white','center');
    }else{
      const rows=ui?Array.from(ui.querySelectorAll?.('.phone-screen:not([hidden]) button:not([hidden])')||[])
        .filter(n=>!n.closest('[hidden]')).slice(0,6):[];
      for(let i=0;i<6;i++){
        const y=73+i*46;
        fill(6,y,180,40,'#ffffff',7);fill(13,y+6,28,28,color,8);
        const text=rows[i]?.textContent?.replace(/\s+/g,' ').trim().slice(0,24);
        if(text)label(text,49,y+25,12,ink,'left',121);
        else{
          fill(49,y+11,85-i%3*14,6,'#405976',3);
          fill(49,y+23,116-i%2*22,4,'#b8c6d3',2);
        }
      }
    }
  }
  const fg='#f9fcff';
  label(local('clock')?.textContent||'NYC',10,17,12,fg);
  for(let i=0;i<4;i++)fill(143+4*i,16-i*3,3,3+i*3,fg);
  fill(165,9,17,9,fg,2);fill(63,358,66,4,dark?fg:ink,2);
}

const handToGlass=new THREE.Quaternion(...wrist([0,0,-1],[-1,0,0])).invert()
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));

// Both clients use the same bone-local grip. The peer's final skeleton
// already includes arm IK, so only the physical case is attached there.
export function placeHandset(group,body){
  group.position.fromArray(handsetGrip(body.rig).offset);
  group.quaternion.copy(handToGlass);group.scale.setScalar(1);
}

export function createHandset(){
  const phone=new THREE.Group();
  phone.name='Core handset';
  const rim=new THREE.MeshStandardMaterial({color:0x898e93,metalness:.65,roughness:.32});
  const face=new THREE.MeshStandardMaterial({color:0x101215,metalness:.18,roughness:.28});
  const display=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const shell=new THREE.Mesh(rounded(.074,.149,.009,.0077,.00085,4),rim);
  shell.name='Brushed frame';shell.position.z=-.0038;
  const bezel=new THREE.Mesh(rounded(.073,.148,.0085,.0091,.00025,4),face);
  bezel.position.z=-.00447;
  const glass=new THREE.Mesh(panel(.068,.118,.001),display);
  glass.name='App preview';glass.position.set(0,.0015,.0051);
  const home=new THREE.Mesh(new THREE.RingGeometry(.00485,.0053,24),rim);
  home.position.set(0,-.066,.005);
  const speaker=new THREE.Mesh(panel(.011,.00155,.00072),rim);
  speaker.position.set(0,.0678,.005);
  const optic=new THREE.MeshStandardMaterial({color:0x24485b,metalness:.53,roughness:.1});
  const selfie=new THREE.Mesh(new THREE.CircleGeometry(.00125,12),optic);
  selfie.position.set(-.0102,.0678,.005);
  // The maker's mark, polished into the back of the case: what everyone but the holder sees.
  const outline=traceOutline(new THREE.Shape(),CORE_MARK.body);
  outline.holes=CORE_MARK.seeds.map(seed=>traceOutline(new THREE.Path(),seed));
  const markShape=new THREE.ShapeGeometry([outline,traceOutline(new THREE.Shape(),CORE_MARK.stem)],8);
  const markScale=.027/CORE_MARK_BOX.height;
  // Half a turn in its own plane: the drawing's y runs down, and from behind the case x runs the other way.
  markShape.translate(-CORE_MARK_BOX.x-CORE_MARK_BOX.width/2,-CORE_MARK_BOX.y-CORE_MARK_BOX.height/2,0).scale(-markScale,-markScale,1);
  const mark=new THREE.Mesh(markShape,new THREE.MeshStandardMaterial({color:0xc3c8cc,metalness:.85,roughness:.24,side:THREE.DoubleSide}));
  mark.name='Core mark';mark.position.set(0,.014,-.00485);
  phone.add(shell,bezel,glass,home,speaker,mark,selfie);
  for(const [x,y,h] of [[.038,.017,.015],[-.038,.030,.009],[-.038,.016,.009]]){
    const key=new THREE.Mesh(new THREE.BoxGeometry(.0014,h,.0029),rim);
    key.position.set(x,y,0);phone.add(key);
  }
  // Player-owned finishes only. Most handsets belong to pedestrians and
  // remote players, so keep the extra geometry out of the default model.
  let back,cameras;
  function equip(sku){
    if(sku===phone.userData.sku)return;
    const device=corePhone(sku);
    phone.userData.sku=device?.sku;
    rim.color.set(device?.color??0x898e93);
    if(device && !back){
      back=new THREE.Mesh(panel(.073,.148,.0085).rotateY(Math.PI),rim);
      back.position.z=-.00488;
      mark.position.z=-.0051;
      back.layers.mask=phone.layers.mask;
      phone.add(back);
      cameras=cameraPositions.map(([x,y])=>{
        const camera=new THREE.Mesh(new THREE.CylinderGeometry(.0066,.0066,.0021,16).rotateX(Math.PI/2),face);
        camera.position.set(x,y,-.00597);camera.name='Rear camera';
        const lens=new THREE.Mesh(new THREE.SphereGeometry(.005,14,7).scale(1,1,.24),optic);
        lens.position.z=-.00112;
        lens.layers.mask=camera.layers.mask=phone.layers.mask;
        camera.add(lens);phone.add(camera);
        return camera;
      });
    }
    if(back){
      back.visible=!!device;
      cameras.forEach((lens,i)=>lens.visible=i<(device?.lenses??0));
    }
  }
  let last=0,context,next=0,seen='',surface;
  function pause(){
    surface?.close();
    surface=undefined;last=0;
  }
  function paint(id,ui=null,screen='',now=0){
    if(!validPhone(id))return;
    if(!context){
      const canvas=globalThis.document?.createElement?.('canvas');
      if(!canvas?.getContext)return;
      canvas.width=width;canvas.height=height;context=canvas.getContext('2d');
      if(!context)return;
      display.map=new THREE.CanvasTexture(canvas);
      display.map.colorSpace=THREE.SRGBColorSpace;
      display.needsUpdate=true;
    }
    const changed=last!==id || seen!==screen;
    if(ui){
      surface??=localScreen(ui,context,()=>{display.map.needsUpdate=true;});
      if(surface?.update(screen,now) && !changed)return;
    }
    if(!changed && (!ui || now<next))return;
    drawPreview(context,id,ui);
    display.map.needsUpdate=true;
    last=id;seen=screen;next=now+(screen==='camera'?.18:.6);
    phone.userData.app=pages[id];
  }
  function dispose(){
    pause();phone.removeFromParent();display.map?.dispose();
    const mats=new Set();
    phone.traverse(part=>{if(part.geometry){part.geometry.dispose();mats.add(part.material);}});
    for(const m of mats)m.dispose();
  }
  return {phone,paint,pause,dispose,equip};
}
