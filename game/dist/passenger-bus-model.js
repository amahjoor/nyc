// Forty-foot low-floor local bus. +Z is forward and −X faces the boarding curb.
import * as THREE from './vendor/three.module.min.js';
import {finishBus,localNose,sideDetails,passengerSeat,rearVents,roofEquipment} from './bus-trim.js';
import {busWheels,wheelTemplate,wheelArch,RADIUS} from './bus-wheels.js';
import { BUS_AXLES as AXLES } from './passenger-bus.js';
import { Parts } from './transport-models.js';

const navy=0x123c72, blue=0x1477b7, yellow=0xffcd49, steel=0x9ba6a9;
const black=0x17232b, glass=0x446374;
const halfDoor=.64;

function sideWall(body,windows,side,start,end) {
  const z=(start+end)/2, length=end-start, x=side*1.245;
  const skirt=[[start,1.33],[start,.31]];
  for(const axle of AXLES)if(axle>start && axle<end){
    skirt.push([axle-.562,.31]);
    for(let i=0;i<=20;i++){
      const a=i*Math.PI/20;
      skirt.push([axle-.562*Math.cos(a),RADIUS+.562*Math.sin(a)]);
    }
    skirt.push([axle+.562,.31]);
  }
  skirt.push([end,.31],[end,1.33]);
  body.plate(skirt,.068,navy,[x+.034,0,0]);
  body.box([side*1.28,1.16,z],[.009,.22,length],blue);
  body.box([side*1.284,1.31,z],[.009,.045,length],yellow);
  // Low sills and narrow black mullions let a rider see the street from the aisle.
  const panes=Math.ceil(length/1.42), width=length/panes;
  for(let i=0;i<panes;i++){
    const edge=start+i*width;
    body.box([x,1.99,edge+.025],[.073,1.33,.05],black);
    windows.box([x,1.99,edge+width/2],[.018,1.29,width-.048],glass);
    body.box([x,2.31,edge+width/2],[.061,.04,width],black);
    body.box([x,1.362,edge+width/2],[.081,.072,width],black);
    body.box([x,2.538,edge+width/2],[.081,.073,width],black);
    body.box([side*1.289,1.961,edge+.037],[.012,1.143,.023],0x343b44);
  }
  body.box([x,1.99,end-.025],[.073,1.33,.05],black);
}

function driverCab(body) {
  body.box([-.66,.71,4.91],[.55,.18,.58],black);
  body.box([-.66,1.03,4.63],[.52,.62,.095],black);
  body.box([-.66,1.1,5.61],[.96,.27,.49],black,[-.1,0,0]);
  const wheel=new THREE.TorusGeometry(.20,.022,7,24);
  body.add(wheel,black,[-.66,1.24,5.38],[-.75,0,0]);
}

function display(createCanvas,width,height,background,ink) {
  const canvas=createCanvas();
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
  let last;
  return {material,write(top,bottom=''){
    const key=top+'\n'+bottom;
    if(last===key)return;
    last=key;
    ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
    ctx.fillStyle=ink;ctx.textAlign='left';ctx.textBaseline='middle';
    const padding=width*.035;
    if(bottom){
      ctx.fillStyle='#a7d6fb';ctx.font='bold '+Math.round(height*.26)+'px Arial, sans-serif';
      ctx.fillText(top,padding,height*.24,width-2*padding);
      ctx.fillStyle=ink;ctx.font='bold '+Math.round(height*.42)+'px Arial, sans-serif';
      ctx.fillText(bottom,padding,height*.68,width-2*padding);
    }else{
      ctx.font='bold '+Math.round(height*.72)+'px Arial, sans-serif';
      ctx.fillText(top,padding,height*.53,width-2*padding);
    }
    map.needsUpdate=true;
  },dispose(){map.dispose();material.dispose();}};
}

function buildLocalBus(){
  const root=new THREE.Group(), shell=new THREE.Group(), body=new Parts(shell), windows=new Parts(), pivots=[];
  // Build one handed shell, then mirror it for right-side traffic in the city's
  // +Z-south frame. All printed signs stay in the unmirrored parent frame.
  shell.scale.x=-1;root.add(shell);
  root.name='NYC local bus';
  const glazing=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.313,depthWrite:false,roughness:.086,metalness:.345});
  function finishGlazing(parts,parent){
    const group=parts.finish();
    for(const mesh of group.children){mesh.material=glazing;mesh.castShadow=false;}
    parent.add(group);
  }
  body.box([0,.285,0],[2.17,.15,11.95],0x474d53);
  roofEquipment(body);
  localNose(body,windows);
  rearVents(body);
  for(let i=0;i<18;i++)body.box([0,.363,-5.396+i*.619],[1.24,.007,.011],0x31383f);
  for(const side of [-1,1]){
    body.box([side*1.245,2.68,-.069],[.07,.23,11.734],navy);
    sideDetails(body,side);
    // Roof lights and handrails follow the full length without occupying the aisle.
    body.box([side*.7,2.752,0],[.075,.028,10.85],0xf5efd7,null,'lamp');
    body.rod([side*.74,2.34,-5.38],[side*.74,2.34,4.72],.024,steel);
    for(const z of [-4.92,-2.72,-.86,1.18,3.18]){
      body.rod([side*.74,2.34,z],[side*.74,2.77,z],.020,steel);
      body.rod([side*.74,.36,z],[side*.74,2.34,z],.023,steel);
      body.box([side*.74,1.33,z],[.069,.153,.067],yellow);
      body.box([side*.701,1.34,z],[.012,.067,.048],0xc84435);
    }
    for(const z of AXLES)wheelArch(body,side,z);
    const wallSpans=side<0?[[-5.94,5.781]]:[[-5.94,-1.8-halfDoor],[-1.8+halfDoor,4-halfDoor],[4+halfDoor,5.781]];
    for(const [a,b] of wallSpans)sideWall(body,windows,side,a,b);
    body.plate([[-5.91,2.5],[-5.61,2.28],[-5.22,1.58],[-4.66,1.05],[-3.62,.72],[-2.96,.62],
      [-3.58,.83],[-4.52,1.19],[-5.08,1.71],[-5.48,2.44],[-5.82,2.70]],.008,yellow,[side*1.288,0,0]);
    // Side-facing priority seats leave the entry and the wheelchair bay open.
    for(const z of [-5.15,-4.44,-3.72,-3.02,-2.33,-1.65,-.94,-.25,.44,1.13,1.82,2.51,3.2]){
      if(side>0 && Math.abs(z+1.8)<1.03 || AXLES.some(centre=>Math.abs(z-centre)<.5))continue;
      passengerSeat(body,side,z);
    }
    body.rod([side*1.12,2.55,5.61],[side*1.47,2.55,5.87],.028,black);
    body.box([side*1.47,2.35,5.86],[.107,.348,.195],black);
    body.box([side*1.47,2.35,5.757],[.091,.311,.021],0x8196a0);
    body.box([side*1.47,2.269,5.745],[.094,.013,.015],black);
  }
  for(const [name,z] of [['front',4],['rear',-1.8]]){
    body.box([1.12,.366,z],[.29,.013,1.27],0x68747a);
    body.box([1.26,.377,z],[.035,.012,1.27],yellow);
    for(const s of [-1,1]){
      const panel=new Parts(), window=new Parts();
      const dz=-s*halfDoor/2;
      panel.box([.033,.66,dz],[.022,.338,halfDoor-.072],0x16446d);
      panel.box([.037,.452,dz],[.016,.047,halfDoor],0x8f9caa);
      panel.box([.037,1.624,dz],[.016,.026,halfDoor],yellow);
      panel.box([-.042,1.624,dz],[.016,.026,halfDoor],yellow);
      panel.box([0,.62,dz],[.065,.48,halfDoor],black);
      panel.box([0,2.52,dz],[.065,.16,halfDoor],black);
      panel.box([0,1.64,dz],[.066,.073,halfDoor],black);
      for(const edge of [-1,1])panel.box([0,1.65,dz+edge*(halfDoor/2-.024)],[.07,1.75,.048],black);
      window.box([0,1.65,dz],[.018,1.65,halfDoor-.078],glass);
      panel.box([-.048,1.65,dz],[.026,.052,halfDoor-.075],yellow);
      const pivot=panel.finish();finishGlazing(window,pivot);
      pivot.name=name+' door '+(s<0?'rearward':'forward')+' leaf';
      pivot.position.set(1.245,0,z+s*halfDoor);shell.add(pivot);pivots.push({pivot,s});
    }
  }

  body.box([0,.823,-5.945],[2.51,1.02,.085],navy);
  windows.box([0,1.99,-5.945],[2.34,1.31,.022],glass);
  for(const x of [-1.215,0,1.215])body.box([x,1.99,-5.945],[.055,1.37,.054],black);
  body.box([0,2.72,-5.945],[2.52,.33,.095],black);
  for(const x of [-1.13,1.13])body.box([x,2.805,-5.999],[.08,.05,.04],0xfcb750,null,'lamp');
  body.box([.56,.77,4.72],[.085,.82,.085],steel);
  body.box([.56,1.26,4.69],[.225,.285,.12],black,[-.22,0,0]);
  body.box([.56,1.27,4.615],[.16,.14,.012],0x70c3a8,[-.22,0,0],'lamp');
  const rearReaderParts=new Parts();
  rearReaderParts.box([.98,.85,-1.05],[.07,.98,.07],steel);
  rearReaderParts.box([.98,1.36,-1.07],[.21,.28,.12],black);
  rearReaderParts.box([.98,1.38,-1.14],[.15,.13,.02],0x70c3a8,null,'lamp');
  const rearReader=rearReaderParts.finish();shell.add(rearReader);
  driverCab(body);
  for(const z of [4.84,-2.69]){
    body.box([0,2.5,z+.029],[1.15,.345,.05],black);
    body.box([0,2.727,z+.029],[.13,.14,.05],steel);
  }
  body.finish();
  const skin=finishBus(shell,glazing);
  finishGlazing(windows,shell);
  return {root,skin,glazing,wheels:wheelTemplate(),refs:0,
    leaf:pivots.map(({pivot,s})=>({i:shell.children.indexOf(pivot),s})),
    reader:shell.children.indexOf(rearReader)};
}

// Static parts share their vertex buffers and shader programs across
// active trips and the inactive vehicle pool. Door poses, moving axles,
// route displays and passenger information belong to a single vehicle.
let local;
export function createPassengerBusModel({createCanvas=()=>document.createElement('canvas')}={}) {
  const template=local??=buildLocalBus();
  const root=template.root.clone(),shell=root.children[0];
  const pivots=template.leaf.map(({i,s})=>({pivot:shell.children[i],s}));
  const rearReader=shell.children[template.reader];
  const wheels=busWheels(root,template.wheels),signs=[];
  let disposed=false;
  template.refs++;

  const head=display(createCanvas,1024,128,'#12170f','#ffc44e');
  const tail=display(createCanvas,256,104,'#12170f','#ffc44e');
  const interior=display(createCanvas,640,180,'#0f2639','#f3f9ff');
  const label=display(createCanvas,640,100,'#123c72','#ffffff');
  label.write('New York City Bus');
  function mount(name,face,width,height,xyz,yaw){
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),face.material);
    mesh.name=name;mesh.position.set(...xyz);mesh.rotation.y=yaw;root.add(mesh);signs.push(mesh);
  }
  mount('Front destination',head,2.18,.29,[0,2.715,6.001],0);
  mount('Curbside destination',head,1.67,.222,[-1.284,2.687,2.47],-Math.PI/2);
  mount('Rear route number',tail,.62,.27,[-.55,2.72,-6.001],Math.PI);
  mount('Passenger information',interior,1.12,.32,[0,2.50,4.84],Math.PI);
  mount('Rear passenger information',interior,1.12,.32,[0,2.50,-2.69],Math.PI);
  for(const side of [-1,1])mount('Transit livery',label,1.63,.223,[side*1.32,.775,.123],side*Math.PI/2);

  return {root,update({route='',headsign='',nextStop='',atStop=false,requested=false,door=0}={}){
    wheels.tick();
    for(const {pivot,s} of pivots)pivot.rotation.y=s*THREE.MathUtils.smoothstep(door,0,1)*Math.PI/2;
    rearReader.visible=route.endsWith('-SBS');
    head.write(route+'  '+headsign);tail.write(route);
    interior.write(requested?'STOP REQUESTED':atStop?'At stop':'Next stop',nextStop);
  },dispose(){
    if(disposed)return;
    disposed=true;
    root.removeFromParent();
    for(const sign of signs)sign.geometry.dispose();
    for(const sign of [head,tail,interior,label])sign.dispose();
    wheels.dispose();
    if(!--template.refs){
      template.root.traverse(part=>part.geometry?.dispose());
      template.skin.dispose();template.glazing.dispose();
      template.wheels.geometry.dispose();template.wheels.material.dispose();
      local=null;
    }
  }};
}
