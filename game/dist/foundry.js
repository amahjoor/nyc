import {streetShadows} from './street-shadows.js';
import * as THREE from './vendor/three.module.min.js';
import { fitPlate } from './foundry-plate.js';
import { facadeFinish } from './facade-finish.js';
import { builder } from './metalwork.js';
import { streetClear } from './street-bays.js';

// One engaged column, looking out along +Z. The square plinth projects
// slightly below the measured wall to meet a sloping pavement. All lofts
// share the same casting, with separate tints and scales per installation.
const HEIGHT = 4.68;
export function ironColumn() {
  const m = builder();
  const body = 0xe7e5de, high = 0xfffdf6, low = 0xa89f90, dark = 0x857d73;
  function course(b,t,w,d,colour) {
    m.box(0,(b+t)*.5,(d-.01)*.5,w,t-b,d+.01,colour);
  }
  // Form a half round. Varying the radius along each arc cuts the flutes
  // and lets them feather out into a flat shaft just before the collars.
  function moulding(profile,colour,steps=16,flutes=0) {
    const loops = [];
    for (let i=0; i<=steps; i++) {
      const angle = Math.PI*(i/steps-.5);
      const groove = .5-.5*Math.cos(2*Math.PI*flutes*i/steps);
      loops.push(profile.map(([y,r,cut=0]) => {
        const radius = r-cut*groove;
        return [Math.sin(angle)*radius,y,Math.cos(angle)*radius-.003];
      }));
    }
    m.loft(loops,colour,0);
  }
  function beads(y,r,count,size) {
    for (let i=0; i<count; i++) {
      const angle = Math.PI*((i+.5)/count-.5);
      const bead = new THREE.SphereGeometry(size,6,4);
      m.add(bead.translate(Math.sin(angle)*r,y,Math.cos(angle)*r-.003),high);
    }
  }
  course(-.44,.014,.369,.168,low);
  course(.014,.063,.423,.202,dark);
  course(.063,.084,.412,.198,high);
  course(.084,.114,.394,.184,low);
  course(.114,.397,.362,.17,body);
  fitPlate(m);
  course(.397,.421,.392,.185,low);
  course(.421,.469,.414,.206,high);
  course(.469,.485,.4,.194,body);
  moulding([[.484,.189],[.506,.173],[.518,.144],[.544,.14]],low);
  moulding([[.535,.145],[.54,.181],[.562,.199],[.58,.198],[.601,.178],[.613,.154]],high);
  moulding([[.609,.159],[.624,.174],[.64,.174],[.653,.151]],body);
  moulding([[.65,.153],[.71,.162],[.734,.162,.011],[.792,.162,.015],
    [3.93,.145,.014],[3.968,.145,.009],[3.992,.145],[4.025,.148]],body,36,9);
  moulding([[4.02,.147],[4.029,.165],[4.048,.17],[4.063,.155],[4.067,.148]],high);
  moulding([[4.064,.146],[4.088,.138],[4.114,.141],[4.131,.157]],low);
  beads(4.093,.143,9,.016);
  moulding([[4.129,.156],[4.149,.171],[4.163,.168],[4.18,.146]],high);
  moulding([[4.175,.147],[4.223,.16,.015],[4.284,.173,.021],
    [4.344,.202,.032],[4.374,.216,.027],[4.402,.208,.012],[4.412,.201]],body,32,8);
  moulding([[4.41,.198],[4.423,.214],[4.449,.218],[4.471,.209]],high);
  moulding([[4.469,.206],[4.5,.177],[4.534,.192]],low);
  beads(4.502,.188,11,.018);
  course(4.532,4.561,.417,.216,body);
  course(4.561,4.586,.463,.224,high);
  course(4.586,4.635,.434,.208,low);
  course(4.635,HEIGHT,.48,.232,body);
  const geometry = m.geometry();
  geometry.name = 'Fluted half column, necking and bell capital';
  return geometry;
}

// Local origin is the centre of the escutcheon. Keep the rod long enough
// for a hand and leave a finger gap between the grip and the backplate.
export function brassPull() {
  const m = builder();
  const dark = 0x74502e, brass = 0xb08349, edge = 0xe0b777, grip = 0xc09053;
  m.box(0,0,.002,.057,.423,.006,dark,1);
  m.box(0,0,.006,.049,.414,.004,brass,1);
  m.box(0,0,.009,.039,.403,.003,0x8d693f,1);
  for (const side of [-1,1]) {
    const y = side*.15;
    m.turn([[.031,.007],[.031,.012],[.028,.014],[.026,.02],[.02,.023],[.015,.026],
      [.012,.034],[.012,.053],[.015,.061],[.016,.076]],brass,1,12,[0,y,0],[0,0,1]);
    m.turn([[.033,.011],[.032,.014],[.03,.016]],edge,1,12,[0,y,0],[0,0,1]);
    m.rod([0,.19*side,.009],[0,.19*side,.013],.0046,edge,1,.004,8,true);
    m.turn([[.015,-.01],[.022,-.006],[.023,.003],[.019,.009],[.016,.01]],edge,1,12,[0,y,.076]);
  }
  m.turn([[.003,-.193],[.012,-.189],[.016,-.182],[.018,-.17],[.017,-.137],
    [.013,-.129],[.013,.129],[.017,.137],[.018,.17],[.016,.182],[.012,.189],[.003,.193]],grip,1,14,[0,0,.076]);
  m.turn([[.013,-.118],[.016,-.095],[.016,.095],[.013,.118]],edge,1,14,[0,0,.076]);
  return m.geometry();
}

export function createFoundry() {
  let column, pull;
  const paint = facadeFinish(true);
  return {
    place(wall,{bay,bays,ground,shop,localX,enamel}) {
      const scale = shop ? Math.min(1,bay*.046/.18) : 1;
      const height = shop ? ground*.745 : ground-.22;
      const centres = [];
      for (let i=Math.max(1,Math.ceil(wall.from/bay)); i<Math.min(bays,wall.to/bay); i++) {
        const u = i*bay;
        if (streetClear(wall,u-.244*scale,u+.244*scale)) centres.push(localX(u));
      }
      if (!centres.length) return null;
      const mesh = new THREE.InstancedMesh(column ||= ironColumn(),paint,centres.length);
      mesh.name = 'Cast iron columns';
      streetShadows(mesh,.047);
      const pose = new THREE.Matrix4().makeScale(scale,height/HEIGHT,scale);
      const tone = shop && wall.seed <= 132 ? new THREE.Color(0x3a3833) : enamel;
      centres.forEach((x,i) => {
        mesh.setMatrixAt(i,pose.setPosition(x,0,0));
        mesh.setColorAt(i,tone);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    },
    pulls({middle,bay,depth,rise},localX) {
      const pair = new THREE.InstancedMesh(pull ||= brassPull(),paint,2);
      pair.name = 'Paired bronze door pulls';
      streetShadows(pair,.019);
      const pose = new THREE.Matrix4();
      for (const [i,side] of [[0,-1],[1,1]]) {
        pair.setMatrixAt(i,pose.makeTranslation(localX(middle+side*.037*bay),rise+1.12,depth+.001));
        pair.setColorAt(i,new THREE.Color(0xffffff));
      }
      pair.castShadow = pair.receiveShadow = true;
      return pair;
    },
    dispose() { column?.dispose(); pull?.dispose(); paint.dispose(); },
  };
}
