import * as THREE from './vendor/three.module.min.js';
import {DOOR,ShopDoor,shopWindowPanes} from './room.js';
import {roomProps} from './room-props.js';
import {disposeStation} from './station-signs.js';
import {checkoutScreens,attachTill} from './checkout-display.js';
import {prepareCore} from './core-showroom.js';
import {mountCore} from './core-materials.js';

function entrance(root,room,data,glazing){
  const {entryY,span,design}=room.core;
  const height=design==='cube'?span:design==='terminal'?3.3:room.place.core.height;
  // Preserve breakage identifiers for the panes either side of the door.
  // The high glass transom is separate and stays when the door opens.
  const panes=shopWindowPanes(room).map(({id,a0,a1})=>{
    const left=Math.abs(a0)<.71?Math.sign(a0)*DOOR/2:a0;
    const right=Math.abs(a1)>span/2-.23?Math.sign(a1)*span/2:a1;
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(right-left),height),glazing);
    pane.position.set((left+right)/2,entryY+height/2,-.026);
    pane.name='Core · '+id;root.add(pane);return pane;
  });
  const rail=new THREE.MeshBasicMaterial({color:0x999e9d});
  function metal(parent,x,y,z,w,h,d){
    const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),rail);
    part.position.set(x,y,z);parent.add(part);
  }
  const head=2.268;
  const fan=new THREE.Mesh(new THREE.PlaneGeometry(DOOR,height-head),glazing);
  fan.position.set(0,entryY+(height+head)/2,-.016);root.add(fan);
  const leaf=new THREE.Group(),door=new ShopDoor();
  leaf.position.set(-DOOR/2,entryY,0);root.add(leaf);
  const window=new THREE.Mesh(new THREE.PlaneGeometry(DOOR-.023,head-.03),glazing);
  window.name='Core · entrance';window.position.set(DOOR/2,head*.5,0);leaf.add(window);
  for(const side of [-1,1]){
    metal(root,side*DOOR/2,entryY+head/2,-.018,.031,head,.067);
    metal(leaf,DOOR-.106,1.149,.066*side,.029,.675,.035);
    metal(leaf,DOOR/2,side<0?.037:head-.044,0,DOOR,.074,.046);
  }
  // A plane shares the structural glass material. Give it the same
  // attributes as the batched glazing.
  for(const sheet of [...panes,fan,window]){
    const count=sheet.geometry.attributes.position.count;
    sheet.geometry.setAttribute('finish',new THREE.Uint8BufferAttribute(new Uint8Array(count),1));
    sheet.geometry.setAttribute('color',new THREE.Uint8BufferAttribute(new Uint8Array(count*3).fill(168),3,true));
  }
  Object.assign(data,{
    door,
    updateDoor(){leaf.rotation.y=door.angle;leaf.visible=true;},
    clearDoorSightline(eye,player){leaf.visible=!door.coversView(room,eye,player);},
    setBrokenGlass(broken){
      window.visible=!broken.has('door');
      shopWindowPanes(room).forEach(({id},i)=>{panes[i].visible=!broken.has(id);});
    }
  });
}

function checkout(group,room,y){
  const t=room.register,positions=[],colors=[];
  roomProps(room,y,positions,colors).draw({shape:'register',a:t.a,b:t.b,y:t.up,face:[t.da,t.db]});
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const register=new THREE.Mesh(g,mat);register.name='Core · checkout';group.add(register);
  const pos=checkoutScreens(room,t,y);
  if(pos)group.add(pos);
  const detach=attachTill(group,room,y,pos);
  return ()=>{detach();g.dispose();mat.dispose();};
}

export function buildCore(room,y=0,prepared){
  const group=new THREE.Group(),root=new THREE.Group(),data=group.userData;
  root.position.set(room.x,y,room.z);root.rotation.y=Math.atan2(room.nx,room.nz);
  group.add(root);group.name=room.name;
  const {glazing,closed}=mountCore(root,room,prepared??prepareCore(room).result);
  const detach=checkout(group,room,y);
  entrance(root,room,data,glazing);
  data.indoors={value:0};
  data.setSceneDetail=()=>{};
  data.closed=closed;
  data.dispose=()=>{detach();disposeStation(root);group.removeFromParent();};
  return group;
}
