import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {snapToKerb} from './kerb-index.js';
import {propId} from './street-objects.js';
import {RAISED_LEVEL} from './subway-space.js';

const dark=0x263331,iron=0x3d514c,edge=0x536862,steel=0x939c99;
const beam=18,bearing=2.695;

// The structural steel is below the running surface. Both the rails and
// the train use the mapped centre line. Keep the walkways below the level
// of the side platform, including at the car doors.
function viaduct(){
  const m=builder();
  m.box(0,-1.377,0,5.874,.206,beam+.012,0x434741);
  m.box(0,-1.502,0,5.768,.052,beam+.012,dark);
  for(const side of [-1,1]){
    const x=side*2.837;
    m.box(x,-1.845,0,.102,1.01,beam,iron);
    m.box(x,-2.337,0,.381,.071,beam,dark);
    m.box(x,-2.275,0,.246,.063,beam,edge);
    m.box(x,-1.346,0,.297,.071,beam,edge);
    m.box(1.879*side,-1.807,0,.092,.606,beam,dark);
    m.box(1.879*side,-2.089,0,.296,.079,beam,iron);
    m.box(.744*side,-1.052,0,.092,.138,beam,0x535753);
    m.box(.744*side,-.983,0,.097,.036,beam,steel);
    m.box(1.451*side,-1.062,0,.141,.097,beam,0x888780);
    for(let i=0;i<6;i++){
      const z=i*3-7.5;
      m.box(x+side*.099,-1.823,z,.063,.908,.067,edge);
      m.box(x+side*.076,-1.819,z,.071,.88,.18,iron);
      for(const y of [-1.481,-2.147])m.rod([x+side*.105,y,z+.052],[x+side*.149,y,z+.052],.032,edge,0,.025,6,true);
    }
  }
  for(let i=0;i<24;i++)m.box(0,-1.196,i*.75-8.625,2.641,.155,.229,0x62584d);
  for(let i=0;i<6;i++){
    const z=i*3-7.5;
    m.box(0,-1.849,z,5.59,.702,.061,iron);
    m.box(0,-2.197,z,5.63,.053,.187,dark);
    for(const side of [-1,1]){
      m.box(1.187*side,-1.677,z,1.609,.061,.063,edge,0,0,side*.244);
      m.rod([side*2.34,-1.886,z-1.5],[side*2.34,-1.886,z+1.5],.076,0x222620,0,.076,7);
    }
  }
  return m.geometry();
}

// A cap spans between kerbs. The column shoe stays on the pavement and
// the brace terminates above the traffic envelope.
function crosshead(){
  const m=builder();
  m.box(0,.011,0,18.49,.661,.184,iron);
  for(const y of [-.324,.323])m.box(0,y,0,18.66,.069,.58,dark);
  for(let i=-5;i<=5;i++)m.box(i*1.78,0,0,.084,.602,.518,edge);
  for(const x of [-8.96,8.96]){
    m.box(x,-.326,0,.936,.143,.872,edge);
    m.box(x*.883,-.903,0,2.359,.192,.227,iron,0,0,-Math.sign(x)*.525);
    for(const z of [-.095,.095])m.box(x,-.062,z,.702,.603,.03,edge);
  }
  return m.geometry();
}

function upright(){
  const m=builder();
  m.box(0,.266,0,.801,.765,.86,0x736f66);
  m.box(0,.589,0,.763,.139,.761,0x262c29);
  m.box(0,3.729,0,.388,6.318,.39,iron);
  for(const side of [-1,1]){
    m.box(0,3.733,side*.21,.554,6.38,.063,edge);
    m.box(side*.205,3.733,0,.052,6.202,.069,0x526963);
    for(const y of [.803,1.17,3.864,4.095,6.31,6.539]){
      m.box(0,y,side*.247,.533,.127,.061,iron);
      for(const x of [-.181,.181])m.rod([x,y,side*.261],[x,y,side*.312],.032,edge,0,.024,6,true);
    }
    m.box(side*.266,6.616,0,.089,.683,.49,iron,0,0,-side*.23);
  }
  m.box(0,6.941,0,.738,.208,.75,dark);
  m.box(0,7.019,0,.932,.066,.873,edge);
  return m.geometry();
}

function spanFinish(){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.739,metalness:.21});
  // Cut both edges to the angle bisector. Adjacent curved spans share
  // the same seam, including the outer girder almost 3 m off centre.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 bevel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.z+=position.x*mix(bevel.x,bevel.y,position.z/${beam.toFixed(1)}+.5);
    `);
  };
  mat.customProgramCacheKey=()=> 'elevated track mitres';
  return mat;
}

function base(kerbs,span,side,c,s,portals){
  const nx=side*c,nz=-side*s;
  const curb=snapToKerb(kerbs,span.x+nx*8.25,span.z+nz*8.25,6.5,e=>e.nx*nx+e.nz*nz<-.91);
  if(!curb || Math.min(curb.before,curb.after)<2.35)return;
  const x=curb.x-curb.nx*.61,z=curb.z-curb.nz*.61;
  const dx=x-span.x,dz=z-span.z;
  if(dx*nx+dz*nz<4.18 || Math.abs(dx*s+dz*c)>1.81)return;
  if(portals.some(p=>Math.hypot(p.x-x,p.z-z)<3.28))return;
  return {x,z};
}

export function viaductView(parent,physics,heightAt){
  const metal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.724,metalness:.137});
  const matrix=new THREE.Matrix4();
  const group=new THREE.Group();group.name='Elevated rail structure';parent.add(group);
  const surface=spanFinish();
  let deck,caps,posts,seams;
  function batch(geometry,material,count,name){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.name=name;mesh.count=0;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }
  function allocate(size){
    release();
    const capacity=Math.max(32,Math.ceil(size/32)*32);
    deck=batch(viaduct(),surface,capacity,'Elevated spans');
    seams=new THREE.InstancedBufferAttribute(new Float32Array(2*capacity),2);
    deck.geometry.setAttribute('bevel',seams);
    caps=batch(crosshead(),metal,capacity,'Crossheads');
    posts=batch(upright(),metal,2*capacity,'Kerbside piers');
  }
  function release(){
    for(const mesh of [deck,caps,posts])if(mesh){
      group.remove(mesh);mesh.dispose();mesh.geometry.dispose();
    }
  }
  function update(spans,kerbs,portals){
    if(!deck || spans.length>deck.instanceMatrix.count)allocate(spans.length);
    deck.count=caps.count=posts.count=0;
    const bodies=[];
    const levels=new Map();
    function elevation(platform){
      if(!levels.has(platform))levels.set(platform,heightAt(platform.x,platform.z)+RAISED_LEVEL);
      return levels.get(platform);
    }
    for(const span of spans){
      const {x,z,left,right,link,start,end}=span;
      const dx=right.x-left.x,dz=right.z-left.z,length=Math.hypot(dx,dz);
      if(length<.1)continue;
      const c=dz/length,s=dx/length;
      const y0=elevation(link.a),dy=elevation(link.b)-y0;
      const y=y0+(start+end)*.5*dy,dySpan=(end-start)*dy;
      matrix.set(c,0,dx/beam,x, 0,1,dySpan/beam,y, -s,0,dz/beam,z, 0,0,0,1);
      seams.setXY(deck.count,span.near*beam/length,span.far*beam/length);
      deck.setMatrixAt(deck.count++,matrix);
      if(!kerbs)continue;
      const a=base(kerbs,span,-1,c,s,portals),b=base(kerbs,span,1,c,s,portals);
      if(!a || !b)continue;
      const width=Math.hypot(b.x-a.x,b.z-a.z);
      const bottom=y-bearing-.357;
      const ha=heightAt(a.x,a.z),hb=heightAt(b.x,b.z);
      if(bottom-Math.max(ha,hb)<5.31)continue;
      const angle=Math.atan2(a.z-b.z,b.x-a.x);
      matrix.makeRotationY(angle).scale(scale.set(width/18,1,1)).setPosition((a.x+b.x)/2,y-bearing,(a.z+b.z)/2);
      caps.setMatrixAt(caps.count++,matrix);
      for(const point of [a,b]){
        const {x,z}=point,y=point===a?ha:hb,h=bottom-y;
        matrix.makeRotationY(angle).scale(scale.set(1,h/7.04,1)).setPosition(x,y,z);
        posts.setMatrixAt(posts.count++,matrix);
        bodies.push({id:propId('pier',x,z),fixed:true,x,y,z,radius:.396,height:h});
      }
    }
    physics?.replace('pier',bodies);
    seams.needsUpdate=true;
    for(const mesh of [deck,caps,posts]){
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.boundingSphere=null;
    }
  }
  const scale=new THREE.Vector3();
  return {update,dispose(){
    release();group.removeFromParent();surface.dispose();metal.dispose();physics?.replace('pier',[]);
  }};
}
