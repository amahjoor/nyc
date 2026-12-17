import * as THREE from './vendor/three.module.min.js';
import {Parts,createTransportModel} from './transport-models.js';
import {TRANSPORT} from './transport-catalog.js';
import {KIT,dress,seeded} from './crowd.js';
import {LANDINGS,BOATS,deckPoint,deckHeight} from './harbor-route.js';
import {riderSeats,HARBOR_SEATS} from './harbor-service.js';

const blue=0x14354b,paint=0xf4efdb,sea=0x108c9a,concrete=0x84989c,steel=0xb7c3c9;
const caution=0xffbb35,dark=0x253036,orange=0xeb5517;
const top=deckHeight(0),distance=(p,b)=>Math.hypot(p.x-b.x,p.z-b.z);
const planks=[0x5f6f73,0x687b7e,0x647477];

function rescue(p,x,y,z){
  p.add(new THREE.TorusGeometry(.28,.073,10,28),orange,[x,y,z]);
  for(const side of [-1,1]){
    p.box([x+.28*side,y,z],[.145,.079,.152],paint);
    p.box([x,y+.28*side,z],[.079,.145,.152],paint);
  }
}

function observationDeck(){
  const p=new Parts(createTransportModel('ferry'));
  // A foredeck spans the two pontoons. Keep the rubbing strake clear
  // of the painted top of each hull at the bow.
  for(const d of [-1,1]){
    p.box([d*2.33,1.279,9.8],[2.26,.21,3.35],paint);
    p.rod([d*3.38,1.41,8.21],[d*3.38,1.41,11.29],.062,steel);
    p.rod([d*3.38,2.28,8.21],[d*3.38,2.28,11.29],.052,steel);
    p.rod([d*3.38,2.28,11.29],[d*1.28,2.28,11.29],.043,steel);
    for(const z of [8.34,9.78,11.29])p.rod([d*3.38,1.35,z],[d*3.38,2.28,z],.035,steel);
    p.rod([d*1.28,1.32,11.29],[d*1.28,2.28,11.29],.035,steel);
    p.box([d*2.31,1.39,10.24],[.97,.08,1.2],concrete);
    p.box([d*2.31,1.434,10.24],[.85,.017,1.07],dark);
  }
  // The stairs follow the same rise as the passenger's feet.
  for(let i=0;i<13;i++){
    const z=-12.05+(i+.5)*3.3/13,h=deckHeight(z)-1.23;
    p.box([0,1.23+h/2,z],[1.66,h,.256],concrete);
    p.box([0,1.23+h,z-.103],[1.64,.018,.048],i===0 || i===12?caution:steel);
  }
  for(let k=0;k<24;k++){
    p.box([0,top-.007,-8.625+k*.45],[6.73,.028,.446],planks[k%3]);
  }
  // The lower cabin has a watertight door on both sides of the stairs.
  for(const d of [-1,1]){
    p.box([d*2.03,2.36,-8.73],[1.09,2.11,.09],steel);
    p.box([d*2.03,2.34,-8.79],[.95,1.96,.058],paint);
    p.box([d*2.03,2.67,-8.824],[.72,.69,.045],0x35556c,null,'glass');
    p.rod([d*1.71,2.19,-8.88],[d*1.9,2.19,-8.88],.026,dark);
    for(const x of [.84,3.56]){
      const a=x*d;
      p.rod([a,1.24,-12],[a,2.24,-12],.033,steel);
      p.rod([a,1.24,-9.15],[a,x<1?4.36:2.24,-9.15],.035,steel);
      p.rod([a,2.24,-12],[a,x<1?4.62:2.24,-8.75],.041,steel);
    }
    p.rod([d*.84,top,-8.73],[d*.84,top+1,-8.73],.035,steel);
    for(let i=1;i<=3;i++)p.rod([d*.84,top+i*.32,-8.73],[d*3.38,top+i*.32,-8.73],.026,paint);
    for(let i=0;i<13;i++)p.rod([d*3.38,top,-8.6+i*.86],[d*3.38,top+1.04,-8.6+i*.86],.018,paint);
    p.rod([d*3.38,top+1.04,-8.7],[d*3.38,top+1.04,1.98],.04,steel);
    p.box([d*3.38,top+.056,-3.4],[.086,.134,10.84],blue);
    rescue(p,d*2.65,top+.59,-8.63);
    p.box([d*2.33,top+1.73,4.02],[.14,.12,.35],d<0?0x32e88a:0xff4b38,null,'lamp');
    p.box([d*1.75,1.45,-12.25],[1.53,.49,.39],blue);
    for(const x of [1.45,2.36]){
      p.rod([d*x,1.67,-12.26],[d*x,1.82,-12.26],.088,dark);
      p.rod([d*x,1.82,-12.26],[d*x,1.854,-12.26],.121,dark);
    }
    for(const z of [1.8,3.15])p.box([d*3,top+.44,z],[.045,.86,2.25],paint);
  }
  p.box([0,top+.75,1.89],[2.21,1.5,.14],blue);
  p.box([0,top+1.045,1.806],[1.96,.57,.036],0x456878,null,'glass');
  p.lettering('HARBOR LINE',[0,top+.38,1.81],1.84,.27,Math.PI,'#14354b','#fff7de');
  for(const seat of HARBOR_SEATS){
    const x=Math.sign(seat.x)*1.68;
    for(const d of [-.54,.54]){
      p.box([x+d,top+.185,seat.z],[.07,.42,.33],steel);
      p.rod([x+d,top+.28,seat.z-.105],[x+d,top+.88,seat.z-.245],.026,steel);
    }
    p.rod([x-.57,top+.88,seat.z-.245],[x+.57,top+.88,seat.z-.245],.031,steel);
    p.box([x,top+.708,seat.z-.255],[1.51,.08,.032],sea);
  }
  return p.finish();
}

function gangway(){
  const p=new Parts();
  for(let i=0;i<22;i++)p.box([0,-.05,(i+.5)*.19],[1.7,.1,.187],i===0||i===21?caution:i%2?steel:concrete);
  for(const d of [-1,1]){
    for(const h of [.14,.44,1])p.rod([d*.85,h,0],[d*.85,h,4.16],.034,h===1?caution:steel);
    for(const z of [0,1.39,2.78,4.16])p.rod([d*.85,-.08,z],[d*.85,1,z],.037,dark);
  }
  const mesh=p.finish();mesh.name='Retractable gangway';return mesh;
}

function landing(stop){
  const p=new Parts(),x=2.64;
  for(const d of [-1,1]){
    const side=d*3.91;
    for(const z of [1.75,5.12]){
      p.rod([side,-7,z],[side,.61,z],.245,dark);
      p.rod([side,.61,z],[side,.65,z],.248,steel);
      p.rod([side,.47,z],[side,.54,z],.249,caution);
      p.rod([side-.23*d,-2,z],[side-.23*d,.27,z],.16,0x181e24);
    }
    p.box([d*3.27,.044,-.49],[4.42,.087,.37],caution);
    for(let i=0;i<8;i++)p.box([d*(1.47+i*.49),.092,-.49],[.128,.012,.36],dark,[0,.42,0]);
    for(const a of [1.03,2.64,4.19,5.38])p.rod([a*d,0,-.53],[a*d,1.04,-.53],.051,blue);
    for(const h of [.57,1.05])p.rod([1.03*d,h,-.53],[5.38*d,h,-.53],.044,blue);
    p.box([d*.94,.054,-1.43],[.073,.054,2.18],sea);
    p.rod([d*1.02,0,-1.78],[d*1.02,1.15,-1.78],.081,dark);
    p.box([d*1.02,1.165,-1.78],[.194,.113,.201],0xaeffdc,null,'lamp');
  }
  rescue(p,-2.5,.61,-.625);
  for(const a of [x-1.21,x+1.21])p.rod([a,.03,-1.12],[a,2.85,-1.12],.064,blue);
  p.box([x,2,-1.12],[2.78,1.63,.116],blue);
  p.box([x,2.78,-1.12],[2.82,.08,.151],sea);
  p.box([x,1.25,-1.12],[2.79,.133,.142],caution);
  p.box([x,2.83,-1.13],[2.86,.058,.26],steel);
  p.box([x,2.8,-1.206],[2.54,.02,.052],0xfff4d1,null,'lamp');
  for(const d of [-1,1]){
    const y=d<0?Math.PI:0,z=-1.12+d*.061;
    p.lettering('HARBOR LINE',[x,2.53,z],2.36,.33,y,'#14354b','#83e6db');
    p.lettering(stop.name.toUpperCase(),[x,2.075,z],2.56,.466,y,'#14354b','#fffbef');
    p.lettering('LIBERTY   •   ELLIS   •   BATTERY',[x,1.58,z],2.43,.232,y,'#14354b','#ffce65');
  }
  const mesh=p.finish();mesh.name=stop.name+' ferry landing';
  const ramp=gangway();mesh.add(ramp);
  mesh.position.set(stop.edge.x,0,stop.edge.z);mesh.rotation.y=stop.angle;
  return {stop,mesh,ramp};
}

function passengers(index){
  return riderSeats(index).map((seat,i)=>{
    const random=seeded(56817+index*983+i*791);
    const look=dress(['visitor','casual','office','athletic'][(i+index)%4],random);
    look.kit&=~(KIT.backpack|KIT.bag);
    return {look,seat:{...seat,weight:1,progress:1},onTransport:true,sitting:true,
      ferryPassenger:true,idlePhase:random()*4,stride:0,phase:random()*6};
  });
}

export function createHarborScene(scene,service){
  const group=new THREE.Group();group.name='Harbor Line';scene.add(group);
  const piers=new Map(),boats=new Map(),actors=[];
  let template,nearest;
  return {group,actors,
    update(focus,shown){
      actors.length=0;group.visible=shown;nearest=null;
      if(!shown)return;
      const now=service.now(),aboard=service.ride?.ship;
      for(const stop of LANDINGS){
        let place=piers.get(stop);
        if(distance(focus,stop.board)>520){
          if(place)place.mesh.visible=false;
          continue;
        }
        if(!place){place=landing(stop);piers.set(stop,place);group.add(place.mesh);}
        place.mesh.position.y=service.pierHeight(stop);
        place.mesh.visible=true;
        place.ramp.visible=false;
      }
      for(let i=0;i<BOATS;i++){
        const ship=aboard?.index===i?aboard:service.shipAt(i,now);
        const dist=distance(focus,ship);
        let boat=boats.get(i);
        if(!nearest || dist<nearest.distance)nearest={ship,distance:dist};
        if(dist>1550 && ship!==aboard){
          if(boat)boat.mesh.visible=false;
          continue;
        }
        if(!boat){
          template??=observationDeck();
          const mesh=template.clone();
          mesh.name='Harbor Line '+(i+1);
          boat={mesh,riders:passengers(i)};boats.set(i,boat);group.add(mesh);
        }
        boat.mesh.visible=true;
        boat.mesh.position.set(ship.x,ship.y,ship.z);
        boat.mesh.rotation.y=ship.angle;
        if(ship.at && piers.get(ship.at)?.mesh.visible){
          const {mesh,ramp}=piers.get(ship.at),dy=mesh.position.y-ship.y-1.23;
          ramp.visible=true;ramp.position.set(0,.02,-.4);
          ramp.rotation.x=Math.atan2(dy,4.15);
          ramp.scale.z=Math.hypot(4.15,dy)/4.18;
        }
        if(dist<98)for(const a of boat.riders){
          const local=a.seat;
          Object.assign(a,deckPoint(ship,local.x,local.z),{heading:ship.angle,y:ship.y+top,time:now+a.idlePhase});
          actors.push(a);
        }
      }
    },
    get nearest(){return nearest;},
    wake(){
      const vessel=service.ride?.ship || (nearest?.distance<240 && Math.abs(nearest.ship.speed)>1?nearest.ship:null);
      return vessel?{...vessel,spec:TRANSPORT.ferry}:null;
    },
  };
}
