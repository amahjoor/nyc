import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {CAR_CENTRES,CAR_HALF_LENGTH,TRAIN_X} from './subway-service.js';

const ends=[CAR_CENTRES[0]-CAR_HALF_LENGTH,CAR_CENTRES.at(-1)+CAR_HALF_LENGTH];
const black=0x151d21,rubber=0x222628,steel=0x9ea8aa,navy=0x163e67,gold=0xffbd30;

// The outward face is +Z. Keep the three actual bulkhead windows open,
// with a reveal, wiper arms and a separately framed central storm door.
function cabShell(){
  const m=builder();
  m.box(0,2.312,.001,2.814,.64,.019,black);
  m.box(0,2.68,-.026,2.897,.133,.091,navy);
  m.box(0,2.744,-.034,2.864,.023,.097,steel,4);
  m.box(0,.499,.003,2.813,.978,.025,navy);
  m.box(0,.986,.004,2.814,.126,.022,black);
  m.box(0,.911,.017,2.81,.056,.015,gold);
  m.box(0,.165,.017,2.786,.105,.014,black);
  m.box(0,.51,.025,.734,1.08,.029,steel,4);
  m.box(0,1.017,.046,.735,.063,.016,black);
  m.box(0,.537,.044,.643,.849,.017,navy);
  m.box(0,.24,.054,.59,.18,.014,steel,4);
  m.box(0,.912,.055,.642,.061,.013,gold);
  m.box(0,2.308,.027,.636,.621,.042,rubber);
  m.rod([.067,.802,.086],[.234,.802,.086],.014,steel,1);
  m.box(0,-.157,-.061,2.84,.271,.22,rubber);
  m.box(0,-.294,-.076,2.7,.046,.18,steel,4);
  m.box(0,-.407,.012,.319,.308,.442,black);
  m.box(0,-.386,.254,.412,.197,.07,0x565c5d);
  m.box(-.074,-.386,.302,.19,.126,.031,rubber);
  m.box(.138,-.379,.316,.099,.17,.144,0x464846);
  for(const side of [-1,1]){
    const at=x=>side*x;
    m.box(at(.454),1.52,.002,.367,.942,.02,black);
    m.box(at(1.293),1.52,.002,.233,.942,.024,black);
    m.box(at(1.398),1.346,-.016,.054,2.626,.056,steel,4);
    m.box(at(.392),1.086,.038,.05,2.137,.044,rubber);
    m.box(at(.326),1.53,.03,.105,.961,.041,steel,4);
    m.box(at(.483),1.378,.055,.023,.585,.029,steel,1);
    for(const y of [1.089,1.677])m.box(at(.483),y,.034,.052,.048,.064,steel,4);
    m.rod([at(.618),.975,.036],[at(1.121),1.77,.061],.013,rubber,0);
    m.rod([at(1.096),1.177,.034],[at(1.126),1.91,.038],.017,rubber,0);
    m.box(at(.617),.982,.047,.134,.058,.071,rubber);
    for(let i=0;i<4;i++)m.box(at(.858),2.252+i*.041,.025,.564,.017,.027,0x404648);
    for(const bottom of [.337,.787])m.box(at(1.032),bottom,.027,.576,.044,.034,steel,4);
    m.box(at(1.032),.56,.024,.56,.411,.039,black);
    const x=at(1.076);
    m.turn([[.122,.02],[.144,.04],[.147,.069],[.134,.078],[.116,.079],[.093,.052]],steel,1,20,[x,.562,0],[0,0,1]);
    m.rod([x,.562,.04],[x,.562,.056],.117,rubber,0,.117,20,true);
    m.box(at(.857),.556,.052,.078,.102,.04,steel,4);
    for(const y of [.237,.306,.375,.444])m.box(at(.567),y,.025,.203,.033,.025,black);
    m.wire([[at(.322),-.123,.04],[at(.368),-.587,.069],[at(.682),-.637,.067],[at(.822),-.235,.009]],.034,black,0);
    m.rod([at(.506),-.677,.072],[at(.61),-.67,.072],.048,steel,4);
    m.box(at(1.1),-.273,-.102,.59,.155,.17,rubber);
  }
  return m.geometry();
}

// A hot lens and a feathered corona in the same depth-tested draw. These
// never change the light list (which would recompile the city's materials).
function cabLenses(train){
  const n=96,rgba=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const r=Math.hypot(x+.5-n/2,y+.5-n/2)/(n/2);
    const alpha=r<.174?1:Math.exp(-5.8*r)*.94*Math.max(0,1-r);
    rgba.set([255,255,255,Math.round(255*alpha)],4*(y*n+x));
  }
  const map=new THREE.DataTexture(rgba,n,n);
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const material=new THREE.MeshBasicMaterial({map,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const lenses=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.23,1.23),material,4);
  lenses.name='Directional train lamps';train.add(lenses);
  ends.forEach((end,i)=>{
    const sign=i?1:-1;
    for(let k=0;k<2;k++)lenses.setMatrixAt(i*2+k,new THREE.Matrix4().makeRotationY(i?0:Math.PI)
      .setPosition(TRAIN_X+(k?1:-1)*1.076,.562,end+sign*.084));
  });
  const white=new THREE.Color(0xfff4d8),red=new THREE.Color(0xff2216);
  let previous=0;
  return {
    direction(sign){
      if(sign===previous)return;
      previous=sign;
      for(let i=0;i<4;i++)lenses.setColorAt(i,(i<2?-1:1)===sign?white:red);
      lenses.instanceColor.needsUpdate=true;
    },
    dispose(){material.dispose();map.dispose();}
  };
}

export function fitCabs(train,fittings,plaque){
  const shell=new THREE.InstancedMesh(cabShell(),fittings,2);
  shell.name='Train cab frames';
  ends.forEach((end,i)=>shell.setMatrixAt(i,new THREE.Matrix4().makeRotationY(i?0:Math.PI).setPosition(TRAIN_X,0,end)));
  train.add(shell);
  const lamps=cabLenses(train);
  const sign=plaque(train,TRAIN_X,2.302,ends[1]+.054,.573,.573,0,[[TRAIN_X,2.302,ends[0]-.054,Math.PI]]);
  let oldRoute;
  return {
    update(route,direction){
      lamps.direction(direction);
      if(route===oldRoute)return;
      oldRoute=route;
      sign('',{cab:true,routes:route?[route]:[]});
    },
    dispose:lamps.dispose
  };
}
