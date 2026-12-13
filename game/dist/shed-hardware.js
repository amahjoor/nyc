import * as THREE from './vendor/three.module.min.js';
import { shareUniforms } from './gfx-common.js';

// The original instance matrix keeps its ground contact and dimensions.
// Local metres let the sheet joins, screws and worn edges keep the same
// size on every block, even on parapets running the length of a warehouse.
export function shedPaint(){
  const mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.73,metalness:.085});
  mat.name='Sidewalk shed plywood and steel';
  mat.customProgramCacheKey=()=> 'shed-plywood';
  mat.onBeforeCompile=shader=>{
    const vars='varying vec3 shedSize,shedPoint; varying float shedOut;\n';
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      shedSize=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      shedPoint=(position+.5)*shedSize;
      shedOut=instanceMatrix[3].x*.34+instanceMatrix[3].z;
    `);
    shader.fragmentShader=vars+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 s=shedSize,q=shedPoint;
      float metal=0.;
      vec3 wash=vec3(0.);
      if(s.y>1.05 && max(s.x,s.z)>1.){
        // Hunter green paint on long sheets, worn back to the timber.
        vec2 uv=vec2(s.x>s.z?q.x:q.z,q.y);
        vec4 n=texture2D(uNycNoise,(uv+vec2(shedOut,0.))*vec2(.36,1.97));
        vec2 edge=abs(fract(uv/vec2(2.44,1.15)+.5)-.5)*vec2(2.44,1.15);
        float seam=min(edge.x,edge.y);
        float gouge=(1.-smoothstep(.0,.076,seam))*smoothstep(.51,.81,n.b*.62+n.g*.38);
        vec2 pins=vec2(edge.x-.042,abs(fract((uv.y-.06)/.343+.5)-.5)*.343);
        float screw=1.-smoothstep(.005,.015+fwidth(uv.x)*.48,length(pins));
        float grain=.78+.31*n.g+.24*n.a;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.25,.11),gouge*.71);
        diffuseColor.rgb*=grain*(.45+.55*smoothstep(.0,.012,seam));
        diffuseColor.rgb+=.23*screw;
      }else if(s.y<.14 && s.x>1.){
        // Long timber boards, end grain, and the cool reflected work light.
        vec4 n=texture2D(uNycNoise,q.xz*vec2(3.,.37));
        float board=abs(fract(q.x/.20+.5)-.5);
        float joint=1.-smoothstep(.0,.033+fwidth(q.x),board);
        float edge=smoothstep(0.,.34,min(q.x,s.x-q.x));
        float grain=.68+.47*n.b+.14*n.a-.15*cos(floor(q.x/.2)*.84);
        diffuseColor.rgb*=grain*(1.-.62*joint)*(.53+.47*edge);
        float stripe=exp(-4.7*abs(q.x-s.x*.5));
        wash=diffuseColor.rgb*stripe*vec3(.49,.56,.58);
      }else{
        // Galvanised steel and the adjustable foot of each upright.
        metal=.55;
        vec4 n=texture2D(uNycNoise,vec2(q.y+q.z,shedOut+q.x)*.86);
        float foot=smoothstep(.18,.37,q.y+n.b*.084);
        float tall=step(1.1,s.y);
        diffuseColor.rgb*=.53+.33*n.g+.33*n.b;
        diffuseColor.rgb*=1.-.57*tall*(1.-foot);
        if(tall>.5){
          float edge=max(abs(q.x/s.x-.5),abs(q.z/s.z-.5));
          diffuseColor.rgb*=.82+.24*smoothstep(.37,.5,edge);
          float cuff=step(.148,q.y)*step(q.y,.247);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.275,.036),cuff*.71);
        }
      }`)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor+=metal;')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor-=metal*.51;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=wash;');
  };
  shareUniforms(mat);
  return mat;
}

// One instanced bay carries the built-up beam, braces, couplers and lamp.
// Width is fixed. Only length along the wall is scaled by the measured bay.
function bayFrame({depth,bay,parapet}){
  const xyz=[],col=[],indices=[],normal=[],lum=[];
  const tint=new THREE.Color();
  const steel=0x7d8488,iron=0x393c3e,dark=0x222626,edge=0xb4b59d,ply=0x384738;
  function piece(geometry,colour,light=0){
    const base=xyz.length/3;
    const {position,normal:n}=geometry.attributes;
    tint.setHex(colour);
    for(let i=0;i<position.count;i++){
      xyz.push(position.getX(i),position.getY(i),position.getZ(i));
      normal.push(n.getX(i),n.getY(i),n.getZ(i));
      col.push(tint.r,tint.g,tint.b);
      lum.push(light);
    }
    for(const i of geometry.index.array)indices.push(i+base);
    geometry.dispose();
  }
  const box=(x,y,z,w,h,d,c,l)=>piece(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c,l);
  const pipe=(x,y,z,r,h,c)=>piece(new THREE.CylinderGeometry(r,r,h,8).translate(x,y,z),c);
  const brace=(a,b,r,c)=>{
    const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b);
    const part=new THREE.CylinderGeometry(r,r,p.distanceTo(q),6);
    part.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),q.sub(p).normalize()));
    part.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    piece(part,c);
  };
  const foot=-bay/2,mid=depth*.51;
  for(const x of [.15,depth]){
    // Jack, sleeve and flared bearing plate.
    pipe(x,-.238,foot,.055,.158,iron);
    pipe(x,-.314,foot,.061,.021,steel);
    pipe(x,-.488,foot,.057,.057,steel);
    box(x,-.167,foot,.174,.018,.173,steel);
    box(x,-.052,0,.122,.026,bay,iron);
    box(x,-.154,0,.128,.016,bay,steel);
    const reach=x<mid?.46:-.46;
    brace([x,-.496,foot],[x+reach,-.1,foot],.023,steel);
  }
  // A channel over each pair of legs with two diagonal knee braces.
  box(mid,-.08,foot,depth+.058,.13,.043,steel);
  box(mid,-.142,foot,depth+.069,.021,.094,iron);
  for(const side of [-1,1]){
    const z=side*bay*.5;
    brace([depth,-.502,z],[depth,-.109,z-side*.574],.026,steel);
    box(depth+.066,-.486,z,.028,.051,.07,iron);
    box(depth-.056,.12+parapet*.5,z,.068,parapet,.052,ply);
  }
  box(depth+.022,.12+parapet-.016,0,.06,.06,bay,ply);
  box(depth+.016,.144,0,.052,.066,bay,iron);
  // Armoured cable loop, brackets and strip fixture.
  for(const side of [-1,1]){
    box(mid,-.092,side*.49,.03,.189,.03,steel);
    box(mid,-.221,side*.62,.174,.088,.054,iron);
    brace([mid+.17,-.122,side*bay*.5],[mid+.2,-.205,side*.38],.009,dark);
    brace([mid+.2,-.205,side*.38],[mid+.22,-.225,0],.009,dark);
  }
  box(mid,-.195,0,.177,.061,1.23,steel);
  box(mid,-.235,0,.148,.041,1.182,0xe3e8dd,1);
  for(let i=-2;i<=2;i++)box(mid,-.256,i*.238,.158,.012,.009,edge);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('workLight',new THREE.Uint8BufferAttribute(lum,1));
  g.setIndex(indices);
  return g;
}

// Fictional contractors. Restrict the lettering to a small shared atlas.
function builderBoards(count){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const names=['ACME INDUSTRIAL','BOWERY ACCESS','WESTSIDE RIGGING','GOTHAM STEEL'];
  const colours=['#aa3b22','#14345b','#175850','#222832'];
  for(let i=0;i<4;i++){
    const y=i*128,ink=colours[i];
    ctx.fillStyle='#edece3';ctx.fillRect(0,y,512,128);
    ctx.fillStyle=ink;
    ctx.fillRect(5,y+5,502,6);ctx.fillRect(5,y+117,502,6);
    ctx.fillRect(5,y+8,98,110);
    ctx.font='900 41px Arial,sans-serif';
    ctx.fillText(names[i],115,y+59,382);
    ctx.font='bold 19px Arial,sans-serif';
    ctx.fillText('SIDEWALK SHEDS    /    NEW YORK CITY',116,y+98,376);
    ctx.fillStyle='#fbfbf5';ctx.font='italic 900 86px Arial,sans-serif';
    ctx.fillText(names[i][0],23,y+94,61);
    for(const a of [11,499])for(const b of [18,110]){
      ctx.fillStyle='#727371';ctx.fillRect(a,y+b-2,5,5);
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const geometry=new THREE.PlaneGeometry(1.82,.455);
  const stripe=new THREE.InstancedBufferAttribute(new Uint8Array(count),1);
  geometry.setAttribute('stripe',stripe);
  const material=new THREE.MeshStandardMaterial({map,roughness:.67});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float stripe;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\nvMapUv.y=(stripe+.028+.944*vMapUv.y)*.25;');
  };
  shareUniforms(material);
  const mesh=new THREE.InstancedMesh(geometry,material,count);
  mesh.name='Contractor panels';mesh.count=0;mesh.receiveShadow=true;
  return mesh;
}

export function shedHardware(root,spec,capacity){
  const hardware=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.52});
  hardware.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float workLight; varying float vLamp;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvLamp=workLight;');
    shader.fragmentShader='varying float vLamp;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.855,.90,.95)*vLamp*(2.68-uNycNight);`);
  };
  shareUniforms(hardware);
  const bays=new THREE.InstancedMesh(bayFrame(spec),hardware,capacity);
  bays.name='Steel brackets, crossheads and work lights';
  bays.receiveShadow=true;bays.count=0;
  const boards=builderBoards(capacity);
  root.add(bays);
  if(boards)root.add(boards);
  const transform=new THREE.Matrix4(),scale=new THREE.Vector3();
  return {
    reset(){
      bays.count=0;
      if(boards)boards.count=0;
    },
    add(run,tx,tz,top,count,focus){
      const step=run.length/count,{nx,nz}=run;
      const turn=Math.atan2(-nz,nx);
      const label=Math.abs(Math.floor(run.ax*17+run.bz*31))%4;
      scale.set(1,1,step/spec.bay);
      for(let j=0;j<count&&bays.count<capacity;j++){
        const along=(j+.5)*step,x=run.ax+tx*along,z=run.az+tz*along;
        if(focus && (x-focus.x)**2+(z-focus.z)**2>86*86)continue;
        transform.makeRotationY(turn).scale(scale).setPosition(x,top,z);
        bays.setMatrixAt(bays.count++,transform);
        if(boards && j%11===Math.min(1,count-1)){
          const reach=spec.depth+.028;
          transform.makeRotationY(Math.atan2(nx,nz)).setPosition(x+nx*reach,top+.68,z+nz*reach);
          boards.geometry.attributes.stripe.setX(boards.count,label);
          boards.setMatrixAt(boards.count++,transform);
        }
      }
    },
    finish(){
      for(const mesh of [bays,boards])if(mesh){
        mesh.visible=mesh.count>0;
        if(!mesh.count)continue;
        mesh.instanceMatrix.needsUpdate=true;
        mesh.computeBoundingSphere();
      }
      if(boards)boards.geometry.attributes.stripe.needsUpdate=true;
    },
    dispose(){
      for(const mesh of [bays,boards])if(mesh){
        mesh.material.map?.dispose();
        mesh.material.dispose();mesh.geometry.dispose();
        mesh.dispose();mesh.removeFromParent();
      }
    },
  };
}
