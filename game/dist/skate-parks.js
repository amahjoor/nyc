import * as THREE from './vendor/three.module.min.js';
import { SKATE_SITES, sitePoint } from './skate-sites.js';

// Keep the triangle hit by the wheels identical to the face seen on screen,
// including the changing pitch on the quarter pipe and each individual tread.
function buildPark(site,heightAt){
  const tops=[], sides=[], colors=[], bodies=[];
  const group=new THREE.Group();group.name=site.name;
  const [ox,oz]=site.origin;
  group.position.set(ox,0,oz);
  const vertex=(uv,h=0)=>{
    const [x,z]=sitePoint(site,uv);
    return new THREE.Vector3(x-ox,heightAt(x,z)+.075+h,z-oz);
  };
  const triangle=(array,a,b,c)=>{
    for(const point of [a,b,c])array.push(point.x,point.y,point.z);
  };
  const face=(a,b,c,tone)=>{
    // XZ winding is reversed relative to upward-facing Y.
    if((b.x-a.x)*(c.z-a.z)>(b.z-a.z)*(c.x-a.x))triangle(tops,a,c,b);
    else triangle(tops,a,b,c);
    for(let i=0;i<3;i++)colors.push(tone.r,tone.g,tone.b);
  };
  const floorColor=new THREE.Color(site.id==='maloof'?0xb9b1a4:0xb5aca0);
  function pave(a,b,c,tone=floorColor,lift=0){
    const edges=[[a,b,c],[b,c,a],[c,a,b]];
    const [p,q,r]=edges.sort(([a,b],[c,d])=>Math.hypot(d[0]-c[0],d[1]-c[1])-Math.hypot(b[0]-a[0],b[1]-a[1]))[0];
    if(Math.hypot(q[0]-p[0],q[1]-p[1])>5){
      const mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];
      pave(p,mid,r,tone,lift);pave(mid,q,r,tone,lift);return;
    }
    face(vertex(a,lift),vertex(b,lift),vertex(c,lift),tone);
  }
  for(const indices of THREE.ShapeUtils.triangulateShape(site.outline.map(p=>new THREE.Vector2(...p)),[]))
    pave(...indices.map(i=>site.outline[i]));
  const darkPaving=new THREE.Color(0x77736f);
  for(const strip of site.paving || []){
    for(const indices of THREE.ShapeUtils.triangulateShape(strip.map(p=>new THREE.Vector2(...p)),[]))
      pave(...indices.map(i=>strip[i]),darkPaving,.012);
  }

  const steel=new THREE.MeshStandardMaterial({color:0x53575a,metalness:.65,roughness:.44});
  function tube(a,b,radius){
    const dir=b.clone().sub(a);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,dir.length(),8),steel);
    mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
    mesh.castShadow=true;group.add(mesh);
  }
  function edge(a,b,ha,hb,grindable,radius=.023,inside=null,skateOnly=false){
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const bottom=Math.min(a.y-ha,b.y-hb),top=(a.y+b.y)/2;
    const side=inside ? Math.sign((a.x-inside.x)*dz-(a.z-inside.z)*dx) : 0;
    bodies.push({outX:side*dz/length,outZ:-side*dx/length,skateOnly,id:site.id+':'+bodies.length,kind:grindable?'rail':'skate-wall',fixed:true,
      x:ox+(a.x+b.x)/2,z:oz+(a.z+b.z)/2,y:bottom,height:top-bottom,radius,
      tx:dx/length,tz:dz/length,half:length/2,slope:(b.y-a.y)/length,skateEdge:true});
  }
  const stone=new THREE.Color(0x8c9293), concrete=new THREE.Color(0xaaa9a2);
  for(const f of site.features){
    const {a,b}=f,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    const at=(t,side=0)=>[a[0]+dx*t-dz/length*side,a[1]+dz*t+dx/length*side];
    if(f.kind==='rail'){
      const p=vertex(a,f.low),q=vertex(b,f.high);
      tube(p,q,.033);edge(p,q,f.low,f.high,true,.033);
      for(const t of [.08,.5,.92])tube(vertex(at(t)),p.clone().lerp(q,t),.023);
      continue;
    }
    const inside=vertex(at(.5));
    const sections=f.count || (f.kind==='quarter'?12:1),w=f.width/2;
    function wall(p,q,baseP,baseQ){
      triangle(sides,p,q,baseP);triangle(sides,q,baseQ,baseP);
    }
    for(let i=0;i<sections;i++){
      const t=i/sections,u=(i+1)/sections;
      const rise=t=>f.kind==='ledge'?f.height:f.kind==='quarter'?f.height*(1-Math.sqrt(1-t*t)):f.height*t;
      const h0=f.kind==='stairs'?rise(u):rise(t),h1=rise(u);
      const l=vertex(at(t,w),h0),r=vertex(at(t,-w),h0),L=vertex(at(u,w),h1),R=vertex(at(u,-w),h1);
      const tone=f.kind==='ledge'?stone:concrete;
      face(l,L,R,tone);face(l,R,r,tone);
      for(const [p,q,side] of [[l,L,w],[r,R,-w]]){
        wall(p,q,vertex(at(t,side)),vertex(at(u,side)));
        edge(p,q,h0,h1,f.kind==='ledge',.023,inside);
      }
      if((!i && h0>.02) || f.kind==='stairs'){
        const foot=f.kind==='stairs'?rise(t):0;
        wall(l,r,vertex(at(t,w),foot),vertex(at(t,-w),foot));
        if(f.kind==='stairs')edge(l,r,h0,h0,false,.012,vertex(at(u)),true);
        else if(!i && h0>.2)edge(l,r,h0,h0,false,.023,inside);
      }
      if(i===sections-1){
        wall(L,R,vertex(at(u,w)),vertex(at(u,-w)));edge(L,R,h1,h1,f.kind==='quarter',.023,inside);
        if(f.kind==='quarter')tube(L,R,.026);
        if(f.kind==='stairs'){
          // Give the high end of the flight a roll-in and a landing. It is
          // possible to approach a descending handrail without a standing pop.
          const far=u+2.4/length, end=far+3.2/length;
          const A=vertex(at(far,w),h1),B=vertex(at(far,-w),h1);
          const C=vertex(at(end,w)),D=vertex(at(end,-w));
          face(L,A,B,tone);face(L,B,R,tone);face(A,C,D,tone);face(A,D,B,tone);
          for(const [p,q,r,side] of [[L,A,C,w],[R,B,D,-w]]){
            wall(p,q,vertex(at(u,side)),vertex(at(far,side)));
            wall(q,r,vertex(at(far,side)),r);
            edge(p,q,h1,h1,false,.023,vertex(at(far)));
            edge(q,r,h1,0,false,.023,vertex(at(far)));
          }
        }
      }
    }
  }
  const meshOf=(points,material)=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);return mesh;
  };
  const surface=meshOf(tops,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}));
  // Concrete expansion joints stay at pavement scale as the player carves past.
  surface.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 skateXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nskateXZ=position.xz;');
    shader.fragmentShader='varying vec2 skateXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       vec2 grid=skateXZ/3.6, dist=abs(fract(grid+.5)-.5)*3.6;
       vec2 aa=max(fwidth(skateXZ),vec2(.001));
       vec2 slab=smoothstep(vec2(.006)-aa,vec2(.006)+aa,dist);
       diffuseColor.rgb*=mix(.83,1.,min(slab.x,slab.y));`);
  };
  surface.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  meshOf(sides,new THREE.MeshStandardMaterial({color:0x797771,side:THREE.DoubleSide}));
  group.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),hits=[];
  ray.ray.direction.set(0,-1,0);
  return {group,bodies,sample(x,z){
    ray.ray.origin.set(x,1000,z);hits.length=0;ray.intersectObject(surface,false,hits);
    const hit=hits[0];
    return hit?{kind:'skatepark',elevation:hit.point.y,normal:hit.face.normal}:null;
  },dispose(){
    group.removeFromParent();
    const materials=new Set();
    group.traverse(obj=>{if(obj.geometry){obj.geometry.dispose();materials.add(obj.material);}});
    for(const material of materials)material.dispose();
  }};
}

export function createSkateParks({scene,heightAt,physics}){
  let active,site,revision;
  function clear(){
    if(!active)return;
    physics.replace('skatepark:'+site.id,[]);active.dispose();active=null;site=null;
  }
  return {update(focus,visible,rev){
    const next=visible && SKATE_SITES.find(s=>Math.hypot(focus.x-s.origin[0],focus.z-s.origin[1])<300);
    if(next===site && rev===revision)return;
    clear();revision=rev;
    if(next){
      site=next;active=buildPark(site,heightAt);scene.add(active.group);
      physics.replace('skatepark:'+site.id,active.bodies);
    }
  },surfaceAt(x,z){
    if(!active || Math.abs(x-site.origin[0])>80 || Math.abs(z-site.origin[1])>80)return null;
    return active.sample(x,z);
  },dispose:clear};
}
