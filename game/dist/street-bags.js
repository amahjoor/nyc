import * as THREE from './vendor/three.module.min.js';
import { KIT } from './human-cast.js';
import { shareUniforms } from './gfx-common.js';

const ink=0x212329,graphite=0x353842,brass=0xc79761,steel=0xa8aba7,leather=0x814d34;
const canvas=[0x30483f,0x2b3345,0x343032,0x755043,0x4f5254,0x7a3431,0x937148,0x23232b];
const twill=[0x302929,0x443b35,0x624431,0x525742,0x232935,0x283f43,0x783e36,0x434241];
const tau=2*Math.PI;
const rounded=n=>Math.sign(n)*Math.pow(Math.abs(n),.47);

// One folded shell, fastenings and pockets per pattern, shared by the
// street. The back panel sits against the worker's measured shoulder plane.
export function bagGeometry(sling=false){
  const p=[],c=[],finish=[],index=[],tint=new THREE.Color();
  function vertex(x,y,z,color,dye=0,metal=0){
    p.push(x,y,z);
    tint.setHex(color);
    c.push(tint.r,tint.g,tint.b);
    finish.push(dye,metal);
  }
  function shell(x,y,z,w,h,d,color,dye=0,segments=16,shape=0){
    const rings=[[-1,.28],[-.975,.83],[-.875,.97],[-.52,1],[.12,.99],[.57,.96],[.84,.9],[.962,.747],[1,.29]];
    const start=p.length/3;
    for(const [j,[b,s]] of rings.entries()){
      for(let i=0;i<segments;i++){
        const angle=tau*i/segments;
        const fold=1+shape*.027*Math.sin(3*angle+j*1.42);
        const rx=s*rounded(Math.sin(angle))*fold*(1-shape*b*.048);
        const rz=s*rounded(Math.cos(angle))*fold;
        vertex(x+rx*w,y+b*h,z-rz*d+shape*.006*b,color,dye);
        if(j){
          const a=start+(j-1)*segments+i,k=start+(j-1)*segments+(i+1)%segments;
          index.push(a,a+segments,k+segments,k+segments,k,a);
        }
      }
    }
    const b=start+segments*(rings.length-1);
    for(let i=1;i<segments-1;i++)index.push(start,start+i,start+i+1,b,b+i+1,b+i);
  }
  function tube(path,r,color,n=4,metal=0){
    const start=p.length/3;
    const axis=new THREE.Vector3(),u=new THREE.Vector3(),v=new THREE.Vector3();
    for(let j=0;j<path.length;j++){
      const a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)];
      axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      if(!j)u.set(0,Math.abs(axis.z)>.9?1:0,Math.abs(axis.z)>.9?0:1);
      v.crossVectors(axis,u).normalize();
      u.crossVectors(v,axis);
      const [x,y,z]=path[j];
      for(let i=0;i<n;i++){
        const s=Math.sin(tau*i/n)*r,t=Math.cos(tau*i/n)*r;
        vertex(x+u.x*t+v.x*s,y+u.y*t+v.y*s,z+u.z*t+v.z*s,color,0,metal);
        if(j){
          const f=start+(j-1)*n+i,k=start+(j-1)*n+(i+1)%n;
          index.push(f,k,k+n,k+n,f+n,f);
        }
      }
    }
  }
  const plate=(x,y,z,w,h,color,metal=0)=>{
    const a=p.length/3;
    for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]])vertex(x+u*w,y+v*h,z,color,0,metal);
    index.push(a,a+1,a+2,a+2,a+3,a);
  };
  function buckle(x,y,z,w,h){
    tube([[x-w,y-h,z],[x-w,y+h,z],[x+w,y+h,z],[x+w,y-h,z],[x-w,y-h,z]],.0024,steel,4,.92);
    tube([[x-w,y,z-.001],[x+w,y,z-.001]],.002,brass,4,.9);
  }
  function label(x,y,z){
    plate(x,y,z,.031,.019,0xab7953);
    plate(x,y,z-.0006,.028,.016,0x82533c);
    // A debossed bridge and a line of cream selvage.
    tube([[x-.017,y-.004,z-.001],[x-.01,y+.007,z-.001],[x,y-.004,z-.001],
          [x+.011,y+.008,z-.001],[x+.017,y-.004,z-.001]],.0016,0xe3b579);
    plate(x,y-.01,z-.001,.017,.001,0xf0ca91);
  }
  if(sling){
    shell(0,-.224,-.047,.186,.127,.057,0xc3c1b8,1,16,1);
    shell(0,-.24,-.09,.174,.096,.034,0xd8d3c8,1,16,1);
    shell(0,-.185,-.113,.178,.088,.019,0xf9f6f3,1,16,.7);
    tube([[-.17,-.21,-.12],[-.16,-.25,-.124],[-.13,-.269,-.123],
      [.03,-.273,-.12],[.126,-.269,-.121],[.165,-.251,-.121],[.17,-.22,-.12]],.004,leather);
    for(const side of [-1,1]){
      const x=side*.096;
      plate(x,-.276,-.133,.013,.043,leather);
      plate(x,-.308,-.1337,.009,.009,0x58372e);
      buckle(x,-.275,-.137,.014,.01);
      tube([[x,-.311,-.135],[x,-.303,-.135]],.0032,brass,6,.85);
    }
    label(0,-.202,-.134);
  }else{
    shell(0,-.181,-.064,.151,.211,.085,0xfaf8f6,1,20,1);
    shell(0,-.357,-.071,.157,.047,.084,0x332d2a,0,16,.4);
    shell(0,-.294,-.161,.126,.082,.042,0xebe6df,1,16,.74);
    const seam=[];
    for(const side of [-1,1]){
      const arc=[];
      for(let j=3;j<=7;j++){
        const at=(j*20+(side<0?15:5))*3;
        arc.push([p[at]+side*.002,p[at+1],p[at+2]-.015]);
      }
      if(side<0)seam.push(...arc,[-.06,.029,-.066],[0,.036,-.064],[.06,.029,-.066]);
      else seam.push(...arc.reverse());
    }
    tube(seam,.004,ink,5);
    tube([[-.053,.013,-.041],[-.042,.048,-.033],[-.025,.063,-.03],[.025,.063,-.03],
      [.042,.048,-.033],[.053,.013,-.041]],.009,graphite,6);
    label(0,-.104,-.149);
    const zip=[[-.118,-.265,-.19],[-.091,-.254,-.198],[-.045,-.253,-.202],[.03,-.255,-.201],
      [.093,-.255,-.196],[.117,-.264,-.19]];
    tube(zip,.0045,ink,5);
    tube(zip.map(([x,y,z])=>[x,y+.001,z-.004]),.0012,steel,4,.68);
    buckle(.081,-.264,-.208,.004,.009);
    tube([[.08,-.27,-.209],[.067,-.303,-.207]],.0045,leather);
    for(const side of [-1,1]){
      const x=side*.142;
      shell(x,-.275,-.065,.028,.078,.067,0x34383b,0,10);
      tube([[x,-.201,-.121],[side*.165,-.204,-.093],[side*.166,-.202,-.041],[x,-.202,-.011]],.004,ink);
    }
    // The metal flask is held below the elastic lip of the side pocket.
    const x=.158;
    tube([[x,-.24,-.069],[x,-.141,-.069]],.025,0x8c9ca1,10,.78);
    tube([[x,-.145,-.069],[x,-.123,-.069]],.022,graphite,10);
    shell(x,-.124,-.069,.021,.004,.021,ink,0,8);
    plate(-.087,-.295,-.205,.006,.014,0x9f4224);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  g.setAttribute('trim',new THREE.Float32BufferAttribute(finish,2));
  g.setIndex(index);
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

function bagMaterial(){
  const mat=new THREE.MeshStandardMaterial({roughness:.78,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    const vars='varying vec3 vWeave; varying float vHardware;\n';
    shader.vertexShader=vars+'attribute vec3 bagShade; attribute vec2 trim;\n'+shader.vertexShader
      .replace('#include <color_vertex>',`
        #include <color_vertex>
        vColor.rgb*=mix(vec3(1.),bagShade,trim.x);
        vWeave=position;
        vHardware=trim.y;
      `);
    shader.fragmentShader=vars+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float nap=texture2D(uNycNoise,vec2(vWeave.x+.81*vWeave.z,vWeave.y)*1.85).g;
        diffuseColor.rgb*=mix(.88+.24*nap,1.,vHardware);
        roughnessFactor=mix(.79+.08*(nap-.5),.31,vHardware);
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=.69*vHardware;
      `);
  };
  shareUniforms(mat);
  return mat;
}

function send(attribute,count){
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0,count*attribute.itemSize);
  attribute.needsUpdate=true;
}

// A single small dynamic mesh for the harnesses that are actually worn.
// Piping shares the ribbon topology to keep the edges stable in motion.
const levels=[-1,-.88,-.73,.73,.88,1],row=levels.length,rows=17;
const ridge=[0,.002,.0026,.0026,.002,0],dyes=[.45,.94,1.54,1.54,.94,.45];
function webbing(capacity){
  const n=capacity*2*rows*row;
  const g=new THREE.BufferGeometry(),indices=[];
  const buffer=key=>{
    const attr=new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(key,attr);
    return attr;
  };
  const position=buffer('position'),normal=buffer('normal'),color=buffer('color');
  for(let i=0;i<n;i++){
    if(i%row===row-1 || (Math.floor(i/row)%rows===rows-1))continue;
    indices.push(i,i+row,i+1,i+row,i+row+1,i+1);
  }
  g.setIndex(indices);g.setDrawRange(0,0);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88});
  shareUniforms(material);
  const mesh=new THREE.Mesh(g,material);
  mesh.name='Shoulder webbing';
  mesh.matrixAutoUpdate=false;
  mesh.frustumCulled=false;
  mesh.receiveShadow=true;
  const path=Array.from({length:rows},()=>new THREE.Vector3());
  const tangent=new THREE.Vector3(),across=new THREE.Vector3(),out=new THREE.Vector3(),base=new THREE.Color();
  let count=0;
  return {
    mesh,path,
    begin(){count=0;},
    draw(side,x,y,size,sling){
      base.setHex(sling?0x302923:0x25262c);
      for(let j=0;j<rows;j++){
        tangent.subVectors(path[Math.min(j+1,rows-1)],path[Math.max(j-1,0)]).normalize();
        // Twist from the top of the shoulder into the underarm.
        const turn=Math.max(0,Math.min(1,(j-11)/3))*side;
        across.copy(x).multiplyScalar(1-Math.abs(turn)).addScaledVector(y,turn);
        across.addScaledVector(tangent,-tangent.dot(across)).normalize();
        out.crossVectors(tangent,across).normalize();
        const width=size*(sling?.019:j<11?.025:j===11?.021:.014);
        const v=path[j];
        for(let k=0;k<row;k++){
          const w=width*levels[k],h=ridge[k]*size;
          position.setXYZ(count,v.x+across.x*w+out.x*h,v.y+across.y*w+out.y*h,v.z+across.z*w+out.z*h);
          normal.setXYZ(count,out.x,out.y,out.z);
          const shade=dyes[k]*(j===11?2.4:1);
          color.setXYZ(count,base.r*shade,base.g*shade,base.b*shade);
          count++;
        }
      }
    },
    end(){
      mesh.visible=count>0;
      g.setDrawRange(0,count/(rows*row)*(rows-1)*(row-1)*6);
      if(count)for(const attr of [position,normal,color])send(attr,count);
    },
    dispose(){mesh.removeFromParent();g.dispose();material.dispose();}
  };
}

// A short, heavily damped response to the motion of the actual shoulders.
// No running clock moves a pack while its wearer is still. Discard old
// momentum when the actor comes back into view or changes location.
export function bagMotion(state,at,right,now){
  const dt=now-state?.time;
  if(dt===0)return state;
  if(!state || !(dt>0 && dt<.24) || state.position.distanceToSquared(at)>1){
    return {time:now,position:at.clone(),speed:0,tilt:0,rate:0};
  }
  const speed=((at.x-state.position.x)*right.x+(at.z-state.position.z)*right.z)/dt;
  const acceleration=Math.min(9,Math.max(-9,(speed-state.speed)/dt));
  const target=-.009*acceleration,wt=13*dt;
  state.rate=(state.rate+13*wt*(target-state.tilt))/(1+wt*(1.29+wt));
  state.tilt+=state.rate*dt;
  state.speed=speed;
  state.time=now;
  state.position.copy(at);
  return state;
}

export function streetBags(capacity){
  const material=bagMaterial(),straps=webbing(capacity),group=new THREE.Group();
  const patterns=[false,true].map(sling=>{
    const g=bagGeometry(sling),shades=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    g.setAttribute('bagShade',shades.setUsage(THREE.DynamicDrawUsage));
    const mesh=new THREE.InstancedMesh(g,material,capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count=0;
    mesh.name=sling?'Courier bags':'Canvas daypacks';
    mesh.matrixAutoUpdate=false;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    return {mesh,shades};
  });
  group.name='Street bags';
  group.matrixAutoUpdate=false;
  group.add(straps.mesh);
  const x=new THREE.Vector3(),y=new THREE.Vector3(),z=new THREE.Vector3(),base=new THREE.Vector3();
  const transform=new THREE.Matrix4(),turn=new THREE.Matrix4(),size=new THREE.Vector3(),color=new THREE.Color();
  const motions=new WeakMap(),joint=new THREE.Vector3();
  let count=0;
  return {
    group,
    begin(){
      for(const {mesh} of patterns)mesh.count=0;
      count=0;
      straps.begin();
    },
    add(actor,look,fit,to,at,skinPoint,time,room){
      if(count>=capacity || !fit || !actor || actor.vehicleSeat || actor.busPassenger ||
         actor.player || actor.serviceOwner || actor.onTransport || actor.sitting || actor.preparation)return;
      if(!(look.kit&(KIT.backpack|KIT.bag)))return;
      const sling=!(look.kit&KIT.backpack);
      const {mesh,shades}=patterns[Number(sling)],palette=sling?twill:canvas;
      const i=mesh.count++,path=straps.path;
      count++;
      const sample=(p,out)=>skinPoint(to,at,fit.chest,p,out);
      sample(fit.base,base);
      sample(fit.left,x).sub(base);
      sample(fit.up,y).sub(base);
      const scale=Math.max(.01,x.length()/.3);
      x.normalize();
      z.crossVectors(x,y).normalize();
      y.crossVectors(z,x).normalize();
      const motion=bagMotion(motions.get(actor),base,x,time);
      motions.set(actor,motion);
      transform.makeBasis(x,y,z).multiply(turn.makeRotationZ((sling?-.205:0)+motion.tilt))
        .scale(size.setScalar(scale)).setPosition(base);
      mesh.setMatrixAt(i,transform);
      const hash=Math.imul(Math.round(look.height*100000)^look.member,0x3e2fba1d)>>>0;
      color.setHex(palette[(hash>>>8)%palette.length]);
      if(room>=0)color.multiplyScalar(.88);
      shades.setXYZ(i,color.r,color.g,color.b);
      function strap(points,side){
        path[0].set(sling?-.161:.091*side,sling?-.153:-.044,-.038).applyMatrix4(transform);
        const arc=fit.joints[sling||side<0?0:1];
        for(let j=0;j<points.length;j++){
          const knots=arc[j],v=path[j+1];
          if(!knots){sample(points[j],v);continue;}
          v.set(0,0,0);
          for(const [bone,w] of knots){
            skinPoint(to,at,bone,points[j],joint);
            v.addScaledVector(joint,w);
          }
        }
        path[rows-1].set(sling?.161:.121*side,sling?-.238:-.303,-.043).applyMatrix4(transform);
        straps.draw(side,x,y,scale,sling);
      }
      if(sling)strap(fit.sling,1);
      else{
        strap(fit.harness[0],-1);
        strap(fit.harness[1],1);
      }
      return sling?2:1;
    },
    end(){
      straps.end();
      for(const {mesh,shades} of patterns){
        mesh.visible=mesh.count>0;
        if(!mesh.visible)continue;
        send(mesh.instanceMatrix,mesh.count);
        send(shades,mesh.count);
        mesh.computeBoundingSphere();
      }
    },
    dispose(){
      straps.dispose();
      for(const {mesh} of patterns){mesh.dispose();mesh.geometry.dispose();}
      material.dispose();group.removeFromParent();
    }
  };
}
