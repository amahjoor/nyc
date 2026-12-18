// Shared, printed POS interface and the cash tray's moving geometry.
import * as THREE from './vendor/three.module.min.js';
import {keys,accept,operator,reader,screenFrame} from './checkout-panel.js';

import {viewHand} from './view-hand.js';
import {roomPoint} from './room.js';
import {checkoutAxes} from './checkout-model.js';

let screens;
function screenAtlas(receipt=null,texture=null,typed=null,key=null){
  const idle=!receipt && typed===null && !key;
  if(idle && screens)return screens;
  if(typeof document==='undefined')return null;
  const canvas=texture?.image||document.createElement('canvas');canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d');if(!c)return null;
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const text=(s,x,y,px,color)=>{c.fillStyle=color;c.font='500 '+px+'px Arial';c.fillText(s,x,y);};
  rect(0,0,512,256,'#243538');rect(5,5,370,246,'#e1e6e2');rect(5,5,370,39,'#234d50');
  text('Checkout',18,31,20,'#f2f4ed');text('REGISTER 01',276,28,13,'#d6e7de');
  text(receipt?(receipt.cash?'Cash sale':'Card sale'):'New sale',18,72,21,'#193c40');text('Order total',19,104,13,'#445353');
  const total=receipt?receipt.amount.toFixed(2):typed||'0.00';
  text('$'+total,17,150,Math.min(33,Math.floor(228/(total.length+1))),'#203c40');
  rect(accept.x,accept.y,accept.w,accept.h,key===accept?'#499a82':'#287268');
  text(receipt?'Paid':typed?'Enter':'Ready',23,224,19,'#ffffff');
  for(const button of keys){
    const {label,x,y,w,h}=button;
    rect(x,y,w,h,key===button?'#f1bd6f':'#bdc9c5');text(label,x+20,y+29,20,'#273e3e');
  }
  rect(387,10,115,232,'#c1d7c6');text('WELCOME',395,48,17,'#214c43');
  for(let i=0;i<3;i++){c.beginPath();c.arc(426,105,15+i*9,-.85,.85);c.strokeStyle='#2d6459';c.lineWidth=4;c.stroke();}
  text(receipt?'Paid':'Tap or',399,174,18,'#214c43');text(receipt?'Thank you':'insert card',397,198,17,'#214c43');
  texture??=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true;
  if(idle)screens=texture;return texture;
}

export function checkoutScreens(room,till,y){
  const map=screenAtlas();if(!map)return null;
  const frame=screenFrame(room,till,y);
  const positions=[],uv=[],index=[];
  for(const panel of [operator,reader]){
    const start=positions.length/3;
    for(const [sx,sy] of [[0,0],[1,0],[1,1],[0,1]]){
      positions.push(...frame.point(panel,sx,sy));
      uv.push(...frame.uv(panel,sx,sy));
    }
    index.push(start,start+1,start+2,start,start+2,start+3);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);
  const m=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,fog:false});
  const obj=new THREE.Mesh(g,m);obj.name='Checkout screens';
  let previous=null,typed=null,lit=null,active=null;
  obj.userData.receipt=(receipt,input)=>{
    const text=input?.text??null,key=input?.key??null;
    if(previous===receipt && text===typed && key===lit)return;
    previous=receipt;typed=text;lit=key;
    if(receipt || key || typed!==null){
      active=screenAtlas(typed===null?receipt:null,active,typed,key);
      m.map=active;
    }else m.map=map;
  };
  obj.userData.dispose=()=>{active?.dispose();m.dispose();g.dispose();};
  return obj;
}

export function checkoutDrawer(){
  const positions=[],colors=[],box=new THREE.BoxGeometry(1,1,1).toNonIndexed(),v=box.attributes.position;
  const col=new THREE.Color();
  function part(x,y,z,w,h,d,hex){
    col.set(hex);
    for(let i=0;i<v.count;i++){positions.push(x+w*v.getX(i),y+h*v.getY(i),z+d*v.getZ(i));colors.push(col.r,col.g,col.b);}
  }
  part(0,-.016,0,.345,.019,.247,'#222a29');
  part(0,.004,.119,.355,.048,.014,'#4e5655');part(0,.006,.128,.135,.010,.005,'#222c2a');
  part(.147,.006,.129,.014,.014,.004,'#9b9f93');
  for(const side of [-1,1])part(side*.167,.003,0,.008,.043,.237,'#343c39');
  for(const x of [-.084,0,.084])part(x,.006,-.025,.005,.034,.172,'#454b45');
  part(0,.005,.061,.337,.035,.006,'#414840');
  for(const x of [-.112,-.055,0,.055,.112])part(x,.002,.090,.005,.027,.052,'#414840');
  const coin=new THREE.CylinderGeometry(1,1,1,10).toNonIndexed(),cv=coin.attributes.position;
  function disc(x,y,z,r,h,hex){
    col.set(hex);
    for(let i=0;i<cv.count;i++){positions.push(x+r*cv.getX(i),y+h*cv.getY(i),z+r*cv.getZ(i));colors.push(col.r,col.g,col.b);}
  }
  // The retaining clips stay in the tray even when it holds no cash.
  for(let i=0;i<4;i++)part((i-1.5)*.083,.009,-.070,.044,.005,.013,'#70786e');
  const empty=positions.length/3, bands=[];
  function band(amount){bands.push({amount,end:positions.length/3});}
  for(let i=0;i<4;i++){
    const cx=(i-1.5)*.056;
    for(let j=0;j<=i;j++)disc(cx+.004*(j%2),-.004+j*.003,.086,.011+i*.001,.003,i===1?'#ab806a':'#a9aea5');
    band([.01,.10,.25,.50][i]);
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.083;
    part(x,-.001,-.025,.071,.012,.137,i%2?'#94a183':'#a9ad8c');
    part(x,.006,-.024,.062,.002,.121,i%2?'#bac1a2':'#c6c7a4');
    disc(x,.0075,-.019,.014,.002,'#828f78');
    part(x-.019,.008,.018,.013,.001,.004,'#748470');
    band([1,55,160,420][i]);
  }
  box.dispose();coin.dispose();
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const tray=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,fog:false}));
  tray.name='Register drawer';
  tray.userData.showCash=amount=>{
    let count=empty;
    for(const band of bands){if(amount<band.amount)break;count=band.end;}
    g.setDrawRange(0,count);
  };
  tray.userData.showCash(0);return tray;
}

export function attachTill(group,room,y,terminal){
  const till=room.register;
  let drawer, notes, takeArm;
  const movingPart=(w,h,d,color)=>{
    const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color}));
    group.add(part);return part;
  };
  drawer=checkoutDrawer();group.add(drawer);
  notes=movingPart(.158,.028,.073,0x92aa83);notes.name='Cash from clerk';
  const band=new THREE.Mesh(new THREE.BoxGeometry(.034,.029,.075),new THREE.MeshBasicMaterial({color:0xe7dcc1}));
  notes.add(band);
  const [x,z]=roomPoint(room,till.a,till.b);
  const axes=checkoutAxes(room,till.da,till.db);
  const [tx,tz]=roomPoint(room,till.a+axes.va,till.b+axes.vb);
  const heading=Math.atan2(tx-x,tz-z);
  drawer.rotation.y=notes.rotation.y=heading;
  let slide=0;
  group.userData.updateTill=(open,cash,dt,hand,player,amount=0,receipt=null,input=null)=>{
    terminal?.userData.receipt(receipt,input);
    if(open)drawer.userData.showCash(amount);
    slide=THREE.MathUtils.damp(slide,open ? .25 : 0,12,dt);
    drawer.position.set(x+(.06+slide)*Math.sin(heading),y+till.up+.045,z+(.06+slide)*Math.cos(heading));
    notes.visible=Boolean(cash);
    if (cash) notes.position.set(cash.x,y+cash.y,cash.z);
    if (hand) {
      if (!takeArm) {
        takeArm=new THREE.Group(); takeArm.name='Reaching hand'; group.add(takeArm);
        const handModel=viewHand();
        handModel.group.rotation.set(0,0,-Math.PI/2);
        handModel.group.rotateX(Math.PI/2);
        takeArm.add(handModel.group);takeArm.userData.hand=handModel;
        const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.042,.069,1,10),new THREE.MeshBasicMaterial({color:0x4b5558}));
        group.add(sleeve);takeArm.userData.sleeve=sleeve;
      }
      takeArm.userData.hand.pose('pinch','index_03_l');
      const sleeve=takeArm.userData.sleeve, angle=Math.atan2(x-player.x,z-player.z);
      takeArm.position.set(hand.x,y+hand.y+.018,hand.z); takeArm.rotation.y=angle;
      const wrist=takeArm.position.clone().add(new THREE.Vector3(-.075*Math.sin(angle),0,-.075*Math.cos(angle)));
      const elbow=new THREE.Vector3(player.x+.23*Math.cos(angle),y+1.07,player.z-.23*Math.sin(angle));
      const towards=wrist.clone().sub(elbow);
      sleeve.scale.y=towards.length(); sleeve.position.copy(elbow).lerp(wrist,.5);
      sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),towards.normalize());
    }
    if (takeArm) takeArm.visible=takeArm.userData.sleeve.visible=Boolean(hand);
  };
  group.userData.updateTill(false,false,0);
  return ()=>{
    takeArm?.userData.hand.dispose();
    for(const root of [drawer,notes,takeArm?.userData.sleeve])root?.traverse(part=>{part.geometry?.dispose();part.material?.dispose();});
    terminal?.userData.dispose();
  };
}
